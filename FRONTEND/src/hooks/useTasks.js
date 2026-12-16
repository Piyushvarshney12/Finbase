import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as tasksApi from "@/api/tasks";
import { DASHBOARD_KEY } from "./useDashboard";
import { projectKeys } from "./useProjects";

export const taskKeys = {
  project: (projectId) => ["tasks", projectId],
  list: (projectId, filters) => ["tasks", projectId, "list", filters],
  detail: (projectId, taskId) => ["tasks", projectId, "detail", taskId],
};

export function useTasks(projectId, filters) {
  return useQuery({
    queryKey: taskKeys.list(projectId, filters),
    queryFn: () => tasksApi.listTasks(projectId, filters),
    placeholderData: keepPreviousData,
  });
}

export function useTask(projectId, taskId) {
  return useQuery({
    queryKey: taskKeys.detail(projectId, taskId),
    queryFn: () => tasksApi.getTask(projectId, taskId),
    enabled: Number.isFinite(projectId) && Number.isFinite(taskId),
  });
}

// A task change also affects dashboard stats and the task counts on project cards
function useRefreshAfterChange(projectId) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: taskKeys.project(projectId) }),
      queryClient.invalidateQueries({ queryKey: projectKeys.all }),
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY }),
    ]);
}

export function useCreateTask(projectId) {
  const refresh = useRefreshAfterChange(projectId);
  return useMutation({
    mutationFn: (payload) => tasksApi.createTask(projectId, payload),
    onSuccess: refresh,
  });
}

/** Call as mutate({ taskId, changes }). */
export function useUpdateTask(projectId) {
  const refresh = useRefreshAfterChange(projectId);
  return useMutation({
    mutationFn: ({ taskId, changes }) => tasksApi.updateTask(projectId, taskId, changes),
    onSuccess: refresh,
  });
}

export function useDeleteTask(projectId) {
  const queryClient = useQueryClient();
  const refresh = useRefreshAfterChange(projectId);
  return useMutation({
    mutationFn: (taskId) => tasksApi.deleteTask(projectId, taskId),
    onSuccess: (_data, taskId) => {
      queryClient.removeQueries({ queryKey: taskKeys.detail(projectId, taskId) });
      return refresh();
    },
  });
}