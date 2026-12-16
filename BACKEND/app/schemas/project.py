from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

from app.models.enums import ProjectStatus
from app.schemas.common import PaginationParams

ProjectName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]


class ProjectCreate(BaseModel):
    name: ProjectName
    description: str | None = None


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    name: ProjectName | None = None
    description: str | None = None
    status: ProjectStatus | None = None

    @model_validator(mode="after")
    def at_least_one_field(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update")
        return self


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    status: ProjectStatus
    owner_id: int
    created_at: datetime
    updated_at: datetime


class ProjectListItem(ProjectRead):
    """Adds counts so the project listing page needs no extra requests."""

    member_count: int = 0
    task_count: int = 0


class MemberAdd(BaseModel):
    email: EmailStr


class MemberRead(BaseModel):
    user_id: int
    email: EmailStr
    full_name: str
    is_owner: bool
    joined_at: datetime


class ProjectDetail(ProjectRead):
    members: list[MemberRead] = []

class ProjectFilters(PaginationParams):
    """Query parameters for GET /projects"""

    status: ProjectStatus | None = None
    search: str | None = Field(None, max_length=100)