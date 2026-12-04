import base64
import io

from PIL import Image, UnidentifiedImageError

from ..core.config import settings
from ..models.detector import get_detector
from ..schemas.detection import BoundingBox, DetectionItem, DetectionResponse, DetectionThresholds
from ..utils.errors import ApiError


def validate_image(data: bytes, content_type: str | None) -> Image.Image:
    if not data:
        raise ApiError('INVALID_IMAGE', 'File gambar kosong.', 400)

    if len(data) > settings.max_upload_bytes:
        raise ApiError(
            'IMAGE_TOO_LARGE',
            f'Ukuran gambar melebihi batas {settings.max_upload_mb} MB.',
            413,
        )

    allowed_formats = settings.allowed_content_types.get(content_type or '')
    if allowed_formats is None:
        raise ApiError('UNSUPPORTED_IMAGE_TYPE', 'Format gambar harus JPG, JPEG, atau PNG.', 415)

    try:
        with Image.open(io.BytesIO(data)) as probe:
            probe.verify()
        image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ApiError('INVALID_IMAGE', 'File bukan gambar yang valid.', 400) from exc

    if image.format not in allowed_formats:
        raise ApiError('INVALID_IMAGE', 'Isi file tidak sesuai dengan tipe gambar yang dikirim.', 400)

    return image.convert('RGB')


def _encode_annotated(annotated) -> str:
    rgb = annotated[:, :, ::-1]
    buffer = io.BytesIO()
    Image.fromarray(rgb).save(buffer, format='JPEG', quality=85)
    return base64.b64encode(buffer.getvalue()).decode('ascii')


def run_detection(data: bytes, content_type: str | None) -> DetectionResponse:
    image = validate_image(data, content_type)
    detector = get_detector()

    results = detector.predict(
        image,
        confidence=settings.confidence_threshold,
        iou=settings.iou_threshold,
    )
    result = results[0]
    height, width = result.orig_shape

    items = []
    boxes = result.boxes
    if boxes is not None:
        for box in boxes:
            confidence = float(box.conf[0])
            class_code = detector.class_names[int(box.cls[0])]
            x_min, y_min, x_max, y_max = (float(value) for value in box.xyxy[0].tolist())
            items.append(
                DetectionItem(
                    class_code=class_code,
                    confidence=round(confidence, 4),
                    needs_review=confidence < settings.review_confidence_threshold,
                    bbox=BoundingBox(
                        x_min=round(x_min, 2),
                        y_min=round(y_min, 2),
                        x_max=round(x_max, 2),
                        y_max=round(y_max, 2),
                    ),
                )
            )

    return DetectionResponse(
        detected_count=len(items),
        image_width=width,
        image_height=height,
        items=items,
        thresholds=DetectionThresholds(
            confidence=settings.confidence_threshold,
            review=settings.review_confidence_threshold,
        ),
        annotated_image_base64=_encode_annotated(result.plot()),
    )
