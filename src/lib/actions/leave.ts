"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin, requireAuth } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { z } from "zod";
import { EmployeeType, LeaveType, Prisma } from "@prisma/client";
import { sendEmail } from "@/lib/services/email";
import { formatDate } from "@/lib/utils";
import { notifyUser, fanoutNotifications } from "./notifications";
import { buildPageMeta, resolvePaging, settlePage } from "@/lib/services/pagination";
import { revalidatePath } from "next/cache";

const leavePolicySchema = z.object({
  employeeType: z.nativeEnum(EmployeeType),
  leaveType: z.nativeEnum(LeaveType),
  yearlyEntitlement: z.number().min(0),
  allowCarryover: z.boolean().default(false),
  maxCarryoverDays: z.number().min(0).default(0),
  minServiceMonths: z.number().int().min(0).default(0),
});

export async function getLeavePolicies() {
  const company = await prisma.company.findFirst();
  if (!company) return [];
  return prisma.leavePolicy.findMany({
    where: { companyId: company.id },
    orderBy: [{ employeeType: "asc" }, { leaveType: "asc" }],
  });
}

export async function upsertLeavePolicy(
  data: z.infer<typeof leavePolicySchema>,
  id?: string
) {
  const user = await requireAdmin();
  const parsed = leavePolicySchema.parse(data);
  const company = await prisma.company.findFirst();
  if (!company) throw new Error("Company not found");

  if (id) {
    const updated = await prisma.leavePolicy.update({ where: { id }, data: parsed });
    await logAudit({ actorId: user.id, companyId: company.id, action: "UPDATE", entityType: "LeavePolicy", entityId: id, after: updated });

    revalidatePath("/leave");
    revalidatePath("/my-leave");
    return updated;
  }

  const created = await prisma.leavePolicy.create({
    data: { ...parsed, companyId: company.id },
  });
  await logAudit({ actorId: user.id, companyId: company.id, action: "CREATE", entityType: "LeavePolicy", entityId: created.id, after: created });

  revalidatePath("/leave");
  revalidatePath("/my-leave");
  return created;
}

export async function initializeLeaveBalances(year: number) {
  const user = await requireAdmin();
  const company = await prisma.company.findFirst();
  if (!company) throw new Error("Company not found");

  const employees = await prisma.employee.findMany({
    where: { companyId: company.id, isActive: true },
  });
  const policies = await prisma.leavePolicy.findMany({
    where: { companyId: company.id },
  });

  let count = 0;
  for (const emp of employees) {
    const empPolicies = policies.filter((p) => p.employeeType === emp.employeeType);
    for (const policy of empPolicies) {
      let carriedOver = 0;
      if (policy.allowCarryover && year > 1) {
        const prevBalance = await prisma.leaveBalance.findUnique({
          where: {
            employeeId_leaveType_year: {
              employeeId: emp.id,
              leaveType: policy.leaveType,
              year: year - 1,
            },
          },
        });
        if (prevBalance) {
          const remaining = prevBalance.entitled + prevBalance.carriedOver - prevBalance.used;
          carriedOver = Math.min(Math.max(0, remaining), policy.maxCarryoverDays);
        }
      }

      await prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveType_year: {
            employeeId: emp.id,
            leaveType: policy.leaveType,
            year,
          },
        },
        create: {
          employeeId: emp.id,
          leaveType: policy.leaveType,
          year,
          entitled: policy.yearlyEntitlement,
          carriedOver,
          used: 0,
        },
        update: {
          entitled: policy.yearlyEntitlement,
          carriedOver,
        },
      });
      count++;
    }
  }

  await logAudit({
    actorId: user.id,
    companyId: company.id,
    action: "INITIALIZE_BALANCES",
    entityType: "LeaveBalance",
    after: { year, count },
  });


  revalidatePath("/leave");
  revalidatePath("/my-leave");
  return { count };
}

export async function getLeaveBalances(employeeId?: string) {
  const year = new Date().getFullYear();
  return prisma.leaveBalance.findMany({
    where: {
      year,
      ...(employeeId ? { employeeId } : {}),
    },
    include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } },
  });
}

const leaveRequestSchema = z.object({
  leaveType: z.nativeEnum(LeaveType),
  startDate: z.string(),
  endDate: z.string(),
  dayType: z.enum(["FULL", "HALF"]).default("FULL"),
  reason: z.string().optional(),
});

/**
 * Count chargeable leave days between `start` and `end` (inclusive),
 * excluding Saturdays, Sundays, and any date in `holidayDates` (ISO
 * yyyy-mm-dd). A HALF day request deducts 0.5 from the working-day count.
 */
function computeLeaveDays(
  start: Date,
  end: Date,
  dayType: "FULL" | "HALF",
  holidayDates: Set<string>
): number {
  let workingDays = 0;
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endCursor = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (cursor <= endCursor) {
    const day = cursor.getDay(); // 0=Sun, 6=Sat
    const iso = cursor.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidayDates.has(iso)) {
      workingDays += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  if (dayType === "HALF") {
    return workingDays === 1 ? 0.5 : Math.max(workingDays - 0.5, 0.5);
  }
  return workingDays;
}

export async function createLeaveRequest(employeeId: string, data: z.infer<typeof leaveRequestSchema>) {
  const parsed = leaveRequestSchema.parse(data);
  const start = new Date(parsed.startDate);
  const end = new Date(parsed.endDate);

  // Look up the employee's company so holidays can be excluded.
  const empForCompany = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { companyId: true },
  });

  // Fetch holidays in range for that company.
  const holidayDates = new Set<string>();
  if (empForCompany) {
    const holidays = await prisma.holiday.findMany({
      where: {
        companyId: empForCompany.companyId,
        date: { gte: start, lte: end },
      },
      select: { date: true },
    });
    for (const h of holidays) {
      holidayDates.add(h.date.toISOString().slice(0, 10));
    }
  }

  const days = computeLeaveDays(start, end, parsed.dayType, holidayDates);

  const request = await prisma.leaveRequest.create({
    data: {
      employeeId,
      leaveType: parsed.leaveType,
      startDate: start,
      endDate: end,
      dayType: parsed.dayType,
      days,
      reason: parsed.reason,
    },
  });

  // Notify all admins of the company
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { company: true },
  });
  if (employee) {
    const admins = await prisma.user.findMany({
      where: { isActive: true, role: "ADMIN" },
      select: { id: true },
    });
    await fanoutNotifications({
      type: "LEAVE",
      companyId: employee.companyId,
      userIds: admins.map((a) => a.id),
      title: `New leave request: ${employee.firstName} ${employee.lastName}`,
      body: `${parsed.leaveType.toLowerCase()} leave, ${formatDate(start)} – ${formatDate(end)} (${days}d) awaiting review.`,
      href: "/leave/requests",
    }).catch((e) => console.error("[leave-create] notification failed:", e));
  }


  revalidatePath("/my-leave");
  revalidatePath("/leave/requests");
  revalidatePath("/leave");
  return request;
}

export async function getLeaveRequests(status?: string, employeeIds?: string[]) {
  const where: Prisma.LeaveRequestWhereInput = status ? { status: status as "PENDING" | "APPROVED" | "REJECTED" } : {};
  if (employeeIds && employeeIds.length > 0) {
    where.employeeId = { in: employeeIds };
  }
  return prisma.leaveRequest.findMany({
    where,
    include: {
      employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true, designation: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * One page of leave requests, filtered by status in the query, plus the per-status
 * counts the screen's stat cards and tabs need. The counts deliberately ignore
 * the active status filter so each tab badge stays meaningful.
 */
export async function getLeaveRequestsPage(params: {
  status?: string;
  page?: number | string;
  limit?: number | string;
  offset?: number | string;
  employeeIds?: string[];
}) {
  const user = await requireAuth();
  const paging = resolvePaging(params);

  // A manager only ever sees their own reports.
  let scoped = params.employeeIds;
  if (user.role === "MANAGER" && !scoped) {
    const me = await prisma.employee.findFirst({ where: { userId: user.id }, select: { id: true } });
    const reports = me
      ? await prisma.employee.findMany({ where: { managerId: me.id, isActive: true }, select: { id: true } })
      : [];
    scoped = reports.map((r) => r.id);
  }

  const scope: Prisma.LeaveRequestWhereInput =
    scoped && scoped.length > 0 ? { employeeId: { in: scoped } } : {};

  const status = params.status?.trim();
  const where: Prisma.LeaveRequestWhereInput = {
    ...scope,
    ...(status && status !== "ALL" ? { status: status as "PENDING" | "APPROVED" | "REJECTED" } : {}),
  };

  const findPage = (p: typeof paging) =>
    prisma.leaveRequest.findMany({
      where,
      select: {
        id: true,
        leaveType: true,
        startDate: true,
        endDate: true,
        dayType: true,
        days: true,
        reason: true,
        reviewNote: true,
        status: true,
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true, department: true, designation: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: p.take,
      skip: p.skip,
    });

  const [data, total, pending, approved, rejected] = await Promise.all([
    findPage(paging),
    prisma.leaveRequest.count({ where }),
    prisma.leaveRequest.count({ where: { ...scope, status: "PENDING" } }),
    prisma.leaveRequest.count({ where: { ...scope, status: "APPROVED" } }),
    prisma.leaveRequest.count({ where: { ...scope, status: "REJECTED" } }),
  ]);

  const settled = await settlePage({ data, paging, total, refetch: findPage });

  return {
    data: settled.data,
    ...buildPageMeta({ ...paging, page: settled.page }, total),
    counts: { PENDING: pending, APPROVED: approved, REJECTED: rejected },
  };
}

/**
 * A single employee's leave requests, paged. `my-leave` previously pulled every
 * request in the company and filtered in memory.
 */
export async function getMyLeaveRequestsPage(params: {
  employeeId: string;
  page?: number | string;
  limit?: number | string;
  offset?: number | string;
}) {
  const user = await requireAuth();
  // Employees may only read their own history.
  if (user.role === "EMPLOYEE" && user.employeeId !== params.employeeId) {
    throw new Error("Not authorized");
  }

  const paging = resolvePaging(params);
  const where: Prisma.LeaveRequestWhereInput = { employeeId: params.employeeId };

  const findPage = (p: typeof paging) =>
    prisma.leaveRequest.findMany({
      where,
      select: {
        id: true,
        leaveType: true,
        startDate: true,
        endDate: true,
        dayType: true,
        days: true,
        reason: true,
        reviewNote: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: p.take,
      skip: p.skip,
    });

  const [data, total] = await Promise.all([
    findPage(paging),
    prisma.leaveRequest.count({ where }),
  ]);

  const settled = await settlePage({ data, paging, total, refetch: findPage });

  // Recompute days excluding weekends/holidays so existing rows (created
  // before the working-day rule) display correctly.
  const emp = await prisma.employee.findUnique({
    where: { id: params.employeeId },
    select: { companyId: true },
  });
  const holidayDates = new Set<string>();
  if (emp && settled.data.length > 0) {
    const minStart = settled.data.reduce(
      (min, r) => (r.startDate < min ? r.startDate : min),
      settled.data[0].startDate
    );
    const maxEnd = settled.data.reduce(
      (max, r) => (r.endDate > max ? r.endDate : max),
      settled.data[0].endDate
    );
    const holidays = await prisma.holiday.findMany({
      where: { companyId: emp.companyId, date: { gte: minStart, lte: maxEnd } },
      select: { date: true },
    });
    for (const h of holidays) {
      holidayDates.add(h.date.toISOString().slice(0, 10));
    }
  }
  const corrected = settled.data.map((r) => ({
    ...r,
    days: computeLeaveDays(
      new Date(r.startDate),
      new Date(r.endDate),
      r.dayType as "FULL" | "HALF",
      holidayDates
    ),
  }));

  return { data: corrected, ...buildPageMeta({ ...paging, page: settled.page }, total) };
}

export async function reviewLeaveRequest(
  id: string,
  decision: "APPROVED" | "REJECTED",
  note?: string
) {
  const user = await requireAdmin();
  const trimmedNote = note?.trim() || undefined;
  if (decision === "REJECTED" && (!trimmedNote || trimmedNote.length < 3)) {
    throw new Error("Please provide a rejection reason (at least 3 characters).");
  }

  const request = await prisma.leaveRequest.findUnique({
    where: { id },
    include: { employee: true },
  });
  if (!request || request.status !== "PENDING") {
    throw new Error("Request not found or already processed");
  }

  const updated = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: decision,
      reviewedBy: user.id,
      reviewedAt: new Date(),
      reviewNote: trimmedNote,
    },
  });

  if (decision === "APPROVED") {
    const year = request.startDate.getFullYear();
    await prisma.leaveBalance.update({
      where: {
        employeeId_leaveType_year: {
          employeeId: request.employeeId,
          leaveType: request.leaveType,
          year,
        },
      },
      data: { used: { increment: request.days } },
    });
  }

  await logAudit({
    actorId: user.id,
    companyId: request.employee.companyId,
    action: decision,
    entityType: "LeaveRequest",
    entityId: id,
    after: updated,
  });

  // Fire email to the employee
  const employeeWithUser = await prisma.employee.findUnique({
    where: { id: request.employeeId },
    include: { user: true, company: true },
  });
  if (employeeWithUser?.user?.email) {
    const template = decision === "APPROVED" ? "LEAVE_APPROVED" : "LEAVE_REJECTED";
    sendEmail({
      template,
      to: employeeWithUser.user.email,
      companyId: employeeWithUser.companyId,
      actorId: user.id,
      variables: {
        name: employeeWithUser.firstName,
        leaveType: String(request.leaveType),
        startDate: formatDate(request.startDate),
        endDate: formatDate(request.endDate),
        days: String(request.days),
        reviewer: user.name || "HR",
        note: trimmedNote || "",
        company: employeeWithUser.company?.name || "Your Company",
      },
    }).catch((e) => console.error("[leave-review] email failed:", e));
  }

  // In-app notification to the employee
  if (employeeWithUser?.userId) {
    notifyUser({
      userId: employeeWithUser.userId,
      companyId: employeeWithUser.companyId,
      type: "LEAVE",
      title: decision === "APPROVED" ? "Leave approved" : "Leave rejected",
      body: decision === "APPROVED"
        ? `Your ${request.leaveType.toLowerCase()} leave for ${formatDate(request.startDate)} – ${formatDate(request.endDate)} (${request.days}d) was approved.`
        : `Your ${request.leaveType.toLowerCase()} leave for ${formatDate(request.startDate)} – ${formatDate(request.endDate)} was rejected.${trimmedNote ? ` Reason: ${trimmedNote}` : ""}`,
      href: "/my-leave",
    }).catch((e) => console.error("[leave-review] notification failed:", e));
  }


  revalidatePath("/leave/requests");
  revalidatePath("/leave");
  revalidatePath("/my-leave");
  return updated;
}

export async function getHolidays() {
  const company = await prisma.company.findFirst();
  if (!company) return [];
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const yearEnd = new Date(now.getFullYear() + 1, 0, 1);
  return prisma.holiday.findMany({
    where: { companyId: company.id, date: { gte: yearStart, lt: yearEnd } },
    orderBy: { date: "asc" },
  });
}

export async function addHoliday(date: string, name: string) {
  const user = await requireAdmin();
  const company = await prisma.company.findFirst();
  if (!company) throw new Error("Company not found");

  const holiday = await prisma.holiday.create({
    data: { companyId: company.id, date: new Date(date), name },
  });

  await logAudit({
    actorId: user.id,
    companyId: company.id,
    action: "CREATE",
    entityType: "Holiday",
    entityId: holiday.id,
    after: holiday,
  });


  revalidatePath("/holidays");
  revalidatePath("/leave");
  revalidatePath("/dashboard");
  return holiday;
}
