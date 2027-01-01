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
| `gemini`    | Gemini chấm; dùng khi dev và dự phòng    | D                 |
| `mock`      | Bản giả, dùng làm giao diện và test      | -                 |

`RETRY=1` (mặc định) bật bước 6 bên dưới; `RETRY=0` tắt, chỉ dùng khi chạy ablation. Sản phẩm chính là cấu hình Full: `JUDGE=qwen RETRY=1`. Bảng ablation đầy đủ ở [thiet-ke.md](thiet-ke.md#63-ablation).

### Pipeline

1. Tách câu hỏi thành 1-3 ý (Gemini, JSON). Lỗi thì dùng câu gốc. Luôn kèm câu gốc.
2. Tìm 8 điều gần nhất trong sổ.
3. `ISREL`: giữ tối đa 4 điều.
4. Gemini viết danh sách câu, mỗi câu gắn ID điều luật.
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

### Bảng

```sql
CREATE TABLE qa_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  judge TEXT NOT NULL,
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

### Database và cấu hình

```yaml
# compose.yaml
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

`.env`:

```
DB_PASSWORD=
DATABASE_URL=postgres://ulex:<mật khẩu>@localhost:5432/ulex
JUDGE=mock
JUDGE_URL=http://localhost:8080
RETRY=1
EMBED_URL=http://localhost:8081
GEMINI_API_KEY=
GEMINI_MODEL=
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
- Khi demo: FastAPI phục vụ `web/build/client`; đường dẫn không phải `/api` và không trùng file thì trả `index.html`.

## training

- Qwen3-1.7B, QLoRA trên Kaggle, khoảng 2.000 mẫu Có/Không.
- `ISREL`: VLSP 2025 NLI (điều luật + câu hỏi), https://huggingface.co/datasets/longstnguyen/vlsp2025-nli-non-reasoning
- `ISSUP`: ViLegalNLI (điều luật + phát biểu), https://arxiv.org/abs/2605.00116
- Kiểm tay khoảng 100 mẫu. Loại câu trùng hoặc gần trùng với bộ test.
- Gộp LoRA, xuất GGUF, đánh giá trên chính bản GGUF.
- Dữ liệu chỉ cho dùng phi thương mại: không đăng lại dữ liệu, không công khai trọng số.

## eval

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng). Dùng riêng 20 câu để chỉnh prompt.

Các cấu hình ablation, giao thức, tái lập InstructRAG và đo vận hành: [thiet-ke.md](thiet-ke.md#6-tái-lập-nâng-cấp-và-đánh-giá) mục 6-7. Các bản dùng chung kho luật, bộ tìm kiếm và kết quả tách câu hỏi (tách một lần, lưu lại).

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm (báo riêng cho câu nhiều điều). Phân tích 10-20 câu sai.

Kết quả mỗi cấu hình ghi vào `eval/results/<cấu hình>/`: config, log, kết quả từng câu.

Nếu máy không chạy nổi Qwen: backend xuất các cặp cần chấm ra JSONL, Kaggle chấm theo lô, backend đọc lại.
