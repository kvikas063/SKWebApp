import { RouteLoadingSkeleton } from "@/components/ui/route-loading-skeleton";

export default function ProjectsLoading() {
  return <RouteLoadingSkeleton statCards={5} rows={6} variant="grid" />;
}
