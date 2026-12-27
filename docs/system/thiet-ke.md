# Thiết kế ULex

## 1. Mục tiêu và cơ sở khoa học

Đóng góp chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa.

- Nền: Self-RAG (ICLR 2024, A\*) https://arxiv.org/abs/2310.11511, code MIT https://github.com/AkariAsai/self-rag
- Mô hình chấm riêng: SIM-RAG (SIGIR 2025, A\*) https://arxiv.org/abs/2505.02811
- Từ chối và trích dẫn: Trust-Align (ICLR 2025, A\*) https://arxiv.org/abs/2409.11242
- Câu hỏi nhiều điều luật: SearchFireSafety (ACL 2026, A\*) https://aclanthology.org/2026.acl-long.2112/

Gọi là "Self-RAG rút gọn, có thêm một vòng tìm lại", vì mô hình viết và mô hình chấm là hai mô hình riêng. Không gọi là Agentic RAG.

## 2. Tổng thể

```
React (web) ──HTTP──> Go modular monolith
                        ├─> llama-server :8080  Qwen (chấm)
                        ├─> llama-server :8081  bge-m3 (vector)
                        ├─> Gemini API          (tách, viết)
                        └─> PostgreSQL + pgvector
```

```
ulex/
  compose.yaml
  backend/
    cmd/server/main.go
    migrations/
    internal/
      auth/ notebook/ ingest/ retrieval/ qa/
      platform/   # gemini, llamacpp, pdftext, postgres
      httpapi/
  web/
    app/
      routes.ts
      routes/
      components/
      lib/api.ts
  training/
  eval/
  docs/
```

## 3. Module Go

| Module      | Trách nhiệm                     | Bảng sở hữu                                  |
| ----------- | ------------------------------- | -------------------------------------------- |
| `auth`      | Tài khoản, phiên, quản trị      | users, sessions                              |
| `notebook`  | Sổ, tài liệu, điều luật         | notebooks, documents, articles, catalog_laws |
| `ingest`    | Đọc file, tách điều, tạo vector | -                                            |
| `retrieval` | Tìm điều, điều dẫn chiếu        | -                                            |
| `qa`        | Hỏi đáp, quyết định             | qa_logs                                      |
| `httpapi`   | Nhận request, trả JSON          | -                                            |
| `platform`  | Adapter ra bên ngoài            | -                                            |

```
httpapi ─> auth, notebook, ingest, qa
qa ─> retrieval ─> notebook
ingest ─> notebook
```

Pattern: Ports & Adapters, Strategy (`Judge`), Pipeline, Observer dạng callback (`Emit`), Repository theo module, worker nền.

## 4. Interface của `qa`

```go
type Searcher interface {
    Find(ctx context.Context, notebookID int64,
        queries []string, k int) ([]Article, error)
}

type Judge interface {
    IsRelevant(ctx context.Context, question, article string) (bool, error)
    IsSupported(ctx context.Context, claim, article string) (bool, error)
}

type Writer interface {
    Split(ctx context.Context, question string) ([]string, error)
    Write(ctx context.Context, question string, arts []Article) ([]Claim, error)
    Rewrite(ctx context.Context, question string) ([]string, error)
}

type Emit func(Event)
```

| `JUDGE`     | Ý nghĩa                                         |
| ----------- | ----------------------------------------------- |
| `none`      | Bản A: luôn cho qua                             |
| `qwen-base` | Bản B: Qwen gốc chấm                            |
| `qwen`      | Bản C: Qwen đã train chấm, sản phẩm chính       |
| `gemini`    | Bản D: Gemini tự chấm, dùng khi dev và dự phòng |
| `mock`      | Làm giao diện                                   |

## 5. Pipeline hỏi đáp

1. Tách câu hỏi thành 1-3 ý (Gemini, JSON). Lỗi thì dùng câu gốc. Luôn kèm câu gốc.
2. Tìm 8 điều gần nhất trong sổ.
3. `ISREL`: giữ tối đa 4 điều.
4. Gemini viết danh sách câu, mỗi câu gắn ID điều luật.
5. `ISSUP`: chấm từng câu với đúng điều được gắn, bỏ câu không đạt.
6. Nếu không còn điều nào hoặc có câu bị bỏ: viết lại câu tìm kiếm, chạy lại bước 2-5 đúng một lần.
7. Chọn lượt tốt hơn, rồi quyết định `answered`, `partial` hoặc `refused`.

```go
func (s *Service) Ask(ctx context.Context,
    nbID int64, q string, emit Emit,
) (Answer, error) {
    queries, err := s.split(ctx, q, emit)
    if err != nil {
        return Answer{}, err
    }
    first, err := s.attempt(ctx, nbID, q, queries, 1, emit)
    if err != nil {
        return Answer{}, err
    }
    if first.Complete() {
        return decide(first), nil
    }
    queries, err = s.writer.Rewrite(ctx, q)
    if err != nil {
        return Answer{}, err
    }
    second, err := s.attempt(ctx, nbID, q, queries, 2, emit)
    if err != nil {
        return Answer{}, err
    }
    return decide(better(first, second)), nil
}
```

Đoạn trên là khung; phần kiểm tra chủ sổ thêm vào đầu hàm theo quy tắc 1 trong `CLAUDE.md`.

Kiểm tra thêm bằng code: mọi con số trong câu trả lời phải có trong điều luật được trích.

## 6. Gọi Qwen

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

## 7. Thêm tài liệu

- Nhận PDF có chữ và DOCX. PDF gần như không có chữ là bản scan: báo không hỗ trợ.
- Luật "sửa đổi, bổ sung" tách điều dễ sai: cảnh báo, khuyên dùng văn bản hợp nhất.
- Tách theo dòng bắt đầu bằng "Điều N." hoặc "Điều Na.". Báo lỗi nếu số điều bị nhảy.
- Trạng thái: `pending -> processing -> ready / failed`. Khởi động lại thì đưa `processing` về `pending`.
- Tạo xong toàn bộ vector mới ghi database trong một transaction.
- File gốc lưu ở `data/uploads/`. Tối đa 5 file mỗi sổ.
- Thêm luật mới không cần train lại Qwen.

## 8. Database

```sql
CREATE EXTENSION IF NOT EXISTS vector;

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

CREATE TABLE qa_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  judge TEXT NOT NULL,
  status TEXT NOT NULL,
  trace JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON notebooks (user_id);
CREATE INDEX ON documents (notebook_id);
CREATE INDEX ON articles (document_id);
CREATE INDEX ON qa_logs (notebook_id);
```

`catalog_laws` (kho luật có sẵn) để sau, lấy từ https://huggingface.co/datasets/th1nhng0/vietnamese-legal-documents, chỉ nạp loại "Luật" và "Bộ luật".

```sql
SELECT a.id, a.number, a.content, 1 - (a.embedding <=> $1) AS score
FROM articles a
JOIN documents d ON d.id = a.document_id
WHERE d.notebook_id = $2 AND d.status = 'ready'
ORDER BY a.embedding <=> $1
LIMIT $3;
```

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

## 9. Cấu hình `.env`

```
DB_PASSWORD=
DATABASE_URL=postgres://ulex:<mật khẩu>@localhost:5432/ulex
JUDGE=mock
JUDGE_URL=http://localhost:8080
EMBED_URL=http://localhost:8081
GEMINI_API_KEY=
GEMINI_MODEL=
```

## 10. API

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

Đăng nhập bằng cookie `HttpOnly`, `SameSite=Lax`. Mật khẩu băm bcrypt.

- `GET /api/me` trả cả `role` và `created_at`. `GET /api/notebooks` trả thêm số tài liệu của mỗi sổ.
- `PUT /api/me/password` phải gửi đúng mật khẩu cũ.
- Route `/api/admin/*` chỉ cho `role = 'admin'`, kiểm ở cả handler lẫn service. Tài khoản quản trị đầu tiên gán bằng SQL: `UPDATE users SET role = 'admin' WHERE email = '...';`
- Danh sách người dùng: `httpapi` ghép tài khoản từ `auth` với số sổ từ `notebook`.
- Mật khẩu tạm: sinh ngẫu nhiên, trả về đúng một lần, xoá mọi phiên của người đó. Không gửi email.
- Quản trị viên không tự xoá tài khoản của mình.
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
- Không đặt `WriteTimeout` ngắn. Hủy request thì dừng gọi mô hình qua `r.Context()`.

## 11. Web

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
- Khi demo: Go phục vụ `web/build/client`; đường dẫn không phải `/api` và không trùng file thì trả `index.html`.

## 12. Huấn luyện

- Qwen3-1.7B, QLoRA trên Kaggle, khoảng 2.000 mẫu Có/Không.
- `ISREL`: VLSP 2025 NLI (điều luật + câu hỏi), https://huggingface.co/datasets/longstnguyen/vlsp2025-nli-non-reasoning
- `ISSUP`: ViLegalNLI (điều luật + phát biểu), https://arxiv.org/abs/2605.00116
- Kiểm tay khoảng 100 mẫu. Loại câu trùng hoặc gần trùng với bộ test.
- Gộp LoRA, xuất GGUF, đánh giá trên chính bản GGUF.
- Dữ liệu chỉ cho dùng phi thương mại: không đăng lại dữ liệu, không công khai trọng số.

## 13. Đánh giá

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng). Dùng riêng 20 câu để chỉnh prompt.

So sánh bốn bản A, B, C, D ở mục 4. Các bản dùng chung kho luật, bộ tìm kiếm và kết quả tách câu hỏi (tách một lần, lưu lại).

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm (báo riêng cho câu nhiều điều). Phân tích 10-15 câu sai.

Nếu máy không chạy nổi Qwen: Go xuất các cặp cần chấm ra JSONL, Kaggle chấm theo lô, Go đọc lại.

## 14. Lịch

| Ngày     | Mốc                                                        |
| -------- | ---------------------------------------------------------- |
| 28-31/12 | Khung Go, web, database; `ingest`; train thử 100 mẫu       |
| 1/1      | Nghỉ                                                       |
| 2-4/1    | Luồng hỏi đáp chạy trọn với Gemini; chuẩn bị dữ liệu train |
| 5-7/1    | Train, gắn Qwen; quyết định ngày 7/1                       |
| 8-9/1    | Sửa, train lại nếu cần                                     |
| 10-11/1  | Chạy đánh giá, khóa code                                   |
| 12-14/1  | Báo cáo, slide, tổng duyệt                                 |
| 15/1     | Nộp                                                        |

Nếu trễ, cắt theo thứ tự: BM25, kho luật có sẵn, nhãn hiệu lực, tách câu hỏi. Nếu train không kịp, dùng `JUDGE=gemini` làm sản phẩm và báo cáo trung thực kết quả train.
