"use client";

import imageCompression from "browser-image-compression";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { SyncState, TrailUpdate, User } from "@/lib/types";
import {
	btnDanger,
	btnPrimary,
	btnSecondary,
	inputCls,
	labelCls,
} from "@/lib/ui";

const LocationPicker = dynamic(() => import("@/components/LocationPicker"), {
	ssr: false,
});

interface DashboardClientProps {
	user: User;
	syncState: SyncState | null;
	initialUpdates: TrailUpdate[];
}

export default function DashboardClient({
	user,
	syncState,
	initialUpdates,
}: DashboardClientProps) {
	const [direction, setDirection] = useState<"NOBO" | "SOBO">(
		user.direction || "NOBO",
	);
	const [hikeStartDate, setHikeStartDate] = useState(
		user.hike_start_date || new Date().toISOString().slice(0, 10),
	);
	const [hikeEndDate, setHikeEndDate] = useState(user.hike_end_date || "");
	const [lighterpackUrl, setLighterpackUrl] = useState(
		user.lighterpack_url || "",
	);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [syncResult, setSyncResult] = useState<string | null>(null);
	const [syncing, setSyncing] = useState(false);

	const [savedStartDate] = useState(user.hike_start_date || "");
	const [savedEndDate] = useState(user.hike_end_date || "");

	const [updates, setUpdates] = useState<TrailUpdate[]>(initialUpdates);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [addLocation, setAddLocation] = useState(false);
	const [lat, setLat] = useState<number | null>(null);
	const [lon, setLon] = useState<number | null>(null);
	const [updSaving, setUpdSaving] = useState(false);
	const [updError, setUpdError] = useState<string | null>(null);

	const [photoFile, setPhotoFile] = useState<File | null>(null);
	const [photoPreview, setPhotoPreview] = useState<string | null>(null);
	const [currentPhotoUrl, setCurrentPhotoUrl] = useState<string | null>(null);
	const photoInputRef = useRef<HTMLInputElement>(null);

	const [slug, setSlug] = useState(user.slug || "");

	const [confirmDelete, setConfirmDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	const handleSave = async () => {
		setSaveError(null);
		setSyncResult(null);
		if (hikeStartDate.length <= 0) {
			setSaveError("Hike start date is required.");
			return;
		}
		setSaving(true);
		try {
			const res = await fetch("/api/settings", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					direction,
					hike_start_date: hikeStartDate,
					hike_end_date: hikeEndDate || null,
					lighterpack_url: lighterpackUrl || null,
					slug: slug.trim() || undefined,
				}),
			});
			if (!res.ok) {
				const data = await res.json();
				setSaveError(data.error || "Save failed.");
				setSaving(false);
				return;
			}

			if (slug.trim() && slug.trim() !== user.slug) {
				window.location.reload();
				return;
			}

			const datesChanged =
				hikeStartDate !== savedStartDate ||
				(hikeEndDate || "") !== savedEndDate;
			if (datesChanged && user.strava_athlete_id != null) {
				setSyncResult("Syncing activities...");
				try {
					const syncRes = await fetch("/api/sync", { method: "POST" });
					const syncData = await syncRes.json();
					if (syncRes.ok) {
						setSyncResult(
							`Saved and synced. ${syncData.added} new activities added.`,
						);
					} else {
						setSyncResult(`Saved, but sync failed: ${syncData.error}`);
					}
				} catch {
					setSyncResult("Saved, but sync failed. Try again later.");
				}
			}
		} catch {
			setSaveError("Save failed. Please try again.");
		}
		setSaving(false);
	};

	const handleManualSync = async () => {
		setSyncing(true);
		setSyncResult(null);
		try {
			const syncRes = await fetch("/api/sync", { method: "POST" });
			const syncData = await syncRes.json();
			if (syncRes.ok) {
				setSyncResult(`Synced! ${syncData.added} new activities added.`);
			} else {
				setSyncResult(`Sync failed: ${syncData.error}`);
			}
		} catch {
			setSyncResult("Sync failed. Try again later.");
		}
		setSyncing(false);
	};

	const resetUpdateForm = () => {
		setEditingId(null);
		setTitle("");
		setBody("");
		setAddLocation(false);
		setLat(null);
		setLon(null);
		setUpdError(null);
		setPhotoFile(null);
		setPhotoPreview(null);
		setCurrentPhotoUrl(null);
	};

	const handleEditClick = (u: TrailUpdate) => {
		setEditingId(u.id);
		setTitle(u.title);
		setBody(u.body);
		if (u.lat != null && u.lon != null) {
			setAddLocation(true);
			setLat(u.lat);
			setLon(u.lon);
		} else {
			setAddLocation(false);
			setLat(null);
			setLon(null);
		}
		setUpdError(null);
		setPhotoFile(null);
		setPhotoPreview(u.photo_url ?? null);
		setCurrentPhotoUrl(u.photo_url ?? null);
	};

	const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setPhotoFile(file);
		setCurrentPhotoUrl(null);
		const reader = new FileReader();
		reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
		reader.readAsDataURL(file);
	};

	const handleUpdateSubmit = async () => {
		if (!title.trim() || !body.trim()) {
			setUpdError("Title and body are required.");
			return;
		}
		setUpdSaving(true);
		setUpdError(null);
		try {
			let photoUrl = currentPhotoUrl;

			if (photoFile) {
				const compressed = await imageCompression(photoFile, {
					maxSizeMB: 0.3,
					maxWidthOrHeight: 1920,
					useWebWorker: true,
				});
				const fd = new FormData();
				fd.append("file", compressed, "photo.jpg");
				const uploadRes = await fetch("/api/updates/upload", {
					method: "POST",
					body: fd,
				});
				const uploadData = await uploadRes.json();
				if (!uploadRes.ok) {
					setUpdError(uploadData.error || "Photo upload failed.");
					setUpdSaving(false);
					return;
				}
				photoUrl = uploadData.url;
			}

			const payload: Record<string, unknown> = {
				action: editingId ? "update" : "create",
				title: title.trim(),
				body: body.trim(),
				lat: addLocation ? lat : null,
				lon: addLocation ? lon : null,
				photo_url: photoUrl,
			};
			if (editingId) payload.id = editingId;

			const res = await fetch("/api/updates", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});

			if (!res.ok) {
				const data = await res.json();
				setUpdError(data.error || "Save failed.");
			} else {
				if (editingId) {
					setUpdates((prev) =>
						prev.map((u) =>
							u.id === editingId
								? {
										...u,
										title: title.trim(),
										body: body.trim(),
										lat: addLocation ? lat : null,
										lon: addLocation ? lon : null,
										photo_url: photoUrl,
									}
								: u,
						),
					);
				} else {
					const created = await res.json();
					setUpdates((prev) => [created, ...prev]);
				}
				resetUpdateForm();
			}
		} catch {
			setUpdError("Save failed. Please try again.");
		}
		setUpdSaving(false);
	};

	const handleDelete = async (id: string) => {
		if (!window.confirm("Delete this update?")) return;
		try {
			const res = await fetch("/api/updates", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "delete", id }),
			});
			if (res.ok) {
				setUpdates((prev) => prev.filter((u) => u.id !== id));
				if (editingId === id) resetUpdateForm();
			}
		} catch {}
	};

	const handleDeleteAccount = async () => {
		setDeleting(true);
		setDeleteError(null);
		try {
			const res = await fetch("/api/account", { method: "DELETE" });
			if (!res.ok) {
				const data = await res.json();
				setDeleteError(data.error || "Failed to delete account.");
				setDeleting(false);
				return;
			}
			window.location.href = "/";
		} catch {
			setDeleteError("Something went wrong. Please try again.");
			setDeleting(false);
		}
	};

	const dirBtnCls = (active: boolean) => (active ? btnPrimary : btnSecondary);

	return (
		<div className="grid gap-4 max-w-[640px]">
			<div className="bg-card border border-line rounded-2xl p-6">
				<p className="mt-2">
					<strong>{user.display_name}</strong>
				</p>
				{user.email && (
					<p className="text-faint text-[13px] mt-2">{user.email}</p>
				)}
				<p className="mt-3">
					Public tracker url:{" "}
					<a
						href={`/tracker/${user.slug}`}
						target="_blank"
						className="text-accent"
					>
						{process.env.NEXT_PUBLIC_BASE_URL}/tracker/{user.slug}
					</a>
				</p>
			</div>

			<div className="bg-card border border-line rounded-2xl p-6">
				<h2 className="text-base font-medium m-0">Settings</h2>
				<div className="grid gap-4 mt-4">
					<div>
						<span className={labelCls}>Direction *</span>
						<div className="flex gap-2 mt-2">
							<button
								type="button"
								onClick={() => setDirection("NOBO")}
								className={dirBtnCls(direction === "NOBO")}
							>
								NOBO
							</button>
							<button
								type="button"
								onClick={() => setDirection("SOBO")}
								className={dirBtnCls(direction === "SOBO")}
							>
								SOBO
							</button>
						</div>
					</div>
					<label>
						<span className={labelCls}>Hike start date *</span>
						<input
							type="date"
							value={hikeStartDate}
							required
							onChange={(e) => setHikeStartDate(e.target.value)}
							className={inputCls}
						/>
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Activities will be synced from this date until the end date (or 6
							months after if no end date is set).
						</p>
					</label>
					<label>
						<span className={labelCls}>Hike end date</span>
						<input
							type="date"
							value={hikeEndDate}
							onChange={(e) => setHikeEndDate(e.target.value)}
							className={inputCls}
						/>
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Optional. Leave blank to default to 6 months after the start date.
						</p>
					</label>
					<div>
						<label>
							<span className={labelCls}>Lighterpack code</span>
							<input
								type="text"
								value={lighterpackUrl}
								onChange={(e) => setLighterpackUrl(e.target.value)}
								placeholder="e52c1t"
								className={inputCls}
							/>
						</label>
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							To get your shareable link, open your list on lighterpack.com,
							hover over the <strong className="text-text">Share</strong> button
							in the top-right, and copy the code after the{" "}
							<code>&quot;id=&quot;</code>
							<br />
							Ex: <code>&quot;...div id=&quot;e52c1t&quot;</code>, e52c1t would
							be the code
						</p>
					</div>
					<div className="mt-1 grid gap-3">
						<label>
							<span className={labelCls}>URL slug</span>
							<input
								type="text"
								value={slug}
								onChange={(e) => {
									setSlug(e.target.value.toLowerCase());
								}}
								placeholder="your-slug"
								className={inputCls}
							/>
						</label>
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Your public tracker URL: {process.env.NEXT_PUBLIC_BASE_URL}
							/tracker/
							<strong className="text-text">{slug || "your-slug"}</strong>
						</p>
					</div>

					<button
						type="button"
						onClick={handleSave}
						disabled={saving || hikeStartDate.length <= 0 || syncing}
						className={`${btnPrimary} w-full`}
					>
						{saving ? "Saving…" : "Save settings"}
					</button>
					{saveError && <p className="text-sm text-danger">{saveError}</p>}
				</div>
			</div>

			<div className="bg-card border border-line rounded-2xl p-6">
				<h2 className="text-base font-medium m-0">Strava</h2>
				{user.strava_athlete_id != null ? (
					<div className="grid gap-4 mt-4">
						<p className="text-sm">
							<span className="inline-flex items-center gap-2 mr-3 text-text">
								<span className="size-2 rounded-full bg-accent" />
								Connected
							</span>
							Athlete ID: {user.strava_athlete_id}
						</p>
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Your Strava activities are synced automatically. You can also
							trigger a manual sync below.
						</p>
						<button
							type="button"
							onClick={handleManualSync}
							disabled={syncing || saving}
							className={`${btnSecondary} justify-self-start`}
						>
							{syncing ? "Syncing… this can take a few minutes" : "Sync now"}
						</button>
						{syncResult && <p className="text-sm">{syncResult}</p>}
						<p className={labelCls}>
							Last sync: {syncState?.last_sync_at || "Never"}
							{syncState?.status && syncState.status !== "idle"
								? ` (${syncState.status})`
								: ""}
						</p>
					</div>
				) : (
					<div className="grid gap-4 mt-4">
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Link your Strava account to automatically sync PCT activities and
							get accurate distance, elevation, and speed stats.
						</p>
						<a
							href="/api/auth/strava/link"
							className={`${btnSecondary} justify-self-start`}
						>
							Link Strava account
						</a>
					</div>
				)}
			</div>

			<div className="bg-card border border-line rounded-2xl p-6">
				<h2 className="text-base font-medium m-0">
					{editingId ? "Edit update" : "New trail update"}
				</h2>
				<div className="grid gap-4 mt-4">
					<label>
						<span className={labelCls}>Title *</span>
						<input
							type="text"
							value={title}
              maxLength={100}
							onChange={(e) => setTitle(e.target.value)}
							className={inputCls}
						/>
					</label>
					<label>
						<span className={labelCls}>
							Body *{" "}
							<span className={body.length > 500 ? "text-danger" : ""}>
								({body.length}/500)
							</span>
						</span>
						<textarea
							value={body}
							onChange={(e) => setBody(e.target.value)}
							rows={5}
							maxLength={500}
							className={`${inputCls} resize-y`}
						/>
					</label>
					<div>
						<label className="flex items-center gap-2 cursor-pointer">
							<input
								type="checkbox"
								checked={addLocation}
								onChange={(e) => {
									setAddLocation(e.target.checked);
									if (!e.target.checked) {
										setLat(null);
										setLon(null);
									}
								}}
								className="accent-accent"
							/>
							<span className={labelCls}>Add location</span>
						</label>
						{addLocation && (
							<>
								<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
									Click the map to drop a pin.
								</p>
								<LocationPicker
									lat={lat}
									lon={lon}
									onChange={(la, lo) => {
										setLat(la);
										setLon(lo);
									}}
								/>
							</>
						)}
					</div>
					<div>
						<input
							ref={photoInputRef}
							type="file"
							accept="image/*"
							className="hidden"
							onChange={handlePhotoChange}
						/>
						{photoPreview ? (
							<div className="mt-2 relative inline-block">
								<img
									src={photoPreview}
									alt="Selected for this update"
									className="max-h-48 rounded-lg border border-line object-cover"
								/>
								<button
									type="button"
									onClick={() => {
										setPhotoFile(null);
										setPhotoPreview(null);
										setCurrentPhotoUrl(null);
										if (photoInputRef.current) photoInputRef.current.value = "";
									}}
									className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md bg-[rgba(0,0,0,0.6)] text-white text-xs cursor-pointer"
								>
									Remove
								</button>
							</div>
						) : (
							<button
								type="button"
								onClick={() => photoInputRef.current?.click()}
								className={`${btnSecondary} mt-2 justify-self-start text-muted`}
							>
								Add photo
							</button>
						)}
					</div>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={handleUpdateSubmit}
							disabled={updSaving || !title.trim() || !body.trim()}
							className={`${btnPrimary} w-full`}
						>
							{updSaving
								? "Saving..."
								: editingId
									? "Save changes"
									: "Post update"}
						</button>
						{editingId && (
							<button
								type="button"
								onClick={resetUpdateForm}
								className={btnSecondary}
							>
								Cancel
							</button>
						)}
					</div>
					{updError && <p className="text-sm text-danger">{updError}</p>}
				</div>

				{updates.length > 0 && (
					<div className="mt-6 border-t border-line pt-6">
						<h3 className="text-[13px] font-normal text-muted m-0 mb-3">
							Your updates
						</h3>
						<div className="grid gap-2.5">
							{updates.map((u) => (
								<div
									key={u.id}
									className="px-3 py-2.5 rounded-[10px] bg-[rgba(255,255,255,0.03)] border border-line"
								>
									<div className="flex justify-between items-start gap-2">
										<div>
											<div className="font-medium">{u.title}</div>
											<div className="text-muted text-xs mt-0.5">
												{u.created_at.slice(0, 10)}
												{u.lat != null &&
													u.lon != null &&
													" \u00B7 Has location"}
											</div>
											<div className="text-faint text-[13px] mt-2">
												{u.body.length > 120
													? `${u.body.slice(0, 120)}...`
													: u.body}
											</div>
										</div>
										<div className="flex gap-1.5 shrink-0">
											<button
												type="button"
												onClick={() => handleEditClick(u)}
												className="px-2.5 py-1 rounded-lg border border-line bg-card text-text cursor-pointer text-[13px]"
											>
												Edit
											</button>
											<button
												type="button"
												onClick={() => handleDelete(u.id)}
												className="px-2.5 py-1 rounded-lg border border-line bg-card text-danger cursor-pointer text-[13px]"
											>
												Delete
											</button>
										</div>
									</div>
								</div>
							))}
						</div>
					</div>
				)}
			</div>

			<div className="bg-card border border-[rgba(229,72,77,0.3)] rounded-2xl p-6">
				<div className="font-medium mb-1.5 text-danger">Danger zone</div>
				{!confirmDelete ? (
					<div className="grid gap-4 mt-4">
						<p className="text-faint text-[13px] leading-5 mt-2 mb-0">
							Permanently delete your account, all trail updates, stats, and
							subscriber data. This cannot be undone.
						</p>
						<button
							type="button"
							onClick={() => setConfirmDelete(true)}
							className={`${btnDanger} justify-self-start`}
						>
							Delete account
						</button>
					</div>
				) : (
					<div className="grid gap-4 mt-4">
						<p className="text-sm leading-relaxed">
							Are you sure? This will permanently delete your account and all
							associated data.
						</p>
						<div className="flex gap-2">
							<button
								type="button"
								onClick={handleDeleteAccount}
								disabled={deleting}
								className={`${btnDanger}`}
							>
								{deleting ? "Deleting..." : "Yes, delete my account"}
							</button>
							<button
								type="button"
								onClick={() => {
									setConfirmDelete(false);
									setDeleteError(null);
								}}
								disabled={deleting}
								className={btnSecondary}
							>
								Cancel
							</button>
						</div>
						{deleteError && (
							<p className="text-sm text-danger">{deleteError}</p>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
