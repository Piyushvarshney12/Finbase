import { request } from "./client";

/** @returns {Promise<import("./constants").User>} */
export async function register({ email, full_name, password }) {
  const data = await request({
    method: "POST",
    url: "/auth/register",
    data: { email, full_name, password },
  });
  return data.user; // the token in the body is ignored: the session is the httpOnly cookie
}

/** @returns {Promise<import("./constants").User>} */
export async function login({ email, password }) {
  const data = await request({
    method: "POST",
    url: "/auth/login",
    data: { email, password },
  });
  return data.user;
}

export function logout() {
  return request({ method: "POST", url: "/auth/logout" });
}

/** Resolves with the user if the cookie session is valid, rejects with a 401 ApiError otherwise. */
export function getMe() {
  return request({ method: "GET", url: "/auth/me" });
}