from db import Base, engine

from models import *

Base.metadata.create_all(bind=engine)
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

from config import (
    API_VERSION,
    MODEL_VERSION,
    CLASSES,
    LOG_LEVEL
)

from app.model_loader import load_model
from routers import auth, predictions

from fastapi.middleware.cors import CORSMiddleware


logging.basicConfig(
    level=LOG_LEVEL,
    format='{"time":"%(asctime)s","level":"%(levelname)s","message":"%(message)s"}'
)

logger = logging.getLogger("dog_emotion_api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Загрузка модели")

    app.state.model = load_model()

    logger.info("Модель загружена")

    yield

    app.state.model = None

    logger.info("Модель выгружена")


app = FastAPI(
    title="Dog Emotion API",
    version=API_VERSION,
    lifespan=lifespan
)


app.include_router(auth.router)
app.include_router(predictions.router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(
    request: Request,
    exc: HTTPException
):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": exc.status_code,
                "message": str(exc.detail)
            }
        },
        headers=exc.headers
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError
):
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": 422,
                "message": "Invalid request parameters"
            }
        }
    )


@app.exception_handler(Exception)
async def internal_error_handler(
    request: Request,
    exc: Exception
):
    logger.exception("Внутренняя ошибка сервера")

    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": 500,
                "message": "Internal server error"
            }
        }
    )


@app.get("/info")
def get_info(request: Request):
    model = getattr(request.app.state, "model", None)

    return {
        "status": "ok" if model is not None else "unavailable",
        "model_loaded": model is not None,
        "api_version": API_VERSION,
        "model_version": MODEL_VERSION,
        "classes": CLASSES
    }
