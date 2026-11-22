"""업로드 이미지 점검: 형식·용량·해상도. 파일 이름·헤더 대신 실제 내용으로 판별한다.

용량이 작아도 해상도가 매우 큰 이미지(압축 폭탄)는 분석 중 메모리를 크게 쓰므로 여기서 막는다.
"""

import io

from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.errors import bad_request

_MIME_BY_FORMAT = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}
MAX_PIXELS = 20_000_000  # 긴 스크롤 캡처(1290×10000 정도)까지 허용
MIN_SIDE = 200  # 이보다 작으면 글자를 읽을 수 없다


def detect_mime_type(image: bytes) -> str:
    if not image:
        raise bad_request("IMAGE_EMPTY", "이미지가 비어 있습니다.")
    if len(image) > get_settings().max_image_bytes:
        raise bad_request("IMAGE_TOO_LARGE", "이미지는 10MB 이하만 올릴 수 있습니다.")
    try:
        with Image.open(io.BytesIO(image)) as im:  # 크기만 읽고 픽셀은 풀지 않는다
            image_format, (width, height) = im.format, im.size
    except Image.DecompressionBombError as exc:
        raise bad_request("IMAGE_TOO_LARGE", "이미지 해상도가 너무 큽니다.") from exc
    except (UnidentifiedImageError, OSError) as exc:
        raise bad_request("IMAGE_FORMAT", "PNG, JPEG, WEBP 이미지만 올릴 수 있습니다.") from exc

    if image_format not in _MIME_BY_FORMAT:
        raise bad_request("IMAGE_FORMAT", "PNG, JPEG, WEBP 이미지만 올릴 수 있습니다.")
    if width * height > MAX_PIXELS:
        raise bad_request("IMAGE_TOO_LARGE", "이미지 해상도가 너무 큽니다.")
    if min(width, height) < MIN_SIDE:
        raise bad_request("IMAGE_TOO_SMALL", "이미지가 너무 작아 글자를 읽을 수 없습니다.")
    return _MIME_BY_FORMAT[image_format]
