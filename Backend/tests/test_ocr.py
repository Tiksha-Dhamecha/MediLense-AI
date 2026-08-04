"""OCR pipeline tests."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw


def _auth_headers(client: TestClient) -> dict:
    resp = client.post(
        "/auth/register",
        json={"fullName": "OCR Tester", "email": "ocr@example.com", "password": "password123"},
    )
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _make_text_png(path: Path, text: str = "Glucose 112 mg/dL") -> Path:
    img = Image.new("RGB", (640, 200), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 80), text, fill=(0, 0, 0))
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="PNG")
    return path


def _make_text_jpg(path: Path, text: str = "LDL Cholesterol 148") -> Path:
    img = Image.new("RGB", (640, 200), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 80), text, fill=(0, 0, 0))
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="JPEG", quality=95)
    return path


def _mock_paddle_lines(text: str, confidence: float = 0.95):
    from app.services.ocr_service import OCRLine

    return [OCRLine(text=text, confidence=confidence, page=1, bbox=[[0, 0], [1, 0], [1, 1], [0, 1]])]


def _upload_and_analyze(client: TestClient, headers: dict, filename: str, content: bytes, content_type: str):
    files = {"file": (filename, content, content_type)}
    up = client.post("/reports/upload", headers=headers, files=files)
    assert up.status_code == 201, up.text
    report_id = up.json()["id"]
    an = client.post(f"/reports/{report_id}/analyze", headers=headers)
    assert an.status_code == 200, an.text

    # TestClient runs background tasks after the response; poll until terminal.
    import time

    status = None
    for _ in range(40):
        status_resp = client.get(f"/reports/{report_id}/status", headers=headers)
        assert status_resp.status_code == 200
        status = status_resp.json()
        if status["status"] in {"completed", "failed", "needs_review"}:
            break
        time.sleep(0.05)
    assert status is not None
    extracted = client.get(f"/reports/{report_id}/extracted-text", headers=headers)
    assert extracted.status_code == 200, extracted.text
    return status, extracted.json()


def test_png_with_visible_text_extracts_non_empty(client: TestClient, tmp_path):
    headers = _auth_headers(client)
    png = _make_text_png(tmp_path / "lab.png", "Hemoglobin 13.5 g/dL")
    with patch("app.services.ocr_service.OCRService._ocr_bgr_image") as mock_ocr:
        mock_ocr.return_value = (_mock_paddle_lines("Hemoglobin 13.5 g/dL"), "paddleocr")
        status, extracted = _upload_and_analyze(
            client, headers, "lab.png", png.read_bytes(), "image/png"
        )
    assert status["status"] in {"completed", "needs_review"}
    assert extracted["character_count"] > 0
    assert "Hemoglobin" in (extracted["extracted_text"] or "")
    assert extracted["ocr_engine"] == "paddleocr"
    assert extracted["ocr_engine"] != "fallback"


def test_jpg_with_visible_text_extracts_non_empty(client: TestClient, tmp_path):
    headers = _auth_headers(client)
    jpg = _make_text_jpg(tmp_path / "lab.jpg", "Creatinine 1.1 mg/dL")
    with patch("app.services.ocr_service.OCRService._ocr_bgr_image") as mock_ocr:
        mock_ocr.return_value = (_mock_paddle_lines("Creatinine 1.1 mg/dL"), "paddleocr")
        status, extracted = _upload_and_analyze(
            client, headers, "lab.jpg", jpg.read_bytes(), "image/jpeg"
        )
    assert extracted["character_count"] > 0
    assert extracted["ocr_engine"] == "paddleocr"
    assert status["status"] != "failed"


def test_digital_pdf_uses_embedded_text(client: TestClient, tmp_path):
    import fitz

    headers = _auth_headers(client)
    pdf_path = tmp_path / "digital.pdf"
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Patient: Test\nFasting Blood Glucose 112 mg/dL\nLDL Cholesterol 148 mg/dL\n",
        fontsize=12,
    )
    doc.save(pdf_path)
    doc.close()

    status, extracted = _upload_and_analyze(
        client, headers, "digital.pdf", pdf_path.read_bytes(), "application/pdf"
    )
    assert status["status"] == "completed"
    assert extracted["ocr_engine"] == "pymupdf"
    assert extracted["character_count"] > 40
    assert "Glucose" in (extracted["extracted_text"] or "")


def test_scanned_pdf_invokes_ocr(client: TestClient, tmp_path):
    import fitz

    headers = _auth_headers(client)
    png = _make_text_png(tmp_path / "scan.png", "Scanned Lab Value 99")
    pdf_path = tmp_path / "scanned.pdf"
    doc = fitz.open()
    page = doc.new_page(width=640, height=200)
    page.insert_image(page.rect, filename=str(png))
    doc.save(pdf_path)
    doc.close()

    with patch("app.services.ocr_service.OCRService._ocr_bgr_image") as mock_ocr:
        mock_ocr.return_value = (_mock_paddle_lines("Scanned Lab Value 99"), "paddleocr")
        status, extracted = _upload_and_analyze(
            client, headers, "scanned.pdf", pdf_path.read_bytes(), "application/pdf"
        )
        assert mock_ocr.called
    assert extracted["ocr_engine"] == "paddleocr"
    assert extracted["character_count"] > 0
    assert extracted["is_scanned"] is True


def test_invalid_image_returns_controlled_failure(client: TestClient):
    headers = _auth_headers(client)
    img = Image.new("RGB", (32, 32), color=(255, 255, 255))
    buf = BytesIO()
    img.save(buf, format="PNG")
    content = buf.getvalue()

    with patch("app.services.ocr_service.OCRService.extract") as mock_extract:
        from app.services.ocr_service import OCREngineError

        mock_extract.side_effect = OCREngineError("Unable to open image file: truncated")
        status, extracted = _upload_and_analyze(
            client, headers, "bad.png", content, "image/png"
        )
    assert status["status"] == "failed"
    assert extracted["character_count"] == 0
    assert status["error_message"]


def test_zero_extracted_characters_not_marked_completed(client: TestClient, tmp_path):
    headers = _auth_headers(client)
    png = _make_text_png(tmp_path / "empty.png", " ")
    with patch("app.services.ocr_service.OCRService._ocr_bgr_image") as mock_ocr:
        mock_ocr.return_value = ([], "paddleocr")
        status, extracted = _upload_and_analyze(
            client, headers, "empty.png", png.read_bytes(), "image/png"
        )
    assert status["status"] == "failed"
    assert status["status"] != "completed"
    assert extracted["character_count"] == 0


def test_health_ocr_endpoint(client: TestClient):
    resp = client.get("/health/ocr")
    assert resp.status_code == 200
    data = resp.json()
    assert "status" in data
    assert data["engine"] == "paddleocr"
    assert "initialized" in data
