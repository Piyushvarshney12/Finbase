from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, ProjectServiceDep
from app.api.responses import ok, paginated
from app.schemas.common import ApiResponse, PaginatedResponse
from app.schemas.project import (
    MemberAdd,
    MemberRead,
    ProjectCreate,
    ProjectDetail,
    ProjectFilters,
    ProjectListItem,
    ProjectRead,
    ProjectUpdate,
)

router = APIRouter()


@router.post(
    "",
    response_model=ApiResponse[ProjectRead],
    status_code=status.HTTP_201_CREATED,
    summary="Create a project (caller becomes the owner)",
)
def create_project(data: ProjectCreate, user: CurrentUser, service: ProjectServiceDep):
    project = service.create_project(user, data)
    return ok(ProjectRead.model_validate(project), "Project created")


@router.get(
    "",
    response_model=PaginatedResponse[ProjectListItem],
    summary="List projects the user is a member of",
)
def list_projects(
    user: CurrentUser,
    service: ProjectServiceDep,
    filters: Annotated[ProjectFilters, Query()],
):
    items, total = service.list_projects(
        user,
        filters,
        status=filters.status.value if filters.status else None,
        search=filters.search,
    )
    return paginated(items, total, filters)


@router.get(
    "/{project_id}",
    response_model=ApiResponse[ProjectDetail],
    summary="Project details including members",
)
def get_project(project_id: int, user: CurrentUser, service: ProjectServiceDep):
    return ok(service.get_project_detail(user, project_id))


@router.patch(
    "/{project_id}",
    response_model=ApiResponse[ProjectRead],
    summary="Update a project (owner only)",
    responses={403: {"description": "Only the owner may update"}},
)
def update_project(
    project_id: int,
    data: ProjectUpdate,
    user: CurrentUser,
    service: ProjectServiceDep,
):
    project = service.update_project(user, project_id, data)
    return ok(ProjectRead.model_validate(project), "Project updated")


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project (owner only)",
    responses={403: {"description": "Only the owner may delete"}},
)
def delete_project(project_id: int, user: CurrentUser, service: ProjectServiceDep):
    service.delete_project(user, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- members ----------

@router.get(
    "/{project_id}/members",
    response_model=ApiResponse[list[MemberRead]],
    summary="List project members",
)
def list_members(project_id: int, user: CurrentUser, service: ProjectServiceDep):
    return ok(service.list_members(user, project_id))


@router.post(
    "/{project_id}/members",
    response_model=ApiResponse[list[MemberRead]],
    status_code=status.HTTP_201_CREATED,
    summary="Add a member by email (owner only)",
    responses={409: {"description": "Already a member"}},
)
def add_member(
    project_id: int,
    data: MemberAdd,
    user: CurrentUser,
    service: ProjectServiceDep,
):
    members = service.add_member(user, project_id, data.email)
    return ok(members, "Member added")


@router.delete(
    "/{project_id}/members/{user_id}",
    response_model=ApiResponse[list[MemberRead]],
    summary="Remove a member (owner only)",
)
def remove_member(
    project_id: int,
    user_id: int,
    user: CurrentUser,
    service: ProjectServiceDep,
):
    members = service.remove_member(user, project_id, user_id)
    return ok(members, "Member removed")