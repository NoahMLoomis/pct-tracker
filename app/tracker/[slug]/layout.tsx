import { firstOrNull, getPb, toUser } from "@/lib/pocketbase/server";
import TrackerHeader from "@/components/TrackerHeader";
import { notFound } from "next/navigation";

export default async function TrackerLayout({
	children,
	params,
}: {
	children: React.ReactNode;
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const pb = await getPb();

	const record = await firstOrNull(
		pb,
		"users",
		pb.filter("slug = {:slug}", { slug }),
	);

	if (!record) notFound();
	const user = toUser(record);

	return (
		<>
			<TrackerHeader
				slug={user.slug}
				displayName={user.display_name}
				lighterpackUrl={user.lighterpack_url}
			/>
			<main className="lg:max-w-5/6 max-w-[980px] mx-auto px-4">
				{children}
			</main>
		</>
	);
}
