# Bluff Backend

FastAPI service for Bluff recommendation and comparison demo.

## Run

```bash
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m pip install -r requirements.txt
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m uvicorn app.main:app --reload --port 8000
```

## API

- `GET /health`
- `POST /search`
