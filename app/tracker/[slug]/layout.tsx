import { notFound } from "next/navigation";
import TrackerHeader from "@/components/TrackerHeader";
import { firstOrNull, getPb, toUser } from "@/lib/pocketbase/server";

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
			<main className="max-w-[1120px] mx-auto px-6 pt-6 pb-16">{children}</main>
		</>
	);
}
