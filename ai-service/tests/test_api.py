import io
import os
from pathlib import Path

import pytest
from PIL import Image, ImageDraw

ROOT_DIR = Path(__file__).resolve().parents[1]
os.environ.setdefault('MODEL_PATH', str(ROOT_DIR / 'weights' / 'best.pt'))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope='session')
def client():
    with TestClient(app) as test_client:
        yield test_client


def make_png(width=320, height=240):
    image = Image.new('RGB', (width, height), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    draw.rectangle([100, 80, 220, 180], fill=(30, 90, 200))
    buffer = io.BytesIO()
    image.save(buffer, format='PNG')
    return buffer.getvalue()


def test_health_memuat_model(client):
    response = client.get('/health')
    assert response.status_code == 200
    body = response.json()
    assert body['status'] == 'ok'
    assert body['model_loaded'] is True
    assert body['class_count'] == 15


def test_waste_classes_sesuai_model(client):
    response = client.get('/waste-classes')
    assert response.status_code == 200
    codes = [item['class_code'] for item in response.json()]
    assert len(codes) == 15
    assert 'pet_bottle' in codes
    assert codes == sorted(codes)


def test_detect_gambar_valid(client):
    response = client.post(
        '/detect',
        files={'file': ('contoh.png', make_png(), 'image/png')},
    )
    assert response.status_code == 200
    body = response.json()
    assert body['image_width'] == 320
    assert body['image_height'] == 240
    assert body['detected_count'] == len(body['items'])
    assert body['thresholds']['confidence'] == 0.25
    assert body['thresholds']['review'] == 0.5
    assert isinstance(body['annotated_image_base64'], str)
    assert len(body['annotated_image_base64']) > 0
    for item in body['items']:
        assert item['confidence'] >= 0
        assert item['confidence'] <= 1
        assert item['bbox']['x_max'] >= item['bbox']['x_min']
        assert item['bbox']['y_max'] >= item['bbox']['y_min']


def test_detect_menolak_tipe_tidak_didukung(client):
    response = client.post(
        '/detect',
        files={'file': ('catatan.txt', b'bukan gambar', 'text/plain')},
    )
    assert response.status_code == 415
    assert response.json()['error']['code'] == 'UNSUPPORTED_IMAGE_TYPE'


def test_detect_menolak_isi_bukan_gambar(client):
    response = client.post(
        '/detect',
        files={'file': ('palsu.jpg', b'garbage-data', 'image/jpeg')},
    )
    assert response.status_code == 400
    assert response.json()['error']['code'] == 'INVALID_IMAGE'


def test_detect_menolak_ketidakcocokan_tipe_dan_isi(client):
    response = client.post(
        '/detect',
        files={'file': ('contoh.jpg', make_png(), 'image/jpeg')},
    )
    assert response.status_code == 400
    assert response.json()['error']['code'] == 'INVALID_IMAGE'
