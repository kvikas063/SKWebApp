"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Download, Loader2, CalendarRange, Eye, ChevronDown } from "lucide-react";
import { formatINR } from "@/lib/money";
import { getMonthName } from "@/lib/utils";
import { getMyPaySlipsInRange } from "@/lib/actions/payroll";

type Slip = Awaited<ReturnType<typeof getMyPaySlipsInRange>>[number];

export function CumulativeDownloadButton({ slips }: { slips: { payRun: { year: number; month: number } }[] }) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewSlips, setPreviewSlips] = useState<Slip[] | null>(null);

  const years = Array.from(new Set(slips.map((s) => s.payRun.year))).sort((a, b) => b - a);
  const [fromYear, setFromYear] = useState<number>(years[0] ?? new Date().getFullYear());
  const [fromMonth, setFromMonth] = useState<number>(1);
  const [toYear, setToYear] = useState<number>(years[0] ?? new Date().getFullYear());
  const [toMonth, setToMonth] = useState<number>(12);

  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  async function handlePreview() {
    setPreviewing(true);
    try {
      const data = await getMyPaySlipsInRange(fromYear, fromMonth, toYear, toMonth);
      setPreviewSlips(data);
    } finally {
      setPreviewing(false);
    }
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(
        `/api/payslips/cumulative/pdf?fromYear=${fromYear}&fromMonth=${fromMonth}&toYear=${toYear}&toMonth=${toMonth}`
      );
      if (!res.ok) throw new Error("Failed to generate PDF");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const cd = res.headers.get("Content-Disposition") ?? "";
      const m = cd.match(/filename="([^"]+)"/);
      a.download = m?.[1] ?? `cumulative-payslip.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to download");
    } finally {
      setDownloading(false);
    }
  }

  function reset() {
    setPreviewSlips(null);
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => { setOpen(true); reset(); }}
        className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 active:translate-y-0"
      >
        <CalendarRange className="h-3.5 w-3.5" />
        Download Range
      </Button>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
        <DialogContent className="max-w-lg max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>Cumulative Payslip — Date Range</DialogTitle>
            <p className="text-xs text-muted-foreground">Download a combined payslip PDF for a custom date range</p>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium mb-2">From</p>
                <div className="flex gap-4">
                  <div className="relative flex-1">
                    <select value={fromYear} onChange={(e) => { setFromYear(Number(e.target.value)); reset(); }} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                      {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                  <div className="relative flex-1">
                    <select value={fromMonth} onChange={(e) => { setFromMonth(Number(e.target.value)); reset(); }} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                      {months.map((m) => <option key={m} value={m}>{getMonthName(m)}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">To</p>
                <div className="flex gap-4">
                  <div className="relative flex-1">
                    <select value={toYear} onChange={(e) => { setToYear(Number(e.target.value)); reset(); }} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                      {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                  <div className="relative flex-1">
                    <select value={toMonth} onChange={(e) => { setToMonth(Number(e.target.value)); reset(); }} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                      {months.map((m) => <option key={m} value={m}>{getMonthName(m)}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
              </div>
            </div>

            {!previewSlips && (
              <Button onClick={handlePreview} disabled={previewing} className="w-full gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white">
                {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                {previewing ? "Loading preview..." : "Preview"}
              </Button>
            )}

            {previewSlips && (
              <div className="space-y-3">
                {previewSlips.length === 0 ? (
                  <div className="rounded-lg border bg-card p-6 text-center text-muted-foreground">
                    No finalized payslips in this range.
                  </div>
                ) : (
                  <>
                    <div className="rounded-lg border bg-card overflow-hidden overflow-y-auto max-h-[40vh]">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium">Month</th>
                            <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Paid Days</th>
                            <th className="px-3 py-2 text-right font-medium">Gross</th>
                            <th className="px-3 py-2 text-right font-medium">Deductions</th>
                            <th className="px-3 py-2 text-right font-medium">Net Pay</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewSlips.map((s) => (
                            <tr key={s.id} className="border-t">
                              <td className="px-3 py-2">{getMonthName(s.payRun.month)} {s.payRun.year}</td>
                              <td className="px-3 py-2 text-right">{s.paidDays}</td>
                              <td className="px-3 py-2 text-right">{formatINR(s.grossPaise)}</td>
                              <td className="px-3 py-2 text-right">{formatINR(s.totalDeductionsPaise)}</td>
                              <td className="px-3 py-2 text-right font-semibold">{formatINR(s.netPaise)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted/30 font-semibold">
                          <tr className="border-t">
                            <td className="px-3 py-2">Total ({previewSlips.length})</td>
                            <td className="px-3 py-2" />
                            <td className="px-3 py-2 text-right">{formatINR(previewSlips.reduce((s, p) => s + p.grossPaise, 0))}</td>
                            <td className="px-3 py-2 text-right">{formatINR(previewSlips.reduce((s, p) => s + p.totalDeductionsPaise, 0))}</td>
                            <td className="px-3 py-2 text-right">{formatINR(previewSlips.reduce((s, p) => s + p.netPaise, 0))}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            {previewSlips && previewSlips.length > 0 && (
              <Button onClick={handleDownload} disabled={downloading} className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white">
                {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {downloading ? "Generating..." : "Download PDF"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}