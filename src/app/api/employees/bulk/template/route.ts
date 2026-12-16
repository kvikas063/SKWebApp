import { NextResponse } from "next/server";
import { getSessionUser, isAdmin } from "@/lib/rbac";
import { buildXlsxBuffer } from "@/lib/services/xlsx";
import { SAMPLE_EMPLOYEE_ROWS } from "@/lib/services/bulk-employees";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const buffer = buildXlsxBuffer(SAMPLE_EMPLOYEE_ROWS, "Employees");

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="employees-bulk-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
