import { historySeconds, type Sample } from "../hooks/useTelemetry";

type Metric = "RPM" | "temperature";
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

const sampleTime = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });

export function HistoryChart({ samples, metric, now }: HistoryChartProps) {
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
