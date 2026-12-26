import type { TelemetryState } from "../hooks/useTelemetry";
import { FanIcon } from "./FanIcon";
import { HistoryChart } from "./HistoryChart";
import { MetricValue } from "./MetricValue";
import { Panel } from "./Panel";
import { TemperatureTile } from "./TemperatureTile";

interface TelemetryPanelProps {
	rpm: TelemetryState;
	temperature: TelemetryState;
	now: number;
}

const formatRpm = new Intl.NumberFormat(undefined, {
	maximumFractionDigits: 1,
});

export function TelemetryPanel({ rpm, temperature, now }: TelemetryPanelProps) {
	const { samples, connection } = rpm;
	const reading = samples.at(-1);
	const speed = reading ? formatRpm.format(reading.value) : "—";
	const caption =
		connection === "offline"
			? reading
				? "Last reading · connection lost"
				: "Waiting for connection"
			: reading
				? "Measured fan rotation"
				: "Waiting for first reading";

	return (
		<Panel
			id="speed-title"
			title="Measured speed"
			tag={connection === "online" ? "LIVE" : "TELEMETRY"}
			className="speed-card"
		>
			<div className="speed-display">
				<div>
					<MetricValue value={speed} unit="RPM" testId="rpm-reading" />
					<p className="subtle">{caption}</p>
				</div>
				<div className="fan-illustration">
					<FanIcon
						spinning={
							connection === "online" &&
							reading !== undefined &&
							reading.value > 0
						}
					/>
				</div>
			</div>
			<HistoryChart samples={samples} metric="RPM" now={now} />
			<TemperatureTile
				reading={temperature.samples.at(-1)}
				connection={temperature.connection}
			/>
			<HistoryChart
				samples={temperature.samples}
				metric="temperature"
				now={now}
			/>
		</Panel>
	);
}
