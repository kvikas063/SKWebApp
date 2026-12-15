import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { saveFile } from "@/lib/storage";
import type { DocumentType } from "@prisma/client";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "doc", "docx", "jpg", "jpeg", "png"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
]);

const ALLOWED_DOCUMENT_TYPES = new Set([
  "ID_PROOF",
  "PAN",
  "BANK",
  "OFFER_LETTER",
  "OTHER",
]);

// Documents that should expire (identity documents need renewal). Offer
// letters and permanent records are kept with no expiry.
const EXPIRING_TYPES = new Set(["ID_PROOF", "PAN"]);

function getExtension(fileName: string) {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

function parseExpiry(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "EMPLOYEE" || !session.user.employeeId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const type = (formData.get("type") as string) || "OTHER";
  const expiresAtRaw = (formData.get("expiresAt") as string) || null;

  if (!file) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: `File size exceeds 5MB limit. Selected: ${(file.size / (1024 * 1024)).toFixed(1)}MB` },
      { status: 400 }
    );
  }

  const ext = getExtension(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file type. Allowed: PDF, DOC, DOCX, JPG, PNG" },
      { status: 400 }
    );
  }

  if (!ALLOWED_DOCUMENT_TYPES.has(type)) {
    return NextResponse.json({ error: "Invalid document type" }, { status: 400 });
  }

  const docType = type as DocumentType;

  // Only certain document types are allowed to carry an expiry. If the caller
  // passes an expiry for a non-expiring type, ignore it rather than rejecting.
  const expiresAt = EXPIRING_TYPES.has(docType) ? parseExpiry(expiresAtRaw) : null;

  try {
    const stored = await saveFile(file, "documents");

    const doc = await prisma.employeeDocument.create({
      data: {
        employeeId: session.user.employeeId,
        type: docType,
        fileName: file.name,
        filePath: stored.url,
        mimeType: file.type || null,
        fileSize: file.size || null,
        expiresAt: expiresAt ?? undefined,
        uploadedBy: session.user.id,
      },
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[upload] failed to store document", {
      err,
      employeeId: session.user.employeeId,
      fileName: file.name,
      fileSize: file.size,
      nodeEnv: process.env.NODE_ENV,
      hasBlobToken: !!process.env.BLOB_READ_WRITE_TOKEN,
      hasStoreId: !!process.env.BLOB_STORE_ID,
    });
    return NextResponse.json(
      { error: `Failed to store document: ${message}` },
      { status: 500 }
    );
  }
}
