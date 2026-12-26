import { readRpm, readTemperature } from "./api";
import { ControlPanel } from "./components/ControlPanel";
import { DashboardHeader } from "./components/DashboardHeader";
import { TelemetryPanel } from "./components/TelemetryPanel";
import { useDutyControl } from "./hooks/useDutyControl";
import { useTelemetry, useTelemetryClock } from "./hooks/useTelemetry";

export default function App() {
	const now = useTelemetryClock();
	const rpm = useTelemetry(readRpm, now);
	const temperature = useTelemetry(readTemperature, now);
	const control = useDutyControl();

	return (
		<main className="app-shell">
			<DashboardHeader connection={rpm.connection} />

			<section className="intro">
				<h2>Fan control</h2>
				<p>
					Monitor live speed and temperature, and adjust the fan duty cycle.
				</p>
			</section>

			<div className="dashboard-grid">
				<TelemetryPanel rpm={rpm} temperature={temperature} now={now} />
				<ControlPanel control={control} />
			</div>

			<footer className="dashboard-footer">
				<span>Duty cycle is a command, not a measured speed.</span>
				<span className="shortcuts">
					<kbd>←</kbd> <kbd>→</kbd> or <kbd>−</kbd> <kbd>+</kbd> Adjust by 1%
				</span>
			</footer>
		</main>
	);
}
