# Chi tiết module ULex

Định hướng và mục tiêu chung ở [thiet-ke.md](thiet-ke.md).

Mục lục: [auth](#auth) · [notebook](#notebook) · [ingest](#ingest) · [retrieval](#retrieval) · [qa](#qa) · [httpapi](#httpapi) · [platform](#platform) · [web](#web) · [training](#training) · [eval](#eval)

## auth

```sql
CREATE TABLE users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
```

- Đăng nhập bằng cookie `HttpOnly`, `SameSite=Lax`. Mật khẩu băm bcrypt.
- Đổi mật khẩu phải gửi đúng mật khẩu cũ.
- Mật khẩu tạm: sinh ngẫu nhiên, trả về đúng một lần, xoá mọi phiên của người đó. Không gửi email.
- Tài khoản quản trị đầu tiên gán bằng SQL: `UPDATE users SET role = 'admin' WHERE email = '...';`
- Quản trị viên không tự xoá tài khoản của mình.

## notebook

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE notebooks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  law_number TEXT,
  validity TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'ready', 'failed')),
  progress TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE articles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  embedding VECTOR(1024) NOT NULL
);

CREATE INDEX ON notebooks (user_id);
CREATE INDEX ON documents (notebook_id);
CREATE INDEX ON articles (document_id);
```

`catalog_laws` (kho luật có sẵn) để sau, lấy từ https://huggingface.co/datasets/th1nhng0/vietnamese-legal-documents, chỉ nạp loại "Luật" và "Bộ luật".

## ingest

### Đọc và tách

- Nhận PDF có chữ và DOCX. PDF gần như không có chữ là bản scan: báo không hỗ trợ.
- Luật "sửa đổi, bổ sung" tách điều dễ sai: cảnh báo, khuyên dùng văn bản hợp nhất.
- Tách theo dòng bắt đầu bằng "Điều N." hoặc "Điều Na.". Báo lỗi nếu số điều bị nhảy.
- File gốc lưu ở `data/uploads/`. Tối đa 20 file mỗi sổ.
- Thêm luật mới không cần train lại Qwen.

### Trạng thái và worker

Trạng thái: `pending -> processing -> ready / failed`. Một worker duy nhất, database là hàng đợi:

1. Khởi động: đưa mọi tài liệu `processing` về `pending`, rồi chạy worker.
2. Worker lấy tài liệu `pending` cũ nhất, chuyển `processing`, xử lý, rồi lấy tiếp. Hết việc thì chờ.
3. Upload: lưu file, ghi `pending`, đánh thức worker qua một `asyncio.Event`.

Worker là một task `asyncio` tạo trong `lifespan` của FastAPI, tắt app thì huỷ task.

- Tạo xong toàn bộ vector mới ghi database. Ghi điều luật và chuyển `ready` trong cùng một transaction, để chạy lại không ghi trùng.
- Lỗi thì chuyển `failed`, ghi thông báo vào cột `error`.
- Mọi thao tác trên `documents`, `articles` đi qua service của `notebook`.

## retrieval

```sql
SELECT a.id, a.number, a.content, 1 - (a.embedding <=> %(vec)s) AS score
FROM articles a
JOIN documents d ON d.id = a.document_id
WHERE d.notebook_id = %(notebook_id)s AND d.status = 'ready'
ORDER BY a.embedding <=> %(vec)s
LIMIT %(k)s;
```

## qa

### Interface

Khai trong `ulex/qa/ports.py`:

```python
class Searcher(Protocol):
    async def find(self, notebook_id: int,
                   queries: list[str], k: int) -> list[Article]: ...
    async def revision(self, notebook_id: int) -> str: ...  # đổi khi tài liệu ready của sổ đổi

class AnswerCache(Protocol):
    async def get(self, key: str) -> Answer | None: ...
    async def put(self, key: str, answer: Answer) -> None: ...

class Judge(Protocol):
    async def is_relevant(self, question: str, article: str) -> bool: ...
    async def is_supported(self, claim: str, article: str) -> bool: ...

class Writer(Protocol):
    async def split(self, question: str) -> list[str]: ...
    async def write(self, question: str, arts: list[Article]) -> list[Claim]: ...
    async def rewrite(self, question: str) -> list[str]: ...

Emit = Callable[[Event], None]
```

Lỗi kỹ thuật là exception (ví dụ `ModelError`), từ chối là `Answer` có `status = "refused"`. Không bắt exception rồi đổi thành `refused`.

| `JUDGE`     | Ý nghĩa                                  | Cấu hình ablation |
| ----------- | ---------------------------------------- | ----------------- |
| `none`      | Không chấm, luôn cho qua                 | A                 |
| `qwen-base` | Qwen gốc chấm                            | B, B2             |
| `qwen`      | Qwen đã train chấm                       | C, Full           |
| `qwen-8b`   | Qwen3-8B (bộ viết) chấm; dự phòng        | D                 |
| `mock`      | Bản giả, dùng làm giao diện và test      | -                 |

| `WRITER`          | Ý nghĩa                                                                 | Cấu hình ablation |
| ----------------- | ----------------------------------------------------------------------- | ----------------- |
| `qwen`            | Qwen3-8B viết danh sách câu gắn ID điều                                 | A, B, C, B2, Full, D |
| `instructrag-icl` | Llama-3-8B-Instruct, prompt Table 10 dịch tiếng Việt, 2 ví dụ           | Baseline          |
| `instructrag-ft`  | Llama-3-8B-Instruct train QLoRA kiểu InstructRAG-FT, prompt Table 11 dịch | Baseline-FT       |
| `mock`            | Bản giả, dùng khi dev và test                                           | -                 |

Hai bộ viết `instructrag-*` chỉ dùng khi đánh giá và đo vận hành. Chúng sinh lý do tự do; adapter lấy các số điều `[i]` trong lý do bằng regex làm `article_ids` và trả một `Claim` chứa câu trả lời cuối. Tách câu hỏi dùng chung kết quả đã lưu của Qwen3-8B, nên 8 điều giống hệt các cấu hình khác. Luôn chạy với `JUDGE=none RETRY=0`.

**Fallback bộ chấm.** `JUDGE_FALLBACK=qwen-8b` bọc bộ chấm chính trong `FallbackJudge` (khai trong `qa`, `main.py` ghép): mỗi lời gọi chấm chờ tối đa `JUDGE_TIMEOUT` giây; quá thời gian hoặc `ModelError` thì chấm lại lời gọi đó bằng Qwen3-8B. Bản dự phòng cũng lỗi thì ném `ModelError`, báo lỗi, không đổi thành `refused` (quy tắc 2). Trace ghi `judge_fallback`. Ngưỡng mặc định 10 giây: một lời gọi chấm của Qwen3-1.7B Q8 trên GPU chỉ sinh vài token JSON, dự kiến dưới 1 giây, nên 10 giây nghĩa là server treo hoặc quá tải. Sau khi đo, đặt lại bằng 3 × P99 model-only của bộ chấm. Khi chạy đánh giá đặt `JUDGE_FALLBACK=none` để cấu hình ablation không bị trộn. Bộ viết không có bản dự phòng: lỗi thì báo lỗi.

**Độ tin cậy thấp.** Câu không qua `ISSUP` bị bỏ; không còn câu nào thì `refused`. Đây là luật nghiệp vụ thay cho mô hình. Khi `partial` hoặc `refused`, giao diện gợi ý hỏi luật sư hoặc cơ quan có thẩm quyền (chuyển cho người).

**Cache câu trả lời.** `CACHE=on` thì trước bước 1 tra `AnswerCache` (Redis, `platform/redis`). Khoá là SHA-256 của `notebook_id`, `Searcher.revision`, `JUDGE`, `RETRY`, `WRITER`, `WRITER_SEED` và câu hỏi đã chuẩn hoá (NFC, chữ thường, gộp khoảng trắng). Trúng thì trả luôn `Answer` đã lưu, sự kiện `result` có `"cached": true`. Chỉ lưu kết quả `answered`, `partial`, `refused`; không lưu lỗi. TTL 24 giờ. Cache chỉ giữ câu và ID điều đã qua `ISSUP`; nguyên văn điều vẫn lấy từ database theo ID (quy tắc 3). Khoá gắn với sổ đã kiểm chủ, nên không lộ câu trả lời giữa các người dùng. Đánh giá và đo latency đặt `CACHE=off`; tỷ lệ trúng cache đo riêng.

`RETRY=1` (mặc định) bật bước 6 bên dưới; `RETRY=0` tắt, chỉ dùng khi chạy ablation. Sản phẩm chính là cấu hình Full: `JUDGE=qwen RETRY=1`. Bảng ablation đầy đủ ở [tieu-chi-danh-gia.md](../topic/tieu-chi-danh-gia.md#36-ma-trận-ablation).

### Pipeline

1. Tách câu hỏi thành 1-3 ý (Qwen3-8B, JSON). Lỗi thì dùng câu gốc. Luôn kèm câu gốc.
2. Tìm 8 điều gần nhất trong sổ.
3. `ISREL`: giữ tối đa 4 điều.
4. Qwen3-8B viết danh sách câu, mỗi câu gắn ID điều luật.
5. `ISSUP`: chấm từng câu với đúng điều được gắn, bỏ câu không đạt.
6. Nếu không còn điều nào hoặc có câu bị bỏ: viết lại câu tìm kiếm, chạy lại bước 2-5 đúng một lần.
7. Chọn lượt tốt hơn, rồi quyết định `answered`, `partial` hoặc `refused`.

```python
async def ask(self, nb_id: int, q: str, emit: Emit) -> Answer:
    queries = await self._split(q, emit)
    first = await self._attempt(nb_id, q, queries, 1, emit)
    if first.complete():
        return decide(first)
    queries = await self.writer.rewrite(q)
    second = await self._attempt(nb_id, q, queries, 2, emit)
    return decide(better(first, second))
```

Đoạn trên là khung; phần kiểm tra chủ sổ thêm vào đầu hàm theo quy tắc 1 trong `CLAUDE.md`.

Kiểm tra thêm bằng code: mọi con số trong câu trả lời phải có trong điều luật được trích.

Trace lưu cho mỗi câu hỏi: điểm cosine của 8 điều tìm được, kết quả `ISREL`, `ISSUP`, số token vào ra của từng lời gọi mô hình (để tính GFLOPs), `judge_fallback`, `cached`. Script drift trong `eval/` đọc các trường này.

### Bảng

```sql
CREATE TABLE qa_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  judge TEXT NOT NULL,
  writer TEXT NOT NULL,
  status TEXT NOT NULL,
  trace JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON qa_logs (notebook_id);
```

## httpapi

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/me
PUT    /api/me/password
GET    /api/notebooks
POST   /api/notebooks
DELETE /api/notebooks/{id}
GET    /api/notebooks/{id}/documents
POST   /api/notebooks/{id}/documents
DELETE /api/documents/{id}
POST   /api/notebooks/{id}/ask
GET    /api/articles/{id}
GET    /api/admin/users
POST   /api/admin/users/{id}/temp-password
DELETE /api/admin/users/{id}
GET    /metrics                  # Prometheus, Nginx chặn từ ngoài
```

- `GET /api/me` trả cả `role` và `created_at`. `GET /api/notebooks` trả thêm số tài liệu của mỗi sổ.
- Route `/api/admin/*` chỉ cho `role = 'admin'`, kiểm ở cả handler lẫn service.
- Danh sách người dùng: `httpapi` ghép tài khoản từ `auth` với số sổ từ `notebook`.
- Xoá sổ hoặc xoá người dùng phải xoá cả file trong `data/uploads/`; xoá người dùng thì `notebook` xoá các sổ trước, `auth` xoá tài khoản sau.

`/ask` trả `application/x-ndjson`, mỗi dòng một sự kiện, flush sau mỗi dòng:

```json
{"type":"step","step":"search","status":"running","attempt":1}
{"type":"step","step":"search","status":"done","attempt":1,"count":8}
{"type":"result","answer":{"status":"answered","claims":[{"text":"...","article_ids":[12]}],"missing":[]}}
```

- `step`: `split`, `search`, `filter`, `write`, `verify`.
- `answer.status`: `answered`, `partial`, `refused`.
- Lỗi trước khi gửi dòng đầu: trả 4xx/5xx. Lỗi giữa chừng: `{"type":"error","message":"..."}`.
- Handler trả `StreamingResponse`. `qa` gọi `emit`, `emit` đẩy sự kiện vào một `asyncio.Queue`, generator lấy ra và `yield` từng dòng.
- Kiểm chủ sổ xong mới tạo `StreamingResponse`, nên lỗi quyền vẫn là 4xx.
- Không đặt timeout ngắn cho `/ask`. Người dùng huỷ (`request.is_disconnected()`) thì huỷ task đang chạy `ask`; lời gọi mô hình đang chờ dừng theo `asyncio.CancelledError`.

## platform

### Gọi Qwen

`POST /v1/chat/completions` tới `llama-server`, kèm:

```json
{
  "temperature": 0,
  "chat_template_kwargs": { "enable_thinking": false },
  "response_format": {
    "type": "json_schema",
    "schema": {
      "type": "object",
      "properties": { "result": { "type": "boolean" } },
      "required": ["result"]
    }
  }
}
```

Điều luật quá dài thì cắt theo khoản cho vừa 4.096 token.

Gọi Qwen3-8B (`WRITER_URL`) cũng qua endpoint này, tắt suy nghĩ, `response_format` theo JSON schema của từng việc: danh sách ý khi tách, danh sách câu kèm `article_ids` khi viết, danh sách câu tìm khi viết lại. Ngữ cảnh 8.192 token đủ cho 4 điều sau `ISREL`.

Tham số giải mã của bộ viết:

- Tách câu hỏi: `temperature` 0, tách một lần rồi lưu, mọi seed dùng chung.
- Viết và viết lại câu tìm: lấy mẫu theo tham số Qwen3 khuyên dùng cho chế độ không suy nghĩ (`temperature` 0.7, `top_p` 0.8, `top_k` 20, `min_p` 0), gửi `seed` = `WRITER_SEED`. Model card của Qwen3 khuyên không dùng greedy. Đánh giá chạy `WRITER_SEED` = 1, 2, 3; sản phẩm dùng 1.
- `instructrag-icl`, `instructrag-ft` trên ALQAC: lấy mẫu theo `generation_config` mặc định của Llama-3-8B-Instruct, cùng ba seed. Tái lập trên PopQA, TriviaQA vẫn greedy như bài gốc.
- Bộ chấm luôn `temperature` 0.

`llama-server` chạy với `--metrics` để Prometheus đọc tốc độ token và số request đang chờ.

### Database và cấu hình

```yaml
# compose.yaml (phần database; các dịch vụ khác ở bảng dưới)
services:
  db:
    image: pgvector/pgvector:1.0.0-pg18
    environment:
      POSTGRES_DB: ulex
      POSTGRES_USER: ulex
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports: ["127.0.0.1:5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql"]
volumes:
  pgdata:
```

| Dịch vụ | Việc | Ghi chú |
| --- | --- | --- |
| `db` | PostgreSQL + pgvector | Như trên |
| `redis` | Cache câu trả lời | Không gắn volume: mất cache khi tạo lại là chấp nhận được |
| `app` | Backend FastAPI | Một tiến trình, có `/metrics` |
| `nginx` | Gateway: phục vụ web đã build, chuyển `/api` sang `app`, giới hạn tần suất | `proxy_buffering off` cho NDJSON của `/ask`, không đặt `proxy_read_timeout` ngắn, chặn `/metrics` từ ngoài |
| `judge`, `embed`, `writer` | Ba `llama-server` | Chạy `--metrics` |
| `prometheus` | Đọc `/metrics` của `app` và ba `llama-server` | |
| `grafana` | Một dashboard dựng sẵn | Latency P50/P95/P99 theo bước và toàn trình, RPS, tỷ lệ lỗi, tỷ lệ `refused`/`partial`, tỷ lệ fallback, tỷ lệ trúng cache, tokens/giây |
| `eval` | Chạy đánh giá từ checkpoint GGUF | Profile `eval`, không chạy mặc định |

Cấu hình Nginx, Prometheus và dashboard Grafana để trong `infra/`. Mọi image ghi rõ phiên bản, không dùng `latest`.

Giới hạn tần suất: `/api/notebooks/{id}/ask` 10 request/phút mỗi IP, các route khác 10 request/giây. Đăng nhập và kiểm chủ sổ vẫn do backend làm (quy tắc 1); gateway không xác thực.

`.env`:

```
DB_PASSWORD=
DATABASE_URL=postgres://ulex:<mật khẩu>@localhost:5432/ulex
JUDGE=mock
JUDGE_URL=http://localhost:8080
RETRY=1
EMBED_URL=http://localhost:8081
WRITER=mock
WRITER_URL=http://localhost:8082
WRITER_SEED=1
JUDGE_FALLBACK=none
JUDGE_TIMEOUT=10
CACHE=off
REDIS_URL=redis://localhost:6379/0
```

## web

| Đường dẫn             | Nội dung                      |
| --------------------- | ----------------------------- |
| `/login`, `/register` | Tài khoản                     |
| `/reset-password`     | Hướng dẫn lấy mật khẩu tạm    |
| `/notebooks`          | Danh sách sổ                  |
| `/notebooks/:id`      | Tài liệu, chat, xem điều luật |
| `/settings`           | Đổi mật khẩu, giao diện       |
| `/admin`              | Quản lý người dùng            |

Nội dung và bố cục từng màn: [mo-ta-ui.md](mo-ta-ui.md).

- `lib/api.ts` là nơi duy nhất gọi backend. `components/` chỉ hiển thị.
- Tiến trình hỏi đáp dùng `useReducer`, bấm từng bước để xem chi tiết, có nút "Dừng".
- Trạng thái tài liệu: hỏi lại mỗi 2 giây đến khi `ready` hoặc `failed`.
- Ghi rõ "Trả lời theo tài liệu bạn tải lên" và "Chỉ tải văn bản luật công khai".
- Khi demo: Nginx phục vụ `web/build/client`; đường dẫn không phải `/api` và không trùng file thì trả `index.html`.

## training

- Qwen3-1.7B, QLoRA trên Kaggle, khoảng 2.000 mẫu Có/Không.
- `ISREL`: VLSP 2025 NLI (điều luật + câu hỏi), https://huggingface.co/datasets/longstnguyen/vlsp2025-nli-non-reasoning
- `ISSUP`: ViLegalNLI (điều luật + phát biểu), https://arxiv.org/abs/2605.00116
- Kiểm tay khoảng 100 mẫu. Loại câu trùng hoặc gần trùng với bộ test.
- Gộp LoRA, xuất GGUF, đánh giá trên chính bản GGUF.
- Dữ liệu chỉ cho dùng phi thương mại: không đăng lại dữ liệu, không công khai trọng số.
- 3 seed, mỗi seed xuất một GGUF. Ghi đường cong loss train/val và GPU-giờ của từng seed.

Baseline-FT (để Baseline và bản nâng cấp có cùng ngân sách huấn luyện):

- Llama-3-8B-Instruct sinh lý do bằng prompt Table 7 (dịch tiếng Việt) trên câu train của ALQAC 2025, đầu vào là câu hỏi, 8 điều do bge-m3 tìm và đáp án chuẩn, theo cách của InstructRAG ([instructrag.md](../paper/phan-tich/instructrag.md) mục 3).
- Train QLoRA Llama-3-8B-Instruct: đầu vào câu hỏi và 8 điều, đầu ra lý do, prompt Table 11 (dịch). Trần GPU-giờ mỗi seed bằng GPU-giờ thực đo của QLoRA bộ chấm; hết trần thì dừng và ghi số epoch đạt được.
- 3 seed, gộp LoRA, xuất GGUF Q4_K_M. Loại câu trùng hoặc gần trùng với 220 câu đánh giá.
- Bài gốc full fine-tune trên 4 H100; ở đây dùng QLoRA để giữ cùng ngân sách, phải nêu khi diễn giải.

## eval

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng). Dùng riêng 20 câu để chỉnh prompt.

Các cấu hình ablation, giao thức, tái lập InstructRAG và đo vận hành: [tieu-chi-danh-gia.md](../topic/tieu-chi-danh-gia.md) mục 2.4, 3, 4. Các bản dùng chung kho luật, bộ tìm kiếm và kết quả tách câu hỏi (tách một lần, lưu lại).

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm (báo riêng cho câu nhiều điều). Phân tích 10-20 câu sai.

Kết quả mỗi cấu hình ghi vào `eval/results/<cấu hình>/seed-<n>/`: config, log, kết quả từng câu.

Đo vận hành và drift, cùng trong `eval/` (thư viện riêng ở `eval/requirements.txt`, không vào backend):

- `eval/bench/latency.py`: model-only, gọi thẳng từng `llama-server`.
- `eval/bench/locustfile.py`: Locust gọi `/ask` qua Nginx, đọc luồng NDJSON đến dòng `result`, ghi thời gian toàn trình.
- `eval/bench/power.py`: đọc công suất GPU từ `nvidia-smi` mỗi 100 ms trong lúc đo, tính Wh/request.
- `eval/bench/flops.py`: GFLOPs mỗi câu từ số token trong trace.
- `eval/drift.py`: PSI và kiểm định KS theo tuần trên `qa_logs`.

Nếu máy không chạy nổi Qwen: backend xuất các cặp cần chấm ra JSONL, Kaggle chấm theo lô, backend đọc lại.
