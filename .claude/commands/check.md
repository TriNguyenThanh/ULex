---
description: Kiểm tra nhanh phần đang sửa có đúng quy tắc ULex không
---

Chạy `node .claude/hooks/validate.mjs --quick` và báo từng bước đạt hay lỗi. Không sửa file.

Có lỗi thì nêu nguyên nhân và cách sửa. `ARCH-*` là sai chiều phụ thuộc hoặc đụng bảng của module khác,
`UI-*` là sai quy tắc web, `MIGRATION` là sửa / xoá / đặt sai tên migration, `BYPASS` là lách kiểm tra,
`DEPS` là thư viện ngoài danh sách, `LOCKED` là guard bị sửa, `SECRET` / `DATA` là lộ khoá hoặc commit dữ liệu.
