// JSON contracts from the FastAPI response models in BackEnd/src/schemas.py.
export interface RpmResponse {
	RPM: number;
}

export interface TemperatureResponse {
	TemperatureC: number;
}

export interface DutyCycleResponse {
	DutyCycle: number;
}

export interface SetDutyCycleResponse extends DutyCycleResponse {
	success: boolean;
}

export interface VersionResponse {
	version: string;
	description: string;
	commit_hash: string;
	date: string;
	author: string;
}

const configuredBase: string | undefined = import.meta.env.VITE_FAN_API_URL;
const defaultBase = new URL(window.location.href);
defaultBase.port = "5002";
defaultBase.pathname = "/";
defaultBase.search = "";
defaultBase.hash = "";

const apiBase = configuredBase
	? new URL(configuredBase.replace(/\/?$/, "/"))
	: defaultBase;

async function request(
	endpoint: string,
	options: RequestInit = {},
): Promise<unknown> {
	const timeout = AbortSignal.timeout(5000);
	const signal = options.signal
		? AbortSignal.any([options.signal, timeout])
		: timeout;
	const response = await fetch(new URL(endpoint, apiBase), {
		...options,
		signal,
	});

	if (!response.ok) {
		throw new Error(`Fan API returned HTTP ${response.status}`);
	}

	return response.json();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

function isDutyCycle(value: unknown): value is number {
	return (
		isFiniteNumber(value) &&
		Number.isInteger(value) &&
		value >= 0 &&
		value <= 100
	);
}

function isVersionResponse(value: unknown): value is VersionResponse {
	return (
		isRecord(value) &&
		typeof value.version === "string" &&
		!!value.version.trim() &&
		typeof value.description === "string" &&
		typeof value.commit_hash === "string" &&
		!!value.commit_hash.trim() &&
		typeof value.date === "string" &&
		typeof value.author === "string"
	);
}

export async function readRpm(
	signal: AbortSignal,
): Promise<RpmResponse["RPM"]> {
	const data = await request("RPM", { signal, cache: "no-store" });

	if (!isRecord(data) || !isFiniteNumber(data.RPM)) {
		throw new Error("Invalid RPM reading");
	}

	return data.RPM;
}

export async function readTemperature(
	signal: AbortSignal,
): Promise<TemperatureResponse["TemperatureC"]> {
	const data = await request("Temperature", { signal, cache: "no-store" });

	if (!isRecord(data) || !isFiniteNumber(data.TemperatureC)) {
		throw new Error("Invalid temperature reading");
	}

	return data.TemperatureC;
}

export async function readDutyCycle(
	signal: AbortSignal,
): Promise<DutyCycleResponse["DutyCycle"]> {
	const data = await request("DutyCycle", { signal, cache: "no-store" });

	if (!isRecord(data) || !isDutyCycle(data.DutyCycle)) {
		throw new Error("Invalid duty cycle readback");
	}

	return data.DutyCycle;
}

export async function writeDutyCycle(
	dutyCycle: DutyCycleResponse["DutyCycle"],
): Promise<SetDutyCycleResponse["DutyCycle"]> {
	const data = await request("DutyCycle", {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ DutyCycle: dutyCycle }),
	});

	if (
		!isRecord(data) ||
		data.success !== true ||
		data.DutyCycle !== dutyCycle
	) {
		throw new Error("Fan controller did not acknowledge the command");
	}

	return data.DutyCycle;
}

export async function readVersion(
	signal: AbortSignal,
): Promise<VersionResponse> {
	const data = await request("Version", { signal, cache: "no-store" });

	if (!isVersionResponse(data)) {
		throw new Error("Invalid backend version metadata");
	}

	return data;
}
