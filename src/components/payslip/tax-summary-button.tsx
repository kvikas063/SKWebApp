"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, Loader2, ChevronDown } from "lucide-react";
import { formatINR } from "@/lib/money";
import { getMonthName } from "@/lib/utils";
import { getMyTaxSummary } from "@/lib/actions/payroll";

type TaxSummary = Awaited<ReturnType<typeof getMyTaxSummary>>;

export function TaxSummaryButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<TaxSummary>(null);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  async function load() {
    setLoading(true);
    try {
      const data = await getMyTaxSummary(year);
      setSummary(data);
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    setOpen(true);
    load();
  }

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <>
      <Button
        size="sm"
        onClick={handleOpen}
        className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 active:translate-y-0"
      >
        <FileText className="h-3.5 w-3.5" />
        Tax Summary
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tax Summary — Form 16 like</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Financial Year</label>
              <div className="relative">
                <select
                  value={year}
                  onChange={(e) => { setYear(Number(e.target.value)); }}
                  className="glass-input appearance-none rounded-xl border px-3 py-2 pr-10 text-sm"
                >
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <Button size="sm" variant="outline" onClick={load} disabled={loading}>
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Refresh"}
              </Button>
            </div>

            {loading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {!loading && summary && (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="glass-subtle rounded-xl border p-3">
                    <p className="text-xs text-muted-foreground">YTD Gross Earnings</p>
                    <p className="text-lg font-bold text-emerald-600">{formatINR(summary.totals.grossPaise)}</p>
                  </div>
                  <div className="glass-subtle rounded-xl border p-3">
                    <p className="text-xs text-muted-foreground">YTD Deductions</p>
                    <p className="text-lg font-bold text-rose-600">{formatINR(summary.totals.deductionsPaise)}</p>
                  </div>
                  <div className="glass-subtle rounded-xl border p-3">
                    <p className="text-xs text-muted-foreground">YTD Net Pay</p>
                    <p className="text-lg font-bold text-indigo-600">{formatINR(summary.totals.netPaise)}</p>
                  </div>
                </div>

                <div className="glass-subtle rounded-xl border p-4 space-y-2">
                  <h3 className="font-semibold text-sm">Statutory Contributions (YTD)</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">PF (Employee)</span><span className="font-medium">{formatINR(summary.totals.pfEmployeePaise)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">ESI (Employee)</span><span className="font-medium">{formatINR(summary.totals.esiEmployeePaise)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Professional Tax</span><span className="font-medium">{formatINR(summary.totals.ptPaise)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">TDS (Income Tax)</span><span className="font-medium">{formatINR(summary.totals.tdsPaise)}</span></div>
                  </div>
                </div>

                {summary.months.length > 0 && (
                  <div className="glass rounded-xl border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">Month</th>
                          <th className="px-3 py-2 text-right font-medium">Gross</th>
                          <th className="px-3 py-2 text-right font-medium">Deductions</th>
                          <th className="px-3 py-2 text-right font-medium">Net</th>
                          <th className="px-3 py-2 text-right font-medium">TDS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.months.map((m) => (
                          <tr key={m.month} className="border-t">
                            <td className="px-3 py-2">{getMonthName(m.month)}</td>
                            <td className="px-3 py-2 text-right">{formatINR(m.grossPaise)}</td>
                            <td className="px-3 py-2 text-right">{formatINR(m.deductionsPaise)}</td>
                            <td className="px-3 py-2 text-right">{formatINR(m.netPaise)}</td>
                            <td className="px-3 py-2 text-right">{formatINR(m.tdsPaise)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted/30 font-semibold">
                        <tr className="border-t">
                          <td className="px-3 py-2">Total ({summary.months.length} months)</td>
                          <td className="px-3 py-2 text-right">{formatINR(summary.totals.grossPaise)}</td>
                          <td className="px-3 py-2 text-right">{formatINR(summary.totals.deductionsPaise)}</td>
                          <td className="px-3 py-2 text-right">{formatINR(summary.totals.netPaise)}</td>
                          <td className="px-3 py-2 text-right">{formatINR(summary.totals.tdsPaise)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {summary.months.length === 0 && (
                  <div className="glass-subtle rounded-xl border p-8 text-center text-muted-foreground">
                    No finalized payslips for {year}.
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}