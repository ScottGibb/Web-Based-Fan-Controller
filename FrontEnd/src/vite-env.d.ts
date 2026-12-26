interface ImportMetaEnv {
	readonly VITE_FAN_API_URL?: string;
	readonly VITE_GIT_REVISION?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
