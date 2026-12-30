"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/lib/ui";

export default function LoginPage() {
	const router = useRouter();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);
		try {
			const res = await fetch("/api/auth/email/login", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email, password }),
			});
			const data = await res.json();
			if (!res.ok) {
				setError(data.error || "Login failed.");
			} else {
				router.push("/dashboard");
			}
		} catch {
			setError("Something went wrong. Please try again.");
		}
		setLoading(false);
	};

	return (
		<>
			<SiteHeader links={[{ href: "/faq", label: "FAQ" }]} />

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[420px] mx-auto">
					<h1 className="text-[28px] leading-tight font-medium mb-8 text-center">
						Sign in
					</h1>

					<div className="bg-card border border-line rounded-2xl p-6">
						<a href="/api/auth/strava" className={`${btnSecondary} w-full`}>
							Continue with Strava
						</a>

						<div className="flex items-center gap-3 my-6">
							<div className="flex-1 border-t border-line" />
							<span className="text-[13px] text-faint">
								or sign in with email
							</span>
							<div className="flex-1 border-t border-line" />
						</div>

						<form onSubmit={handleSubmit} className="grid gap-4">
							<label>
								<span className={labelCls}>Email</span>
								<input
									type="email"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									required
									autoComplete="email"
									className={inputCls}
								/>
							</label>
							<label>
								<span className={labelCls}>Password</span>
								<input
									type="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									required
									autoComplete="current-password"
									className={inputCls}
								/>
							</label>
							{error && <p className="text-sm text-danger">{error}</p>}
							<button
								type="submit"
								disabled={loading}
								className={`${btnPrimary} w-full mt-2`}
							>
								{loading ? "Signing in…" : "Sign in"}
							</button>
						</form>
						<div className="flex justify-between mt-6 text-[13px]">
							<Link href="/register" className="text-accent">
								Create account
							</Link>
							<Link href="/forgot-password" className="text-accent">
								Forgot password?
							</Link>
						</div>
					</div>
				</div>
			</main>
		</>
	);
}
