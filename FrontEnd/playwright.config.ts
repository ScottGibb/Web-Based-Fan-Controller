import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./tests",
	use: {
		browserName: "chromium",
		// Allow local testing with a system Chromium if desired.
		launchOptions: {
			executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
			args: ["--no-sandbox"],
		},
	},
});
