import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, isAdmin } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { rupeesToPaise } from "@/lib/money";
import { parseXlsxRows } from "@/lib/services/xlsx";
import { parseBulkEmployeeRows, type ParsedBulkRow } from "@/lib/services/bulk-employees";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function hasXlsxExtension(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith(".xlsx");
}

function buildPreviewResponse(rows: ParsedBulkRow[]) {
  const validCount = rows.filter((r) => r.errors.length === 0 && r.data !== null).length;
  const errorCount = rows.length - validCount;
  return {
    totalRows: rows.length,
    validCount,
    errorCount,
    rows: rows.map((r) => ({
      rowNumber: r.rowNumber,
      employeeCode: r.employeeCode,
      firstName: r.firstName,
      lastName: r.lastName,
      email: r.email,
      department: r.department,
      designation: r.designation,
      dateOfJoining: r.dateOfJoining,
      employeeType: r.employeeType,
      taxRegime: r.taxRegime,
      errors: r.errors,
    })),
  };
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "Forbidden: Admin or Manager access required" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const mode = (formData.get("mode") as string) || "import";

  if (!file) {
    return NextResponse.json({ error: "Excel file (.xlsx) is required" }, { status: 400 });
  }

  if (!hasXlsxExtension(file.name)) {
    return NextResponse.json(
      { error: "Only Excel (.xlsx) files are supported. Please upload a .xlsx workbook." },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "Uploaded Excel file is empty" }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: `File size exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB)` },
      { status: 400 }
    );
  }

  let sheetRows: string[][];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    sheetRows = parseXlsxRows(buffer);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to read Excel file" },
      { status: 400 }
    );
  }

  const { headerError, rows } = parseBulkEmployeeRows(sheetRows);
  if (headerError) {
    return NextResponse.json({ error: headerError }, { status: 400 });
  }

  const company = await prisma.company.findFirst();
  if (!company) {
    return NextResponse.json({ error: "Company not found" }, { status: 400 });
  }

  // Check existing employeeCodes (within company) and User emails globally (case-insensitive)
  const emailsToCheck = Array.from(
    new Set(rows.map((r) => r.email.trim().toLowerCase()).filter(Boolean))
  );

  const [existingEmployees, existingUsers] = await Promise.all([
    prisma.employee.findMany({
      where: { companyId: company.id },
      select: { employeeCode: true },
    }),
    emailsToCheck.length > 0
      ? prisma.user.findMany({
          where: {
            OR: emailsToCheck.map((email) => ({
              email: { equals: email, mode: "insensitive" as const },
            })),
          },
          select: { email: true },
        })
      : Promise.resolve([]),
  ]);

  const existingCodeSet = new Set(existingEmployees.map((e) => e.employeeCode.toLowerCase()));
  const existingEmailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  for (const row of rows) {
    if (row.employeeCode && existingCodeSet.has(row.employeeCode.toLowerCase())) {
      row.errors.push(`Employee code "${row.employeeCode}" already exists`);
      row.data = null;
    }
    if (row.email && existingEmailSet.has(row.email.toLowerCase())) {
      row.errors.push(`Email "${row.email}" already exists`);
      row.data = null;
    }
  }

  if (mode === "preview") {
    return NextResponse.json(buildPreviewResponse(rows), { status: 200 });
  }

  const validRows = rows.filter(
    (r): r is ParsedBulkRow & { data: NonNullable<ParsedBulkRow["data"]> } =>
      r.errors.length === 0 && r.data !== null
  );

  if (validRows.length === 0) {
    return NextResponse.json(
      {
        error: "No valid employee rows to import. Please fix the highlighted errors.",
        ...buildPreviewResponse(rows),
      },
      { status: 400 }
    );
  }

  // Scope newly created employees under the manager if a Manager is importing
  let managerEmployeeId: string | undefined;
  if (user.role === UserRole.MANAGER) {
    const me = await prisma.employee.findFirst({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!me) {
      return NextResponse.json(
        { error: "Manager employee profile not found" },
        { status: 400 }
      );
    }
    managerEmployeeId = me.id;
  }

  // Hash the default password once for all rows without custom passwords
  const needsDefaultPassword = validRows.some((r) => !r.data.password);
  const defaultPasswordHash = needsDefaultPassword
    ? await bcrypt.hash("employee123", 12)
    : "";

  const createdCodes: string[] = [];
  const failedImports: Array<{ rowNumber: number; employeeCode: string; error: string }> = [];

  for (const row of validRows) {
    const d = row.data;
    try {
      const passwordHash = d.password
        ? await bcrypt.hash(d.password, 12)
        : defaultPasswordHash;

      await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            email: d.email,
            name: `${d.firstName} ${d.lastName}`,
            passwordHash,
            role: UserRole.EMPLOYEE,
          },
        });

        const emp = await tx.employee.create({
          data: {
            companyId: company.id,
            userId: newUser.id,
            managerId: managerEmployeeId,
            employeeCode: d.employeeCode,
            firstName: d.firstName,
            lastName: d.lastName,
            email: d.email,
            phone: d.phone,
            dateOfJoining: d.dateOfJoining,
            dateOfBirth: d.dateOfBirth,
            employeeType: d.employeeType,
            taxRegime: d.taxRegime,
            designation: d.designation,
            department: d.department,
            bankName: d.bankName,
            bankAccountNo: d.bankAccountNo,
            bankIfsc: d.bankIfsc,
            pan: d.pan,
            uan: d.uan,
            esiNumber: d.esiNumber,
            address: d.address,
          },
        });

        await tx.salaryComponent.createMany({
          data: [
            { employeeId: emp.id, name: "Basic", type: "EARNING", amountPaise: rupeesToPaise(25000), sortOrder: 1 },
            { employeeId: emp.id, name: "HRA", type: "EARNING", amountPaise: rupeesToPaise(10000), sortOrder: 2 },
            { employeeId: emp.id, name: "Special Allowance", type: "EARNING", amountPaise: rupeesToPaise(8000), sortOrder: 3 },
            { employeeId: emp.id, name: "Conveyance", type: "EARNING", amountPaise: rupeesToPaise(1600), sortOrder: 4 },
          ],
        });
      });

      createdCodes.push(d.employeeCode);
    } catch (err) {
      failedImports.push({
        rowNumber: row.rowNumber,
        employeeCode: d.employeeCode,
        error: err instanceof Error ? err.message : "Database insert failed",
      });
    }
  }

  if (createdCodes.length > 0) {
    await logAudit({
      actorId: user.id,
      companyId: company.id,
      action: "BULK_IMPORT",
      entityType: "Employee",
      after: {
        fileName: file.name,
        createdCount: createdCodes.length,
        employeeCodes: createdCodes,
      },
    });
  }

  revalidatePath("/employees");
  revalidatePath("/org-chart");

  return NextResponse.json(
    {
      createdCount: createdCodes.length,
      skippedCount: rows.length - createdCodes.length,
      createdCodes,
      failedImports,
      ...buildPreviewResponse(rows),
    },
    { status: createdCodes.length > 0 ? 201 : 400 }
  );
}
