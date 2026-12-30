import Link from "next/link";
import type { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata = {
	title: "FAQ - PCT Tracker",
};

const faqs: { question: string; answer: ReactNode }[] = [
	{
		question: "How does it work?",
		answer:
			"Sign up with email/password or connect your Strava account, then set your hike start date. Your public tracker page shows the full PCT with your completed and remaining sections highlighted, along with stats and trail updates. If you have Strava linked, activities are synced automatically. If not, your map position is estimated from the location of your latest trail update.",
	},
	{
		question: "Do I need a Strava account?",
		answer:
			"No. You can sign up with just an email and password. Without Strava, your map position is set from the location you attach to your most recent trail update, and your distance stats are estimated from that position. Linking Strava gives you precise distance, elevation, and speed stats pulled from your actual activities.",
	},
	{
		question: "Can I attach a photo to a trail update?",
		answer: "Yes, you can upload one image per update",
	},
	{
		question: "Can followers get notified of new updates?",
		answer:
			'Yes. Anyone viewing your public tracker can enter their email on the "Updates" page to subscribe. They\'ll receive an email whenever you post a new trail update.',
	},
	{
		question:
			"How can I set up my Garmin/COROS watch to upload to Strava automatically?",
		answer: (
			<>
				For Garmin, follow{" "}
				<a
					href="https://support.strava.com/hc/en-us/articles/216918057-Garmin-and-Strava"
					target="_blank"
					rel="noopener noreferrer"
				>
					this guide
				</a>
				. For COROS,{" "}
				<a
					href="https://support.strava.com/hc/en-us/articles/360007816051-COROS-and-Strava"
					target="_blank"
					rel="noopener noreferrer"
				>
					this one
				</a>
				.
			</>
		),
	},
	{
		question: "What data is being stored?",
		answer:
			"For email accounts: your email address and a hashed password. For Strava accounts: your athlete ID, display name, and OAuth tokens used to sync activities. Trail updates (title, body, optional location and photo) are stored and shown publicly on your tracker.",
	},
	{
		question: "How often are my Strava activities synced?",
		answer:
			"Activities are synced automatically once per day. A sync also runs whenever you save your settings with a changed start or end date. You can also trigger a manual sync from the Strava section of your dashboard.",
	},
	{
		question: "Why aren't all my Strava activities showing up?",
		answer:
			"Activities are filtered to only include ones that start within 30 km of the PCT. Non-hiking activities or hikes far from the trail are excluded. Only activities within your configured date range (start date to end date, or 6 months if no end date) are included. Check your date settings on the dashboard if activities are missing.",
	},
	{
		question: "Can other people see my tracker?",
		answer:
			"Yes, your public tracker page is accessible to anyone with the link. It shows your map progress, stats, and trail updates. It does not expose your password, Strava tokens, or any private account information.",
	},
	{
		question: 'When I click on "Gear" it brings me to a broken page',
		answer: (
			<>
				You likely copied your lighterpack code wrong. To find your code, open
				your list on{" "}
				<a
					href="https://lighterpack.com"
					target="_blank"
					rel="noopener noreferrer"
				>
					lighterpack.com
				</a>
				, hover over Share at the top right, and copy the ID from the
				&quot;embed&quot; code. It should look something like this:
				&quot;e52c1r&quot;
			</>
		),
	},
	{
		question: "Is this free, and is it open source?",
		answer: (
			<>
				Yes, PCT Tracker is completely free to use. With no ads, because ads
				suck. It&apos;s also OSS, you can check out the source code on{" "}
				<a
					href="https://github.com/NoahMLoomis/pct-tracker"
					target="_blank"
					rel="noopener noreferrer"
				>
					Github
				</a>
				, if you see and issue or have a feature request, please do it there.
			</>
		),
	},
	{
		question: "Why create this?",
		answer: (
			<>
				I hiked the PCT in 2025 and wanted some way for people to follow me, not
				being instagram, or any other photo centric mode. I ended up creating a
				custom blog (
				<a
					href="https://noah-vs-the-sun.com"
					target="_blank"
					rel="noopener noreferrer"
				>
					noah-vs-the-sun.com
				</a>
				) that detailed my trip, and it worked ... well enough. Creating updates
				on trail was a bit of a pain, and when I got back I thought it would be
				nice for future years to have an easier solution than creating their own
				blog, but a bit more personal that using instagram. This project was
				heavily heavily inspired by the reddit user Fickle_Bed8196&apos;s{" "}
				<a
					href="https://dacat84.github.io/demo-tracker"
					target="_blank"
					rel="noopener noreferrer"
				>
					PCT tracker
				</a>
				, which was in turn inspired by Karel Sabbe&apos;s PCT tracker when he
				attempted an FKT. The goal of this project is to make is as easy as
				possible for PCT hikers to give as many or as little updates as they
				want, and for friends and family following the hikers to see a clear
				roadmap of the trek, where they are, and how far they have to go.
			</>
		),
	},
	{
		question: "Can I make a donation?",
		answer: (
			<>
				Please consider a donation to the{" "}
				<a
					href="https://www.pcta.org/donate/"
					target="_blank"
					rel="noopener noreferrer"
				>
					PCTA
				</a>{" "}
				instead. But if you have already made a donation, and feel very strongly
				about it, you can donate{" "}
				<a
					href="https://buymeacoffee.com/nloomis"
					target="_blank"
					rel="noopener noreferrer"
				>
					here
				</a>
				.
			</>
		),
	},
];

export default function FAQPage() {
	return (
		<>
			<SiteHeader
				links={[
					{ href: "/", label: "Home" },
					{ href: "/login", label: "Log in" },
				]}
			/>

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[720px]">
					<h1 className="text-[36px] leading-tight font-medium tracking-[-0.02em] m-0">
						Frequently asked questions
					</h1>
					<div className="mt-10 border-t border-line">
						{faqs.map((faq) => (
							<details
								key={faq.question}
								className="group border-b border-line"
							>
								<summary className="py-5 text-base cursor-pointer list-none flex items-center justify-between gap-4 rounded-md hover:text-accent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden after:content-['+'] after:font-mono after:text-lg after:text-faint after:shrink-0 group-open:after:content-['\2212']">
									{faq.question}
								</summary>
								<div className="pb-6 -mt-1 text-muted leading-[26px] text-[15px] max-w-[640px]">
									{faq.answer}
								</div>
							</details>
						))}
					</div>
				</div>
			</main>

			<SiteFooter />
		</>
	);
}
