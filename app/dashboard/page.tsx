import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import {
	firstOrNull,
	getPb,
	isoDate,
	nullable,
	toTrailUpdate,
	toUser,
} from "@/lib/pocketbase/server";
import { getSession } from "@/lib/session";
import { navLinkCls } from "@/lib/ui";
import DashboardClient from "./DashboardClient";

export const metadata = {
	title: "Dashboard - PCT Tracker",
};

export default async function DashboardPage() {
	const session = await getSession();
	if (!session) redirect("/login");

	const pb = await getPb();
	const userFilter = pb.filter("user_id = {:userId}", {
		userId: session.userId,
	});

	const userRecord = await pb
		.collection("users")
		.getOne(session.userId)
		.catch(() => null);

	if (!userRecord) redirect("/login");
	const user = toUser(userRecord);

	const syncRecord = await firstOrNull(pb, "sync_state", userFilter);
	const syncState = syncRecord
		? {
				user_id: syncRecord.user_id as string,
				status: syncRecord.status || "idle",
				last_sync_at: isoDate(syncRecord.last_sync_at),
				error_message: nullable(syncRecord.error_message as string),
			}
		: null;

	const updates = await pb.collection("trail_updates").getFullList({
		filter: userFilter,
		sort: "-created_at",
	});

	const normalizedUpdates = updates.map(toTrailUpdate);

	const formattedSyncState = syncState
		? {
				...syncState,
				last_sync_at: syncState.last_sync_at
					? new Date(syncState.last_sync_at)
							.toISOString()
							.replace("T", " ")
							.slice(0, 19) + " UTC"
					: null,
			}
		: null;

	return (
		<>
			<SiteHeader />
			<main className="max-w-[1120px] mx-auto px-6 pt-12 pb-24">
				<div className="flex items-center justify-between mb-8 max-w-[640px]">
					<h1 className="text-[28px] leading-tight font-medium m-0">
						Dashboard
					</h1>
					<a
						href="mailto:noah.loomis@me.com"
						className={`${navLinkCls} text-faint`}
					>
						Report a bug
					</a>
				</div>
				<DashboardClient
					user={user}
					syncState={formattedSyncState}
					initialUpdates={normalizedUpdates}
				/>
			</main>
		</>
	);
}
