"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { TrailUpdate } from "@/lib/types";
import { btnPrimary, cardCls, inputCls } from "@/lib/ui";

function fmtDate(ts: string) {
	try {
		return new Date(ts).toLocaleDateString(undefined, {
			year: "numeric",
			month: "long",
			day: "numeric",
		});
	} catch {
		return "\u2014";
	}
}

function SubscribeForm({ slug }: { slug: string }) {
	const [email, setEmail] = useState("");
	const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
		"idle",
	);
	const [error, setError] = useState<string | null>(null);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setStatus("loading");
		setError(null);
		try {
			const res = await fetch("/api/subscribe", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ slug, email }),
			});
			const data = await res.json();
			if (!res.ok) {
				setError(data.error || "Failed to subscribe.");
				setStatus("error");
			} else {
				setStatus("done");
			}
		} catch {
			setError("Something went wrong. Please try again.");
			setStatus("error");
		}
	};

	if (status === "done") {
		return (
			<div className={cardCls}>
				<p className="text-sm m-0">
					You&apos;re subscribed. You&apos;ll get an email when new updates are
					posted.
				</p>
			</div>
		);
	}

	return (
		<div className={cardCls}>
			<h2 className="text-base font-medium m-0">Get email updates</h2>
			<p className="text-muted text-[13px] leading-5 mt-2 mb-4">
				Enter your email to be notified when new trail updates are posted.
			</p>
			<form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
				<input
					type="email"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					required
					placeholder="you@example.com"
					aria-label="Email"
					className={`${inputCls} mt-0 flex-1 min-w-[160px] text-sm`}
				/>
				<button
					type="submit"
					disabled={status === "loading"}
					className={`${btnPrimary} shrink-0`}
				>
					{status === "loading" ? "Subscribing…" : "Subscribe"}
				</button>
			</form>
			{error && <p className="text-[13px] text-danger mt-2 mb-0">{error}</p>}
		</div>
	);
}

export default function UpdatesPage() {
	const { slug } = useParams<{ slug: string }>();
	const [updates, setUpdates] = useState<TrailUpdate[] | null>(null);

	useEffect(() => {
		fetch(`/api/updates/${slug}`)
			.then((r) => r.json())
			.then((data) => {
				setUpdates(data);
				requestAnimationFrame(() => {
					const hash = window.location.hash.slice(1);
					if (hash) {
						document
							.getElementById(hash)
							?.scrollIntoView({ behavior: "smooth", block: "start" });
					}
				});
			})
			.catch(() => setUpdates([]));
	}, [slug]);

	const title = (
		<h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em] m-0">
			Trail updates
		</h1>
	);

	return (
		<div className="grid lg:grid-cols-[1fr_340px] gap-x-16 gap-y-8 items-start pt-4">
			<div className="min-w-0">
				{title}
				{updates === null ? (
					<p className="text-muted mt-8">Loading…</p>
				) : updates.length === 0 ? (
					<p className="text-muted mt-8">No trail updates yet</p>
				) : (
					<ol className="list-none m-0 p-0 mt-8 border-t border-line">
						{updates.map((u) => (
							<li
								key={u.id}
								id={u.id}
								className="py-8 border-b border-line min-w-0 scroll-mt-6"
							>
								<time
									dateTime={u.created_at}
									className="font-mono text-[13px] text-faint"
								>
									{fmtDate(u.created_at)}
								</time>
								<h2 className="text-xl font-medium leading-tight mt-2 mb-0">
									{u.title}
								</h2>
								<p className="text-muted text-[15px] leading-[26px] mt-3 mb-0 whitespace-pre-wrap break-words max-w-[640px]">
									{u.body}
								</p>
								{u.photo_url && (
									<div className="relative mt-6 w-full max-w-[640px] aspect-[4/3]">
										<Image
											src={u.photo_url}
											alt={u.title}
											fill
											sizes="(max-width: 700px) 100vw, 640px"
											className="rounded-xl border border-line object-cover"
										/>
									</div>
								)}
							</li>
						))}
					</ol>
				)}
			</div>
			<div className="lg:sticky lg:top-6 order-first lg:order-last">
				<SubscribeForm slug={slug} />
			</div>
		</div>
	);
}
