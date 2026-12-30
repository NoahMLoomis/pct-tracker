"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import { btnPrimary, inputCls, labelCls } from "@/lib/ui";

function ResetPasswordForm() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const token = searchParams.get("token");

	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [done, setDone] = useState(false);

	if (!token) {
		return (
			<p className="text-sm text-danger">
				Invalid reset link.{" "}
				<Link href="/forgot-password" className="text-accent">
					Request a new one.
				</Link>
			</p>
		);
	}

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		if (password !== confirm) {
			setError("Passwords do not match.");
			return;
		}

		setLoading(true);
		try {
			const res = await fetch("/api/auth/email/reset-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ token, newPassword: password }),
			});
			const data = await res.json();
			if (!res.ok) {
				setError(data.error || "Reset failed.");
			} else {
				setDone(true);
				setTimeout(() => router.push("/login"), 2000);
			}
		} catch {
			setError("Something went wrong. Please try again.");
		}
		setLoading(false);
	};

	if (done) {
		return (
			<p className="text-sm">Password updated. Redirecting to sign in...</p>
		);
	}

	return (
		<form onSubmit={handleSubmit} className="grid gap-3">
			<label>
				<span className={labelCls}>New password</span>
				<input
					type="password"
					value={password}
					onChange={(e) => setPassword(e.target.value)}
					required
					minLength={8}
					autoComplete="new-password"
					className={inputCls}
				/>
				<p className="text-faint text-[13px] mt-2">Minimum 8 characters.</p>
			</label>
			<label>
				<span className={labelCls}>Confirm new password</span>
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
				{loading ? "Updating..." : "Set new password"}
			</button>
		</form>
	);
}

export default function ResetPasswordPage() {
	return (
		<>
			<SiteHeader />

			<main className="max-w-[1120px] mx-auto px-6 pt-16 pb-24">
				<div className="max-w-[420px] mx-auto">
					<h1 className="text-[28px] leading-tight font-medium mb-8 text-center">
						Set new password
					</h1>
					<div className="bg-card border border-line rounded-2xl p-6">
						<Suspense
							fallback={<p className="text-muted text-sm">Loading...</p>}
						>
							<ResetPasswordForm />
						</Suspense>
					</div>
				</div>
			</main>
		</>
	);
}
