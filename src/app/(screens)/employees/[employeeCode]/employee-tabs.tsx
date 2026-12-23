"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { Employee, EmployeeDocument, SalaryComponent, LeaveBalance } from "@prisma/client";
import {
  Download,
  FileText,
  Wallet,
  User,
  Landmark,
  Palmtree,
  Hash,
  Mail,
  Phone,
  Calendar,
  CalendarDays,
  IdCard,
  CreditCard,
  Eye,
  Trash2,
} from "lucide-react";
import { formatINR, paiseToRupees } from "@/lib/money";
import { DocumentPreviewDialog } from "@/components/documents/document-preview-dialog";

function InfoRow({
  icon: Icon,
  label,
  value,
  mono,
  breakAll,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  breakAll?: boolean;
}) {
  return (
    <div className="glass-subtle flex items-start gap-3 rounded-xl border p-3.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/10 to-violet-500/10 text-indigo-600 dark:text-indigo-400">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            "mt-0.5 text-sm font-medium",
            mono && "font-mono",
            breakAll ? "break-all" : "break-words"
          )}
        >
          {value || <span className="text-muted-foreground">—</span>}
        </p>
      </div>
    </div>
  );
}

function OverviewTab({
  employee,
  customDeductions,
  pf,
  esi,
  pt,
  tds,
}: {
  employee: Employee & {
    salaryComponents: SalaryComponent[];
    documents: EmployeeDocument[];
    leaveBalances: LeaveBalance[];
  };
  customDeductions: number;
  pf: { employee: number; employer: number };
  esi: { employee: number; employer: number };
  pt: number;
  tds: number;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Wallet className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Deductions Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-subtle space-y-1 rounded-xl border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">PF (Employee)</p>
              <p className="text-base font-semibold">{formatINR(pf.employee)}</p>
            </div>
            <div className="glass-subtle space-y-1 rounded-xl border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">ESI (Employee)</p>
              <p className="text-base font-semibold">{formatINR(esi.employee)}</p>
            </div>
            <div className="glass-subtle space-y-1 rounded-xl border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Professional Tax</p>
              <p className="text-base font-semibold">{formatINR(pt)}</p>
            </div>
            <div className="glass-subtle space-y-1 rounded-xl border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">TDS (Income Tax)</p>
              <p className="text-base font-semibold">{formatINR(tds)}</p>
            </div>
          </div>
          {customDeductions > 0 && (
            <div className="glass-subtle mt-3 space-y-1 rounded-xl border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">Other Deductions</p>
              <p className="text-base font-semibold">{formatINR(customDeductions)}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRow icon={Hash} label="Employee Code" value={employee.employeeCode} mono />
              <InfoRow icon={Mail} label="Email" value={employee.email} breakAll />
              <InfoRow icon={Phone} label="Phone" value={employee.phone} />
              <InfoRow icon={Calendar} label="Date of Joining" value={formatDate(employee.dateOfJoining)} />
              <InfoRow
                icon={CalendarDays}
                label="Date of Birth"
                value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : null}
              />
              <InfoRow
                icon={IdCard}
                label="Tax Regime"
                value={employee.taxRegime === "NEW" ? "New Regime" : "Old Regime"}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Landmark className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Bank Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRow icon={Landmark} label="Bank Name" value={employee.bankName} />
              <InfoRow icon={CreditCard} label="Account Number" value={employee.bankAccountNo} mono />
              <InfoRow icon={Hash} label="IFSC" value={employee.bankIfsc} mono />
              <InfoRow icon={IdCard} label="PAN" value={employee.pan} mono />
              <InfoRow icon={Hash} label="UAN (PF)" value={employee.uan} mono />
              <InfoRow icon={Hash} label="ESI Number" value={employee.esiNumber} mono />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Wallet className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Salary Components
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {employee.salaryComponents.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No salary components configured.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-6">Component</TableHead>
                  <TableHead className="px-6">Type</TableHead>
                  <TableHead className="px-6 text-right">Monthly (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employee.salaryComponents.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="px-6 font-medium">{c.name}</TableCell>
                    <TableCell className="px-6">
                      <Badge variant={c.type === "EARNING" ? "success" : "destructive"}>
                        {c.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 text-right font-medium tabular-nums">
                      ₹{paiseToRupees(c.amountPaise).toLocaleString("en-IN")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DocumentsTab({
  documents,
  userRole,
}: {
  documents: EmployeeDocument[];
  userRole: string;
}) {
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

   return (
     <>
       <Card>
         <CardContent className="p-0">
           {documents.length === 0 ? (
             <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
               <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                 <FileText className="h-6 w-6 text-muted-foreground" />
               </div>
               <p className="font-medium">No documents yet</p>
               <p className="text-sm text-muted-foreground">
                 Documents shared by the company will appear here.
               </p>
             </div>
           ) : (
             <div className="divide-y divide-border/70">
               {documents.map((doc) => (
                 <div key={doc.id} className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/10 to-violet-500/10 text-indigo-600 dark:text-indigo-400">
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
                       <p className="text-xs text-muted-foreground">
                         Uploaded on {formatDateTime(doc.uploadedAt)}
                       </p>
                     </div>
                   </div>
                   <div className="flex flex-wrap items-center gap-2 shrink-0">
                     <Button
                       size="sm"
                       variant="ghost"
                       onClick={() => setPreviewDoc(doc)}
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
                      {userRole === "ADMIN" && (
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
                      )}
                    </div>
                 </div>
               ))}
             </div>
           )}
         </CardContent>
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

function LeaveTab({
  leaveBalances,
}: {
  leaveBalances: LeaveBalance[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palmtree className="h-4 w-4" />
          Leave Balances ({new Date().getFullYear()})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-3">
          {leaveBalances.map((b) => {
            const available = b.entitled + b.carriedOver - b.used;
            const total = b.entitled + b.carriedOver;
            const pct = total > 0 ? Math.min(100, Math.round((b.used / total) * 100)) : 0;
            return (
              <div key={b.id} className="glass-subtle rounded-xl border p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{b.leaveType}</p>
                <p className="mt-1 text-2xl font-bold">{available}<span className="text-sm font-normal text-muted-foreground">d</span></p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {b.used} used of {total} days
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeTabs({
  employee,
  userRole,
  customDeductions,
  pf,
  esi,
  pt,
  tds,
}: {
  employee: Employee & {
    salaryComponents: SalaryComponent[];
    documents: EmployeeDocument[];
    leaveBalances: LeaveBalance[];
  };
  userRole: string;
  customDeductions: number;
  pf: { employee: number; employer: number };
  esi: { employee: number; employer: number };
  pt: number;
  tds: number;
}) {
  const [tab, setTab] = useState("overview");

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        {(userRole === "EMPLOYEE" || userRole === "ADMIN") && (
          <TabsTrigger value="documents">My Documents</TabsTrigger>
        )}
        <TabsTrigger value="leave">Leave Balances</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="mt-5">
        <OverviewTab
          employee={employee}
          customDeductions={customDeductions}
          pf={pf}
          esi={esi}
          pt={pt}
          tds={tds}
        />
      </TabsContent>
      <TabsContent value="documents" className="mt-5">
        <DocumentsTab documents={employee.documents} userRole={userRole} />
      </TabsContent>
      <TabsContent value="leave" className="mt-5">
        <LeaveTab leaveBalances={employee.leaveBalances} />
      </TabsContent>
    </Tabs>
  );
}
