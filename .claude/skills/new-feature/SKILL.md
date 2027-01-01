---
name: new-feature
description: Xây một chức năng / module / trang mới của ULex đúng kiến trúc FastAPI modular monolith và React Router. Dùng khi người dùng yêu cầu thêm trang, module, CRUD hoặc API mới.
---

1. **Hiểu yêu cầu:** nằm ở bước nào trong "Thứ tự làm"; có trong `docs/system/thiet-ke.md` chưa. Ngoài phạm vi thì hỏi.
2. **Đọc mẫu:** module backend gần nhất và phần thiết kế liên quan.
3. **Database (nếu cần):** skill `database-schema-designer` → migration yoyo mới.
4. **Backend:** `Protocol` ở gói sử dụng → `repo.py` (SQL viết tay) → service (kiểm chủ sổ đầu hàm) → router trong `httpapi`
   → nối ở `ulex/main.py` → test `pytest` (nghiệp vụ, bị từ chối quyền, lỗi mô hình không thành `refused`).
5. **Web:** `lib/api.ts` → `routes/` (`clientLoader` / `clientAction`) → `components/` → đủ trạng thái tải / lỗi / rỗng.
6. **Thử thật:** chạy với `JUDGE=mock`, mở trình duyệt, thử tài khoản khác không xem được sổ.
7. **Kiểm tra:** `node .claude/hooks/validate.mjs`, sửa tới khi đạt.
8. **Báo cáo:** đã làm gì, cách dùng, kết quả kiểm tra, việc còn lại.
