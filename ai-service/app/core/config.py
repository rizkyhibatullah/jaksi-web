import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent


def _resolve_model_path(value):
    path = Path(value).expanduser()
    if not path.is_absolute():
        path = (BASE_DIR / path).resolve()
    return path


@dataclass(frozen=True)
class Settings:
    model_path: Path = field(default_factory=lambda: _resolve_model_path(os.getenv('MODEL_PATH', 'weights/best.pt')))
    device: str = field(default_factory=lambda: os.getenv('MODEL_DEVICE', 'cpu'))
    confidence_threshold: float = field(default_factory=lambda: float(os.getenv('CONFIDENCE_THRESHOLD', '0.25')))
    iou_threshold: float = field(default_factory=lambda: float(os.getenv('IOU_THRESHOLD', '0.45')))
    review_confidence_threshold: float = field(
        default_factory=lambda: float(os.getenv('REVIEW_CONFIDENCE_THRESHOLD', '0.5'))
    )
    max_upload_mb: int = field(default_factory=lambda: int(os.getenv('MAX_UPLOAD_MB', '10')))
    allowed_content_types: dict = field(
        default_factory=lambda: {
            'image/jpeg': {'JPEG'},
            'image/png': {'PNG'},
        }
    )

    @property
    def max_upload_bytes(self):
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
