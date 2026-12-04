from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x_min: float
    y_min: float
    x_max: float
    y_max: float


class DetectionItem(BaseModel):
    class_code: str
    confidence: float = Field(ge=0, le=1)
    needs_review: bool
    bbox: BoundingBox


class DetectionThresholds(BaseModel):
    confidence: float
    review: float


class DetectionResponse(BaseModel):
    detected_count: int
    image_width: int
    image_height: int
    items: list[DetectionItem]
    thresholds: DetectionThresholds
    annotated_image_base64: str


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    class_count: int


class WasteClassItem(BaseModel):
    class_code: str
