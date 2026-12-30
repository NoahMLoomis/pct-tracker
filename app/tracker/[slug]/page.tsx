"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import InsightsPanel from "@/components/InsightsPanel";
import StatsPanel from "@/components/StatsPanel";
import type { TrailStats, TrailUpdate } from "@/lib/types";

const MapView = dynamic(() => import("@/components/Map"), { ssr: false });

export default function TrackerPage() {
	const { slug } = useParams<{ slug: string }>();
	const [stats, setStats] = useState<TrailStats | null>(null);
	const [updates, setUpdates] = useState<TrailUpdate[]>([]);

	useEffect(() => {
		fetch(`/api/stats/${slug}`)
			.then((r) => r.json())
			.then((data) => setStats(data))
			.catch(() => {});

		fetch(`/api/updates/${slug}`)
			.then((r) => r.json())
			.then((data) => setUpdates(data))
			.catch(() => {});
	}, [slug]);

	return (
		<>
			<MapView slug={slug} updates={updates} />
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
				<StatsPanel stats={stats} />
				<InsightsPanel stats={stats} />
			</div>
		</>
	);
}
