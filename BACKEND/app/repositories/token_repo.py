from datetime import datetime, timezone

from sqlalchemy import delete, exists, select
from sqlalchemy.orm import Session

from app.models.token_blocklist import TokenBlocklist


class TokenRepository:
    def __init__(self, db: Session):
        self.db = db

    def is_blocked(self, jti: str) -> bool:
        return bool(
            self.db.scalar(select(exists().where(TokenBlocklist.jti == jti)))
        )

    def add(self, jti: str, expires_at: datetime) -> None:
        # Idempotent: logging out twice with the same token must not error
        if self.is_blocked(jti):
            return
        self.db.add(TokenBlocklist(jti=jti, expires_at=expires_at))
        self.db.flush()

    def purge_expired(self) -> int:
        """Expired tokens are rejected by signature check anyway, so their
        blocklist rows are dead weight. Call from a periodic job."""
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        result = self.db.execute(
            delete(TokenBlocklist).where(TokenBlocklist.expires_at < now)
        )
        return result.rowcount