"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateCompany } from "@/lib/actions/company";
import { Pencil, Save, X, Check, Loader2, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

type Company = {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  pan: string | null;
  tan: string | null;
  pfNumber: string | null;
  esiNumber: string | null;
  statutoryConfig: {
    pfEmployeeRate: number;
    pfEmployerRate: number;
    pfWageCeilingPaise: number;
    esiWageThresholdPaise: number;
    esiEmployeeRate: number;
    esiEmployerRate: number;
  } | null;
};

function ReadOnlyField({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1 rounded-xl bg-slate-900/[0.025] px-3.5 py-2.5 dark:bg-white/[0.03]">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("text-sm font-medium text-foreground", mono && "font-mono")}>
        {value || <span className="font-normal text-muted-foreground">—</span>}
      </p>
    </div>
  );
}

const editInputClass =
  "bg-white/90 border-indigo-300/80 shadow-sm hover:border-indigo-400 focus-visible:border-indigo-500 focus-visible:ring-indigo-500/30 dark:bg-slate-950/75 dark:border-indigo-500/40 dark:hover:border-indigo-400/60";

export function SettingsForm({ company }: { company: Company }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleEdit() {
    setEditing(true);
    setSaved(false);
    setError(null);
  }

  function handleCancel() {
    setEditing(false);
    setSaved(false);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSaved(false);
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      await updateCompany({
        name: form.get("name") as string,
        address: (form.get("address") as string) || undefined,
        city: (form.get("city") as string) || undefined,
        state: (form.get("state") as string) || undefined,
        pincode: (form.get("pincode") as string) || undefined,
        pan: (form.get("pan") as string) || undefined,
        tan: (form.get("tan") as string) || undefined,
        pfNumber: (form.get("pfNumber") as string) || undefined,
        esiNumber: (form.get("esiNumber") as string) || undefined,
      });
      setSaved(true);
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card
          className={cn(
            "transition-all duration-200",
            editing && "border-indigo-400/80 ring-2 ring-indigo-500/25 shadow-lg shadow-indigo-500/10 dark:border-indigo-400/50"
          )}
        >
          <CardHeader
            className={cn(
              "flex flex-row items-center justify-between space-y-0 rounded-t-2xl transition-colors",
              editing && "border-b bg-indigo-500/[0.06] pb-4 dark:bg-indigo-500/[0.08]"
            )}
          >
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle>Company Details</CardTitle>
                {editing && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
                    Editing
                  </span>
                )}
              </div>
              {editing && (
                <p className="mt-1 text-xs text-muted-foreground">Update fields below and click Save Settings to apply changes</p>
              )}
            </div>
            {!editing ? (
              <Button
                type="button"
                onClick={handleEdit}
                className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700"
              >
                <Pencil className="h-4 w-4" />
                Edit Settings
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={loading}
                >
                  <X className="h-4 w-4" />
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {loading ? "Saving..." : "Save Settings"}
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className={cn("grid gap-4 md:grid-cols-2", editing && "pt-6")}>
            {editing ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-xs font-semibold text-foreground">Company Name</Label>
                  <Input id="name" name="name" defaultValue={company.name} required autoFocus className={editInputClass} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pan" className="text-xs font-semibold text-foreground">PAN</Label>
                  <Input id="pan" name="pan" defaultValue={company.pan || ""} className={cn(editInputClass, "font-mono")} />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="address" className="text-xs font-semibold text-foreground">Address</Label>
                  <Input id="address" name="address" defaultValue={company.address || ""} className={editInputClass} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city" className="text-xs font-semibold text-foreground">City</Label>
                  <Input id="city" name="city" defaultValue={company.city || ""} className={editInputClass} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="state" className="text-xs font-semibold text-foreground">State</Label>
                  <Input id="state" name="state" defaultValue={company.state || ""} className={editInputClass} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pincode" className="text-xs font-semibold text-foreground">Pincode</Label>
                  <Input id="pincode" name="pincode" defaultValue={company.pincode || ""} className={cn(editInputClass, "font-mono")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tan" className="text-xs font-semibold text-foreground">TAN</Label>
                  <Input id="tan" name="tan" defaultValue={company.tan || ""} className={cn(editInputClass, "font-mono")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pfNumber" className="text-xs font-semibold text-foreground">PF Registration</Label>
                  <Input id="pfNumber" name="pfNumber" defaultValue={company.pfNumber || ""} className={cn(editInputClass, "font-mono")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="esiNumber" className="text-xs font-semibold text-foreground">ESI Registration</Label>
                  <Input id="esiNumber" name="esiNumber" defaultValue={company.esiNumber || ""} className={cn(editInputClass, "font-mono")} />
                </div>
              </>
            ) : (
              <>
                <ReadOnlyField label="Company Name" value={company.name} />
                <ReadOnlyField label="PAN" value={company.pan} mono />
                <div className="md:col-span-2">
                  <ReadOnlyField label="Address" value={company.address} />
                </div>
                <ReadOnlyField label="City" value={company.city} />
                <ReadOnlyField label="State" value={company.state} />
                <ReadOnlyField label="Pincode" value={company.pincode} mono />
                <ReadOnlyField label="TAN" value={company.tan} mono />
                <ReadOnlyField label="PF Registration" value={company.pfNumber} mono />
                <ReadOnlyField label="ESI Registration" value={company.esiNumber} mono />
              </>
            )}
          </CardContent>
        </Card>

        {company.statutoryConfig && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                Statutory Rates
              </CardTitle>
              <p className="text-xs text-muted-foreground">These are configured per company policy and cannot be edited from the UI</p>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2 md:grid-cols-3">
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">PF Employee</p>
                <p className="text-lg font-semibold">{company.statutoryConfig.pfEmployeeRate}%</p>
              </div>
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">PF Employer</p>
                <p className="text-lg font-semibold">{company.statutoryConfig.pfEmployerRate}%</p>
              </div>
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">ESI Employee</p>
                <p className="text-lg font-semibold">{company.statutoryConfig.esiEmployeeRate}%</p>
              </div>
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">ESI Employer</p>
                <p className="text-lg font-semibold">{company.statutoryConfig.esiEmployerRate}%</p>
              </div>
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">ESI Threshold</p>
                <p className="text-lg font-semibold">₹{company.statutoryConfig.esiWageThresholdPaise / 100}</p>
              </div>
              <div className="glass-subtle rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">PF Ceiling</p>
                <p className="text-lg font-semibold">₹{company.statutoryConfig.pfWageCeilingPaise / 100}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {saved && !editing && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Check className="h-4 w-4" />
            Settings saved successfully
          </div>
        )}
      </form>
    </div>
  );
}
