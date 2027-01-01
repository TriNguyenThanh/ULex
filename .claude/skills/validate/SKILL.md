---
name: validate
description: Chạy toàn bộ kiểm tra của ULex (kiến trúc, migration, thư viện, ruff, pytest, build web) và sửa lỗi vi phạm. Dùng trước khi báo hoàn thành hoặc khi người dùng muốn kiểm tra code.
---

1. Chạy `node .claude/hooks/validate.mjs`. Không đặt `TEST_DATABASE_URL` trừ khi cần test database, và chỉ trỏ database thử.
2. Bước nào lỗi thì sửa nguyên nhân trong code. Không sửa guard, test hay tài liệu để cho qua.
3. Lỗi `LOCKED` trên file người dùng đã yêu cầu sửa: để nguyên và nhờ người dùng tự duyệt khi commit.
4. Test hỏng: kiểm xem lỗi có sẵn hay do thay đổi mới, và nói rõ.
5. Chạy lại tới khi đạt, rồi báo số bước đạt. Nếu không đạt được, báo nguyên văn lỗi.
