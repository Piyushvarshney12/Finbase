from dataclasses import dataclass
from pathlib import Path

import yaml

from app.authorization.actions import Action
from app.core.config import settings

BINARY_OPS = {"eq", "ne", "in", "not_in"}
UNARY_OPS = {"is_null", "not_null", "truthy", "falsy"}
EFFECTS = {"allow", "deny"}
ON_DENY = {"forbidden", "unprocessable"}
WILDCARD = "*"

_BACKEND_ROOT = Path(__file__).resolve().parents[2]


class PolicyConfigError(Exception):
    pass


@dataclass(frozen=True)
class Policy:
    id: str
    action: str
    effect: str
    condition: dict
    message: str
    on_deny: str = "forbidden"


def _validate_condition(cond: object, policy_id: str) -> None:
    if not isinstance(cond, dict) or not cond:
        raise PolicyConfigError(f"[{policy_id}] condition must be a non-empty mapping")

    if "all" in cond or "any" in cond:
        key = "all" if "all" in cond else "any"
        children = cond[key]
        if len(cond) != 1 or not isinstance(children, list) or not children:
            raise PolicyConfigError(f"[{policy_id}] '{key}' must be a non-empty list")
        for child in children:
            _validate_condition(child, policy_id)
        return

    op = cond.get("op")
    if "left" not in cond or op not in BINARY_OPS | UNARY_OPS:
        raise PolicyConfigError(f"[{policy_id}] invalid condition: {cond}")
    if op in BINARY_OPS and "right" not in cond:
        raise PolicyConfigError(f"[{policy_id}] operator '{op}' needs a 'right' operand")


def load_policies(path: str | None = None) -> list[Policy]:
    file_path = Path(path or settings.POLICY_FILE)
    if not file_path.is_absolute():
        file_path = _BACKEND_ROOT / file_path

    try:
        raw = yaml.safe_load(file_path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise PolicyConfigError(f"Cannot load policy file {file_path}: {exc}") from exc

    if not isinstance(raw, dict) or not isinstance(raw.get("policies"), list):
        raise PolicyConfigError("Policy file must contain a 'policies' list")

    valid_actions = {a.value for a in Action} | {WILDCARD}
    policies: list[Policy] = []
    seen: set[str] = set()

    for item in raw["policies"]:
        pid = item.get("id")
        if not pid or pid in seen:
            raise PolicyConfigError(f"Missing or duplicate policy id: {pid!r}")
        seen.add(pid)

        if item.get("action") not in valid_actions:
            raise PolicyConfigError(f"[{pid}] unknown action: {item.get('action')!r}")
        if item.get("effect") not in EFFECTS:
            raise PolicyConfigError(f"[{pid}] effect must be one of {sorted(EFFECTS)}")
        on_deny = item.get("on_deny", "forbidden")
        if on_deny not in ON_DENY:
            raise PolicyConfigError(f"[{pid}] on_deny must be one of {sorted(ON_DENY)}")

        _validate_condition(item.get("condition"), pid)

        policies.append(
            Policy(
                id=pid,
                action=item["action"],
                effect=item["effect"],
                condition=item["condition"],
                message=item.get("message", "Action not permitted"),
                on_deny=on_deny,
            )
        )
    return policies