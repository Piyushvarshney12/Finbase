from typing import Any

from sqlalchemy.orm import Session

from app.authorization import Action, authorize
from app.authorization.context import task_attrs, task_resource
from app.core.exceptions import NotFoundError, UnprocessableError
from app.core.logging import get_logger
from app.models.enums import TaskStatus
from app.models.project import Project
from app.models.task import Task
from app.repositories import ProjectRepository, TaskRepository
from app.schemas.task import TaskCreate, TaskFilters, TaskUpdate
from app.services.project_access import load_project_context

logger = get_logger(__name__)

NON_NULLABLE_FIELDS = ("title", "priority", "status")


class TaskService:
    def __init__(self, db: Session):
        self.db = db
        self.projects = ProjectRepository(db)
        self.tasks = TaskRepository(db)

    # ---------- helpers ----------

    @staticmethod
    def _validate_assignee(assignee_id: int | None, member_ids: list[int]) -> None:
        if assignee_id is not None and assignee_id not in member_ids:
            raise UnprocessableError(
                "Assignee must be a member of the project", {"field": "assignee_id"}
            )

    @staticmethod
    def _authorize_if_completed(
        user: Any, state: dict, project: Project, member_ids: list[int]
    ) -> None:
        """Completion rules are checked against the task state AFTER the change,
        so 'assign + complete' in one request works and 'unassign + complete' fails."""
        if state["status"] == TaskStatus.COMPLETED.value:
            authorize(
                user, Action.TASK_COMPLETE, task_resource(state, project, member_ids)
            )

    def _get_task(self, project_id: int, task_id: int) -> Task:
        task = self.tasks.get_in_project(project_id, task_id)
        if task is None:
            raise NotFoundError("Task not found")
        return task

    # ---------- use cases ----------

    def create_task(self, user: Any, project_id: int, data: TaskCreate) -> Task:
        project, member_ids = load_project_context(self.projects, user, project_id)

        payload = data.model_dump()
        proposed = {"id": None, "created_by_id": user.id, **payload}
        authorize(user, Action.TASK_CREATE, task_resource(proposed, project, member_ids))

        self._validate_assignee(payload["assignee_id"], member_ids)
        self._authorize_if_completed(user, proposed, project, member_ids)

        task = self.tasks.create(
            project_id=project.id, created_by_id=user.id, data=payload
        )
        self.db.commit()
        logger.info("Task created: id=%s project=%s by=%s", task.id, project.id, user.id)
        return task

    def get_task(self, user: Any, project_id: int, task_id: int) -> Task:
        project, member_ids = load_project_context(self.projects, user, project_id)
        task = self._get_task(project.id, task_id)
        authorize(
            user, Action.TASK_VIEW, task_resource(task_attrs(task), project, member_ids)
        )
        return task

    def list_tasks(
        self, user: Any, project_id: int, filters: TaskFilters
    ) -> tuple[list[Task], int]:
        project, member_ids = load_project_context(self.projects, user, project_id)
        authorize(
            user,
            Action.TASK_VIEW,
            task_resource({"id": None, "status": None, "assignee_id": None,
                           "created_by_id": None, "title": None,
                           "description": None, "due_date": None},
                          project, member_ids),
        )
        return self.tasks.list_for_project(
            project.id,
            offset=filters.offset,
            limit=filters.page_size,
            search=filters.search,
            status=filters.status.value if filters.status else None,
            priority=filters.priority.value if filters.priority else None,
            assignee_id=filters.assignee_id,
        )

    def update_task(
        self, user: Any, project_id: int, task_id: int, data: TaskUpdate
    ) -> Task:
        project, member_ids = load_project_context(self.projects, user, project_id)
        task = self._get_task(project.id, task_id)

        current = task_attrs(task)
        authorize(user, Action.TASK_UPDATE, task_resource(current, project, member_ids))

        changes = data.model_dump(exclude_unset=True)
        for field in NON_NULLABLE_FIELDS:
            if field in changes and changes[field] is None:
                raise UnprocessableError(f"{field} cannot be null", {"field": field})
        if "assignee_id" in changes:
            self._validate_assignee(changes["assignee_id"], member_ids)

        self._authorize_if_completed(
            user, {**current, **changes}, project, member_ids
        )

        task = self.tasks.update(task, changes)
        self.db.commit()
        logger.info("Task updated: id=%s by=%s fields=%s", task.id, user.id, sorted(changes))
        return task

    def delete_task(self, user: Any, project_id: int, task_id: int) -> None:
        project, member_ids = load_project_context(self.projects, user, project_id)
        task = self._get_task(project.id, task_id)
        authorize(
            user, Action.TASK_DELETE, task_resource(task_attrs(task), project, member_ids)
        )

        self.tasks.delete(task)
        self.db.commit()
        logger.info("Task deleted: id=%s by=%s", task_id, user.id)