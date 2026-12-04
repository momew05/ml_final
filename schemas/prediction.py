from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PredictionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    confidence: float
    top_k: list
    created_at: datetime
    image_url: str

class PredictionHistoryResponse(BaseModel):
    id: int
    label: str
    confidence: float
    created_at: datetime
    image_url: str