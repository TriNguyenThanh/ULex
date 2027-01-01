# ULex

Hệ thống hỏi đáp trên văn bản luật Việt Nam do người dùng tự thêm vào sổ (giống NotebookLM). Trả lời kèm trích dẫn điều luật gốc và từ chối khi thiếu căn cứ.

Đây là đồ án cuối kỳ môn Học máy cơ bản của nhóm 5 người, hạn nộp 15/01/2027. Làm theo `docs/topic/HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf`, giữ mọi yêu cầu trừ số người và hạn nộp. Ưu tiên đơn giản, chạy được, đo được. Đo đủ chỉ số vận hành nhưng không xây thêm hạ tầng vận hành.

Định hướng, mục tiêu chung nằm ở `docs/system/thiet-ke.md`; chi tiết từng module (interface, pipeline, schema, API, đánh giá) ở `docs/system/module.md`. Đọc cả hai trước khi viết hoặc sửa code.

## Cách làm việc

- Trả lời bằng tiếng Việt, ngắn gọn.
- Chọn cách đơn giản nhất. Hỏi trước khi thêm thư viện, service hoặc tính năng ngoài phạm vi.
- Làm từng module theo thứ tự ở mục "Thứ tự làm". Xong mỗi phần phải chạy được và có test.

## Công nghệ

- `backend/`: Python 3.12, FastAPI, modular monolith. `psycopg` 3, `pgvector`, `yoyo-migrations`, `httpx`, `google-genai`. SQL viết tay, không ORM.
- `web/`: React Router + TypeScript + Vite, `ssr: false`, dùng `clientLoader` / `clientAction`.
- Database: PostgreSQL 18 + pgvector, image `pgvector/pgvector:1.0.0-pg18`.
- Qwen3-1.7B (GGUF) và bge-m3 (GGUF) chạy bằng `llama-server`, backend gọi qua HTTP.
- Gemini API: tách câu hỏi, viết câu trả lời, viết lại câu tìm kiếm.
- `training/`: notebook QLoRA, chạy trên Kaggle. `eval/`: script Python đánh giá.
- Khi chạy, backend là một tiến trình FastAPI duy nhất.

## Vai trò của AI

- Gemini lo ngôn ngữ: tách, viết. Qwen lo kiểm chứng: chấm `ISREL` và `ISSUP`.
- Code backend quyết định trả lời hay từ chối. Không để mô hình tự quyết.

## Quy tắc bắt buộc

1. Kiểm tra đăng nhập và chủ sổ trước mọi thao tác, ở cả handler lẫn service. Với `/ask`, kiểm tra xong mới bắt đầu gửi tiến trình.
2. Lỗi kỹ thuật khác với từ chối. Qwen hoặc Gemini lỗi thì báo lỗi, không trả `refused`.
3. Nguyên văn điều luật luôn lấy từ database theo ID, không để mô hình chép lại.
4. Không gửi câu trả lời chưa qua `ISSUP` ra giao diện.
5. Luôn tìm kiếm bằng cả câu hỏi gốc, kể cả khi đã tách ý.
6. Tối đa hai lượt tìm cho mỗi câu hỏi.
7. API key chỉ nằm ở backend, trong `.env`. Không commit `.env`, `data/`, dữ liệu huấn luyện hay trọng số mô hình.
8. Prompt chấm trong backend phải giống hệt lúc train, và tắt chế độ suy nghĩ của Qwen3.
9. Module chỉ gọi service public của module khác, không đọc thẳng bảng của nhau.
10. Interface (`typing.Protocol`) khai báo ở module sử dụng. Chỉ `backend/ulex/main.py` chọn bản cài đặt.

## Không làm

- Microservice, event bus, CQRS, framework DI, repository dùng chung.
- OCR, chia sẻ sổ, thêm link web/YouTube.
- Tự động lấy dữ liệu từ thuvienphapluat.vn (điều khoản của họ cấm).
- Index HNSW: mỗi sổ chỉ vài nghìn điều, quét hết là đủ.
- Dùng câu trả lời của Gemini để train Qwen (điều khoản Gemini).
- Chép code từ repo Trust-Align (repo không ghi giấy phép), chỉ lấy ý tưởng.
- Nhận hợp đồng, hồ sơ cá nhân. Chỉ nhận văn bản luật công khai.

## Chạy khi dev

Máy dev: GTX 1650 4GB. Qwen chạy GPU, bge-m3 chạy CPU.

```
docker compose up -d
llama-server -hf Qwen/Qwen3-1.7B-GGUF:Q8_0 --port 8080 -ngl 99 -c 4096 -np 1
llama-server -hf gpustack/bge-m3-GGUF:Q8_0 --port 8081 --embeddings --pooling cls -ngl 0 -c 8192 -b 8192 -ub 8192
cd backend && uv run uvicorn ulex.main:app --reload --port 3000
cd web && npm run dev                 # cổng 5173, proxy /api sang 3000
```

Hằng ngày có thể đặt `JUDGE=gemini` hoặc `JUDGE=mock` để không phải bật Qwen.

## Thứ tự làm

1. `compose.yaml`, migration, khung `ulex/main.py`, `httpapi`.
2. `auth`, `notebook`.
3. `ingest`: đọc PDF có chữ (`pdftotext`) và DOCX, tách điều, tạo vector.
4. `retrieval`: tìm theo vector trong một sổ.
5. `qa` với `JUDGE=mock`, có báo tiến trình.
6. Gắn Gemini, rồi `JUDGE=gemini`, `none`, `qwen-base`.
7. `web`: đăng nhập, sổ, tải file, chat, tiến trình, xem điều luật.
8. Thay GGUF đã train cho `JUDGE=qwen`, chạy ablation, đo vận hành; `docker compose up` chạy được cả hệ thống.
9. Nếu còn thời gian: điều dẫn chiếu, tách câu hỏi, kho luật có sẵn, nhãn hiệu lực, BM25 (`pg_textsearch`).

Song song với 1-8: tái lập InstructRAG trên Kaggle, làm dữ liệu đánh giá (thiết kế mục 6).

## Còn phải xác nhận

- Tên mô hình Gemini và hạn mức trong AI Studio (dự kiến `gemini-3.5-flash-lite`).
- Quyền tải VLSP 2025, ViLegalNLI, ALQAC 2025. Nếu không được thì quay về Zalo Legal 2021.
