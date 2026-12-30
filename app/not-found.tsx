import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary } from "@/lib/ui";

export default function NotFound() {
	return (
		<>
			<SiteHeader />
			<main className="max-w-[1120px] mx-auto px-6 pt-24 pb-24">
				<p className="font-mono text-[13px] text-faint m-0">404</p>
				<h1 className="mt-3 text-[36px] leading-tight font-medium tracking-[-0.02em] m-0">
					Trail not found
				</h1>
				<p className="mt-4 text-muted text-[15px] leading-[26px] max-w-[440px]">
					Looks like this route went off trail. The page you&apos;re looking for
					doesn&apos;t exist, so check that the URL is correct.
				</p>
				<Link href="/" className={`${btnPrimary} mt-8`}>
					Back to home
				</Link>
			</main>
		</>
	);
}
