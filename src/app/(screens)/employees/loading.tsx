import { RouteLoadingSkeleton } from "@/components/ui/route-loading-skeleton";

export default function EmployeesLoading() {
  return <RouteLoadingSkeleton statCards={3} rows={6} />;
}
