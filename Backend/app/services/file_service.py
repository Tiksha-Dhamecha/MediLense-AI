import mimetypes
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.config import Settings
from app.utils.exceptions import BadRequestError, ValidationAppError


class FileService:
    """Validate and persist uploaded medical report files locally."""

    MAGIC_SIGNATURES: dict[str, list[bytes]] = {
        ".pdf": [b"%PDF"],
        ".png": [b"\x89PNG\r\n\x1a\n"],
        ".jpg": [b"\xff\xd8\xff"],
        ".jpeg": [b"\xff\xd8\xff"],
    }

    def __init__(self, settings: Settings):
        self.settings = settings
        self.upload_root = settings.upload_path

    def _extension(self, filename: str) -> str:
        return Path(filename).suffix.lower()

    def validate_upload(self, file: UploadFile, content: bytes) -> tuple[str, str]:
        if not file.filename:
            raise ValidationAppError("Filename is required", code="MISSING_FILENAME")

        ext = self._extension(file.filename)
        if ext not in self.settings.allowed_extensions:
            raise ValidationAppError(
                f"Unsupported file type '{ext}'. Allowed: PDF, PNG, JPG, TXT",
                code="INVALID_FILE_TYPE",
            )

        if len(content) == 0:
            raise ValidationAppError("Uploaded file is empty", code="EMPTY_FILE")

        if len(content) > self.settings.max_upload_bytes:
            raise ValidationAppError(
                f"File exceeds {self.settings.max_upload_size_mb}MB limit",
                code="FILE_TOO_LARGE",
            )

        mime = file.content_type or mimetypes.guess_type(file.filename)[0] or "application/octet-stream"
        if mime not in self.settings.allowed_mime_types and ext != ".txt":
            # Some browsers send application/octet-stream; trust extension + magic bytes
            if mime not in {"application/octet-stream", "binary/octet-stream"}:
                raise ValidationAppError(
                    f"Unsupported MIME type '{mime}'",
                    code="INVALID_MIME_TYPE",
                )

        if not self._looks_valid(ext, content):
            raise ValidationAppError(
                "File appears corrupted or does not match its extension",
                code="CORRUPT_FILE",
            )

        if ext == ".txt":
            mime = "text/plain"
        elif ext == ".pdf":
            mime = "application/pdf"
        elif ext == ".png":
            mime = "image/png"
        elif ext in {".jpg", ".jpeg"}:
            mime = "image/jpeg"

        return ext.lstrip("."), mime

    def _looks_valid(self, ext: str, content: bytes) -> bool:
        if ext == ".txt":
            try:
                content.decode("utf-8")
                return True
            except UnicodeDecodeError:
                try:
                    content.decode("latin-1")
                    return True
                except UnicodeDecodeError:
                    return False

        signatures = self.MAGIC_SIGNATURES.get(ext, [])
        if not signatures:
            return True
        return any(content.startswith(sig) for sig in signatures)

    def save_user_file(
        self, *, user_id: uuid.UUID, original_filename: str, content: bytes, ext: str
    ) -> tuple[str, str, Path]:
        user_dir = self.upload_root / str(user_id)
        user_dir.mkdir(parents=True, exist_ok=True)

        stored_filename = f"{uuid.uuid4().hex}{Path(original_filename).suffix.lower()}"
        destination = user_dir / stored_filename
        destination.write_bytes(content)
        return stored_filename, str(destination), destination

    def delete_file(self, file_path: str) -> None:
        path = Path(file_path)
        try:
            if path.exists() and path.is_file():
                # Ensure path is under upload root (ownership / path traversal guard)
                path.resolve().relative_to(self.upload_root.resolve())
                path.unlink()
        except (ValueError, OSError) as exc:
            raise BadRequestError(f"Unable to delete file: {exc}", code="FILE_DELETE_FAILED") from exc

    def assert_owned_path(self, file_path: str, user_id: uuid.UUID) -> Path:
        path = Path(file_path).resolve()
        expected_root = (self.upload_root / str(user_id)).resolve()
        try:
            path.relative_to(expected_root)
        except ValueError as exc:
            raise BadRequestError("Invalid file path", code="INVALID_PATH") from exc
        if not path.exists():
            raise BadRequestError("File not found on disk", code="FILE_MISSING")
        return path
