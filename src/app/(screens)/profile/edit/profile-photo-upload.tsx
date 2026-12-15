"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Image from "next/image";
import { Loader2, Camera } from "lucide-react";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function ProfilePhotoUpload({
  name,
  currentPhoto,
  onUploaded,
}: {
  name: string;
  currentPhoto?: string | null;
  onUploaded?: (url: string) => void;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError("File size exceeds 2MB limit");
      alert("File size exceeds 2MB limit");
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Unsupported file type. Allowed: JPG, PNG");
      alert("Unsupported file type. Allowed: JPG, PNG");
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/photo", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Upload failed");
      }

      const data = await res.json();
      URL.revokeObjectURL(localUrl);
      // Keep the saved URL as the preview — it is the same URL the server
      // re-render will return, so the photo never disappears mid-flight.
      setPreview(data.profilePhoto);
      onUploaded?.(data.profilePhoto);
      alert("Profile photo updated successfully!");
      router.refresh();
    } catch (err) {
      URL.revokeObjectURL(localUrl);
      setPreview(null);
      const msg = err instanceof Error ? err.message : "Failed to upload";
      setError(msg);
      alert(`Failed to upload profile photo: ${msg}`);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <h3 className="text-sm font-semibold text-foreground">Profile update</h3>
      <div className="relative">
        <Avatar className="h-24 w-24 border-4 border-white shadow-xl ring-2 ring-white/20">
          {preview || currentPhoto ? (
<Image
               src={preview || currentPhoto || ""}
               alt="Profile"
               width={96}
               height={96}
               className="h-full w-full object-cover"
               unoptimized
             />
          ) : (
            <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-600 text-3xl font-bold text-white">
              {getInitials(name)}
            </AvatarFallback>
          )}
        </Avatar>
        <label
          className="absolute -bottom-1.5 -right-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30 transition-transform hover:scale-105"
          title="Upload profile photo"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          <input
            type="file"
            accept=".jpg,.jpeg,.image/jpeg,.png,image/png"
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        {uploading ? "Uploading..." : "Click the camera to upload a new photo"}
      </p>
      <p className="text-[10px] text-muted-foreground">
        File size limit: 2MB. Allowed formats: JPG, PNG.
      </p>
      {error && <p className="text-[10px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}