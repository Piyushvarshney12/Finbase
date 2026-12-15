from dataclasses import dataclass
from functools import lru_cache
from typing import Any

from app.authorization.actions import Action
from app.authorization.context import subject_attrs
from app.authorization.policies import WILDCARD, Policy, load_policies
from app.core.exceptions import ForbiddenError, UnprocessableError
from app.core.logging import get_logger

logger = get_logger(__name__)


@dataclass(frozen=True)
class Decision:
    allowed: bool
    reason: str
    policy_id: str | None = None
    on_deny: str = "forbidden"


class PolicyEngine:
    def __init__(self, policies: list[Policy]):
        self._policies = policies

    # ---------- condition evaluation ----------

    @staticmethod
    def _resolve(operand: Any, env: dict[str, Any]) -> Any:
        if isinstance(operand, str) and operand.startswith("$"):
            current: Any = env
            for part in operand[1:].split("."):
                if not isinstance(current, dict):
                    return None
                current = current.get(part)
            return current
        return operand

    def _check(self, cond: dict, env: dict[str, Any]) -> bool:
        if "all" in cond:
            return all(self._check(c, env) for c in cond["all"])
        if "any" in cond:
            return any(self._check(c, env) for c in cond["any"])

        op = cond["op"]
        left = self._resolve(cond["left"], env)
        right = self._resolve(cond.get("right"), env)

        if op == "eq":
            return left == right
        if op == "ne":
            return left != right
        if op == "in":
            return isinstance(right, (list, tuple, set)) and left in right
        if op == "not_in":
            return not (isinstance(right, (list, tuple, set)) and left in right)
        if op == "is_null":
            return left is None
        if op == "not_null":
            return left is not None
        if op in ("truthy", "falsy"):
            value = left.strip() if isinstance(left, str) else left
            return bool(value) if op == "truthy" else not value
        return False  # unreachable: operators are validated at load time

    # ---------- decision ----------

    def evaluate(self, user: Any, action: Action, resource: dict[str, Any]) -> Decision:
        env = {**resource, "user": subject_attrs(user)}
        applicable = [p for p in self._policies if p.action in (action.value, WILDCARD)]

        # Deny overrides allow
        for p in applicable:
            if p.effect == "deny" and self._check(p.condition, env):
                return Decision(False, p.message, p.id, p.on_deny)

        for p in applicable:
            if p.effect == "allow" and self._check(p.condition, env):
                return Decision(True, "Allowed", p.id)

        # Default deny; reuse the first allow policy's message for a useful reason
        fallback = next((p for p in applicable if p.effect == "allow"), None)
        return Decision(
            False,
            fallback.message if fallback else "Action not permitted",
            fallback.id if fallback else None,
        )

    def authorize(self, user: Any, action: Action, resource: dict[str, Any]) -> None:
        decision = self.evaluate(user, action, resource)
        if decision.allowed:
            return

        logger.info(
            "Authorization denied: user=%s action=%s policy=%s",
            getattr(user, "id", None), action.value, decision.policy_id,
        )
        details = {"policy": decision.policy_id, "action": action.value}
        if decision.on_deny == "unprocessable":
            raise UnprocessableError(decision.reason, details)
        raise ForbiddenError(decision.reason, details)


@lru_cache
def get_engine() -> PolicyEngine:
    return PolicyEngine(load_policies())


def authorize(user: Any, action: Action, resource: dict[str, Any]) -> None:
    """Raises ForbiddenError / UnprocessableError when the action is not permitted."""
    get_engine().authorize(user, action, resource)


def is_allowed(user: Any, action: Action, resource: dict[str, Any]) -> bool:
    """Boolean variant, handy for UI hints like 'can the user edit this?'"""
    return get_engine().evaluate(user, action, resource).allowed