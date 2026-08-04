import json
import time
import uuid
from pathlib import Path
import urllib.request

base = "http://127.0.0.1:8000"


def req(method, path, data=None, token=None, files=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = None
    if files:
        boundary = uuid.uuid4().hex
        file_path, field = files
        content = Path(file_path).read_bytes()
        filename = Path(file_path).name
        parts = [
            f"--{boundary}".encode(),
            f'Content-Disposition: form-data; name="{field}"; filename="{filename}"'.encode(),
            b"Content-Type: text/plain",
            b"",
            content,
            f"--{boundary}--".encode(),
            b"",
        ]
        body = b"\r\n".join(parts)
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    elif data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(base + path, data=body, headers=headers, method=method)
    with urllib.request.urlopen(request) as resp:
        return json.load(resp)


login = req("POST", "/auth/login", {"email": "ayushi@example.com", "password": "password123"})
token = login["access_token"]
print("login ok")

sample = Path("sample_lab.txt")
sample.write_text(
    "Patient: Ayushi Soni\nLab: Apex Diagnostics\n"
    "Fasting Blood Glucose 112 mg/dL  Ref: 70 - 99\n"
    "LDL Cholesterol 148 mg/dL  Ref: < 100\n",
    encoding="utf-8",
)
upload = req("POST", "/reports/upload", token=token, files=(str(sample), "file"))
print("upload", upload["id"], upload["status"])
analyze = req("POST", f"/reports/{upload['id']}/analyze", token=token)
print("analyze", analyze["status"], analyze["progress_percent"])

for _ in range(20):
    status = req("GET", f"/reports/{upload['id']}/status", token=token)
    print("status", status["status"], status["progress_percent"], status.get("progress_message"))
    if status["status"] in ("completed", "failed", "needs_review"):
        break
    time.sleep(0.5)

text = req("GET", f"/reports/{upload['id']}/extracted-text", token=token)
print("chars", text["character_count"], "engine", text["ocr_engine"])
print(text["extracted_text"][:200])
reports = req("GET", "/reports", token=token)
print("list", len(reports))
