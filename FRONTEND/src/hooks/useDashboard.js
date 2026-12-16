import { useQuery } from "@tanstack/react-query";
import { getDashboardStats } from "@/api/dashboard";

export const DASHBOARD_KEY = ["dashboard"];

export function useDashboardStats() {
  return useQuery({ queryKey: DASHBOARD_KEY, queryFn: getDashboardStats });
}