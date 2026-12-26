import type { DutyControlState } from "../hooks/useDutyControl";
import { MetricValue } from "./MetricValue";
import { Panel } from "./Panel";

interface Preset {
	value: number;
	title: string;
	caption: string;
}

const presets: Preset[] = [
	{ value: 0, title: "Off", caption: "Stop the fan" },
	{ value: 50, title: "Half", caption: "50% duty cycle" },
	{ value: 100, title: "Full", caption: "Maximum duty" },
];

interface PresetButtonProps {
	preset: Preset;
	selected: boolean;
	onSelect: (value: number) => void;
}

function PresetButton({ preset, selected, onSelect }: PresetButtonProps) {
	return (
		<button
			className={`preset ${selected ? "selected" : ""}`}
			type="button"
			aria-pressed={selected}
			onClick={() => onSelect(preset.value)}
		>
			<strong>{preset.title}</strong>
			<span>{preset.caption}</span>
		</button>
	);
}

export function ControlPanel({ control }: { control: DutyControlState }) {
	const { target, input, commandStatus, commandError, submitDuty, editInput } =
		control;
	return (
		<Panel
			id="control-title"
			title="Duty cycle"
			tag="PWM"
			className="control-card"
		>
			<div className="target-display">
				<div>
					<p className="eyebrow">Selected output</p>
					<MetricValue value={target} unit="%" />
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
				{[0, 25, 50, 75, 100].map((value) => (
					<span key={value}>{value}%</span>
				))}
			</div>

			<fieldset className="presets" aria-label="Duty cycle presets">
				{presets.map((preset) => (
					<PresetButton
						key={preset.value}
						preset={preset}
						selected={target === preset.value}
						onSelect={(value) => void submitDuty(value)}
					/>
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
							onChange={(event) => editInput(event.target.value)}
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
		</Panel>
	);
}
