"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import { cardCls } from "@/lib/ui";

function UnsubscribeContent() {
	const searchParams = useSearchParams();
	const token = searchParams.get("token");
	const [status, setStatus] = useState<"loading" | "done" | "error">("loading");

	useEffect(() => {
		if (!token) {
			setStatus("error");
			return;
		}
		fetch(`/api/subscribe?token=${encodeURIComponent(token)}`, {
			method: "DELETE",
		})
			.then((r) => setStatus(r.ok ? "done" : "error"))
			.catch(() => setStatus("error"));
	}, [token]);

	return (
		<div className={cardCls}>
			{status === "loading" && (
				<p className="text-muted text-sm">Unsubscribing...</p>
			)}
			{status === "done" && (
				<p className="text-sm">
					You've been unsubscribed and won't receive any more emails.
				</p>
			)}
			{status === "error" && (
				<p className="text-sm text-danger">
					Something went wrong. The link may have already been used.
				</p>
			)}
		</div>
	);
}

export default function UnsubscribePage() {
	return (
		<>
			<SiteHeader />
			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[420px] mx-auto">
					<h1 className="text-[28px] leading-tight font-medium mb-8 text-center">
						Unsubscribe
					</h1>
					<Suspense fallback={<p className="text-muted text-sm">Loading...</p>}>
						<UnsubscribeContent />
					</Suspense>
				</div>
			</main>
		</>
	);
}
