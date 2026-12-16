from typing import Any

from app.authorization import Action, is_allowed
from app.authorization.context import project_resource
from app.core.exceptions import NotFoundError
from app.models.project import Project
from app.repositories import ProjectRepository


def load_project_context(
    projects: ProjectRepository, user: Any, project_id: int
) -> tuple[Project, list[int]]:
    """Loads a project plus its member ids, enforcing the project:view policy.

    Non-members get 404 rather than 403, so project ids can't be probed
    to discover which projects exist."""
    project = projects.get(project_id)
    if project is None:
        raise NotFoundError("Project not found")

    member_ids = projects.get_member_ids(project_id)
    if not is_allowed(user, Action.PROJECT_VIEW, project_resource(project, member_ids)):
        raise NotFoundError("Project not found")
    return project, member_ids