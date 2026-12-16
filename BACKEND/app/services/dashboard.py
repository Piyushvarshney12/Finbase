from typing import Any

from sqlalchemy.orm import Session

from app.repositories import ProjectRepository, TaskRepository
from app.schemas.dashboard import DashboardStats


class DashboardService:
    def __init__(self, db: Session):
        self.projects = ProjectRepository(db)
        self.tasks = TaskRepository(db)

    def get_stats(self, user: Any) -> DashboardStats:
        """Stats cover only projects the user is a member of (project:view rule)."""
        total_projects, active_projects = self.projects.stats_for_user(user.id)
        total_tasks, completed, pending = self.tasks.stats_for_user(user.id)
        return DashboardStats(
            total_projects=total_projects,
            active_projects=active_projects,
            total_tasks=total_tasks,
            completed_tasks=completed,
            pending_tasks=pending,
        )