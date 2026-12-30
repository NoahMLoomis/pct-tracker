"use client";

import Link from "next/link";
import { useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary, inputCls, labelCls } from "@/lib/ui";

export default function ForgotPasswordPage() {
	const [email, setEmail] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);
		const res = await fetch("/api/auth/email/forgot-password", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email }),
		});
		if (!res.ok) {
			const data = await res.json();
			setError(data.error || "Something went wrong.");
		} else {
			setSubmitted(true);
		}
		setLoading(false);
	};

	return (
		<>
			<SiteHeader />

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[420px] mx-auto">
					<h1 className="text-[28px] leading-tight font-medium mb-8 text-center">
						Reset password
					</h1>

					<div className="bg-card border border-line rounded-2xl p-6">
						{submitted ? (
							<div>
								<p className="text-sm leading-relaxed">
									If an account exists for <strong>{email}</strong>, you'll
									receive a reset link shortly. Check your inbox (and spam
									folder).
								</p>
								<Link
									href="/login"
									className="inline-block mt-4 text-accent text-sm"
								>
									Back to sign in
								</Link>
							</div>
						) : (
							<form onSubmit={handleSubmit} className="grid gap-3">
								<p className="text-muted text-sm">
									Enter your email and we'll send you a link to reset your
									password.
								</p>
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
								{error && (
									<p className="text-sm text-danger">
										{error}{" "}
										{error.includes("Strava") && (
											<a href="/login" className="text-accent underline">
												Go to login
											</a>
										)}
									</p>
								)}
								<button
									type="submit"
									disabled={loading}
									className={`${btnPrimary} w-full`}
								>
									{loading ? "Sending..." : "Send reset link"}
								</button>
								<Link href="/login" className="text-accent text-xs">
									Back to sign in
								</Link>
							</form>
						)}
					</div>
				</div>
			</main>
		</>
	);
}
