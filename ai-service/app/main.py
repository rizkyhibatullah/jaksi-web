import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .api.routes import router
from .core.config import settings
from .models.detector import load_detector
from .utils.errors import ApiError

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
logger = logging.getLogger('pilahin-ai')


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info('Memuat model YOLO dari %s', settings.model_path)
    detector = load_detector()
    logger.info('Model YOLO dimuat dengan %d kelas', len(detector.class_names))
    yield
    logger.info('Layanan AI dihentikan.')


app = FastAPI(
    title='PILAHIN JAKARTA AI Service',
    version='0.1.0',
    lifespan=lifespan,
)
app.include_router(router)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return JSONResponse(
        status_code=exc.status_code,
        content={'error': {'code': exc.code, 'message': exc.message}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=400,
        content={'error': {'code': 'VALIDATION_ERROR', 'message': 'Permintaan tidak valid.'}},
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    logger.exception('Kesalahan tak terduga: %s', exc)
    return JSONResponse(
        status_code=500,
        content={'error': {'code': 'INTERNAL_ERROR', 'message': 'Terjadi kesalahan pada layanan AI.'}},
    )
