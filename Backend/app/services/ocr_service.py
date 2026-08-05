"""OCR and text extraction for medical reports.

Routing:
  TXT        → decode text directly
  Digital PDF → PyMuPDF embedded text
  Scanned PDF → render pages + OCR
  PNG/JPG    → OCR on the image

Primary engine: PaddleOCR (singleton). Never reports engine="fallback"
unless a real secondary engine successfully extracted text.
"""

from __future__ import annotations

import logging
import os
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)

# Mitigate common Windows PaddlePaddle "could not execute a primitive" failures
os.environ.setdefault("FLAGS_use_mkldnn", "0")
os.environ.setdefault("FLAGS_onednn", "0")
os.environ.setdefault("FLAGS_use_onednn", "0")
os.environ.setdefault("FLAGS_conv_workspace_size_limit", "256")
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
os.environ.setdefault("OMP_NUM_THREADS", "1")

# Shared across ReportService instances / background jobs
_paddle_instance: Any = None
_paddle_init_error: str | None = None
_paddle_init_attempted: bool = False


@dataclass
class OCRLine:
    text: str
    confidence: float
    page: int = 1
    bbox: list[list[float]] | None = None


@dataclass
class ExtractionResult:
    text: str
    page_count: int
    is_scanned: bool
    ocr_engine: str
    needs_review: bool = False
    confidence: float | None = None
    line_count: int = 0
    lines: list[OCRLine] = field(default_factory=list)


class OCREngineError(RuntimeError):
    """Raised when OCR cannot process a document (maps to FAILED status)."""


def get_ocr_health(settings: Settings | None = None) -> dict[str, Any]:
    settings = settings or get_settings()
    ensure_paddle_initialized(settings)
    if _paddle_instance is not None:
        return {
            "status": "ready",
            "engine": "paddleocr",
            "initialized": True,
        }
    return {
        "status": "unavailable",
        "engine": "paddleocr",
        "initialized": False,
        "error": _paddle_init_error or "PaddleOCR is not available",
    }


def ensure_paddle_initialized(settings: Settings | None = None) -> Any:
    """Initialize PaddleOCR once (cached singleton)."""
    global _paddle_instance, _paddle_init_error, _paddle_init_attempted

    settings = settings or get_settings()
    if _paddle_instance is not None:
        return _paddle_instance
    if _paddle_init_attempted:
        return None
    if not settings.enable_paddle_ocr:
        _paddle_init_attempted = True
        _paddle_init_error = "ENABLE_PADDLE_OCR is false"
        logger.warning("OCR init skipped: %s", _paddle_init_error)
        return None

    _paddle_init_attempted = True
    started = time.perf_counter()
    try:
        # Ensure flags are set before importing paddle
        os.environ.setdefault("FLAGS_use_mkldnn", "0")
        os.environ.setdefault("FLAGS_onednn", "0")
        os.environ.setdefault("FLAGS_use_onednn", "0")

        import paddle

        try:
            paddle.set_flags({"FLAGS_use_mkldnn": False})
        except Exception:  # noqa: BLE001
            pass

        from paddleocr import PaddleOCR

        # Compatible kwargs across PaddleOCR 2.x variants
        kwargs: dict[str, Any] = {
            "lang": settings.ocr_lang or "en",
        }
        # Prefer CPU-stable options when supported
        for extra in (
            {"use_angle_cls": True, "show_log": False, "enable_mkldnn": False, "use_gpu": False},
            {"use_angle_cls": True, "show_log": False, "use_gpu": False},
            {"use_angle_cls": True, "show_log": False},
            {"use_angle_cls": True},
            {},
        ):
            try:
                _paddle_instance = PaddleOCR(**{**kwargs, **extra})
                break
            except TypeError:
                continue
        if _paddle_instance is None:
            _paddle_instance = PaddleOCR(**kwargs)

        elapsed_ms = (time.perf_counter() - started) * 1000
        logger.info(
            "OCR engine initialized engine=paddleocr lang=%s duration_ms=%.0f",
            settings.ocr_lang,
            elapsed_ms,
        )
        return _paddle_instance
    except Exception as exc:  # noqa: BLE001
        _paddle_init_error = f"{type(exc).__name__}: {exc}"
        logger.exception("OCR engine initialization failed: %s", _paddle_init_error)
        return None


class OCRService:
    def __init__(self, settings: Settings):
        self.settings = settings

    def extract(self, file_path: str | Path, file_type: str) -> ExtractionResult:
        path = Path(file_path)
        file_type = file_type.lower().lstrip(".")
        started = time.perf_counter()

        if not path.exists():
            raise OCREngineError(f"Uploaded file not found on disk: {path.name}")

        logger.info(
            "Extraction start path=%s file_type=%s size_bytes=%s",
            path,
            file_type,
            path.stat().st_size,
        )

        if file_type == "txt":
            result = self._extract_txt(path)
            method = "plaintext"
        elif file_type == "pdf":
            result = self._extract_pdf(path)
            method = result.ocr_engine
        elif file_type in {"png", "jpg", "jpeg"}:
            result = self._extract_image(path)
            method = result.ocr_engine
        else:
            raise ValueError(f"Unsupported file type for OCR: {file_type}")

        elapsed_ms = (time.perf_counter() - started) * 1000
        logger.info(
            "Extraction done method=%s engine=%s pages=%s lines=%s chars=%s "
            "avg_confidence=%s needs_review=%s duration_ms=%.0f",
            method,
            result.ocr_engine,
            result.page_count,
            result.line_count,
            len(result.text or ""),
            f"{result.confidence:.3f}" if result.confidence is not None else "n/a",
            result.needs_review,
            elapsed_ms,
        )
        return result

    def _extract_txt(self, path: Path) -> ExtractionResult:
        raw = path.read_bytes()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            text = raw.decode("latin-1")
        text = text.strip()
        return ExtractionResult(
            text=text,
            page_count=1,
            is_scanned=False,
            ocr_engine="plaintext",
            needs_review=len(text) < 10,
            confidence=1.0 if text else 0.0,
            line_count=len([ln for ln in text.splitlines() if ln.strip()]),
        )

    def _extract_pdf(self, path: Path) -> ExtractionResult:
        import fitz  # PyMuPDF

        doc = fitz.open(path)
        try:
            page_count = doc.page_count
            chunks: list[str] = []
            for page in doc:
                chunks.append(page.get_text("text") or "")
            digital_text = "\n".join(chunks).strip()
            chars_per_page = len(digital_text) / max(page_count, 1)

            logger.info(
                "PDF classified pages=%s digital_chars=%s chars_per_page=%.1f",
                page_count,
                len(digital_text),
                chars_per_page,
            )

            if digital_text and chars_per_page >= 40:
                return ExtractionResult(
                    text=digital_text,
                    page_count=page_count,
                    is_scanned=False,
                    ocr_engine="pymupdf",
                    needs_review=False,
                    confidence=1.0,
                    line_count=len([ln for ln in digital_text.splitlines() if ln.strip()]),
                )

            # Scanned PDF → render + OCR
            all_lines: list[OCRLine] = []
            engine = "paddleocr"
            for page_index in range(page_count):
                page = doc[page_index]
                # ~200 DPI
                pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                import numpy as np

                img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                    pix.height, pix.width, pix.n
                )
                if pix.n == 4:
                    import cv2

                    img = cv2.cvtColor(img, cv2.COLOR_RGBA2BGR)
                elif pix.n == 3:
                    import cv2

                    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

                page_lines, used_engine = self._ocr_bgr_image(img, page_number=page_index + 1)
                engine = used_engine
                all_lines.extend(page_lines)

            text = "\n".join(ln.text for ln in all_lines).strip()
            avg_conf = (
                sum(ln.confidence for ln in all_lines) / len(all_lines) if all_lines else 0.0
            )
            if not text:
                raise OCREngineError(
                    "OCR produced no text from scanned PDF. "
                    "Ensure the scan is clear and PaddleOCR is installed."
                )
            needs_review = avg_conf < 0.70 or len(text) < 40
            return ExtractionResult(
                text=text,
                page_count=page_count,
                is_scanned=True,
                ocr_engine=engine,
                needs_review=needs_review,
                confidence=avg_conf,
                line_count=len(all_lines),
                lines=all_lines,
            )
        finally:
            doc.close()

    def _extract_image(self, path: Path) -> ExtractionResult:
        from PIL import Image, ImageOps
        import numpy as np
        import cv2

        try:
            with Image.open(path) as pil_img:
                pil_img = ImageOps.exif_transpose(pil_img)
                pil_img = pil_img.convert("RGB")
                rgb = np.ascontiguousarray(np.array(pil_img), dtype=np.uint8)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Failed to open image %s", path)
            raise OCREngineError(f"Unable to open image file: {exc}") from exc

        bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        prepared = self._prepare_image_for_ocr(bgr)

        # Prefer file-path OCR on Windows (more stable than ndarray primitives)
        lines, engine = self._ocr_with_retries(
            prepared_bgr=prepared,
            raw_bgr=bgr,
            image_path=path,
            page_number=1,
        )
        text = "\n".join(ln.text for ln in lines).strip()
        avg_conf = sum(ln.confidence for ln in lines) / len(lines) if lines else 0.0

        if not text:
            raise OCREngineError(
                "OCR produced no text from this image. "
                "Check image quality and that PaddleOCR is installed."
            )

        needs_review = avg_conf < 0.70 or len(text) < 20
        return ExtractionResult(
            text=text,
            page_count=1,
            is_scanned=True,
            ocr_engine=engine,
            needs_review=needs_review,
            confidence=avg_conf,
            line_count=len(lines),
            lines=lines,
        )

    def _prepare_image_for_ocr(self, bgr_image):
        """Upscale small images; keep uint8 BGR contiguous for Paddle stability."""
        import cv2
        import numpy as np

        img = np.ascontiguousarray(bgr_image, dtype=np.uint8)
        h, w = img.shape[:2]
        min_side = min(h, w)
        max_side = max(h, w)

        if min_side < 720:
            scale = 720 / min_side
            img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            logger.info("Upscaled image from %sx%s to %sx%s", w, h, img.shape[1], img.shape[0])

        # Cap very large images to reduce OneDNN / memory primitive failures
        h, w = img.shape[:2]
        max_side = max(h, w)
        if max_side > 2000:
            scale = 2000 / max_side
            img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            logger.info("Downscaled large image to %sx%s", img.shape[1], img.shape[0])

        return np.ascontiguousarray(img, dtype=np.uint8)

    def _ocr_with_retries(
        self,
        *,
        prepared_bgr,
        raw_bgr=None,
        image_path: Path | None = None,
        page_number: int = 1,
    ) -> tuple[list[OCRLine], str]:
        """Try several OCR input strategies to avoid Paddle primitive crashes."""
        import cv2
        import numpy as np

        attempts: list[tuple[str, Any]] = []

        if image_path is not None and image_path.exists():
            attempts.append(("path", str(image_path)))

        # Write a normalized temp PNG — often more reliable than in-memory tensors
        for label, arr in (("prepared", prepared_bgr), ("raw", raw_bgr)):
            if arr is None:
                continue
            try:
                tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
                tmp_path = Path(tmp.name)
                tmp.close()
                cv2.imwrite(str(tmp_path), np.ascontiguousarray(arr, dtype=np.uint8))
                attempts.append((f"temp_{label}", str(tmp_path)))
            except Exception as exc:  # noqa: BLE001
                logger.warning("Could not write temp OCR image (%s): %s", label, exc)

        if prepared_bgr is not None:
            attempts.append(("ndarray_bgr", np.ascontiguousarray(prepared_bgr, dtype=np.uint8)))
        if raw_bgr is not None:
            attempts.append(("ndarray_raw_bgr", np.ascontiguousarray(raw_bgr, dtype=np.uint8)))

        last_error: Exception | None = None
        temp_files: list[Path] = []
        try:
            for label, payload in attempts:
                if isinstance(payload, str) and payload.endswith(".png") and "temp_" in label:
                    temp_files.append(Path(payload))
                try:
                    lines = self._run_paddle_once(payload, page_number=page_number)
                    logger.info("OCR succeeded via strategy=%s lines=%s", label, len(lines))
                    return lines, "paddleocr"
                except Exception as exc:  # noqa: BLE001
                    last_error = exc
                    logger.warning("OCR strategy=%s failed: %s", label, exc)
                    continue
        finally:
            for p in temp_files:
                try:
                    p.unlink(missing_ok=True)
                except Exception:  # noqa: BLE001
                    pass

        raise OCREngineError(
            f"PaddleOCR failed while reading the document: {last_error}"
        ) from last_error

    def _run_paddle_once(self, image_or_path, *, page_number: int = 1) -> list[OCRLine]:
        paddle = ensure_paddle_initialized(self.settings)
        if paddle is None:
            raise OCREngineError(
                "PaddleOCR is not available. Install paddlepaddle and paddleocr "
                "(Python 3.10–3.12 recommended), then restart the backend."
            )

        raw = None
        # Prefer classic ocr() — predict() is less stable across versions on Windows
        try:
            raw = paddle.ocr(image_or_path, cls=True)
        except TypeError:
            raw = paddle.ocr(image_or_path)
        except Exception:
            if hasattr(paddle, "predict"):
                raw = paddle.predict(image_or_path)
            else:
                raise

        return self._parse_paddle_result(raw, page_number=page_number)

    def _ocr_bgr_image(self, image, *, page_number: int = 1) -> tuple[list[OCRLine], str]:
        return self._ocr_with_retries(
            prepared_bgr=image,
            raw_bgr=image,
            image_path=None,
            page_number=page_number,
        )

    def _parse_paddle_result(self, result: Any, *, page_number: int) -> list[OCRLine]:
        """Parse both classic nested-list and newer PaddleOCR result shapes."""
        lines: list[OCRLine] = []
        if result is None:
            return lines

        # Newer APIs sometimes return a list of page dicts / result objects
        pages = result if isinstance(result, list) else [result]
        for page in pages:
            if page is None:
                continue

            # Dict-like / OCRResult with rec_texts
            if isinstance(page, dict) or hasattr(page, "get"):
                try:
                    texts = page.get("rec_texts") if hasattr(page, "get") else None
                    scores = page.get("rec_scores") if hasattr(page, "get") else None
                    boxes = page.get("rec_polys") or page.get("dt_polys") if hasattr(page, "get") else None
                    if texts:
                        for i, text in enumerate(texts):
                            conf = float(scores[i]) if scores is not None and i < len(scores) else 0.0
                            bbox = None
                            if boxes is not None and i < len(boxes):
                                try:
                                    bbox = [[float(x), float(y)] for x, y in boxes[i]]
                                except Exception:  # noqa: BLE001
                                    bbox = None
                            text_s = str(text).strip()
                            if text_s:
                                lines.append(
                                    OCRLine(
                                        text=text_s,
                                        confidence=conf,
                                        page=page_number,
                                        bbox=bbox,
                                    )
                                )
                        continue
                except Exception:  # noqa: BLE001
                    pass

            # Classic: list of [box, (text, conf)]
            if isinstance(page, (list, tuple)):
                for item in page:
                    if not item:
                        continue
                    # Nested page list
                    if (
                        isinstance(item, (list, tuple))
                        and item
                        and isinstance(item[0], (list, tuple))
                        and len(item) >= 2
                        and not isinstance(item[1], (str, int, float))
                        and not (
                            isinstance(item[1], (list, tuple))
                            and len(item[1]) >= 1
                            and isinstance(item[1][0], str)
                        )
                    ):
                        # Looks like another block of lines — recurse one level
                        for sub in item:
                            parsed = self._line_from_classic(sub, page_number)
                            if parsed:
                                lines.append(parsed)
                        continue

                    parsed = self._line_from_classic(item, page_number)
                    if parsed:
                        lines.append(parsed)

        return lines

    @staticmethod
    def _line_from_classic(item: Any, page_number: int) -> OCRLine | None:
        try:
            if not item or len(item) < 2:
                return None
            box, payload = item[0], item[1]
            if isinstance(payload, (list, tuple)) and len(payload) >= 1:
                text = str(payload[0]).strip()
                conf = float(payload[1]) if len(payload) > 1 else 0.0
            elif isinstance(payload, str):
                text = payload.strip()
                conf = 0.0
            else:
                return None
            if not text:
                return None
            bbox = None
            try:
                bbox = [[float(x), float(y)] for x, y in box]
            except Exception:  # noqa: BLE001
                bbox = None
            return OCRLine(text=text, confidence=conf, page=page_number, bbox=bbox)
        except Exception:  # noqa: BLE001
            return None
