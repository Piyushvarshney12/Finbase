import { request } from "./client";

/** @returns {Promise<import("./constants").DashboardStats>} */
export function getDashboardStats() {
  return request({ method: "GET", url: "/dashboard/stats" });
}