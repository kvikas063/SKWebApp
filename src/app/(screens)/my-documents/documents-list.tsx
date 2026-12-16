"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { EmployeeDocument } from "@prisma/client";
import { FileText, Download, Trash2, Eye, CalendarClock } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { DocumentPreviewDialog } from "@/components/documents/document-preview-dialog";

/** Returns a human-friendly expiry label, or null when there is no expiry. */
function expiryLabel(expiresAt: Date | null): { text: string; urgent: boolean } | null {
  if (!expiresAt) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(expiresAt);
  target.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { text: `Expired ${Math.abs(diffDays)}d ago`, urgent: true };
  }
  if (diffDays === 0) return { text: "Expires today", urgent: true };
  if (diffDays <= 30) return { text: `Expires in ${diffDays}d`, urgent: true };
  return { text: `Expires ${formatDate(expiresAt)}`, urgent: false };
}

export function DocumentsList({
  documents,
  total,
  page,
  pageSize,
  totalPages,
}: {
  documents: EmployeeDocument[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function goTo(p: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (p === 1) next.delete("page");
    else next.set("page", String(p));
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<EmployeeDocument | null>(null);

  async function handleDownload(doc: EmployeeDocument) {
    setDownloadingId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}`);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Failed to download");
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDelete(doc: EmployeeDocument) {
    const confirmed = window.confirm(`Are you sure you want to delete "${doc.fileName}"?`);
    if (!confirmed) return;

    setDeletingId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Delete failed");
      }

      window.location.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  }

  function handlePreview(doc: EmployeeDocument) {
    setPreviewDoc(doc);
  }

  if (total === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="font-medium">No documents yet</p>
          <p className="text-sm text-muted-foreground">
            Documents shared by the company will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className="p-0">
          <div className="divide-y divide-border/70">
            {documents.map((doc) => (
              <div key={doc.id} className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/10 to-violet-500/10 text-indigo-600 dark:text-indigo-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium" title={doc.fileName}>
                      {doc.fileName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {doc.type.replace("_", " ")} · {formatDate(doc.uploadedAt)}
                      {doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(1)} KB` : ""}
                    </p>
                    {(() => {
                      const ex = expiryLabel(doc.expiresAt);
                      return ex ? (
                        <p className={`text-[11px] font-medium ${ex.urgent ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}>
                          <CalendarClock className="mr-1 inline h-3 w-3" />
                          {ex.text}
                        </p>
                      ) : null;
                    })()}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handlePreview(doc)}
                    title="Preview"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(doc)}
                    disabled={downloadingId === doc.id}
                  >
                    {downloadingId === doc.id ? (
                      "Downloading..."
                    ) : (
                      <>
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Download
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDelete(doc)}
                    disabled={deletingId === doc.id}
                  >
                    {deletingId === doc.id ? (
                      "Deleting..."
                    ) : (
                      <>
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Delete
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalCount={total}
          pageSize={pageSize}
          onPageChange={goTo}
        />
      </Card>

      {previewDoc && (
        <DocumentPreviewDialog
          open={!!previewDoc}
          onOpenChange={(open) => !open && setPreviewDoc(null)}
          documentId={previewDoc.id}
          fileName={previewDoc.fileName}
        />
      )}
    </>
  );
}
