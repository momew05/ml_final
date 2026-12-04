import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image
from config import MODEL, CLASSES

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

transform = transforms.Compose([
    transforms.Resize((256, 256)),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=(0.485, 0.456, 0.406),
        std=(0.229, 0.224, 0.225)
    )
])

def preprocess_image(image: Image.Image):
    image = image.convert("RGB")
    image = transform(image)
    image = image.unsqueeze(0)

    return image

def predict_image(image: Image.Image, model, top_k):
    input_tensor = preprocess_image(image).to(DEVICE)

    with torch.inference_mode():
        outputs = model(input_tensor)
        probabilities = torch.softmax(outputs, dim=1)[0]

    values, indices = torch.topk(probabilities, k=top_k)

    predicted_index = indices[0].item()

    label = CLASSES[predicted_index]
    confidence = round(values[0].item(), 4)

    top_predictions = [
        {
            "label": CLASSES[index.item()],
            "confidence": round(value.item(), 4)
        }
        for value, index in zip(values, indices)
    ]

    return label, confidence, top_predictions


def load_model():
    model = models.mobilenet_v2(weights=None)

    model.classifier[1] = nn.Linear(model.classifier[1].in_features, 4)

    state_dict = torch.load(MODEL, map_location=DEVICE)

    model.load_state_dict(state_dict)
    model.to(DEVICE)
    model.eval()

    return model