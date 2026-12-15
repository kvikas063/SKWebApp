"use client";

import { useMemo, useState } from "react";
import { LineChart } from "@/components/ui/charts";
import { getMonthName } from "@/lib/utils";

type Slip = { netPaise: number; payRun: { year: number; month: number; status: string } };

export function YoYTrendChart({ slips }: { slips: Slip[] }) {
  const finalized = slips.filter((s) => s.payRun.status === "FINALIZED");
  const years = Array.from(new Set(finalized.map((s) => s.payRun.year))).sort((a, b) => b - a);
  const [year, setYear] = useState<number>(years[0] ?? new Date().getFullYear());

const data = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    return months.map((m) => {
      const slip = slips.filter((s) => s.payRun.status === "FINALIZED").find((s) => s.payRun.year === year && s.payRun.month === m);
      return { label: getMonthName(m).slice(0, 3), value: slip ? slip.netPaise / 100 : 0 };
    });
  }, [slips, year]);

  if (finalized.length === 0) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Salary Trend (Net Pay)</h3>
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-md border border-input bg-background px-2 py-1 text-xs">
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <LineChart data={data} height={180} color="#6366f1" />
      <p className="text-xs text-muted-foreground text-right">Values in ₹ (rupees)</p>
    </div>
  );
}