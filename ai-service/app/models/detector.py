from pathlib import Path

from ultralytics import YOLO

from ..core.config import settings


class Detector:
    def __init__(self, model_path: Path):
        if not model_path.exists():
            raise FileNotFoundError(f'File model tidak ditemukan: {model_path}')
        self._model = YOLO(str(model_path))
        self.class_names = {int(index): name for index, name in self._model.names.items()}

    def predict(self, image, confidence, iou):
        return self._model.predict(
            source=image,
            conf=confidence,
            iou=iou,
            device=settings.device,
            verbose=False,
        )


_detector = None


def load_detector():
    global _detector
    if _detector is None:
        _detector = Detector(settings.model_path)
    return _detector


def get_detector():
    if _detector is None:
        raise RuntimeError('Model YOLO belum dimuat.')
    return _detector


def is_loaded():
    return _detector is not None
