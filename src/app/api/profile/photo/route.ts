import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { saveFile, resolvePhotoUrl } from "@/lib/storage";
import { revalidatePath } from "next/cache";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);

function getExtension(fileName: string) {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !session.user.employeeId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: `File size exceeds 2MB limit. Selected: ${(file.size / (1024 * 1024)).toFixed(1)}MB` },
      { status: 400 }
    );
  }

  const ext = getExtension(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file type. Allowed: JPG, PNG" },
      { status: 400 }
    );
  }

  try {
    const stored = await saveFile(file, "profile-photos");
    const photoUrl = stored.url;

    await prisma.employee.update({
      where: { id: session.user.employeeId },
      data: { profilePhoto: photoUrl },
    });

    revalidatePath("/profile");
    revalidatePath("/profile/edit");
    revalidatePath("/dashboard");

    // Return a URL the browser can actually load (blob URL in prod, the
    // profile photo API route in dev/self-hosted).
    return NextResponse.json({ profilePhoto: resolvePhotoUrl(photoUrl, session.user.employeeId) }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[profile-photo] failed to store", {
      err,
      employeeId: session.user.employeeId,
      fileName: file.name,
      fileSize: file.size,
    });
    return NextResponse.json(
      { error: `Failed to store photo: ${message}` },
      { status: 500 }
    );
  }
}