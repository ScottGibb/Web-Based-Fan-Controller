import type { Connection } from "../hooks/useTelemetry";
import { FanIcon } from "./FanIcon";
import SettingsDialog from "./SettingsDialog";

export function DashboardHeader({ connection }: { connection: Connection }) {
	const connectionLabel = {
		connecting: "Connecting",
		online: "API connected",
		offline: "RPM unavailable",
	}[connection];
	return (
		<header className="dashboard-header">
			<div className="identity">
				<div className="brand-mark">
					<FanIcon spinning={false} />
				</div>
				<div>
					<p className="eyebrow">Device dashboard</p>
					<h1>Fan Controller</h1>
				</div>
			</div>
			<div className="header-actions">
				<div className={`connection-pill ${connection}`} role="status">
					<span className="status-dot" />
					{connectionLabel}
				</div>
				<SettingsDialog />
			</div>
		</header>
	);
}
