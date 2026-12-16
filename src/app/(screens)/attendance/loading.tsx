import { RouteLoadingSkeleton } from "@/components/ui/route-loading-skeleton";

export default function AttendanceLoading() {
  return <RouteLoadingSkeleton statCards={4} rows={6} />;
}
