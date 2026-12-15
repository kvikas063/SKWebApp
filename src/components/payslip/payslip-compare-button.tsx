"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GitCompare, Loader2, ChevronDown } from "lucide-react";
import { formatINR } from "@/lib/money";
import { getMonthName } from "@/lib/utils";

type Slip = { id: string; netPaise: number; grossPaise: number; totalDeductionsPaise: number; paidDays: number; lopDays: number; payRun: { year: number; month: number; status: string } };

export function PayslipCompareButton({ slips }: { slips: Slip[] }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState<string>("");
  const [b, setB] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [compared, setCompared] = useState<{ left: Slip; right: Slip } | null>(null);

  const finalized = slips.filter((s) => s.payRun.status === "FINALIZED");

  async function handleCompare() {
    if (!a || !b || a === b) return;
    setLoading(true);
    try {
      const left = finalized.find((s) => s.id === a);
      const right = finalized.find((s) => s.id === b);
      if (left && right) setCompared({ left, right });
    } finally {
      setLoading(false);
    }
  }

  function label(s: Slip) {
    return `${getMonthName(s.payRun.month)} ${s.payRun.year} — ${formatINR(s.netPaise)}`;
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 active:translate-y-0"
      >
        <GitCompare className="h-3.5 w-3.5" />
        Compare
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compare Payslips</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium mb-1 block">Month A</label>
                <div className="relative">
                  <select value={a} onChange={(e) => setA(e.target.value)} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                    <option value="">Select...</option>
                    {finalized.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Month B</label>
                <div className="relative">
                  <select value={b} onChange={(e) => setB(e.target.value)} className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm">
                    <option value="">Select...</option>
                    {finalized.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>
            <Button onClick={handleCompare} disabled={!a || !b || a === b || loading} className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitCompare className="h-3.5 w-3.5" />}
              Compare
            </Button>

            {compared && (
              <div className="rounded-lg border bg-card overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Metric</th>
                      <th className="px-3 py-2 text-right font-medium">{getMonthName(compared.left.payRun.month)} {compared.left.payRun.year}</th>
                      <th className="px-3 py-2 text-right font-medium">{getMonthName(compared.right.payRun.month)} {compared.right.payRun.year}</th>
                      <th className="px-3 py-2 text-right font-medium">Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: "Gross Earnings", l: compared.left.grossPaise, r: compared.right.grossPaise },
                      { label: "Total Deductions", l: compared.left.totalDeductionsPaise, r: compared.right.totalDeductionsPaise },
                      { label: "Net Pay", l: compared.left.netPaise, r: compared.right.netPaise },
                    ].map((row) => (
                      <tr key={row.label} className="border-t">
                        <td className="px-3 py-2 font-medium">{row.label}</td>
                        <td className="px-3 py-2 text-right">{formatINR(row.l)}</td>
                        <td className="px-3 py-2 text-right">{formatINR(row.r)}</td>
                        <td className={`px-3 py-2 text-right font-semibold ${row.r - row.l >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                          {row.r - row.l >= 0 ? "+" : ""}{formatINR(row.r - row.l)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t">
                      <td className="px-3 py-2 font-medium">Paid Days</td>
                      <td className="px-3 py-2 text-right">{compared.left.paidDays}</td>
                      <td className="px-3 py-2 text-right">{compared.right.paidDays}</td>
                      <td className="px-3 py-2 text-right">{compared.right.paidDays - compared.left.paidDays}</td>
                    </tr>
                    <tr className="border-t">
                      <td className="px-3 py-2 font-medium">LOP Days</td>
                      <td className="px-3 py-2 text-right">{compared.left.lopDays}</td>
                      <td className="px-3 py-2 text-right">{compared.right.lopDays}</td>
                      <td className="px-3 py-2 text-right">{compared.right.lopDays - compared.left.lopDays}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}