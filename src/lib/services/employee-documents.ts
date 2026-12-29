import { prisma } from "@/lib/prisma";
import type { DocumentType, EmployeeDocument } from "@prisma/client";

/**
 * Legacy columns present on `EmployeeDocument` before `expiresAt` and
 * `uploadedBy` were added in schema commit `eabdacfb`. Selecting only these when
 * Postgres returns `P2022` (missing column) prevents production deployments
 * from crashing while the production database catches up via `prisma db push`.
 */
export const LEGACY_DOCUMENT_SELECT = {
  id: true,
  employeeId: true,
  type: true,
  fileName: true,
  filePath: true,
  mimeType: true,
  fileSize: true,
  uploadedAt: true,
} as const;

type LegacyEmployeeDocument = Omit<EmployeeDocument, "expiresAt" | "uploadedBy">;

function toEmployeeDocument(doc: LegacyEmployeeDocument): EmployeeDocument {
  return {
    ...doc,
    expiresAt: null,
    uploadedBy: null,
  };
}

/** Detects Prisma `P2022` / Postgres `ColumnNotFound` (`42703`) errors. */
export function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; message?: unknown; meta?: unknown };
  if (record.code === "P2022" || record.code === "42703") return true;
  const msg = typeof record.message === "string" ? record.message : "";
  return msg.includes("does not exist in the current database") || msg.includes("ColumnNotFound");
}

/** Queries a slice of `EmployeeDocument` rows with automatic legacy-column fallback. */
export async function findEmployeeDocumentsSlice(
  employeeId: string,
  paging: { take?: number; skip?: number } = {}
): Promise<EmployeeDocument[]> {
  try {
    return await prisma.employeeDocument.findMany({
      where: { employeeId },
      orderBy: { uploadedAt: "desc" },
      ...(paging.take !== undefined ? { take: paging.take } : {}),
      ...(paging.skip !== undefined ? { skip: paging.skip } : {}),
    });
  } catch (err) {
    if (!isMissingColumnError(err)) throw err;
    const rows = await prisma.employeeDocument.findMany({
      where: { employeeId },
      select: LEGACY_DOCUMENT_SELECT,
      orderBy: { uploadedAt: "desc" },
      ...(paging.take !== undefined ? { take: paging.take } : {}),
      ...(paging.skip !== undefined ? { skip: paging.skip } : {}),
    });
    return rows.map(toEmployeeDocument);
  }
}

/** Creates an `EmployeeDocument`, falling back to legacy columns if `expiresAt`/`uploadedBy` are absent. */
export async function createEmployeeDocument(data: {
  employeeId: string;
  type: DocumentType;
  fileName: string;
  filePath: string;
  mimeType: string | null;
  fileSize: number | null;
  expiresAt?: Date | null;
  uploadedBy?: string | null;
}): Promise<EmployeeDocument> {
  try {
    return await prisma.employeeDocument.create({
      data: {
        employeeId: data.employeeId,
        type: data.type,
        fileName: data.fileName,
        filePath: data.filePath,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
        expiresAt: data.expiresAt ?? undefined,
        uploadedBy: data.uploadedBy ?? undefined,
      },
    });
  } catch (err) {
    if (!isMissingColumnError(err)) throw err;
    const created = await prisma.employeeDocument.create({
      data: {
        employeeId: data.employeeId,
        type: data.type,
        fileName: data.fileName,
        filePath: data.filePath,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
      },
      select: LEGACY_DOCUMENT_SELECT,
    });
    return toEmployeeDocument(created);
  }
}
