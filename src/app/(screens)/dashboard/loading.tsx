import { RouteLoadingSkeleton } from "@/components/ui/route-loading-skeleton";

export default function DashboardLoading() {
  return <RouteLoadingSkeleton statCards={4} variant="charts" />;
}
