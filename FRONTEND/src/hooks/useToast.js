// src/hooks/useToast.js
import { useContext } from "react";
import { ToastContext } from "@/context/toastContext";

/** const toast = useToast(); toast.success("Saved"); toast.error("Failed"); */
export function useToast() {
  const context = useContext(ToastContext);
  if (context === null) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}