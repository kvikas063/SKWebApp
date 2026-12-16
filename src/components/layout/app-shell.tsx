import { requireAuth } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/layout/sidebar";
import { Footer } from "@/components/layout/footer";
import { NotificationBell } from "@/components/layout/notification-bell";
import { PageLoadingBar } from "@/components/page-loading-bar";
import { HydrationReporter } from "@/components/hydration-reporter";
import { AmbientBackdrop } from "@/components/layout/ambient-backdrop";
import { getMyNotifications, getUnreadNotificationCount } from "@/lib/actions/notifications";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await requireAuth();

  // Run all shell queries in parallel instead of sequentially
  const [fresh, company, items, unread] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true, role: true },
    }),
    prisma.company.findFirst({
      where: user.companyId ? { id: user.companyId } : undefined,
      select: { name: true },
    }),
    getMyNotifications(20),
    getUnreadNotificationCount(),
  ]);

  const displayName = fresh?.name ?? user.name;
  const displayEmail = fresh?.email ?? user.email;
  const displayRole = fresh?.role ?? user.role;
  const companyName = company?.name ?? "HRMS Suite";

  const plain = items.map((i) => ({
    id: i.id,
    type: i.type,
    title: i.title,
    body: i.body,
    href: i.href,
    readAt: i.readAt ? i.readAt.toISOString() : null,
    createdAt: i.createdAt.toISOString(),
  }));

  const hideBell = false;

  return (
    <div className="relative flex h-screen overflow-hidden">
      <AmbientBackdrop />
      <PageLoadingBar />
      <HydrationReporter />
      <Sidebar
        userName={displayName}
        userRole={displayRole}
        userEmail={displayEmail}
      />
      <main className="flex flex-1 flex-col overflow-hidden">
        {!hideBell && (
          <header className="glass-subtle z-30 flex h-12 shrink-0 items-center justify-between border-b px-4 sm:px-6 lg:px-8 print:hidden">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground/80">{companyName}</span>
            </div>
            <NotificationBell initialItems={plain} initialUnread={unread} />
          </header>
        )}
        <div className="flex-1 overflow-y-auto">
          <div className="relative mx-auto w-full max-w-7xl space-y-6 px-4 pb-6 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pb-8 lg:pt-4">
            {children}
          </div>
        </div>
        <Footer companyName={companyName} />
      </main>
    </div>
  );
}
