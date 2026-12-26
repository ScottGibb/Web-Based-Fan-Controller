import { useEffect, useRef, useState } from "react";
import { version as frontendVersion } from "../package.json";
import { readVersion, type VersionResponse } from "./api";

const configuredRevision = import.meta.env.VITE_GIT_REVISION;
const frontendRevision =
	configuredRevision && /^[a-f0-9]{40}$/i.test(configuredRevision)
		? configuredRevision
		: null;

function SettingsIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.7"
		>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 11v5" strokeLinecap="round" />
			<circle cx="12" cy="8" r=".8" fill="currentColor" stroke="none" />
		</svg>
	);
}

export default function SettingsDialog() {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const [open, setOpen] = useState(false);
	const [backend, setBackend] = useState<VersionResponse | null>(null);
	const [status, setStatus] = useState<"loading" | "ready" | "unavailable">(
		"loading",
	);

	useEffect(() => {
		if (!open) return;

		const controller = new AbortController();
		let active = true;

		readVersion(controller.signal)
			.then((metadata) => {
				if (!active) return;
				setBackend(metadata);
				setStatus("ready");
			})
			.catch(() => {
				if (!active) return;
				setStatus("unavailable");
			});

		return () => {
			active = false;
			controller.abort();
		};
	}, [open]);

	function openDialog() {
		setBackend(null);
		setStatus("loading");
		setOpen(true);
		dialogRef.current?.showModal();
	}

	return (
		<>
			<button
				className="settings-button"
				type="button"
				aria-haspopup="dialog"
				onClick={openDialog}
			>
				<SettingsIcon />
				Settings &amp; info
			</button>
			<dialog
				className="settings-dialog"
				ref={dialogRef}
				aria-labelledby="settings-title"
				onClose={() => setOpen(false)}
			>
				<div className="settings-header">
					<div>
						<p className="eyebrow">Device dashboard</p>
						<h2 id="settings-title">Settings &amp; info</h2>
					</div>
					<button
						className="close-settings"
						type="button"
						onClick={() => dialogRef.current?.close()}
						aria-label="Close settings"
					>
						×
					</button>
				</div>
				<dl className="version-list">
					<div className="version-row">
						<dt>Frontend version</dt>
						<dd data-testid="frontend-version">{frontendVersion}</dd>
					</div>
					<div className="version-row">
						<dt>Frontend Git revision</dt>
						<dd
							data-testid="frontend-revision"
							title={frontendRevision ?? undefined}
						>
							{frontendRevision?.slice(0, 12) ?? "Unavailable"}
						</dd>
					</div>
					<div className="version-row">
						<dt>Backend version</dt>
						<dd aria-live="polite" data-testid="backend-version">
							{status === "ready" && backend
								? backend.version
								: status === "loading"
									? "Loading…"
									: "Unavailable"}
						</dd>
					</div>
					{backend && (
						<div className="version-row">
							<dt>Backend Git revision</dt>
							<dd data-testid="backend-revision" title={backend.commit_hash}>
								{backend.commit_hash.slice(0, 12)}
							</dd>
						</div>
					)}
				</dl>
				<p className="settings-note">
					{status === "unavailable"
						? "The backend version could not be read. You can continue using the dashboard."
						: "Versions identify the running frontend and backend release."}
				</p>
			</dialog>
		</>
	);
}
