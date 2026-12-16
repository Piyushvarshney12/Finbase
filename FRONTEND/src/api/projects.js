import { cleanParams, request, requestPaginated } from "./client";

/**
 * @param {{ page?: number, page_size?: number, status?: string, search?: string }} [filters]
 * @returns {Promise<{ items: import("./constants").Project[], meta: import("./constants").PaginationMeta }>}
 */
export function listProjects(filters = {}) {
  return requestPaginated({
    method: "GET",
    url: "/projects",
    params: cleanParams(filters),
  });
}

export function getProject(projectId) {
  return request({ method: "GET", url: `/projects/${projectId}` });
}

export function createProject({ name, description }) {
  return request({
    method: "POST",
    url: "/projects",
    data: { name, description: description || null },
  });
}

/** Send only the fields that changed. */
export function updateProject(projectId, changes) {
  return request({ method: "PATCH", url: `/projects/${projectId}`, data: changes });
}

export function deleteProject(projectId) {
  return request({ method: "DELETE", url: `/projects/${projectId}` });
}

// ---------- members ----------

export function listMembers(projectId) {
  return request({ method: "GET", url: `/projects/${projectId}/members` });
}

/** Returns the updated member list. */
export function addMember(projectId, email) {
  return request({
    method: "POST",
    url: `/projects/${projectId}/members`,
    data: { email },
  });
}

/** Returns the updated member list. */
export function removeMember(projectId, userId) {
  return request({
    method: "DELETE",
    url: `/projects/${projectId}/members/${userId}`,
  });
}