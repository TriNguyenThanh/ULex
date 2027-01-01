# Quyền hạn của AI

## Thứ tự ưu tiên khi có mâu thuẫn

1. Yêu cầu trực tiếp của người dùng, trừ các mục "Cấm".
2. `CLAUDE.md` gốc, rồi các file trong `.claude/rules/`.
3. `docs/system/thiet-ke.md`.
4. Code hiện có.

Yêu cầu buộc phải phá quy tắc: dừng lại, nói rõ quy tắc nào và hỏi người dùng.

## Được làm

- Thêm, sửa code trong `backend/`, `web/`, `training/`, `eval/`; thêm migration mới trong `backend/migrations/`.
- Cập nhật `docs/`.
- Chạy local và thử trên database dev. Dữ liệu thử tự tạo thì tự xoá.

## Phải hỏi trước

- Thêm thư viện, service hoặc tính năng ngoài phạm vi.
- Đổi cấu trúc thư mục, interface, schema hoặc API khác với `docs/system/thiet-ke.md`.
- Sửa file trong `.claude/`.
- Xoá dữ liệu có sẵn, `git push`.
- Chạy hàng loạt lệnh gọi Gemini (ví dụ đánh giá), vì tốn hạn mức.

## Cấm

- Sửa guard, hook, test hoặc tài liệu để code vượt qua kiểm tra.
- Dùng `--no-verify`, `.only`, `.skip`, `@ts-ignore`, `eslint-disable`, hoặc tự đặt `ALLOW_GOVERNANCE_CHANGE`.
- Commit `.env`, khoá API, `data/`, dữ liệu huấn luyện, trọng số mô hình; in các giá trị bí mật ra câu trả lời.
- Sửa hoặc xoá migration đã commit.
