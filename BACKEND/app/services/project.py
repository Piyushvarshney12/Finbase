from typing import Any

from sqlalchemy.orm import Session

from app.authorization import Action, authorize
from app.authorization.context import project_resource
from app.core.exceptions import ConflictError, NotFoundError, UnprocessableError
from app.core.logging import get_logger
from app.models.project import Project
from app.repositories import ProjectRepository, TaskRepository, UserRepository
from app.schemas.common import PaginationParams
from app.schemas.project import (
    MemberRead,
    ProjectCreate,
    ProjectDetail,
    ProjectListItem,
    ProjectRead,
    ProjectUpdate,
)
from app.services.project_access import load_project_context

logger = get_logger(__name__)

NON_NULLABLE_FIELDS = {"name", "status"}


class ProjectService:
    def __init__(self, db: Session):
        self.db = db
        self.projects = ProjectRepository(db)
        self.tasks = TaskRepository(db)
        self.users = UserRepository(db)

    # ---------- helpers ----------

    def _member_reads(self, project: Project) -> list[MemberRead]:
        return [
            MemberRead(
                user_id=user.id,
                email=user.email,
                full_name=user.full_name,
                is_owner=user.id == project.owner_id,
                joined_at=member.joined_at,
            )
            for member, user in self.projects.get_members_detail(project.id)
        ]

    # ---------- projects ----------

    def create_project(self, user: Any, data: ProjectCreate) -> Project:
        # Any authenticated user may create a project, and becomes its owner
        project = self.projects.create(
            name=data.name, description=data.description, owner_id=user.id
        )
        self.db.commit()
        logger.info("Project created: id=%s owner=%s", project.id, user.id)
        return project

    def list_projects(
        self,
        user: Any,
        params: PaginationParams,
        *,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[ProjectListItem], int]:
        rows, total = self.projects.list_for_user(
            user.id,
            offset=params.offset,
            limit=params.page_size,
            status=status,
            search=search,
        )
        items = [
            ProjectListItem(
                **ProjectRead.model_validate(p).model_dump(),
                member_count=members,
                task_count=tasks,
            )
            for p, members, tasks in rows
        ]
        return items, total

    def get_project_detail(self, user: Any, project_id: int) -> ProjectDetail:
        project, _ = load_project_context(self.projects, user, project_id)
        return ProjectDetail(
            **ProjectRead.model_validate(project).model_dump(),
            members=self._member_reads(project),
        )

    def update_project(
        self, user: Any, project_id: int, data: ProjectUpdate
    ) -> Project:
        project, member_ids = load_project_context(self.projects, user, project_id)
        authorize(user, Action.PROJECT_UPDATE, project_resource(project, member_ids))

        changes = data.model_dump(exclude_unset=True)
        for field in NON_NULLABLE_FIELDS & changes.keys():
            if changes[field] is None:
                raise UnprocessableError(f"{field} cannot be null", {"field": field})

        project = self.projects.update(project, changes)
        self.db.commit()
        logger.info("Project updated: id=%s by=%s", project.id, user.id)
        return project

    def delete_project(self, user: Any, project_id: int) -> None:
        project, member_ids = load_project_context(self.projects, user, project_id)
        authorize(user, Action.PROJECT_DELETE, project_resource(project, member_ids))

        self.projects.delete(project)
        self.db.commit()
        logger.info("Project deleted: id=%s by=%s", project_id, user.id)

    # ---------- members ----------

    def list_members(self, user: Any, project_id: int) -> list[MemberRead]:
        project, _ = load_project_context(self.projects, user, project_id)
        return self._member_reads(project)

    def add_member(self, user: Any, project_id: int, email: str) -> list[MemberRead]:
        project, member_ids = load_project_context(self.projects, user, project_id)
        authorize(
            user, Action.PROJECT_MANAGE_MEMBERS, project_resource(project, member_ids)
        )

        target = self.users.get_by_email(email)
        if target is None:
            raise NotFoundError("No user found with that email")
        if not target.is_active:
            raise UnprocessableError("That user's account is inactive")
        if target.id in member_ids:
            raise ConflictError("User is already a member of this project")

        self.projects.add_member(project.id, target.id)
        self.db.commit()
        logger.info("Member added: project=%s user=%s by=%s", project.id, target.id, user.id)
        return self._member_reads(project)

    def remove_member(
        self, user: Any, project_id: int, target_user_id: int
    ) -> list[MemberRead]:
        project, member_ids = load_project_context(self.projects, user, project_id)
        authorize(
            user, Action.PROJECT_MANAGE_MEMBERS, project_resource(project, member_ids)
        )

        if target_user_id == project.owner_id:
            raise UnprocessableError("The project owner cannot be removed")
        if target_user_id not in member_ids:
            raise NotFoundError("User is not a member of this project")

        # One transaction: remove the membership and release their open tasks
        self.projects.remove_member(project.id, target_user_id)
        released = self.tasks.unassign_user(project.id, target_user_id)
        self.db.commit()
        logger.info(
            "Member removed: project=%s user=%s tasks_unassigned=%s",
            project.id, target_user_id, released,
        )
        return self._member_reads(project)