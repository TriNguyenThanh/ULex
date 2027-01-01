# API và database

Danh sách route và schema đầy đủ: `docs/system/module.md` (route ở mục `httpapi`, schema ở các mục `auth`, `notebook`, `qa`). Đây là phần phải nhớ.

## API

- Route dưới `/api`. Đăng nhập bằng cookie `HttpOnly`, `SameSite=Lax`; mật khẩu băm bcrypt.
- Kiểm đăng nhập và chủ sổ trước mọi thao tác.
- `/ask` trả `application/x-ndjson`, flush sau mỗi dòng.
  - `step`: `split`, `search`, `filter`, `write`, `verify`.
  - `answer.status`: `answered`, `partial`, `refused`.
  - Lỗi trước dòng đầu: trả 4xx / 5xx. Lỗi giữa chừng: `{"type":"error","message":"..."}`.
- Không gửi câu chưa qua `ISSUP`. Nguyên văn điều luật lấy từ database theo ID.
- `/ask` dùng `StreamingResponse`; kiểm quyền xong mới tạo response. Huỷ request thì huỷ task đang hỏi đáp để dừng gọi mô hình. Không đặt timeout ngắn.
- Câu lỗi cho người dùng bằng tiếng Việt; chi tiết kỹ thuật chỉ ghi log.

## Database

- PostgreSQL 18 + pgvector, `embedding VECTOR(1024)`. Không index HNSW.
- Khoá chính `BIGINT GENERATED ALWAYS AS IDENTITY`, khoá ngoại `ON DELETE CASCADE`, thời gian `TIMESTAMPTZ`.
- Migration bằng `yoyo-migrations` (file SQL), chỉ thêm file mới.
- Tạo đủ vector rồi mới ghi điều luật, trong một transaction.
- Truy vấn luôn lọc theo sổ (`notebook_id`) đã kiểm chủ.
