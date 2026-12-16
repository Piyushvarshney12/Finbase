import { cleanParams, request, requestPaginated } from "./client";

/**
 * @param {number} projectId
 * @param {{ page?: number, page_size?: number, search?: string, status?: string,
 *           priority?: string, assignee_id?: number }} [filters]
 */
export function listTasks(projectId, filters = {}) {
  return requestPaginated({
    method: "GET",
    url: `/projects/${projectId}/tasks`,
    params: cleanParams(filters),
  });
}

export function getTask(projectId, taskId) {
  return request({ method: "GET", url: `/projects/${projectId}/tasks/${taskId}` });
}

export function createTask(projectId, payload) {
  return request({
    method: "POST",
    url: `/projects/${projectId}/tasks`,
    data: payload,
  });
}

/**
 * PATCH semantics: send only changed fields. An explicit null clears
 * assignee_id / due_date, while omitting a field leaves it untouched.
 */
export function updateTask(projectId, taskId, changes) {
  return request({
    method: "PATCH",
    url: `/projects/${projectId}/tasks/${taskId}`,
    data: changes,
  });
}

export function deleteTask(projectId, taskId) {
  return request({ method: "DELETE", url: `/projects/${projectId}/tasks/${taskId}` });
}