import { ApiError, getErrorMessage } from "@/api/client";
import { Button } from "./Button";

function describe(error) {
  if (error instanceof ApiError) {
    if (error.status === 0) return { title: "Can't reach the server", message: error.message, retry: true };
    if (error.status === 403) return { title: "Access denied", message: error.message, retry: false };
    if (error.status === 404) return { title: "Not found", message: error.message, retry: false };
    if (error.status >= 500) {
      return {
        title: "Server error",
        message: "Something went wrong on our side. Please try again.",
        retry: true,
      };
    }
  }
  return { title: "Something went wrong", message: getErrorMessage(error), retry: true };
}

export function ErrorState({ error, onRetry }) {
  const { title, message, retry } = describe(error);
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center"
    >
      <div className="text-4xl" aria-hidden="true">
        ⚠️
      </div>
      <h3 className="mt-3 text-base font-semibold text-red-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-red-700">{message}</p>
      {retry && onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}