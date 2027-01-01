---
name: database-schema-designer
description: Thiết kế hoặc sửa bảng PostgreSQL + pgvector của ULex - khoá, ràng buộc, index, migration yoyo. Dùng khi thêm bảng, thêm cột, đổi quan hệ, tối ưu truy vấn hoặc rà lại schema.
license: MIT
---

# Thiết kế database ULex

Schema đã thống nhất: `docs/system/module.md`, khối SQL ở các mục `auth`, `notebook`, `qa`. Đổi khác với đó thì hỏi trước.

## 1. Phân tích

- Bảng thuộc module nào (chỉ module đó đọc ghi); truy vấn nào chạy thường xuyên.
- Tìm bảng, cột đã có trong `backend/migrations/` trước khi thêm.

## 2. Thiết kế

| Việc | Chuẩn |
| --- | --- |
| Tên | `snake_case` tiếng Anh, bảng số nhiều |
| Khoá chính | `BIGINT GENERATED ALWAYS AS IDENTITY` |
| Chuỗi | `TEXT`, giới hạn bằng `CHECK` khi cần |
| Trạng thái | `TEXT` + `CHECK (... IN (...))` |
| Thời điểm | `TIMESTAMPTZ NOT NULL DEFAULT now()` |
| Khoá ngoại | Có thật, `ON DELETE CASCADE` khi con vô nghĩa nếu thiếu cha |
| Vector | `VECTOR(1024)` (bge-m3), không index HNSW |
| Dữ liệu đọc ghi nguyên khối | `JSONB` |

## 3. Index

- Index cho khoá ngoại và truy vấn có thật; ghi chú "Phục vụ: <truy vấn, file>".

## 4. Migration

1. File mới `backend/migrations/<số>_<ten>.sql` theo [migration-template.sql](assets/templates/migration-template.sql).
   Lệnh huỷ đặt ở file `<số>_<ten>.rollback.sql` cùng tên.
2. Chạy `yoyo apply` trên database dev / thử. Không chạy tay bằng psql.
3. Sửa câu SQL trong `repo.py` của module sở hữu cho khớp cột mới.

## 5. Kiểm

Đi hết [schema-design-checklist.md](references/schema-design-checklist.md), rồi `pytest`.
