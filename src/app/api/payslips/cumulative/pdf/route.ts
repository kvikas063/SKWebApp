import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { generateCumulativePayslipPdf } from "@/lib/services/payslip-pdf";
import { getMyPaySlipsInRange } from "@/lib/actions/payroll";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !session.user.employeeId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = req.nextUrl.searchParams;
  const fromYear = Number(params.get("fromYear"));
  const fromMonth = Number(params.get("fromMonth"));
  const toYear = Number(params.get("toYear"));
  const toMonth = Number(params.get("toMonth"));

  if (
    !Number.isFinite(fromYear) || !Number.isFinite(fromMonth) ||
    !Number.isFinite(toYear) || !Number.isFinite(toMonth)
  ) {
    return NextResponse.json({ error: "Missing date range" }, { status: 400 });
  }

  const slips = await getMyPaySlipsInRange(fromYear, fromMonth, toYear, toMonth);

  if (slips.length === 0) {
    return NextResponse.json({ error: "No payslips in range" }, { status: 404 });
  }

  // Need full slip data with employee + payRun (with company)
  const fullSlips = await prisma.paySlip.findMany({
    where: { id: { in: slips.map((s) => s.id) } },
    include: {
      employee: true,
      payRun: { include: { company: true } },
    },
    orderBy: [{ payRun: { year: "asc" } }, { payRun: { month: "asc" } }],
  });

  if (!fullSlips[0]?.payRun?.company) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  const company = fullSlips[0].payRun.company;
  const employee = fullSlips[0].employee;

  try {
    const buffer = await generateCumulativePayslipPdf(
      fullSlips.map((s) => ({
        id: s.id,
        grossPaise: s.grossPaise,
        netPaise: s.netPaise,
        totalDeductionsPaise: s.totalDeductionsPaise,
        daysPresent: s.daysPresent,
        daysAbsent: s.daysAbsent,
        lopDays: s.lopDays,
        paidDays: s.paidDays,
        earningsJson: s.earningsJson,
        deductionsJson: s.deductionsJson,
        statutoryJson: s.statutoryJson,
        payRun: { year: s.payRun.year, month: s.payRun.month, status: s.payRun.status },
        employee: {
          employeeCode: employee.employeeCode,
          firstName: employee.firstName,
          lastName: employee.lastName,
          email: employee.email ?? "",
          designation: employee.designation,
          department: employee.department,
          pan: employee.pan,
          uan: employee.uan,
          bankName: employee.bankName,
          bankAccountNo: employee.bankAccountNo,
          bankIfsc: employee.bankIfsc,
        },
      })),
      company,
      {
        employeeCode: employee.employeeCode,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email ?? "",
        designation: employee.designation,
        department: employee.department,
        pan: employee.pan,
        uan: employee.uan,
        bankName: employee.bankName,
        bankAccountNo: employee.bankAccountNo,
        bankIfsc: employee.bankIfsc,
      }
    );

    const fromName = `${getMonthName(fromMonth)}_${fromYear}`;
    const toName = `${getMonthName(toMonth)}_${toYear}`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="cumulative-payslip-${fromName}-to-${toName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[cumulative-payslip] failed", err);
    return NextResponse.json({ error: `Failed to generate PDF: ${message}` }, { status: 500 });
  }
}

function getMonthName(m: number) {
  return new Intl.DateTimeFormat("en-IN", { month: "long" }).format(new Date(2000, m - 1, 1));
}