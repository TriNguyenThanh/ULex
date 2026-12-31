---
description: Quét code ULex, vẽ kiến trúc hiện tại và đối chiếu với thiết kế
argument-hint: "[backend|web|db|<module>]"
---

# /architecture

Vẽ kiến trúc từ **code hiện có**, không từ tài liệu cũ. Viết bằng tiếng Việt.

1. Đọc `docs/system/thiet-ke.md` và code trong phạm vi được yêu cầu (không ghi gì thì toàn bộ).
   Ghi lại: package Python và import giữa chúng, route, bảng và gói sở hữu, lời gọi ra `llama-server` / Gemini, trang web.
2. Mọi ô và mũi tên phải có thật trong code. Chưa xác minh thì ghi rõ hoặc bỏ.
3. Ghi `docs/system/kien-truc.md`, sơ đồ Mermaid. Cần hình cho báo cáo / slide thì dùng skill `diagram-design`.
4. Liệt kê chỗ code lệch thiết kế kèm `path:line`. Không sửa code.
