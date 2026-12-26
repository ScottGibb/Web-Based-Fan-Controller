import { useEffect, useRef, useState } from "react";

export type Connection = "connecting" | "online" | "offline";
type TelemetryReader = (signal: AbortSignal) => Promise<number>;

export interface Sample {
	value: number;
	time: number;
}

export interface TelemetryState {
	samples: Sample[];
	connection: Connection;
}

export const historySeconds = 60;
const currentSecond = () => Math.floor(Date.now() / 1000);

export function useTelemetryClock(): number {
	const [now, setNow] = useState(currentSecond);
	useEffect(() => {
		const timer = window.setInterval(() => setNow(currentSecond()), 1000);
		return () => window.clearInterval(timer);
	}, []);

	return now;
}

export function useTelemetry(
	readValue: TelemetryReader,
	now: number,
): TelemetryState {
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
