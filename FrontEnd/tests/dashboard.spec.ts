import { readFileSync } from "node:fs";
import { expect, type Response, test } from "@playwright/test";

import type { DutyCycleResponse, VersionResponse } from "../src/api";

const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:5001/";

function isDutyResponse(response: Response, value: number): boolean {
	if (
		!response.url().endsWith("/DutyCycle") ||
		response.request().method() !== "PUT"
	)
		return false;
	const payload: unknown = response.request().postDataJSON();
	return (
		typeof payload === "object" &&
		payload !== null &&
		"DutyCycle" in payload &&
		payload.DutyCycle === value
	);
}

test("renders the dashboard and sends real commands to the mock API", async ({
	page,
}) => {
	const readback = page.waitForResponse(
		(response) =>
			response.url().endsWith("/DutyCycle") &&
			response.request().method() === "GET",
	);
	await page.goto(frontendUrl);
	const initial: DutyCycleResponse = await (await readback).json();
	await expect(
		page.getByRole("heading", { name: "Fan Controller" }),
	).toBeVisible();
	await expect(page.getByRole("slider")).toHaveValue(String(initial.DutyCycle));
	await expect(page.getByText("API connected")).toBeVisible();
	await expect(page.getByTestId("rpm-reading")).toHaveText(/\d+(?:\.\d+)?RPM/);
	await expect(page.getByTestId("temperature-reading")).toHaveText("23.5°C");

	const half = page.waitForResponse((response) => isDutyResponse(response, 50));
	await page.getByRole("button", { name: "Half" }).click();
	expect((await half).ok()).toBe(true);
	expect(await (await half).json()).toEqual({ success: true, DutyCycle: 50 });
	await expect(page.getByText("Last confirmed: 50%")).toBeVisible();

	const custom = page.waitForResponse((response) =>
		isDutyResponse(response, 73),
	);
	await page.getByLabel("Custom duty cycle").fill("73");
	await page.getByRole("button", { name: "Apply" }).click();
	expect((await custom).ok()).toBe(true);
	await expect(page.getByText("Last confirmed: 73%")).toBeVisible();
	await expect(page.getByRole("slider")).toHaveValue("73");

	const slider = page.waitForResponse((response) =>
		isDutyResponse(response, 74),
	);
	await page.getByRole("slider").press("ArrowRight");
	expect((await slider).ok()).toBe(true);
	await expect(page.getByText("Last confirmed: 74%")).toBeVisible();

	await page.getByRole("heading", { name: "Fan Controller" }).click();
	const shortcut = page.waitForResponse((response) =>
		isDutyResponse(response, 75),
	);
	await page.keyboard.press("+");
	expect((await shortcut).ok()).toBe(true);
	await expect(page.getByText("Last confirmed: 75%")).toBeVisible();
});

test("reports failed telemetry and unconfirmed writes, then recovers", async ({
	page,
}) => {
	await page.route("**/RPM", (route) =>
		route.fulfill({ json: { error: "test error" } }),
	);
	await page.route("**/DutyCycle", (route) =>
		route.fulfill({
			status: 500,
			json: { success: false },
		}),
	);
	await page.goto(frontendUrl);
	await expect(page.getByText("RPM unavailable")).toBeVisible();
	await expect(page.getByTestId("temperature-reading")).toHaveText("23.5°C");

	await page.getByRole("button", { name: "Full" }).click();
	await expect(page.getByRole("alert")).toContainText("Command not confirmed");
	await expect(page.getByText("Readback unavailable")).toBeVisible();

	await page.unroute("**/RPM");
	await page.unroute("**/DutyCycle");
	await expect(page.getByText("API connected")).toBeVisible();
	await page.getByRole("button", { name: "Off" }).click();
	await expect(page.getByText("Last confirmed: 0%")).toBeVisible();
	await expect(page.getByRole("alert")).toHaveCount(0);
});

test("keeps controls visible on a narrow viewport", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(frontendUrl);
	await expect(
		page.getByRole("heading", { name: "Measured speed" }),
	).toBeVisible();
	await expect(
		page.getByRole("img", { name: "Measured fan speed history" }),
	).toBeVisible();
	await expect(
		page.getByRole("img", { name: "Temperature history in Celsius" }),
	).toBeVisible();
	await expect(page.getByRole("button", { name: "Apply" })).toBeVisible();
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(390);
});

test("both charts roll forward even when a sensor stops responding", async ({
	page,
}) => {
	const start = new Date("2026-01-01T12:00:00Z");
	await page.clock.install({ time: start });
	await page.clock.pauseAt(new Date(start.getTime() + 10000));
	let temperature: number | null = -4.5;
	await page.route("**/Temperature", (route) =>
		route.fulfill(
			temperature === null
				? { status: 503, json: { detail: "Unavailable" } }
				: { json: { TemperatureC: temperature } },
		),
	);
	await page.goto(frontendUrl);
	const rpm = page.getByRole("img", { name: "Measured fan speed history" });
	const sensor = page.getByRole("img", {
		name: "Temperature history in Celsius",
	});
	const axes = page.locator(".chart-times");
	await expect(sensor.locator("circle")).toHaveAttribute("cx", "312");
	await expect(rpm.locator("circle")).toHaveAttribute("cx", "312");
	await expect(page.getByTestId("temperature-reading")).toHaveText("-4.5°C");
	const initial = await axes.first().textContent();
	await expect(axes.last()).toHaveText(initial ?? "");

	temperature = 23.5;
	await page.clock.fastForward(1000);
	await expect(page.getByTestId("temperature-reading")).toHaveText("23.5°C");
	await expect(sensor.locator("polyline")).toHaveCount(1);
	expect(
		await sensor.locator("polyline").evaluate((line) => {
			if (!(line instanceof SVGPolylineElement))
				throw new Error("Expected a polyline");
			return line.points.numberOfItems;
		}),
	).toBe(2);
	await expect(rpm.locator("circle").last()).toHaveAttribute("cx", "312");

	// Simulate a backgrounded tab. A gap must not stretch two values into a minute of data.
	temperature = null;
	await page.clock.fastForward(58000);
	await expect(
		page.getByText("Sensor unavailable · last reading"),
	).toBeVisible();
	await expect(axes.first()).not.toHaveText(initial ?? "");
	await expect(sensor.locator("circle")).toHaveCount(1);
	expect(
		await sensor.locator("circle").evaluate((dot) => {
			if (!(dot instanceof SVGCircleElement))
				throw new Error("Expected a circle");
			return dot.cx.baseVal.value;
		}),
	).toBeLessThan(20);
	await expect(rpm.locator("circle").last()).toHaveAttribute("cx", "312");
	await page.clock.fastForward(2000);
	await expect(sensor.locator("polyline")).toHaveCount(0);
	await expect(rpm.locator("circle").last()).toHaveAttribute("cx", "312");
	await expect(axes.last()).toHaveText(
		(await axes.first().textContent()) ?? "",
	);

	temperature = 18.5;
	await page.clock.fastForward(1000);
	await expect(page.getByTestId("temperature-reading")).toHaveText("18.5°C");
	await expect(sensor.locator("circle")).toHaveAttribute("cx", "312");
	await page.reload();
	await expect(sensor.locator("circle")).toHaveAttribute("cx", "312");
	expect(
		await sensor.locator("polyline").evaluate((line) => {
			if (!(line instanceof SVGPolylineElement))
				throw new Error("Expected a polyline");
			return line.points.numberOfItems;
		}),
	).toBe(1);
});

test("a missing temperature sensor does not interrupt RPM or fan controls", async ({
	page,
}) => {
	await page.route("**/Temperature", (route) =>
		route.fulfill({
			status: 503,
			json: { detail: "Sensor unavailable" },
		}),
	);
	await page.goto(frontendUrl);
	await expect(
		page.getByText("Sensor unavailable", { exact: true }),
	).toBeVisible();
	await expect(page.getByTestId("temperature-reading")).toHaveText("—°C");
	await expect(page.getByText("API connected")).toBeVisible();
	await expect(page.getByTestId("rpm-reading")).toHaveText(/\d+(?:\.\d+)?RPM/);
	await page.getByRole("button", { name: "Half" }).click();
	await expect(page.getByText("Last confirmed: 50%")).toBeVisible();
	await page.unroute("**/Temperature");
	await expect(page.getByTestId("temperature-reading")).toHaveText("23.5°C");
	await expect(page.getByText("Live sensor")).toBeVisible();
});

test("settings shows both versions and Git revisions and handles backend failure", async ({
	page,
}) => {
	const configuredRevision = process.env.VITE_GIT_REVISION;
	const frontendRevision =
		configuredRevision && /^[a-f0-9]{40}$/i.test(configuredRevision)
			? configuredRevision
			: undefined;
	const manifest: unknown = JSON.parse(
		readFileSync(new URL("../package.json", import.meta.url), "utf8"),
	);
	if (
		typeof manifest !== "object" ||
		manifest === null ||
		!("version" in manifest) ||
		typeof manifest.version !== "string"
	) {
		throw new Error("Expected a versioned frontend manifest");
	}
	const frontendVersion = manifest.version;
	await page.goto(frontendUrl);
	await page.route("**/Version", (route) =>
		route.fulfill({
			status: 503,
			json: { detail: "Version unavailable" },
		}),
	);
	await page.getByRole("button", { name: "Settings & info" }).click();
	const dialog = page.getByRole("dialog", { name: "Settings & info" });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByTestId("frontend-version")).toHaveText(
		frontendVersion,
	);
	await expect(dialog.getByTestId("backend-version")).toHaveText("Unavailable");
	await expect(dialog.getByTestId("frontend-revision")).toHaveText(
		frontendRevision?.slice(0, 12) ?? "Unavailable",
	);
	if (frontendRevision) {
		await expect(dialog.getByTestId("frontend-revision")).toHaveAttribute(
			"title",
			frontendRevision,
		);
	} else {
		await expect(dialog.getByTestId("frontend-revision")).not.toHaveAttribute(
			"title",
		);
	}
	await page.keyboard.press("Escape");
	await expect(dialog).not.toBeVisible();

	await page.unroute("**/Version");
	const versionResponse = page.waitForResponse(
		(response) =>
			response.url().endsWith("/Version") &&
			response.request().method() === "GET",
	);
	await page.getByRole("button", { name: "Settings & info" }).click();
	const metadata: VersionResponse = await (await versionResponse).json();
	await expect(dialog.getByTestId("frontend-revision")).toHaveText(
		frontendRevision?.slice(0, 12) ?? "Unavailable",
	);
	await expect(dialog.getByTestId("backend-version")).toHaveText(
		metadata.version,
	);
	await expect(dialog.getByTestId("backend-revision")).toHaveText(
		metadata.commit_hash.slice(0, 12),
	);
	await dialog.getByRole("button", { name: "Close settings" }).click();
	await expect(dialog).not.toBeVisible();
	await expect(page.getByText("API connected")).toBeVisible();
});
