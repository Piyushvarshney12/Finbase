from sqlalchemy import case, func, or_, select, update
from sqlalchemy.orm import Session

from app.models.enums import TaskStatus
from app.models.project import ProjectMember
from app.models.task import Task


class TaskRepository:
    def __init__(self, db: Session):
        self.db = db

    def get(self, task_id: int) -> Task | None:
        return self.db.get(Task, task_id)

    def get_in_project(self, project_id: int, task_id: int) -> Task | None:
        """Scoped lookup: a task id from another project is simply 'not found'."""
        return self.db.scalar(
            select(Task).where(Task.id == task_id, Task.project_id == project_id)
        )

    def create(self, *, project_id: int, created_by_id: int, data: dict) -> Task:
        task = Task(project_id=project_id, created_by_id=created_by_id, **data)
        self.db.add(task)
        self.db.flush()
        self.db.refresh(task)
        return task

    def update(self, task: Task, changes: dict) -> Task:
        for field, value in changes.items():
            setattr(task, field, value)
        self.db.flush()
        self.db.refresh(task)
        return task

    def delete(self, task: Task) -> None:
        self.db.delete(task)
        self.db.flush()

    def list_for_project(
        self,
        project_id: int,
        *,
        offset: int,
        limit: int,
        search: str | None = None,
        status: str | None = None,
        priority: str | None = None,
        assignee_id: int | None = None,
    ) -> tuple[list[Task], int]:
        conditions = [Task.project_id == project_id]

        if status:
            conditions.append(Task.status == status)
        if priority:
            conditions.append(Task.priority == priority)
        if assignee_id is not None:
            conditions.append(Task.assignee_id == assignee_id)
        if search and search.strip():
            term = search.strip()
            # autoescape neutralizes % and _ typed by the user
            conditions.append(
                or_(
                    Task.title.contains(term, autoescape=True),
                    Task.description.contains(term, autoescape=True),
                )
            )

        total = self.db.scalar(
            select(func.count()).select_from(Task).where(*conditions)
        ) or 0

        items = list(
            self.db.scalars(
                select(Task)
                .where(*conditions)
                # id as tiebreaker keeps pages stable when timestamps collide
                .order_by(Task.created_at.desc(), Task.id.desc())
                .offset(offset)
                .limit(limit)
            )
        )
        return items, int(total)

    def unassign_user(self, project_id: int, user_id: int) -> int:
        """Used when a member is removed. Completed tasks keep their assignee
        as history; open tasks are unassigned."""
        result = self.db.execute(
            update(Task)
            .where(
                Task.project_id == project_id,
                Task.assignee_id == user_id,
                Task.status != TaskStatus.COMPLETED.value,
            )
            .values(assignee_id=None)
        )
        return result.rowcount

    # ---------- dashboard ----------

    def stats_for_user(self, user_id: int) -> tuple[int, int, int]:
        """Returns (total, completed, pending) across the user's visible projects.
        pending = todo + in_progress."""
        visible_ids = select(ProjectMember.project_id).where(
            ProjectMember.user_id == user_id
        )
        row = self.db.execute(
            select(
                func.count(Task.id),
                func.coalesce(
                    func.sum(
                        case((Task.status == TaskStatus.COMPLETED.value, 1), else_=0)
                    ),
                    0,
                ),
            ).where(Task.project_id.in_(visible_ids))
        ).one()
        total, completed = int(row[0]), int(row[1])
        return total, completed, total - completed