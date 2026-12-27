---
name: new-feature
description: Xây một chức năng / module / trang mới của ULex đúng kiến trúc Go modular monolith và React Router. Dùng khi người dùng yêu cầu thêm trang, module, CRUD hoặc API mới.
---

1. **Hiểu yêu cầu:** nằm ở bước nào trong "Thứ tự làm"; có trong `docs/system/thiet-ke.md` chưa. Ngoài phạm vi thì hỏi.
2. **Đọc mẫu:** module backend gần nhất và phần thiết kế liên quan.
3. **Database (nếu cần):** skill `database-schema-designer` → migration goose mới.
4. **Backend:** interface ở gói sử dụng → repository (`sqlc`) → service (kiểm chủ sổ đầu hàm) → `httpapi`
   → nối ở `cmd/server/main.go` → test (nghiệp vụ, bị từ chối quyền, lỗi mô hình không thành `refused`).
5. **Web:** `lib/api.ts` → `routes/` (`clientLoader` / `clientAction`) → `components/` → đủ trạng thái tải / lỗi / rỗng.
6. **Thử thật:** chạy với `JUDGE=mock`, mở trình duyệt, thử tài khoản khác không xem được sổ.
7. **Kiểm tra:** `node .claude/hooks/validate.mjs`, sửa tới khi đạt.
8. **Báo cáo:** đã làm gì, cách dùng, kết quả kiểm tra, việc còn lại.
