"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary, inputCls, labelCls } from "@/lib/ui";

export default function RegisterPage() {
	const router = useRouter();
	const [displayName, setDisplayName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		if (password !== confirm) {
			setError("Passwords do not match.");
			return;
		}

		setLoading(true);
		try {
			const res = await fetch("/api/auth/email/register", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email, password, displayName }),
			});
			const data = await res.json();
			if (!res.ok) {
				setError(data.error || "Registration failed.");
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
			<SiteHeader />

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[420px] mx-auto">
					<h1 className="text-[28px] leading-tight font-medium mb-8 text-center">
						Create account
					</h1>

					<div className="bg-card border border-line rounded-2xl p-6">
						<form onSubmit={handleSubmit} className="grid gap-3">
							<label>
								<span className={labelCls}>Display name *</span>
								<input
									type="text"
									value={displayName}
									onChange={(e) => setDisplayName(e.target.value)}
									required
									placeholder="Jane Doe"
									autoComplete="name"
									className={inputCls}
								/>
								<p className="text-faint text-[13px] mt-2">
									Used on your public tracker page and to generate your URL.
								</p>
							</label>
							<label>
								<span className={labelCls}>Email *</span>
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
								<span className={labelCls}>Password *</span>
								<input
									type="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									required
									minLength={8}
									autoComplete="new-password"
									className={inputCls}
								/>
								<p className="text-faint text-[13px] mt-2">
									Minimum 8 characters.
								</p>
							</label>
							<label>
								<span className={labelCls}>Confirm password *</span>
								<input
									type="password"
									value={confirm}
									onChange={(e) => setConfirm(e.target.value)}
									required
									autoComplete="new-password"
									className={inputCls}
								/>
							</label>
							{error && <p className="text-sm text-danger">{error}</p>}
							<button
								type="submit"
								disabled={loading}
								className={`${btnPrimary} w-full`}
							>
								{loading ? "Creating account..." : "Create account"}
							</button>
						</form>
						<p className="text-xs text-muted mt-4">
							Already have an account?{" "}
							<Link href="/login" className="text-accent">
								Sign in
							</Link>
						</p>
					</div>
				</div>
			</main>
		</>
	);
}
