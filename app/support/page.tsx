import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary, btnSecondary, cardCls } from "@/lib/ui";

export const metadata = {
	title: "Support - PCT Tracker",
};

export default function SupportPage() {
	return (
		<>
			<SiteHeader
				links={[
					{ href: "/", label: "Home" },
					{ href: "/faq", label: "FAQ" },
					{ href: "/api/auth/strava", label: "Log in" },
				]}
			/>

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[720px]">
					<h1 className="text-[36px] leading-tight font-medium tracking-[-0.02em] m-0">
						Support
					</h1>
					<p className="text-muted text-[15px] leading-[26px] mt-4 mb-10">
						Before opening an issue, check the{" "}
						<Link href="/faq" className="text-accent">
							FAQ
						</Link>
						. Your question may already be answered there.
					</p>

					<div className="grid sm:grid-cols-2 gap-4">
						<div className={cardCls}>
							<h2 className="text-lg font-medium m-0">Report an issue</h2>
							<p className="text-muted text-[15px] leading-[24px] mt-2 mb-6">
								Found a bug or something not working as expected?
							</p>
							<a
								href="https://github.com/NoahMLoomis/pct-tracker/issues"
								target="_blank"
								rel="noopener noreferrer"
								className={btnPrimary}
							>
								Open an issue on GitHub
							</a>
						</div>
						<div className={cardCls}>
							<h2 className="text-lg font-medium m-0">Request a feature</h2>
							<p className="text-muted text-[15px] leading-[24px] mt-2 mb-6">
								Have an idea for something that would make PCT Tracker better?
							</p>
							<a
								href="https://github.com/NoahMLoomis/pct-tracker/issues/"
								target="_blank"
								rel="noopener noreferrer"
								className={btnSecondary}
							>
								Request a feature
							</a>
						</div>
					</div>
				</div>
			</main>

			<SiteFooter />
		</>
	);
}
