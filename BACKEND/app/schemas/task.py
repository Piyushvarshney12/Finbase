from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.models.enums import TaskPriority, TaskStatus
from app.schemas.common import PaginationParams

TaskTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class TaskCreate(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    title: TaskTitle
    description: str | None = None
    assignee_id: int | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    status: TaskStatus = TaskStatus.TODO
    due_date: date | None = None


class TaskUpdate(BaseModel):
    """Partial update. The service uses model_fields_set, so an explicit
    `"assignee_id": null` (unassign) differs from omitting the field."""

    model_config = ConfigDict(use_enum_values=True)

    title: TaskTitle | None = None
    description: str | None = None
    assignee_id: int | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: date | None = None

    @model_validator(mode="after")
    def at_least_one_field(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update")
        return self


class TaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    due_date: date | None
    assignee_id: int | None
    created_by_id: int
    created_at: datetime
    updated_at: datetime


class TaskFilters(PaginationParams):
    """Query parameters for GET /projects/{id}/tasks"""

    search: str | None = Field(None, max_length=100)
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee_id: int | None = None