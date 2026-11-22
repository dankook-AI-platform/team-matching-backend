from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """서비스 계층에서 던지는 에러. code는 웹에서 분기용으로 쓰는 고정 문자열."""

    def __init__(self, status: int, code: str, message: str):
        self.status = status
        self.code = code
        self.message = message


def not_found(what: str) -> AppError:
    return AppError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def forbidden(message: str = "권한이 없습니다.") -> AppError:
    return AppError(403, "FORBIDDEN", message)


def bad_request(code: str, message: str) -> AppError:
    return AppError(400, code, message)


def _error_body(code: str, message: str, details=None) -> dict:
    error = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    return {"success": False, "error": error}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return JSONResponse(status_code=exc.status, content=_error_body(exc.code, exc.message))

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"]), "message": e["msg"]} for e in exc.errors()]
        return JSONResponse(status_code=422, content=_error_body("VALIDATION_ERROR", "입력값이 올바르지 않습니다.", details))


def register_body_limit(app: FastAPI, max_bytes: int) -> None:
    """본문을 받기 전에 Content-Length로 큰 요청을 거절한다 (파일을 끝까지 받은 뒤 검사하면 늦다)."""

    @app.middleware("http")
    async def _body_limit(request: Request, call_next):
        length = request.headers.get("content-length", "")
        if length.isdigit() and int(length) > max_bytes:
            return JSONResponse(status_code=413, content=_error_body("REQUEST_TOO_LARGE", "요청이 너무 큽니다. 이미지는 10MB 이하만 올릴 수 있습니다."))
        return await call_next(request)
