import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatCard } from "@/components/ui/stat-card";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByCode } from "@/lib/actions/employees";
import { requireAuth } from "@/lib/rbac";
import { formatINR } from "@/lib/money";
import { computePF, computeESI, computePT, computeTDS } from "@/lib/services/payroll-engine";
import { prisma } from "@/lib/prisma";
import { EmployeeTabs } from "./employee-tabs";
import { DeleteEmployeeButton } from "./delete-employee-button";
import {
  Building2,
  Wallet,
  IndianRupee,
  Briefcase,
  Users,
  Edit,
  ArrowLeft,
  Mail,
  CheckCircle2,
  XCircle,
} from "lucide-react";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ employeeCode: string }>;
}) {
  const user = await requireAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/dashboard");
  }
  const { employeeCode } = await params;
  const employee = await getEmployeeByCode(employeeCode);
  if (!employee) notFound();

  if (user.role === "MANAGER") {
    const me = await prisma.employee.findFirst({ where: { userId: user.id } });
    // Managers may view their own profile or any of their direct reports.
    if (!me || (employee.id !== me.id && employee.managerId !== me.id)) {
      notFound();
    }
  }

  const fullName = `${employee.firstName} ${employee.lastName}`;
  const gross = employee.salaryComponents
    .filter((c: { type: string; amountPaise: number }) => c.type === "EARNING")
    .reduce((s: number, c: { amountPaise: number }) => s + c.amountPaise, 0);
  const customDeductions = employee.salaryComponents
    .filter((c: { type: string; amountPaise: number }) => c.type === "DEDUCTION")
    .reduce((s: number, c: { amountPaise: number }) => s + c.amountPaise, 0);

  const company = await prisma.company.findFirst({
    include: { statutoryConfig: true },
  });
  const statutory = company?.statutoryConfig;
  const basicPaise = employee.salaryComponents.find((c: { type: string; name: string; amountPaise: number }) => c.type === "EARNING" && c.name.toLowerCase().includes("basic"))?.amountPaise ?? 0;
  const pf = statutory ? computePF(basicPaise, statutory, employee.employeeType) : { employee: 0, employer: 0 };
  const esi = statutory ? computeESI(gross, statutory) : { employee: 0, employer: 0 };
  const pt = statutory ? computePT(gross, statutory.ptSlabsJson) : 0;
  const annualGross = gross * 12;
  const tds = statutory ? computeTDS(annualGross, employee.taxRegime, statutory) : 0;

  const statutoryDeductions = pf.employee + esi.employee + pt + tds;
  const totalDeductions = customDeductions + statutoryDeductions;
  const net = gross - totalDeductions;

  return (
    <div className="space-y-6">
      <Link
        href="/org-chart/list?tab=employees"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Employees
      </Link>

      <PageHeader
        title={fullName}
        description={`Employee Code: ${employee.employeeCode}`}
        icon={Users}
        actions={
          user.role === "ADMIN" ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button asChild variant="default" size="default" className="min-w-[110px]">
                <Link href={`/employees/${employeeCode}/edit`}>
                  <Edit className="h-4 w-4" />
                  Edit
                </Link>
              </Button>
              <DeleteEmployeeButton employeeId={employee.id} employeeName={fullName} />
            </div>
          ) : null
        }
      />

      <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-white shadow-xl shadow-indigo-500/20">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.25),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(0,0,0,0.15),transparent_60%)]" />
        <CardContent className="relative flex flex-col items-start gap-5 px-6 py-6 sm:flex-row sm:items-center sm:gap-6 sm:px-8 sm:py-7">
          <Avatar className="h-20 w-20 shrink-0 border-4 border-white/30 shadow-xl ring-2 ring-white/20 sm:h-24 sm:w-24">
            {employee.profilePhoto ? (
              <Image
                src={employee.profilePhoto}
                alt={fullName}
                width={96}
                height={96}
                className="h-full w-full object-cover"
                unoptimized
              />
            ) : (
              <AvatarFallback className="bg-gradient-to-br from-white/20 to-white/5 text-2xl font-bold text-white backdrop-blur-sm sm:text-3xl">
                {getInitials(fullName)}
              </AvatarFallback>
            )}
          </Avatar>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{fullName}</h2>
              <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm">
                {employee.employeeCode}
              </span>
            </div>
            <p className="flex items-center gap-1.5 truncate text-sm text-white/85">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{employee.email}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm">
                {employee.employeeType.replace("_", " ")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                <Briefcase className="h-3 w-3" />
                {employee.designation ?? "—"}
              </span>
              {employee.department && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                  <Building2 className="h-3 w-3" />
                  {employee.department}
                </span>
              )}
              {employee.isActive ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-emerald-200/40 backdrop-blur-sm">
                  <CheckCircle2 className="h-3 w-3" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-400/30 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-rose-200/40 backdrop-blur-sm">
                  <XCircle className="h-3 w-3" />
                  Inactive
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Monthly Gross" value={formatINR(gross)} icon={<IndianRupee className="h-5 w-5" />} accent="from-indigo-500 to-violet-500" />
        <StatCard title="Total Deductions" value={formatINR(totalDeductions)} icon={<Wallet className="h-5 w-5" />} accent="from-rose-500 to-pink-500" />
        <StatCard title="Net Pay" value={formatINR(net)} icon={<Wallet className="h-5 w-5" />} accent="from-emerald-500 to-teal-500" />
      </div>

      <EmployeeTabs
        employee={employee}
        userRole={user.role}
        customDeductions={customDeductions}
        pf={pf}
        esi={esi}
        pt={pt}
        tds={tds}
      />
    </div>
  );
}