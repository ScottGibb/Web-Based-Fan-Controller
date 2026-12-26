import type { Connection, Sample } from "../hooks/useTelemetry";
import { MetricValue } from "./MetricValue";

interface TemperatureTileProps {
	reading: Sample | undefined;
	connection: Connection;
}

export function TemperatureTile({ reading, connection }: TemperatureTileProps) {
	const temperature = reading
		? new Intl.NumberFormat(undefined, {
				minimumFractionDigits: 1,
				maximumFractionDigits: 1,
			}).format(reading.value)
		: "—";
	const state = {
		connecting: "Waiting for sensor",
		online: "Live sensor",
		offline: reading
			? "Sensor unavailable · last reading"
			: "Sensor unavailable",
	}[connection];

	return (
		<div className="temperature-tile">
			<div className="temperature-identity">
				<div className="temperature-icon">
					<svg
						aria-hidden="true"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.7"
					>
						<path d="M10 14.8V5a2 2 0 0 1 4 0v9.8a4.5 4.5 0 1 1-4 0Z" />
						<path d="M12 8v9" strokeLinecap="round" />
						<circle cx="12" cy="18" r="1.6" fill="currentColor" stroke="none" />
					</svg>
				</div>
				<div>
					<p className="temperature-title">Temperature</p>
					<p className={`temperature-status ${connection}`} role="status">
						{state}
					</p>
				</div>
			</div>
			<MetricValue
				value={temperature}
				unit="°C"
				variant="compact"
				testId="temperature-reading"
			/>
		</div>
	);
}
