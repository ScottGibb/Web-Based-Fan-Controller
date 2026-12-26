import type { ReactNode } from "react";

interface PanelProps {
	id: string;
	title: string;
	tag: string;
	className: string;
	children: ReactNode;
}

export function Panel({ id, title, tag, className, children }: PanelProps) {
	return (
		<section className={`card ${className}`} aria-labelledby={id}>
			<div className="card-header">
				<h2 id={id}>{title}</h2>
				<span className="tag">{tag}</span>
			</div>
			{children}
		</section>
	);
}
