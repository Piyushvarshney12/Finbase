import { Navigate, Outlet, useLocation } from "react-router-dom";
import { PageLoader } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/useAuth";

/** Wraps routes that need a session. Remembers where the user was heading. */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader label="Checking your session…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Login and register pages bounce logged-in users to the dashboard. */
export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <PageLoader label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <Outlet />;
}