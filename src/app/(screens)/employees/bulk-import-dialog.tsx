"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Upload,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/lib/hooks/use-toast";
import { cn } from "@/lib/utils";

type PreviewRow = {
  rowNumber: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  designation: string;
  dateOfJoining: string;
  employeeType: string;
  taxRegime: string;
  errors: string[];
};

type PreviewResponse = {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: PreviewRow[];
};

type ImportResult = {
  createdCount: number;
  skippedCount: number;
  createdCodes: string[];
  failedImports?: Array<{ rowNumber: number; employeeCode: string; error: string }>;
};

export function BulkImportDialog() {
  const router = useRouter();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  function reset() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setDragging(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleSelectFile(selected: File | null) {
    if (!selected) return;
    setError(null);
    setResult(null);
    setPreview(null);

    if (!selected.name.trim().toLowerCase().endsWith(".xlsx")) {
      setError("Only Excel (.xlsx) files are supported. Please select a .xlsx file.");
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      setError("File size exceeds 5 MB limit.");
      return;
    }

    setFile(selected);
    setPreviewing(true);

    try {
      const formData = new FormData();
      formData.append("file", selected);
      formData.append("mode", "preview");

      const res = await fetch("/api/employees/bulk", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to parse Excel file");
      }
      setPreview(json as PreviewResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to read Excel file");
      setFile(null);
    } finally {
      setPreviewing(false);
    }
  }

  async function handleImport() {
    if (!file || !preview || preview.validCount === 0) return;
    setImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", "import");

      const res = await fetch("/api/employees/bulk", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Bulk import failed");
      }

      const imported = json as ImportResult;
      setResult(imported);
      toast.success(
        "Bulk import complete",
        `${imported.createdCount} employee${imported.createdCount === 1 ? "" : "s"} created.`
      );
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bulk import failed";
      setError(msg);
      toast.error("Import failed", msg);
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (importing) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          Bulk Import
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Bulk Import Employees</DialogTitle>
              <DialogDescription>
                Upload an Excel (.xlsx) workbook to create employee accounts and salary structures in bulk.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="glass-subtle flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-foreground">Need the Excel format?</p>
              <p className="text-muted-foreground">
                Required: <span className="font-mono">employeeCode, firstName, lastName, email, dateOfJoining</span> (YYYY-MM-DD). Default password: <span className="font-mono">employee123</span>.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <a href="/api/employees/bulk/template" download="employees-bulk-template.xlsx">
                <Download className="h-3.5 w-3.5" />
                Sample (.xlsx)
              </a>
            </Button>
          </div>

          {!result && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                void handleSelectFile(dropped);
              }}
              onClick={() => !previewing && !importing && inputRef.current?.click()}
              className={cn(
                "glass-subtle flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 py-7 text-center transition-all",
                dragging
                  ? "border-indigo-500 bg-indigo-500/10"
                  : "hover:border-indigo-400/70 hover:bg-white/60 dark:hover:bg-white/[0.06]"
              )}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  void handleSelectFile(picked);
                }}
              />
              {previewing ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
                  <p className="text-sm font-medium">Reading Excel workbook...</p>
                </>
              ) : file ? (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-foreground">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB · Click or drop to replace
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation();
                      reset();
                    }}
                    aria-label="Clear selected file"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 text-indigo-600 dark:text-indigo-400">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Drop your Excel (.xlsx) file here, or click to browse
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Supports .xlsx up to 5 MB (max 500 employees per upload)
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300/60 bg-rose-500/10 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-base font-bold text-foreground">
                  Imported {result.createdCount} employee{result.createdCount === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {result.skippedCount > 0
                    ? `${result.skippedCount} row${result.skippedCount === 1 ? "" : "s"} skipped due to validation or duplicate errors.`
                    : "All rows were validated and created with default salary components."}
                </p>
              </div>
            </div>
          )}

          {preview && !result && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="secondary">Total: {preview.totalRows}</Badge>
                <Badge variant="success">Valid: {preview.validCount}</Badge>
                {preview.errorCount > 0 && (
                  <Badge variant="destructive">Errors: {preview.errorCount}</Badge>
                )}
              </div>

              <div className="glass max-h-64 overflow-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-14">Row</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.map((r) => {
                      const hasErr = r.errors.length > 0;
                      return (
                        <TableRow key={r.rowNumber}>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {r.rowNumber}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-medium">
                            {r.employeeCode || "—"}
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {[r.firstName, r.lastName].filter(Boolean).join(" ") || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {r.email || "—"}
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            {r.dateOfJoining || "—"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {hasErr ? (
                              <span className="font-medium text-rose-600 dark:text-rose-400">
                                {r.errors.join("; ")}
                              </span>
                            ) : (
                              <Badge variant="success" className="text-[10px]">
                                Ready
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          {result ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={reset}>
                Import Another File
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setOpen(false)}
                className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white"
              >
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                disabled={importing}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleImport}
                disabled={!preview || preview.validCount === 0 || importing || previewing}
                className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm hover:from-indigo-700 hover:to-violet-700"
              >
                {importing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    {preview
                      ? `Import ${preview.validCount} Employee${preview.validCount === 1 ? "" : "s"}`
                      : "Import Employees"}
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
