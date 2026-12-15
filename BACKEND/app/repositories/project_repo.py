from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.enums import ProjectStatus
from app.models.project import Project, ProjectMember
from app.models.task import Task
from app.models.user import User


class ProjectRepository:
    def __init__(self, db: Session):
        self.db = db

    # ---------- projects ----------

    def get(self, project_id: int) -> Project | None:
        return self.db.get(Project, project_id)

    def create(self, *, name: str, description: str | None, owner_id: int) -> Project:
        project = Project(name=name, description=description, owner_id=owner_id)
        self.db.add(project)
        self.db.flush()  # need project.id for the membership row

        # The owner is also stored as a member (see models design notes)
        self.db.add(ProjectMember(project_id=project.id, user_id=owner_id))
        self.db.flush()
        self.db.refresh(project)
        return project

    def update(self, project: Project, changes: dict) -> Project:
        for field, value in changes.items():
            setattr(project, field, value)
        self.db.flush()
        self.db.refresh(project)
        return project

    def delete(self, project: Project) -> None:
        # Members are removed by the ORM cascade, tasks by the DB's ON DELETE CASCADE
        self.db.delete(project)
        self.db.flush()

    def list_for_user(
        self,
        user_id: int,
        *,
        offset: int,
        limit: int,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[tuple[Project, int, int]], int]:
        """Projects the user is a member of, as (project, member_count, task_count).
        This SQL filter is the list-scale equivalent of the project:view policy."""
        visible_ids = select(ProjectMember.project_id).where(
            ProjectMember.user_id == user_id
        )
        conditions = [Project.id.in_(visible_ids)]
        if status:
            conditions.append(Project.status == status)
        if search and search.strip():
            conditions.append(
                Project.name.contains(search.strip(), autoescape=True)
            )

        # Correlated subqueries: counts come back in the same query (no N+1)
        member_count = (
            select(func.count())
            .select_from(ProjectMember)
            .where(ProjectMember.project_id == Project.id)
            .correlate(Project)
            .scalar_subquery()
        )
        task_count = (
            select(func.count())
            .select_from(Task)
            .where(Task.project_id == Project.id)
            .correlate(Project)
            .scalar_subquery()
        )

        total = self.db.scalar(
            select(func.count()).select_from(Project).where(*conditions)
        ) or 0

        rows = self.db.execute(
            select(Project, member_count, task_count)
            .where(*conditions)
            .order_by(Project.updated_at.desc(), Project.id.desc())
            .offset(offset)
            .limit(limit)
        ).all()

        return [(p, int(m), int(t)) for p, m, t in rows], int(total)

    # ---------- membership ----------

    def get_member_ids(self, project_id: int) -> list[int]:
        """Feeds the PBAC context ($project.member_ids)."""
        return list(
            self.db.scalars(
                select(ProjectMember.user_id).where(
                    ProjectMember.project_id == project_id
                )
            )
        )

    def get_member(self, project_id: int, user_id: int) -> ProjectMember | None:
        return self.db.get(ProjectMember, (project_id, user_id))

    def get_members_detail(self, project_id: int) -> list[tuple[ProjectMember, User]]:
        rows = self.db.execute(
            select(ProjectMember, User)
            .join(User, User.id == ProjectMember.user_id)
            .where(ProjectMember.project_id == project_id)
            .order_by(ProjectMember.joined_at, User.id)
        ).all()
        return [(m, u) for m, u in rows]

    def add_member(self, project_id: int, user_id: int) -> ProjectMember:
        member = ProjectMember(project_id=project_id, user_id=user_id)
        self.db.add(member)
        self.db.flush()
        self.db.refresh(member)
        return member

    def remove_member(self, project_id: int, user_id: int) -> bool:
        member = self.get_member(project_id, user_id)
        if member is None:
            return False
        self.db.delete(member)
        self.db.flush()
        return True

    # ---------- dashboard ----------

    def stats_for_user(self, user_id: int) -> tuple[int, int]:
        """Returns (total_projects, active_projects) among visible projects."""
        visible_ids = select(ProjectMember.project_id).where(
            ProjectMember.user_id == user_id
        )
        row = self.db.execute(
            select(
                func.count(Project.id),
                func.coalesce(
                    func.sum(
                        case((Project.status == ProjectStatus.ACTIVE.value, 1), else_=0)
                    ),
                    0,
                ),
            ).where(Project.id.in_(visible_ids))
        ).one()
        return int(row[0]), int(row[1])