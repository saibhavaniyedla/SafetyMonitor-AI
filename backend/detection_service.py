import base64
import binascii
import io
import logging
import time
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO


MODEL_PATH = Path(__file__).with_name("yolo.pt")
PPE_CLASSES = {
    "boots": "no_boots",
    "gloves": "no_gloves",
    "hardhat": "no_hardhat",
    "vest": "no_vest",
}
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
CORS(app, resources={r"/*": {"origins": ALLOWED_ORIGINS}})

if not MODEL_PATH.is_file():
    raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")

# Load the local model once for the lifetime of this service process.
model = YOLO(str(MODEL_PATH))
model_names = model.names
available_classes = set(model_names.values()) if isinstance(model_names, dict) else set(model_names)
required_classes = {
    "boots", "gloves", "hardhat", "no_boots", "no_gloves",
    "no_hardhat", "no_vest", "person", "vest",
}
missing_classes = required_classes - available_classes
if missing_classes:
    raise ValueError(f"YOLO model is missing expected classes: {', '.join(sorted(missing_classes))}")


def _class_name(class_id):
    if isinstance(model_names, dict):
        return model_names.get(class_id, str(class_id))
    if 0 <= class_id < len(model_names):
        return model_names[class_id]
    return str(class_id)


def _decode_image(value):
    if not isinstance(value, str) or not value:
        raise ValueError("Request JSON must include a non-empty 'image' data URL.")

    encoded = value.split(",", 1)[1] if value.startswith("data:") and "," in value else value
    try:
        image_bytes = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ValueError("The image must contain valid base64 data.") from error

    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.load()
        return image.convert("RGB")
    except (UnidentifiedImageError, OSError) as error:
        raise ValueError("The image data could not be decoded.") from error


def _normalized_box(x1, y1, x2, y2, width, height):
    return {
        "xmin": round(max(0, min(1000, x1 / width * 1000))),
        "ymin": round(max(0, min(1000, y1 / height * 1000))),
        "xmax": round(max(0, min(1000, x2 / width * 1000))),
        "ymax": round(max(0, min(1000, y2 / height * 1000))),
    }


@app.get("/health")
def health():
    return jsonify({"status": "ok", "model": MODEL_PATH.name})


@app.post("/detect")
def detect():
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json."}), 415

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    try:
        image = _decode_image(payload.get("image"))
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    width, height = image.size
    started_at = time.perf_counter()
    try:
        result = model.predict(source=image, conf=0.25, verbose=False)[0]
        detections = []
        found_classes = {}

        if result.boxes is not None:
            for box in result.boxes:
                class_id = int(box.cls.item())
                class_name = _class_name(class_id)
                confidence = float(box.conf.item())
                coordinates = box.xyxy[0].tolist()
                detections.append({
                    "class_name": class_name,
                    "confidence": round(confidence, 4),
                    "box": _normalized_box(*coordinates, width, height),
                })
                found_classes[class_name] = max(found_classes.get(class_name, 0), confidence)
    except Exception:
        logging.exception("YOLO inference failed")
        return jsonify({"error": "YOLO inference failed. Check the local model and service logs."}), 500

    ppe_status = {}
    for equipped_class, missing_class in PPE_CLASSES.items():
        if missing_class in found_classes:
            ppe_status[equipped_class] = {
                "status": "missing",
                "confidence": round(found_classes[missing_class], 4),
            }
        elif equipped_class in found_classes:
            ppe_status[equipped_class] = {
                "status": "worn",
                "confidence": round(found_classes[equipped_class], 4),
            }
        else:
            # Absence of a positive detection is not evidence that PPE is missing.
            ppe_status[equipped_class] = {"status": "not_confirmed", "confidence": None}

    return jsonify({
        "detections": detections,
        "ppe_status": ppe_status,
        "inference_ms": round((time.perf_counter() - started_at) * 1000),
    })


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "Image request is too large (maximum 8 MB)."}), 413


if __name__ == "__main__":
    logging.info("Loaded local YOLO model from %s", MODEL_PATH)
    app.run(host="127.0.0.1", port=5001, debug=False, threaded=True)
