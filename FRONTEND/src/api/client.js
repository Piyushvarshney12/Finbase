import axios from "axios";

export class ApiError extends Error {
  /**
   * @param {number} status   HTTP status (0 for network failures)
   * @param {string} code     Machine-readable code from the API, e.g. "forbidden"
   * @param {string} message  Human-readable message
   * @param {unknown} [details]
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Per-field messages from 422 validation errors, keyed by field name. */
  get fieldErrors() {
    const result = {};
    if (!Array.isArray(this.details)) return result;
    for (const item of this.details) {
      if (item?.field && item?.message && !(item.field in result)) {
        result[item.field] = item.message;
      }
    }
    return result;
  }
}

export function getErrorMessage(error) {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

// ---------- axios instance ----------

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api/v1",
  withCredentials: true, // send the httpOnly session cookie
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Called when an authenticated request comes back 401 (session expired or revoked)
let unauthorizedHandler = null;
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// 401s from these endpoints are expected and handled by their callers
const AUTH_ENDPOINTS = ["/auth/login", "/auth/register", "/auth/me"];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      return Promise.reject(
        new ApiError(
          0,
          "network_error",
          "Cannot reach the server. Check your connection and try again."
        )
      );
    }

    const { status, data } = error.response;
    const body = data?.error;
    const apiError = new ApiError(
      status,
      body?.code ?? "unknown_error",
      body?.message ?? "Unexpected error from the server",
      body?.details
    );

    const url = error.config?.url ?? "";
    if (status === 401 && !AUTH_ENDPOINTS.some((path) => url.startsWith(path))) {
      unauthorizedHandler?.();
    }
    return Promise.reject(apiError);
  }
);

// ---------- request helpers ----------

/** Unwraps the {success, data} envelope. Handles 204 No Content. */
export async function request(config) {
  const response = await api.request(config);
  if (response.status === 204 || !response.data) return undefined;
  return response.data.data;
}

/** For list endpoints that return {success, data: [...], meta}. */
export async function requestPaginated(config) {
  const response = await api.request(config);
  return { items: response.data.data, meta: response.data.meta };
}

/** Drops undefined/null/empty values so they never reach the query string. */
export function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );
}