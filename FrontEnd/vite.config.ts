import { spawnSync } from "node:child_process";
import { defineConfig } from "vite";

// Docker builds receive the checkout SHA without access to the repository.
const revision =
	process.env.FRONTEND_GIT_REVISION ||
	spawnSync("git", ["rev-parse", "--verify", "HEAD"], {
		encoding: "utf8",
	}).stdout?.trim();

export default defineConfig({
	define: {
		"import.meta.env.FRONTEND_GIT_REVISION": JSON.stringify(
			/^[a-f0-9]{40}$/i.test(revision ?? "") ? revision : null,
		),
	},
});
