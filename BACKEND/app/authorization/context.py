from typing import Any, Iterable


def subject_attrs(user: Any) -> dict[str, Any]:
    return {"id": user.id, "is_active": user.is_active}


def project_resource(project: Any, member_ids: Iterable[int]) -> dict[str, Any]:
    """Resource for project-level actions."""
    return {
        "project": {
            "id": project.id,
            "owner_id": project.owner_id,
            "status": project.status,
            "member_ids": list(member_ids),
        }
    }


def task_attrs(task: Any) -> dict[str, Any]:
    """Snapshot of a task's current attributes. For updates, the service merges
    the proposed changes into this dict before authorizing completion."""
    return {
        "id": getattr(task, "id", None),
        "status": task.status,
        "assignee_id": task.assignee_id,
        "created_by_id": task.created_by_id,
        "title": task.title,
        "description": task.description,
        "due_date": task.due_date,
    }


def task_resource(
    task: dict[str, Any], project: Any, member_ids: Iterable[int]
) -> dict[str, Any]:
    """Resource for task-level actions (project context plus task attributes)."""
    resource = project_resource(project, member_ids)
    resource["task"] = task
    return resource