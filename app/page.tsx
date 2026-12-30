import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import {
	TRAIL_AHEAD,
	TRAIL_DONE,
	TRAIL_END,
	TRAIL_HERE,
	TRAIL_START,
	TRAIL_VIEWBOX,
} from "@/lib/trail-outline";

const [, , vbW, vbH] = TRAIL_VIEWBOX.split(" ").map(Number);
const at = (p: { x: number; y: number }) => ({
	left: `${(p.x / vbW) * 100}%`,
	top: `${(p.y / vbH) * 100}%`,
});

function TrailMap() {
	return (
		<figure className="relative m-0 h-[420px] md:h-[min(640px,calc(100svh-244px))] md:min-h-[360px] aspect-[316/1000] mx-auto md:mx-0">
			<svg
				viewBox={TRAIL_VIEWBOX}
				className="absolute inset-0 size-full overflow-visible"
				aria-hidden="true"
			>
				<path
					d={TRAIL_AHEAD}
					fill="none"
					stroke="rgba(232,238,245,0.28)"
					strokeWidth="2"
					strokeDasharray="1 7"
					strokeLinecap="round"
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
				/>
				<path
					d={TRAIL_DONE}
					fill="none"
					stroke="var(--color-accent)"
					strokeWidth="2.5"
					strokeLinecap="round"
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>

			<span
				className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-4 ring-bg"
				style={at(TRAIL_HERE)}
			/>
			<Link
				href="/tracker/jane-doe"
				className="absolute -translate-y-1/2 whitespace-nowrap no-underline hover:no-underline pl-4 text-xs leading-4 text-text hover:text-accent transition-colors duration-150"
				style={at(TRAIL_HERE)}
			>
				Example hiker
				<span className="block font-mono text-muted tabular-nums">
					mile {TRAIL_HERE.mile.toLocaleString("en-US")}
				</span>
			</Link>

			<figcaption className="contents font-mono text-xs leading-4 text-muted tabular-nums">
				<span
					className="absolute -translate-x-full pr-3 text-right whitespace-nowrap"
					style={at(TRAIL_END)}
				>
					Canada border
					<span className="block">mile 2,650</span>
				</span>
				<span
					className="absolute -translate-x-full -translate-y-full pr-3 text-right whitespace-nowrap"
					style={at(TRAIL_START)}
				>
					Mexico border
					<span className="block">mile 0</span>
				</span>
			</figcaption>
		</figure>
	);
}

export default function LandingPage() {
	return (
		// One screen tall on desktop: header, hero, footer
		<div className="min-h-svh flex flex-col">
			<SiteHeader
				links={[
					{ href: "/faq", label: "FAQ" },
					{ href: "/support", label: "Contact" },
					{ href: "/login", label: "Log in" },
				]}
			/>

			<main className="flex-1 flex items-center">
				<section className="w-full max-w-[1120px] mx-auto px-6 py-16 md:py-12 grid md:grid-cols-[1fr_auto] items-center gap-16 md:gap-24">
					<div className="max-w-[560px]">
						<h1 className="text-[40px] md:text-[60px] leading-[1.05] font-medium tracking-[-0.03em] m-0">
				      Track and share your PCT hike with friends and family			
						</h1>
						<p className="text-lg md:text-xl leading-[30px] text-muted mt-6 mb-0">
              With optional strava syncing for automatic updates
						</p>
						<div className="flex flex-wrap items-center gap-3 mt-10">
							<Link
								href="/login"
								className="no-underline hover:no-underline h-12 px-5 inline-flex items-center rounded-[10px] bg-accent text-bg font-medium hover:bg-[#9aeea1] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
							>
								Get started
							</Link>
							<Link
								href="/tracker/jane-doe"
								className="no-underline hover:no-underline h-12 px-5 inline-flex items-center rounded-[10px] border border-line text-text hover:bg-chip active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
							>
								See an example
							</Link>
						</div>
					</div>

					<div className="md:pl-16">
						<TrailMap />
					</div>
				</section>
			</main>

			<SiteFooter />
		</div>
	);
}
