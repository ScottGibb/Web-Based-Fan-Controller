export function FanIcon({ spinning }: { spinning: boolean }) {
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
