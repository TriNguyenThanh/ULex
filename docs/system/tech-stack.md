# Công nghệ của ULex

Tài liệu này nêu công nghệ dùng trong dự án và lý do chọn. Định hướng chung ở [thiet-ke.md](thiet-ke.md); schema, API và chi tiết module ở [module.md](module.md). Mã nguồn chưa viết, nên đây là lựa chọn dự kiến.

## Tổng quan

| Lớp | Công nghệ |
| --- | --- |
| Web | React Router, TypeScript, Vite |
| Backend | Python, FastAPI, modular monolith |
| Database | PostgreSQL 18, pgvector |
| Mô hình chạy tại chỗ | Qwen3-1.7B và bge-m3 (GGUF) qua `llama-server` |
| Mô hình qua API | Gemini |
| Huấn luyện | QLoRA trên Kaggle |
| Đánh giá | Script Python |

Backend, huấn luyện và đánh giá dùng chung một ngôn ngữ. Khi chạy, backend là một tiến trình FastAPI duy nhất.

## Backend (`backend/`)

| Công nghệ | Dùng để | Lý do chọn |
| --- | --- | --- |
| Python 3.12 | Toàn bộ xử lý phía máy chủ | Cùng ngôn ngữ với `training/`, `eval/`; cả nhóm quen |
| FastAPI, Uvicorn | Nhận request, trả JSON và NDJSON | Chạy `async`, kiểm dữ liệu vào bằng Pydantic |
| `psycopg` 3, `psycopg_pool` | Kết nối PostgreSQL | Viết SQL trực tiếp, có bản `async` |
| `pgvector` | Đọc ghi kiểu `VECTOR` | Đăng ký kiểu cho `psycopg` |
| `yoyo-migrations` | Migration database | Migration là file SQL, dễ đọc |
| `bcrypt` | Băm mật khẩu | Thư viện nhỏ, chỉ làm một việc |
| `httpx` | Gọi `llama-server` | Client HTTP `async` |
| `google-genai` | Gọi Gemini API | SDK Python chính thức của Google |
| `python-docx` | Đọc DOCX | |
| `python-multipart` | Nhận file tải lên | FastAPI cần để đọc form |
| `pydantic-settings` | Đọc cấu hình từ `.env` | Đi kèm Pydantic |
| `pytest`, `pytest-asyncio` | Test | |
| `ruff` | Kiểm và định dạng code | Một công cụ thay cho nhiều công cụ |

- Không dùng ORM. SQL viết tay trong `repo.py` của từng module.
- Interface khai bằng `typing.Protocol` ở module sử dụng; chỉ `ulex/main.py` chọn bản cài đặt.
- Qwen và bge-m3 được gọi qua HTTP. Nội dung PDF lấy bằng công cụ `pdftotext`; chỉ nhận PDF có chữ và DOCX.
- Thư viện của backend nằm ở `backend/requirements.txt`, tách khỏi `requirements.txt` ở gốc (dùng cho phân tích, đánh giá).

## Web (`web/`)

| Công nghệ | Dùng để |
| --- | --- |
| React, React Router | Giao diện và định tuyến, `ssr: false`, tải dữ liệu bằng `clientLoader` / `clientAction` |
| TypeScript | Kiểm kiểu |
| Vite | Chạy dev và build |
| CSS thuần | Giao diện sáng và tối |

Không dùng framework CSS, thư viện giao diện, thư viện icon, thư viện store hay thư viện gọi API. Chỉ `lib/api.ts` gọi backend.

Khi demo, FastAPI phục vụ luôn thư mục build của web, không cần server web riêng.

## Database

- PostgreSQL 18 và pgvector, chạy bằng Docker với image `pgvector/pgvector:1.0.0-pg18`.
- Dữ liệu quan hệ và vector nằm chung một database, không cần vector database riêng.
- Vector 1024 chiều, so bằng cosine.
- Không dùng index HNSW: mỗi sổ chỉ vài nghìn điều, quét hết là đủ.

## Mô hình AI

| Mô hình | Việc | Nơi chạy |
| --- | --- | --- |
| Gemini | Tách câu hỏi, viết câu trả lời, viết lại câu tìm kiếm | API của Google |
| Qwen3-1.7B (GGUF) | Chấm liên quan (`ISREL`) và căn cứ (`ISSUP`) | `llama-server`, cổng 8080 |
| bge-m3 (GGUF) | Tạo vector cho điều luật và câu hỏi | `llama-server`, cổng 8081 |

- Gemini lo ngôn ngữ, Qwen lo kiểm chứng. Code backend quyết định trả lời hay từ chối.
- Qwen chạy tại chỗ vì đây là mô hình nhóm tự huấn luyện.
- Máy phát triển dùng GTX 1650 4GB: Qwen chạy trên GPU, bge-m3 chạy trên CPU.
- Biến `JUDGE` đổi mô hình chấm: `none`, `qwen-base`, `qwen`, `gemini`, `mock`.

So sánh cách tìm kiếm: [tim-kiem-bge-m3-va-bm25.md](tim-kiem-bge-m3-va-bm25.md).

## Huấn luyện và đánh giá

| Phần | Công nghệ | Ghi chú |
| --- | --- | --- |
| `training/` | Notebook QLoRA trên Kaggle | Khoảng 2.000 mẫu Có/Không, gộp LoRA rồi xuất GGUF |
| `eval/` | Script Python | 200 câu trên ALQAC 2025, 7 cấu hình ablation ([thiet-ke.md](thiet-ke.md#63-ablation) mục 6.3) |

Môi trường Python quản lý bằng `uv` và `requirements.txt`. File ở gốc hiện có `pandas`, `seaborn`, `matplotlib`.

## Đóng gói và CI/CD

Git quản lý mã nguồn, Docker đóng gói và chạy hệ thống. Phần này là dự kiến, làm cùng khung `ulex/main.py`.

| Thành phần | Cách chạy |
| --- | --- |
| Database | Container `db` trong `compose.yaml` |
| Backend và web | Một image `app`, build nhiều tầng |
| Qwen, bge-m3 | Khi phát triển: `llama-server` chạy ngoài Docker. Khi demo: hai dịch vụ `llama-server` trong `compose.yaml` ([thiet-ke.md](thiet-ke.md#7-vận-hành) mục 7) |

- `Dockerfile` ở gốc: build web bằng Node; image cuối từ `python:3.12-slim`, cài `poppler-utils` (có `pdftotext`) và `backend/requirements.txt`, chứa `backend/` và `web/build/client`.
- Hằng ngày vẫn dùng `uvicorn --reload` và `npm run dev`, Docker chỉ chạy database. Image `app` dùng cho demo và triển khai.
- `.dockerignore` loại `.env`, `.venv/`, `data/`, `datasets/`, dữ liệu huấn luyện và trọng số mô hình. Khoá API truyền vào lúc chạy, không đưa vào image.
- `data/uploads/` gắn bằng volume để không mất file khi tạo lại container.
- Trong container, database ở host `db`, không phải `localhost`. Muốn gọi `llama-server` trên máy chủ thì phải cấu hình thêm địa chỉ cho cả hai phía.
- CI sau này: chạy `ruff check`, `pytest`, build web, build image. CI không cần mô hình hay khoá Gemini vì test dùng bản giả.

## Công cụ cần cài

| Công cụ | Dùng để |
| --- | --- |
| Docker | Chạy PostgreSQL |
| Python 3.12, `uv` | Chạy backend, môi trường Python |
| Node.js, npm | Chạy và build web |
| `llama-server` (llama.cpp) | Chạy Qwen và bge-m3 |
| `pdftotext` (gói `poppler-utils`) | Đọc PDF |

Cần thêm khoá Gemini API, đặt trong `.env`. Lệnh chạy hệ thống ở [README](../../README.md#cài-đặt-và-chạy).

## Còn phải xác nhận

- Tên mô hình Gemini và hạn mức, dự kiến `gemini-3.5-flash-lite`.
- Làm thêm BM25 (`pg_textsearch`) hay không. Đây là phần cắt đầu tiên nếu trễ.
- Phiên bản Node.js và các thư viện: chốt khi tạo `backend/requirements.txt` và `package.json`.
