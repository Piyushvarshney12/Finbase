import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as projectsApi from "@/api/projects";
import { DASHBOARD_KEY } from "./useDashboard";

export const projectKeys = {
  all: ["projects"],
  list: (filters) => ["projects", "list", filters],
  detail: (id) => ["projects", "detail", id],
};

export function useProjects(filters) {
  return useQuery({
    queryKey: projectKeys.list(filters),
    queryFn: () => projectsApi.listProjects(filters),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  });
}

export function useProject(projectId) {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: () => projectsApi.getProject(projectId),
    enabled: Number.isFinite(projectId),
  });
}

function useRefreshAfterChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: projectKeys.all }),
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY }),
    ]);
}

export function useCreateProject() {
  const refresh = useRefreshAfterChange();
  return useMutation({ mutationFn: projectsApi.createProject, onSuccess: refresh });
}

export function useUpdateProject(projectId) {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (changes) => projectsApi.updateProject(projectId, changes),
    onSuccess: refresh,
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (projectId) => projectsApi.deleteProject(projectId),
    onSuccess: (_data, projectId) => {
      // Drop the deleted project's cache first so it isn't refetched (it would 404)
      queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) });
      queryClient.removeQueries({ queryKey: ["tasks", projectId] });
      return refresh();
    },
  });
}

export function useAddMember(projectId) {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (email) => projectsApi.addMember(projectId, email),
    onSuccess: refresh,
  });
}

export function useRemoveMember(projectId) {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (userId) => projectsApi.removeMember(projectId, userId),
    onSuccess: refresh,
  });
}