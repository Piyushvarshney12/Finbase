from typing import Any, Sequence

from app.schemas.common import (
    ApiResponse,
    PaginatedResponse,
    PaginationMeta,
    PaginationParams,
)


def ok(data: Any = None, message: str | None = None) -> ApiResponse[Any]:
    return ApiResponse[Any](data=data, message=message)


def paginated(
    items: Sequence[Any], total: int, params: PaginationParams
) -> PaginatedResponse[Any]:
    return PaginatedResponse[Any](
        data=list(items),
        meta=PaginationMeta.build(params.page, params.page_size, total),
    )