import { useCallback, useEffect, useRef, useState } from "react";
import { readDutyCycle, writeDutyCycle } from "../api";

export interface DutyControlState {
	target: number;
	input: string;
	commandStatus: string;
	commandError: string;
	submitDuty: (value: number | string) => Promise<void>;
	editInput: (value: string) => void;
}

export function useDutyControl(): DutyControlState {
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

	const commandStatus = pending
		? "Sending command…"
		: readbackUnavailable
			? acknowledged === null
				? "Readback unavailable"
				: `Readback unavailable · last confirmed: ${acknowledged}%`
			: acknowledged === null
				? "Reading controller…"
				: `Last confirmed: ${acknowledged}%`;

	function editInput(value: string) {
		followReadback.current = false;
		generation.current += 1;
		setInput(value);
	}

	return { target, input, commandStatus, commandError, submitDuty, editInput };
}
