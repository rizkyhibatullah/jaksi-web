from fastapi import APIRouter, File, UploadFile

from ..core.config import settings
from ..models.detector import get_detector
from ..schemas.detection import DetectionResponse, HealthResponse, WasteClassItem
from ..services.detection import run_detection

router = APIRouter()


@router.get('/health', response_model=HealthResponse)
def health():
    detector = get_detector()
    return HealthResponse(
        status='ok',
        model_loaded=True,
        class_count=len(detector.class_names),
    )


@router.get('/waste-classes', response_model=list[WasteClassItem])
def waste_classes():
    detector = get_detector()
    return [WasteClassItem(class_code=name) for name in sorted(detector.class_names.values())]


@router.post('/detect', response_model=DetectionResponse)
def detect(file: UploadFile = File(...)):
    data = file.file.read(settings.max_upload_bytes + 1)
    return run_detection(data, file.content_type)
