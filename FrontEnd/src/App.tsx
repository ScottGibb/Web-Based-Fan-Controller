import { useCallback, useEffect, useRef, useState } from "react";
import { readDutyCycle, readRpm, readTemperature, writeDutyCycle } from "./api";
import SettingsDialog from "./SettingsDialog";

type Connection = "connecting" | "online" | "offline";
type Metric = "RPM" | "temperature";
type TelemetryReader = (signal: AbortSignal) => Promise<number>;

interface Sample {
	value: number;
	time: number;
}

interface ChartPoint {
	time: number;
	x: number;
	y: number;
}

interface HistoryChartProps {
	samples: Sample[];
	metric: Metric;
	now: number;
}

interface TemperatureTileProps {
	reading: Sample | undefined;
	connection: Connection;
}

const presets = [
	{ value: 0, title: "Off", caption: "Stop the fan" },
	{ value: 50, title: "Half", caption: "50% duty cycle" },
	{ value: 100, title: "Full", caption: "Maximum duty" },
];

const formatRpm = new Intl.NumberFormat(undefined, {
	maximumFractionDigits: 1,
});

const historySeconds = 60;
const currentSecond = () => Math.floor(Date.now() / 1000);
const sampleTime = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });

function FanIcon({ spinning }: { spinning: boolean }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 120 120" className="fan-icon">
			<circle cx="60" cy="60" r="54" className="fan-ring" />
			<circle cx="60" cy="60" r="45" className="fan-ring-inner" />
			<g className={spinning ? "fan-blades spinning" : "fan-blades"}>
				{[0, 72, 144, 216, 288].map((angle) => (
					<path
						key={angle}
						d="M60 52 C43 48 40 24 52 18 C70 9 80 35 64 55 Z"
						transform={`rotate(${angle} 60 60)`}
					/>
				))}
			</g>
			<circle cx="60" cy="60" r="9" className="fan-hub" />
		</svg>
	);
}

function HistoryChart({ samples, metric, now }: HistoryChartProps) {
	const isTemperature = metric === "temperature";
	const start = now - historySeconds;
	const visible = samples.filter(({ time }) => time > start && time <= now);
	const values = visible.map((sample) => sample.value);
	// Allow negative temperatures and leave room around a steady sensor reading.
	const min =
		isTemperature && values.length ? Math.floor(Math.min(...values) - 1) : 0;
	const max =
		isTemperature && values.length
			? Math.ceil(Math.max(...values) + 1)
			: Math.max(1, Math.ceil(Math.max(0, ...values) / 100)) * 100;
	const unit = isTemperature ? "°C" : "";
	// A failed request or a sleeping tab leaves a gap, never an invented reading.
	const segments: ChartPoint[][] = [];
	for (const { value, time } of visible) {
		let segment = segments.at(-1);
		const previous = segment?.at(-1);
		if (!segment || !previous || time > previous.time + 1) {
			segment = [];
			segments.push(segment);
		}
		segment.push({
			time,
			x: 8 + ((time - start) / historySeconds) * 304,
			y: 90 - ((Math.max(min, value) - min) / (max - min)) * 80,
		});
	}

	return (
		<div
			className={
				isTemperature ? "history-chart temperature-chart" : "history-chart"
			}
		>
			<div className="chart-heading">
				<span>{metric === "RPM" ? "RPM history" : "Temperature history"}</span>
				<span className="history-duration">Last {historySeconds} s</span>
			</div>
			<div className="chart-plot">
				<div className="chart-scale" aria-hidden="true">
					{visible.length > 0 && (
						<span>
							{max}
							{unit}
						</span>
					)}
					{visible.length > 0 && (
						<span>
							{min}
							{unit}
						</span>
					)}
				</div>
				<svg
					viewBox="0 0 320 100"
					preserveAspectRatio="none"
					role="img"
					aria-label={
						isTemperature
							? "Temperature history in Celsius"
							: "Measured fan speed history"
					}
				>
					<defs>
						<linearGradient id={`${metric}-fill`} x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" stopColor="currentColor" stopOpacity=".24" />
							<stop offset="1" stopColor="currentColor" stopOpacity="0" />
						</linearGradient>
					</defs>
					{[10, 50, 90].map((y) => (
						<line
							key={y}
							x1="8"
							x2="312"
							y1={y}
							y2={y}
							className="chart-grid"
						/>
					))}
					{segments.map((points) => {
						const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
						const first = points[0];
						const last = points.at(-1);
						if (!first || !last) return null;
						return (
							<g key={first.time}>
								<polygon
									points={`${first.x},90 ${line} ${last.x},90`}
									fill={`url(#${metric}-fill)`}
								/>
								<polyline points={line} className="chart-line" />
								<circle cx={last.x} cy={last.y} r="3" fill="currentColor" />
							</g>
						);
					})}
				</svg>
				{!visible.length && (
					<p className="chart-empty">Waiting for a reading</p>
				)}
			</div>
			<div className="chart-times">
				<span>{sampleTime.format(start * 1000)}</span>
				<span>{sampleTime.format(now * 1000)}</span>
			</div>
		</div>
	);
}

function useTelemetry(readValue: TelemetryReader, now: number) {
	const [samples, setSamples] = useState<Sample[]>([]);
	const [connection, setConnection] = useState<Connection>("connecting");
	const pending = useRef<AbortController | null>(null);

	useEffect(
		() => () => {
			pending.current?.abort();
			pending.current = null;
		},
		[],
	);

	useEffect(() => {
		// A slow sensor skips ticks without blocking the other chart.
		if (pending.current) return;
		const controller = new AbortController();
		pending.current = controller;

		async function poll() {
			try {
				const value = await readValue(controller.signal);
				if (controller.signal.aborted) return;

				setSamples((previous) => [
					...previous.filter(
						({ time }) => time > now - historySeconds && time < now,
					),
					{ value, time: now },
				]);
				setConnection("online");
			} catch {
				if (!controller.signal.aborted) setConnection("offline");
			} finally {
				if (pending.current === controller) pending.current = null;
			}
		}

		void poll();
	}, [readValue, now]);

	return { samples, connection };
}

function TemperatureTile({ reading, connection }: TemperatureTileProps) {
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
			<p className="temperature-reading" data-testid="temperature-reading">
				<span>{temperature}</span>
				<span className="temperature-unit">°C</span>
			</p>
		</div>
	);
}

export default function App() {
	const [now, setNow] = useState(currentSecond);
	useEffect(() => {
		const timer = window.setInterval(() => setNow(currentSecond()), 1000);
		return () => window.clearInterval(timer);
	}, []);

	const { samples, connection } = useTelemetry(readRpm, now);
	const temperature = useTelemetry(readTemperature, now);
	const reading = samples.at(-1);
	const [target, setTarget] = useState(50);
	const [input, setInput] = useState("50");
	const [acknowledged, setAcknowledged] = useState<number | null>(null);
	const [pending, setPending] = useState(false);
	const [readbackUnavailable, setReadbackUnavailable] = useState(false);
	const [commandError, setCommandError] = useState("");
	const queue = useRef<number | null>(null);
	const sending = useRef(false);
	const followReadback = useRef(true);
	const generation = useRef(0);

	useEffect(() => {
		let timer: number | undefined;
		let active = true;
		let controller: AbortController | undefined;

		async function pollDuty() {
			if (!sending.current) {
				controller = new AbortController();
				const started = generation.current;

				try {
					const actual = await readDutyCycle(controller.signal);
					if (active && !sending.current && started === generation.current) {
						setAcknowledged(actual);
						setReadbackUnavailable(false);
						if (followReadback.current) {
							setTarget(actual);
							setInput(String(actual));
						}
					}
				} catch {
					if (active && !sending.current && started === generation.current) {
						setReadbackUnavailable(true);
					}
				}
			}

			if (active) timer = window.setTimeout(pollDuty, 1000);
		}

		void pollDuty();

		return () => {
			active = false;
			window.clearTimeout(timer);
			controller?.abort();
		};
	}, []);

	const submitDuty = useCallback(async (value: number | string) => {
		if (String(value).trim() === "" || !Number.isFinite(Number(value))) {
			setCommandError("Enter a duty cycle between 0 and 100.");
			return;
		}

		const next = Math.max(0, Math.min(100, Math.round(Number(value))));
		generation.current += 1;
		followReadback.current = false;
		setTarget(next);
		setInput(String(next));
		setCommandError("");
		queue.current = next;
		setPending(true);

		// Serialize client writes and coalesce intermediate slider values.
		if (sending.current) return;
		sending.current = true;

		while (queue.current !== null) {
			const duty = queue.current;
			const started = generation.current;
			queue.current = null;

			try {
				const actual = await writeDutyCycle(duty);
				setAcknowledged(actual);
				setReadbackUnavailable(false);
				if (queue.current === null && started === generation.current) {
					followReadback.current = true;
				}
				setCommandError("");
			} catch {
				setCommandError(
					"Command not confirmed. Check the connection and try again.",
				);
			}
		}

		sending.current = false;
		setPending(false);
	}, []);

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if (
				event.defaultPrevented ||
				event.ctrlKey ||
				event.metaKey ||
				event.altKey ||
				(event.target instanceof HTMLElement &&
					(event.target.matches("input, button, textarea, select") ||
						event.target.isContentEditable ||
						event.target.closest("dialog[open]")))
			) {
				return;
			}

			if (event.key === "ArrowRight" || event.key === "+") {
				event.preventDefault();
				void submitDuty(target + 1);
			} else if (event.key === "ArrowLeft" || event.key === "-") {
				event.preventDefault();
				void submitDuty(target - 1);
			}
		}

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [submitDuty, target]);

	const connectionLabel = {
		connecting: "Connecting",
		online: "API connected",
		offline: "RPM unavailable",
	}[connection];
	const speed = reading ? formatRpm.format(reading.value) : "—";
	const commandStatus = pending
		? "Sending command…"
		: readbackUnavailable
			? acknowledged === null
				? "Readback unavailable"
				: `Readback unavailable · last confirmed: ${acknowledged}%`
			: acknowledged === null
				? "Reading controller…"
				: `Last confirmed: ${acknowledged}%`;

	return (
		<main className="app-shell">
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

			<section className="intro">
				<h2>Fan control</h2>
				<p>
					Monitor live speed and temperature, and adjust the fan duty cycle.
				</p>
			</section>

			<div className="dashboard-grid">
				<section className="card speed-card" aria-labelledby="speed-title">
					<div className="card-header">
						<h2 id="speed-title">Measured speed</h2>
						<span className="tag">
							{connection === "online" ? "LIVE" : "TELEMETRY"}
						</span>
					</div>
					<div className="speed-display">
						<div>
							<p className="measurement" data-testid="rpm-reading">
								<span>{speed}</span>
								<span className="unit">RPM</span>
							</p>
							<p className="subtle">
								{connection === "offline"
									? reading
										? "Last reading · connection lost"
										: "Waiting for connection"
									: reading
										? "Measured fan rotation"
										: "Waiting for first reading"}
							</p>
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
				</section>

				<section className="card control-card" aria-labelledby="control-title">
					<div className="card-header">
						<h2 id="control-title">Duty cycle</h2>
						<span className="tag">PWM</span>
					</div>

					<div className="target-display">
						<div>
							<p className="eyebrow">Selected output</p>
							<p className="measurement">
								<span>{target}</span>
								<span className="unit">%</span>
							</p>
						</div>
						<p className="command-status" role="status">
							{commandStatus}
						</p>
					</div>

					<label className="slider-label" htmlFor="duty-slider">
						Adjust fan output
					</label>
					<input
						aria-label="Fan duty cycle"
						className="duty-slider"
						id="duty-slider"
						type="range"
						min="0"
						max="100"
						step="1"
						value={target}
						onChange={(event) => void submitDuty(event.target.value)}
					/>
					<div className="slider-scale" aria-hidden="true">
						<span>0%</span>
						<span>25%</span>
						<span>50%</span>
						<span>75%</span>
						<span>100%</span>
					</div>

					<fieldset className="presets" aria-label="Duty cycle presets">
						{presets.map(({ value, title, caption }) => (
							<button
								key={value}
								className={`preset ${target === value ? "selected" : ""}`}
								type="button"
								aria-pressed={target === value}
								onClick={() => void submitDuty(value)}
							>
								<strong>{title}</strong>
								<span>{caption}</span>
							</button>
						))}
					</fieldset>

					<form
						className="custom-form"
						noValidate
						onSubmit={(event) => {
							event.preventDefault();
							void submitDuty(input);
						}}
					>
						<label htmlFor="duty-input">Custom duty cycle</label>
						<div className="input-row">
							<div className="number-field">
								<input
									id="duty-input"
									type="number"
									min="0"
									max="100"
									step="1"
									value={input}
									onChange={(event) => {
										followReadback.current = false;
										generation.current += 1;
										setInput(event.target.value);
									}}
								/>
								<span aria-hidden="true">%</span>
							</div>
							<button className="apply-button" type="submit">
								Apply
							</button>
						</div>
					</form>
					{commandError && (
						<p className="error-message" role="alert">
							{commandError}
						</p>
					)}
				</section>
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
