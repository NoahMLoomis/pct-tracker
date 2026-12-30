"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navLinkCls } from "@/lib/ui";

interface TrackerHeaderProps {
	slug: string;
	displayName: string;
	lighterpackUrl?: string | null;
}

export default function TrackerHeader({
	slug,
	displayName,
	lighterpackUrl,
}: TrackerHeaderProps) {
	const pathname = usePathname();
	const base = `/tracker/${slug}`;

	const tabs = [
		{ label: "Map", href: base },
		{ label: "Updates", href: `${base}/updates` },
	];

	return (
		<header className="border-b border-line">
			<div className="max-w-[1120px] mx-auto px-6 min-h-16 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
				<Link
					href={base}
					className="text-[17px] font-medium text-text no-underline hover:no-underline"
				>
					{displayName}&apos;s PCT Tracker
				</Link>

				<div className="flex items-center gap-4">
					<nav className="flex items-center gap-1">
						{tabs.map((t) => (
							<Link
								key={t.href}
								href={t.href}
								aria-current={pathname === t.href ? "page" : undefined}
								className={`${navLinkCls} px-3 aria-[current=page]:text-text aria-[current=page]:bg-chip`}
							>
								{t.label}
							</Link>
						))}
						{lighterpackUrl && (
							<a
								href={`https://lighterpack.com/r/${lighterpackUrl}`}
								target="_blank"
								rel="noopener noreferrer"
								className={`${navLinkCls} px-3`}
							>
								Gear
							</a>
						)}
					</nav>
					<a
						href="mailto:noah.loomis@me.com"
						className={`${navLinkCls} text-faint`}
					>
						Report a bug
					</a>
				</div>
			</div>
		</header>
	);
}
