import Link from "next/link";
import { navLinkCls } from "@/lib/ui";

interface SiteHeaderProps {
	links?: { href: string; label: string }[];
}

export default function SiteHeader({ links = [] }: SiteHeaderProps) {
	return (
		<header className="border-b border-line">
			<div className="max-w-[1120px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
				<Link
					href="/"
					className="text-[17px] font-medium text-text no-underline hover:no-underline"
				>
					PCT Tracker
				</Link>
				{links.length > 0 && (
					<nav className="flex items-center gap-2">
						{links.map((l) => (
							<Link key={l.href} href={l.href} className={navLinkCls}>
								{l.label}
							</Link>
						))}
					</nav>
				)}
			</div>
		</header>
	);
}
