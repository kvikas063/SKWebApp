import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { fileToBuffer } from "@/lib/storage";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ employeeId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { employeeId } = await ctx.params;
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, userId: true, profilePhoto: true },
  });

  if (!employee || !employee.profilePhoto) {
    return NextResponse.json({ error: "No photo" }, { status: 404 });
  }

  // Only the employee themselves, or an admin, may view the photo.
  const isAdmin = session.user.role === "ADMIN";
  const isOwn = employee.userId === session.user.id;
  if (!isAdmin && !isOwn) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const fileBuffer = await fileToBuffer(employee.profilePhoto);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }
}