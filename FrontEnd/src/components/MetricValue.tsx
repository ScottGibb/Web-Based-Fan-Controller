interface MetricValueProps {
	value: number | string;
	unit: string;
	variant?: "standard" | "compact";
	testId?: string;
}

export function MetricValue({
	value,
	unit,
	variant = "standard",
	testId,
}: MetricValueProps) {
	const compact = variant === "compact";
	return (
		<p
			className={compact ? "temperature-reading" : "measurement"}
			data-testid={testId}
		>
			<span>{value}</span>
			<span className={compact ? "temperature-unit" : "unit"}>{unit}</span>
		</p>
	);
}
