// Enum values must match the backend (app/models/enums.py).

export const TASK_STATUSES = ["todo", "in_progress", "completed"];
export const TASK_PRIORITIES = ["low", "medium", "high"];
export const PROJECT_STATUSES = ["active", "archived"];

/**
 * Reference shapes of API objects (documentation only, picked up by editors).
 *
 * @typedef {"todo" | "in_progress" | "completed"} TaskStatus
 * @typedef {"low" | "medium" | "high"} TaskPriority
 * @typedef {"active" | "archived"} ProjectStatus
 *
 * @typedef {Object} User
 * @property {number} id
 * @property {string} email
 * @property {string} full_name
 * @property {boolean} is_active
 * @property {string} created_at
 *
 * @typedef {Object} Project
 * @property {number} id
 * @property {string} name
 * @property {string | null} description
 * @property {ProjectStatus} status
 * @property {number} owner_id
 * @property {string} created_at
 * @property {string} updated_at
 * @property {number} [member_count]   Present on list items
 * @property {number} [task_count]     Present on list items
 * @property {Member[]} [members]      Present on project details
 *
 * @typedef {Object} Member
 * @property {number} user_id
 * @property {string} email
 * @property {string} full_name
 * @property {boolean} is_owner
 * @property {string} joined_at
 *
 * @typedef {Object} Task
 * @property {number} id
 * @property {number} project_id
 * @property {string} title
 * @property {string | null} description
 * @property {TaskStatus} status
 * @property {TaskPriority} priority
 * @property {string | null} due_date          YYYY-MM-DD
 * @property {number | null} assignee_id
 * @property {number} created_by_id
 * @property {string} created_at
 * @property {string} updated_at
 *
 * @typedef {Object} PaginationMeta
 * @property {number} page
 * @property {number} page_size
 * @property {number} total
 * @property {number} total_pages
 *
 * @typedef {Object} DashboardStats
 * @property {number} total_projects
 * @property {number} active_projects
 * @property {number} total_tasks
 * @property {number} completed_tasks
 * @property {number} pending_tasks
 */