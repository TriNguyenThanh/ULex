# ULex

Hệ thống hỏi đáp trên văn bản luật Việt Nam do người dùng tự thêm vào sổ (giống NotebookLM). Trả lời kèm trích dẫn điều luật gốc và từ chối khi thiếu căn cứ.

Đây là đồ án cuối kỳ môn Học máy cơ bản của nhóm 5 người, hạn nộp 15/01/2027. Làm theo `docs/topic/topic.md` (bản rút gọn của `docs/topic/HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf`, giữ đủ yêu cầu), giữ mọi yêu cầu trừ số người và hạn nộp. Kế hoạch tái lập, thực nghiệm, vận hành và mức đạt hiện tại ở `docs/topic/tieu-chi-danh-gia.md`. Ưu tiên đơn giản, chạy được, đo được. Đo đủ chỉ số vận hành. Hạ tầng vận hành chỉ gồm Nginx (gateway), Redis (cache câu trả lời), Prometheus + Grafana (giám sát) trong `compose.yaml`; không thêm hàng đợi ngoài hay MLflow.

Ý tưởng, mục tiêu và thiết kế hệ thống nằm ở `docs/system/thiet-ke.md`; chi tiết từng module (interface, pipeline, schema, API, đánh giá) ở `docs/system/module.md`. Đọc cả hai trước khi viết hoặc sửa code.

## Cách làm việc

- Trả lời bằng tiếng Việt, ngắn gọn.
- Chọn cách đơn giản nhất. Hỏi trước khi thêm thư viện, service hoặc tính năng ngoài phạm vi.
- Làm từng module theo thứ tự ở mục "Thứ tự làm". Xong mỗi phần phải chạy được và có test.

## Công nghệ

- `backend/`: Python 3.12, FastAPI, modular monolith. `psycopg` 3, `pgvector`, `yoyo-migrations`, `httpx`. SQL viết tay, không ORM.
- `web/`: React Router + TypeScript + Vite, `ssr: false`, dùng `clientLoader` / `clientAction`.
- Database: PostgreSQL 18 + pgvector, image `pgvector/pgvector:1.0.0-pg18`.
- Ba mô hình GGUF chạy bằng `llama-server`, backend gọi qua HTTP: Qwen3-8B (tách câu hỏi, viết câu trả lời, viết lại câu tìm kiếm), Qwen3-1.7B (chấm), bge-m3 (vector). Không dùng API mô hình đóng.
- Baseline và Baseline-FT chạy Llama-3-8B-Instruct GGUF qua `llama-server` (`WRITER=instructrag-icl`, `instructrag-ft`), chỉ khi đánh giá và đo vận hành.
- Vận hành: Nginx, Redis (`redis`), Prometheus (`prometheus-client`) + Grafana, cấu hình trong `infra/`.
- `training/`: notebook QLoRA, chạy trên Kaggle. `eval/`: script Python đánh giá, đo tải bằng Locust.
- Khi chạy, backend là một tiến trình FastAPI duy nhất.

## Vai trò của AI

- Qwen3-8B lo ngôn ngữ: tách, viết. Qwen3-1.7B lo kiểm chứng: chấm `ISREL` và `ISSUP`.
- Code backend quyết định trả lời hay từ chối. Không để mô hình tự quyết.

## Quy tắc bắt buộc

1. Kiểm tra đăng nhập và chủ sổ trước mọi thao tác, ở cả handler lẫn service. Với `/ask`, kiểm tra xong mới bắt đầu gửi tiến trình.
2. Lỗi kỹ thuật khác với từ chối. Mô hình lỗi thì báo lỗi, không trả `refused`.
3. Nguyên văn điều luật luôn lấy từ database theo ID, không để mô hình chép lại.
4. Không gửi câu trả lời chưa qua `ISSUP` ra giao diện.
5. Luôn tìm kiếm bằng cả câu hỏi gốc, kể cả khi đã tách ý.
6. Tối đa hai lượt tìm cho mỗi câu hỏi.
7. Mật khẩu và bí mật chỉ nằm ở backend, trong `.env`. Không commit `.env`, `data/`, dữ liệu huấn luyện hay trọng số mô hình.
8. Prompt chấm trong backend phải giống hệt lúc train, và tắt chế độ suy nghĩ của Qwen3.
9. Module chỉ gọi service public của module khác, không đọc thẳng bảng của nhau.
10. Interface (`typing.Protocol`) khai báo ở module sử dụng. Chỉ `backend/ulex/main.py` chọn bản cài đặt.

## Không làm

- Microservice, event bus, CQRS, framework DI, repository dùng chung.
- OCR, chia sẻ sổ, thêm link web/YouTube.
- Tự động lấy dữ liệu từ thuvienphapluat.vn (điều khoản của họ cấm).
- Index HNSW: mỗi sổ chỉ vài nghìn điều, quét hết là đủ.
- Dùng dữ liệu do Gemini sinh để train Qwen (điều khoản Gemini).
- Chép code từ repo Trust-Align (repo không ghi giấy phép), chỉ lấy ý tưởng.
- Nhận hợp đồng, hồ sơ cá nhân. Chỉ nhận văn bản luật công khai.

## Chạy khi dev

Máy dev: GTX 1650 4GB. Qwen3-1.7B chạy GPU, bge-m3 chạy CPU. Qwen3-8B không vừa GPU cùng bộ chấm: chạy CPU (chậm) hoặc trên máy, Kaggle có GPU ≥ 8 GB.

```
docker compose up -d db redis          # chỉ database và cache; cả hệ thống: docker compose up
llama-server -hf Qwen/Qwen3-1.7B-GGUF:Q8_0 --port 8080 -ngl 99 -c 4096 -np 1
llama-server -hf gpustack/bge-m3-GGUF:Q8_0 --port 8081 --embeddings --pooling cls -ngl 0 -c 8192 -b 8192 -ub 8192
llama-server -hf Qwen/Qwen3-8B-GGUF:Q4_K_M --port 8082 -ngl 0 -c 8192 -np 1   # GPU ≥ 8 GB: -ngl 99
cd backend && uv run uvicorn ulex.main:app --reload --port 3000
cd web && npm run dev                 # cổng 5173, proxy /api sang 3000
```

Hằng ngày có thể đặt `WRITER=mock` và `JUDGE=mock` để không phải bật Qwen.

## Thứ tự làm

Làm trước phần được chấm điểm (đo được), làm vỏ sản phẩm sau.

1. `compose.yaml`, migration đủ các bảng, khung `ulex/main.py`.
2. `notebook`, `ingest`: đọc PDF có chữ (`pdftotext`) và DOCX, tách điều, tạo vector; nạp kho luật dùng để đánh giá. Service nhận `user_id` và kiểm chủ sổ ngay từ đầu; script dùng user thử.
3. `retrieval`: tìm theo vector trong một sổ.
4. `qa` với `JUDGE=mock`, có báo tiến trình; gắn Qwen3-8B (`WRITER=qwen`, lấy mẫu theo `WRITER_SEED`), rồi `JUDGE=none`, `qwen-base`, `qwen-8b`, rồi `WRITER=instructrag-icl`. Script `eval/` chạy `qa` trên tập đánh giá với 3 seed, ghi `eval/results/`.
5. Gắn GGUF đã train cho `JUDGE=qwen` (3 seed) và `WRITER=instructrag-ft` (3 seed), chạy ablation và kiểm định.
6. `httpapi`, `auth`, `/ask` trả tiến trình.
7. `web` tối thiểu: đăng nhập, sổ, tải file, chat, tiến trình, xem điều luật.
8. Fallback bộ chấm, cache Redis, `/metrics`; Nginx, Prometheus, Grafana trong compose. Đo vận hành (model-only, Locust, năng lượng, GFLOPs); `docker compose up` chạy được cả hệ thống.
9. Nếu còn thời gian: điều dẫn chiếu, tách câu hỏi, kho luật có sẵn, nhãn hiệu lực, BM25 (`pg_textsearch`).

Song song với 1-5: train QLoRA 3 seed trên Kaggle ngay khi có dữ liệu train, rồi Baseline-FT 3 seed cùng trần GPU-giờ; tái lập InstructRAG; làm dữ liệu đánh giá (`docs/topic/tieu-chi-danh-gia.md` mục 3.3). Chạy Baseline trên ALQAC khi xong bước 3.

Trễ thì thu gọn bước 7, không cắt bước 5 và 8.

## Còn phải xác nhận

- Máy có GPU ≥ 8 GB để chạy end-to-end và `docker compose up` cả hệ thống.
- Quyền tải VLSP 2025, ViLegalNLI, ALQAC 2025. Nếu không được thì quay về Zalo Legal 2021.
