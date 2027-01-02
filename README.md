<div align="center">

# ULex

Hỏi đáp trên văn bản luật Việt Nam do người dùng tự thêm vào, trả lời kèm trích dẫn điều luật gốc và từ chối khi thiếu căn cứ.

![Trạng thái](https://img.shields.io/badge/tr%E1%BA%A1ng%20th%C3%A1i-thi%E1%BA%BFt%20k%E1%BA%BF-orange?style=flat-square)

[Giới thiệu](#giới-thiệu) · [Cách hoạt động](#cách-hoạt-động) · [Cài đặt](#cài-đặt-và-chạy) · [Đánh giá](#đánh-giá) · [Tài liệu](#tài-liệu)

</div>

---

> Dự án đang ở giai đoạn thiết kế. Mã nguồn ứng dụng chưa có trong repo. Các mục dưới đây mô tả thiết kế dự kiến.

## Giới thiệu

Người dùng tạo sổ, tải văn bản luật công khai lên (tương tự NotebookLM) rồi đặt câu hỏi. Hệ thống chỉ trả lời theo các văn bản trong sổ, để tránh trả lời bừa khi không có căn cứ.

Đóng góp chính của đề tài: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt.

Tính năng:

- Trả lời kèm nguyên văn điều luật, lấy từ database theo ID.
- Ba trạng thái trả lời: đủ, một phần, từ chối.
- Hiện tiến trình từng bước khi hỏi đáp.
- Nhận PDF có chữ và DOCX, tối đa 20 file mỗi sổ.

Đây là bài tập lớn cuối kỳ. Hệ thống không hỗ trợ OCR, chia sẻ sổ, và không nhận hợp đồng hay hồ sơ cá nhân.

## Cách hoạt động

Thiết kế mở rộng InstructRAG (ICLR 2025): thêm mô hình chấm riêng, từ chối khi thiếu căn cứ và một vòng tìm lại. Mô hình viết và mô hình chấm là hai mô hình riêng.

1. Qwen3-8B tách câu hỏi thành 1-3 ý. Câu hỏi gốc luôn được giữ để tìm kiếm.
2. bge-m3 và pgvector tìm 8 điều gần nhất trong sổ.
3. Qwen chấm độ liên quan (`ISREL`), giữ tối đa 4 điều.
4. Qwen3-8B viết câu trả lời, mỗi câu gắn ID điều luật.
5. Qwen chấm căn cứ (`ISSUP`) từng câu, bỏ câu không đạt.
6. Nếu không còn điều nào hoặc có câu bị bỏ, viết lại câu tìm kiếm và chạy lại bước 2-5 đúng một lần.
7. Code backend quyết định `answered`, `partial` hoặc `refused`.

Khi một mô hình gặp lỗi kỹ thuật, hệ thống báo lỗi chứ không trả `refused`.

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Backend | Python, FastAPI (modular monolith), `psycopg` 3, `yoyo-migrations` |
| Web | React Router, TypeScript, Vite |
| Database | PostgreSQL 18, pgvector |
| Mô hình chấm | Qwen3-1.7B (QLoRA), GGUF qua `llama-server` |
| Mô hình vector | bge-m3, GGUF qua `llama-server` |
| Mô hình viết | Qwen3-8B, GGUF qua `llama-server` |

## Cài đặt và chạy

Các lệnh dưới đây là quy trình dự kiến. Chúng **chưa chạy được** cho đến khi có `compose.yaml`, `backend/` và `web/`.

Yêu cầu: Docker, Python 3.12, `uv`, Node.js, `llama-server` (llama.cpp), `pdftotext`. Cấu hình phát triển đang nhắm tới là GTX 1650 4GB: Qwen3-1.7B chạy trên GPU, bge-m3 chạy trên CPU; Qwen3-8B chạy CPU (chậm) hoặc trên máy có GPU ≥ 8 GB.

```bash
docker compose up -d db redis          # chỉ database và cache; cả hệ thống: docker compose up
llama-server -hf Qwen/Qwen3-1.7B-GGUF:Q8_0 --port 8080 -ngl 99 -c 4096 -np 1
llama-server -hf gpustack/bge-m3-GGUF:Q8_0 --port 8081 --embeddings --pooling cls -ngl 0 -c 8192 -b 8192 -ub 8192
llama-server -hf Qwen/Qwen3-8B-GGUF:Q4_K_M --port 8082 -ngl 0 -c 8192 -np 1   # GPU ≥ 8 GB: -ngl 99
cd backend && uv venv && uv pip install -r requirements.txt   # lần đầu
cd backend && uv run uvicorn ulex.main:app --reload --port 3000
cd web && npm run dev                 # cổng 5173, proxy /api sang 3000
```

Mỗi lệnh chạy ở một terminal riêng, tính từ thư mục gốc.

### Cấu hình

Đặt trong file `.env`. Không commit file này.

| Biến | Mục đích | Giá trị mẫu |
| --- | --- | --- |
| `DB_PASSWORD` | Mật khẩu PostgreSQL | `<mật khẩu>` |
| `DATABASE_URL` | Chuỗi kết nối database | `postgres://ulex:<mật khẩu>@localhost:5432/ulex` |
| `JUDGE` | Chọn mô hình chấm | `mock` |
| `JUDGE_URL` | Địa chỉ `llama-server` của Qwen | `http://localhost:8080` |
| `RETRY` | Bật (`1`) hoặc tắt (`0`) vòng tìm lại | `1` |
| `EMBED_URL` | Địa chỉ `llama-server` của bge-m3 | `http://localhost:8081` |
| `WRITER` | Chọn mô hình viết (`qwen`, `instructrag-icl`, `instructrag-ft` hoặc `mock`) | `mock` |
| `WRITER_URL` | Địa chỉ `llama-server` của bộ viết | `http://localhost:8082` |
| `WRITER_SEED` | Seed lấy mẫu của bộ viết | `1` |
| `JUDGE_FALLBACK` | Bộ chấm dự phòng khi bộ chính lỗi hoặc quá thời gian (`qwen-8b` hoặc `none`) | `none` |
| `JUDGE_TIMEOUT` | Số giây chờ mỗi lời gọi chấm trước khi chuyển dự phòng | `10` |
| `CACHE` | Bật (`on`) hoặc tắt (`off`) cache câu trả lời | `off` |
| `REDIS_URL` | Địa chỉ Redis | `redis://localhost:6379/0` |

Khi phát triển có thể dùng `WRITER=mock` và `JUDGE=mock` để không phải bật Qwen.

### Công cụ Python

Phần này dùng được ngay, gồm các thư viện phân tích dữ liệu:

```bash
uv venv .venv
uv pip install -r requirements.txt
```

## API

Route chính là `POST /api/notebooks/{id}/ask`, trả `application/x-ndjson`, mỗi dòng một sự kiện:

```json
{"type":"step","step":"search","status":"running","attempt":1}
{"type":"step","step":"search","status":"done","attempt":1,"count":8}
{"type":"result","answer":{"status":"answered","claims":[{"text":"...","article_ids":[12]}],"missing":[]}}
```

Danh sách đầy đủ các route ở [phần httpapi của tài liệu module](docs/system/module.md#httpapi).

## Đánh giá

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng). Các cấu hình ablation:

| Cấu hình | `JUDGE` | `RETRY` | Mô tả |
| --- | --- | --- | --- |
| Baseline | `none` | `0` | InstructRAG-ICL (Llama-3-8B) gốc, nhận cùng 8 điều (`WRITER=instructrag-icl`) |
| Baseline-FT | `none` | `0` | Llama-3-8B train QLoRA kiểu InstructRAG-FT, cùng trần GPU-giờ với bộ chấm (`WRITER=instructrag-ft`) |
| A | `none` | `0` | Không chấm |
| B | `qwen-base` | `0` | Qwen gốc chấm |
| B2 | `qwen-base` | `1` | Qwen gốc chấm, có tìm lại |
| C | `qwen` | `0` | Qwen đã huấn luyện chấm |
| Full | `qwen` | `1` | Qwen đã huấn luyện chấm, có tìm lại (sản phẩm chính) |
| D | `qwen-8b` | `1` | Qwen3-8B (bộ viết) tự chấm, để tham khảo |

Mọi cấu hình chạy 3 seed (`WRITER_SEED` = 1, 2, 3).

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm. Ngoài ra so Full với InstructRAG trên tập con PopQA. Chưa có kết quả đo. Chi tiết ở [tiêu chí đánh giá](docs/topic/tieu-chi-danh-gia.md).

## Cấu trúc thư mục dự kiến

```
compose.yaml Database và toàn hệ thống khi demo
backend/     FastAPI: auth, notebook, ingest, retrieval, qa, httpapi, platform
web/         React Router + TypeScript
training/    Notebook QLoRA, chạy trên Kaggle
eval/        Script Python đánh giá
docs/        Tài liệu thiết kế và bài báo tham khảo
```

## Tài liệu

- [Tổng quan đề tài](docs/system/tong-quan.md)
- [Thiết kế hệ thống](docs/system/thiet-ke.md)
- [Chi tiết từng module](docs/system/module.md)
- [Công nghệ](docs/system/tech-stack.md)
- [Mô tả giao diện](docs/system/mo-ta-ui.md)
- [Tìm kiếm: bge-m3 và BM25](docs/system/tim-kiem-bge-m3-va-bm25.md)
- [Pipeline và bài báo nguồn](docs/system/pipeline-va-bai-bao.md)
- [Sơ đồ hệ thống](docs/system/diagram/)
- [Bài báo tham khảo](docs/paper/README.md)
- [Hướng dẫn đồ án của môn](docs/topic/topic.md) ([bản PDF](docs/topic/HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf))
- [Tiêu chí đánh giá ULex](docs/topic/tieu-chi-danh-gia.md)
- [Quy tắc dự án](CLAUDE.md)

## Dữ liệu

Dữ liệu huấn luyện chỉ cho dùng phi thương mại. Repo không chứa dữ liệu huấn luyện và trọng số mô hình.
