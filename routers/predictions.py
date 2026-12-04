import io
import uuid

from fastapi import (
    APIRouter,
    Depends,
    UploadFile,
    File,
    HTTPException,
    Request,
    Query
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from PIL import Image, UnidentifiedImageError

from db import get_db
from config import UPLOAD_DIR, MAX_FILE_SIZE
from models import Prediction, User
from schemas import PredictionRead, PredictionHistoryResponse
from app.auth import get_current_user
from app.model_loader import predict_image


router = APIRouter(
    prefix="/predictions",
    tags=["Predictions"]
)

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "JPG"}


def get_prediction_or_404(prediction_id, user, db):
    prediction = db.query(Prediction).filter(
        Prediction.id == prediction_id,
        Prediction.user_id == user.id
    ).first()

    if prediction is None:
        raise HTTPException(
            status_code=404,
            detail="Prediction not found"
        )

    return prediction


@router.post("/predict", response_model=PredictionRead)
async def create_prediction(
    request: Request,
    file: UploadFile = File(...),
    top_k: int = Query(default=3, ge=1, le=4),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    contents = await file.read(MAX_FILE_SIZE + 1)

    if not contents:
        raise HTTPException(400, "Empty file")

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(413, "File is too large")

    try:
        image = Image.open(io.BytesIO(contents))
        image.verify()

        image = Image.open(io.BytesIO(contents))

        if image.format not in ALLOWED_FORMATS:
            raise HTTPException(400, "Unsupported image format")

        image = image.convert("RGB")

    except HTTPException:
        raise

    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(400, "Invalid image")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4().hex}.jpg"
    file_path = UPLOAD_DIR / filename

    print(f"UPLOAD_DIR: {UPLOAD_DIR.resolve()}")
    print(f"Image path: {file_path.resolve()}")

    image.save(file_path, format="JPEG", quality=90)
    print(f"Image exists: {file_path.exists()}")

    try:
        model = request.app.state.model

        label, confidence, top_predictions = predict_image(image, model, top_k)

        prediction = Prediction(
            user_id=user.id,
            image_path=filename,
            label=label,
            confidence=confidence
        )

        db.add(prediction)
        db.commit()
        db.refresh(prediction)

        return {
            "id": prediction.id,
            "label": prediction.label,
            "top_k": top_predictions,
            "confidence": prediction.confidence,
            "created_at": prediction.created_at,
            "image_url": f"/predictions/{prediction.id}/image"
        }

    except Exception:
        db.rollback()
        file_path.unlink(missing_ok=True)
        raise


@router.get("", response_model=list[PredictionHistoryResponse])
def get_history(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    predictions = db.query(Prediction).filter(
        Prediction.user_id == user.id
    ).order_by(
        Prediction.created_at.desc()
    ).all()

    return [
        {
            "id": item.id,
            "label": item.label,
            "confidence": item.confidence,
            "created_at": item.created_at,
            "image_url": f"/predictions/{item.id}/image"
        }
        for item in predictions
    ]


@router.get("/{prediction_id}/image")
def get_prediction_image(
    prediction_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    prediction = get_prediction_or_404(
        prediction_id, user, db
    )

    file_path = (UPLOAD_DIR / prediction.image_path).resolve()

    if not file_path.is_relative_to(UPLOAD_DIR.resolve()):
        raise HTTPException(404, "Image not found")

    if not file_path.is_file():
        raise HTTPException(404, "Image not found")

    return FileResponse(
        file_path,
        media_type="image/jpeg"
    )


@router.delete("/{prediction_id}")
def delete_prediction(
    prediction_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    prediction = get_prediction_or_404(
        prediction_id, user, db
    )

    file_path = (UPLOAD_DIR / prediction.image_path).resolve()

    if not file_path.is_relative_to(UPLOAD_DIR.resolve()):
        raise HTTPException(404, "Image not found")

    db.delete(prediction)
    db.commit()

    file_path.unlink(missing_ok=True)

    return {"message": "Prediction deleted successfully"}