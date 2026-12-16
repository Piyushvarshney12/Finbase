from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, TaskServiceDep
from app.api.responses import ok, paginated
from app.schemas.common import ApiResponse, PaginatedResponse
from app.schemas.task import TaskCreate, TaskFilters, TaskRead, TaskUpdate

# Mounted at /projects/{project_id}/tasks in api/v1/router.py
router = APIRouter()


@router.post(
    "",
    response_model=ApiResponse[TaskRead],
    status_code=status.HTTP_201_CREATED,
    summary="Create a task (project members only)",
)
def create_task(
    project_id: int,
    data: TaskCreate,
    user: CurrentUser,
    service: TaskServiceDep,
):
    task = service.create_task(user, project_id, data)
    return ok(TaskRead.model_validate(task), "Task created")


@router.get(
    "",
    response_model=PaginatedResponse[TaskRead],
    summary="List tasks with search, filters and pagination",
)
def list_tasks(
    project_id: int,
    user: CurrentUser,
    service: TaskServiceDep,
    filters: Annotated[TaskFilters, Query()],
):
    tasks, total = service.list_tasks(user, project_id, filters)
    return paginated([TaskRead.model_validate(t) for t in tasks], total, filters)


@router.get(
    "/{task_id}",
    response_model=ApiResponse[TaskRead],
    summary="Task details",
)
def get_task(
    project_id: int, task_id: int, user: CurrentUser, service: TaskServiceDep
):
    return ok(TaskRead.model_validate(service.get_task(user, project_id, task_id)))


@router.patch(
    "/{task_id}",
    response_model=ApiResponse[TaskRead],
    summary="Update a task (creator or assignee only)",
    responses={
        403: {"description": "Not the creator or assignee"},
        422: {"description": "Validation or completion rule failed"},
    },
)
def update_task(
    project_id: int,
    task_id: int,
    data: TaskUpdate,
    user: CurrentUser,
    service: TaskServiceDep,
):
    task = service.update_task(user, project_id, task_id, data)
    return ok(TaskRead.model_validate(task), "Task updated")


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task (owner only, status must be Todo)",
    responses={403: {"description": "Not the owner, or task is not in Todo"}},
)
def delete_task(
    project_id: int, task_id: int, user: CurrentUser, service: TaskServiceDep
):
    service.delete_task(user, project_id, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)