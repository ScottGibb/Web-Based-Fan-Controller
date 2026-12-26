interface ImportMetaEnv {
	readonly VITE_FAN_API_URL?: string;
	readonly FRONTEND_GIT_REVISION: string | null;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
