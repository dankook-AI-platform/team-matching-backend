from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    """모든 성공 응답의 공통 형태: {"success": true, "data": ...}"""

    success: bool = True
    data: T


def ok(data) -> dict:
    return {"success": True, "data": data}
