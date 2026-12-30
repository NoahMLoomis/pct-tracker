export default function SiteFooter() {
	return (
		<footer className="border-t border-line">
			<div className="max-w-[1120px] mx-auto px-6 py-8 flex justify-between text-xs text-muted">
				<span>PCT Tracker</span>
				<a
					href="https://github.com/NoahMLoomis/pct-tracker"
					target="_blank"
					rel="noopener noreferrer"
					className="text-muted hover:text-text no-underline hover:no-underline transition-colors duration-150"
				>
					GitHub
				</a>
			</div>
		</footer>
	);
}
