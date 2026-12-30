"""Compatibility check used by the Express /run-test route.

Camera capture and inference are handled by the browser and the local
Flask service in detection_service.py.
"""
from urllib.error import URLError
from urllib.request import urlopen


if __name__ == "__main__":
    try:
        with urlopen("http://127.0.0.1:5001/health", timeout=3) as response:
            print(response.read().decode("utf-8"))
    except URLError as error:
        print(f"Local PPE detection service is unavailable: {error}")
        raise SystemExit(1)
