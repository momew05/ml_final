import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(".env", override=True)

MODEL = os.getenv('MODEL')

CLASSES = ['angry', 'happy', 'relaxed', 'sad']

ALGORITHM = os.getenv('ALGORITHM')
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv('ACCESS_TOKEN_EXPIRE_MINUTES'))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv('REFRESH_TOKEN_EXPIRE_DAYS'))

MODEL_VERSION = os.getenv('MODEL_VERSION')
API_VERSION = os.getenv('API_VERSION')

SECRET_KEY = os.getenv('SECRET_KEY')
LOG_LEVEL = os.getenv('LOG_LEVEL')

USERNAME = os.getenv('USERNAME')
PASSWORD = os.getenv('PASSWORD')
UPLOAD_DIR = BASE_DIR / "uploads"

MAX_FILE_SIZE = int(os.getenv('MAX_FILE_SIZE'))
MAX_TOP_K = int(os.getenv('MAX_TOP_K'))
