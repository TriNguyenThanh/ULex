# Quy tắc viết code

Quy tắc nghiệp vụ bắt buộc ở `CLAUDE.md` gốc. Dưới đây là cách viết.

## Chung

- Sửa tối thiểu. File mới nên dưới 400 dòng, mỗi file một việc.
- Không code chết, không `console.log`, không TODO mồ côi.
- Thư viện phải có trong `.claude/hooks/config/allowed-deps.json`; thêm mới phải hỏi.

## Go (`backend/`)

- `gofmt`, `go vet` sạch. `context.Context` là tham số đầu của hàm có I/O, dùng ctx của request.
- Lỗi trả lên, không nuốt. Lỗi kỹ thuật khác với từ chối.
- Handler chỉ đọc request rồi gọi service. Kiểm chủ sổ ở cả handler lẫn service.
- Interface khai ở gói sử dụng. Module không import `platform/gemini`, `platform/llamacpp`.
- Truy vấn viết cho `sqlc`; không sửa tay file sinh ra.

## Web (`web/`)

- TypeScript, `ssr: false`, dùng `clientLoader` / `clientAction`.
- Chỉ `lib/api.ts` gọi backend. `components/` chỉ hiển thị.
- Tiến trình hỏi đáp dùng `useReducer`. Không thêm thư viện store hay thư viện gọi API.
- Dữ liệu đang tải khác với dữ liệu rỗng.
- Không `dangerouslySetInnerHTML` với nội dung điều luật hay câu trả lời.

## Test

- Go: test service và HTTP với bản giả của interface (`JUDGE=mock`).
- Test cần database hay mô hình thì bỏ qua khi thiếu môi trường, nêu tên biến trên dòng `t.Skip`.
- Database thử đặt qua `TEST_DATABASE_URL`, tên chứa `test` hoặc `tmp`.
- Sửa lỗi phải thêm test tái hiện lỗi. Đổi quyền phải có test bị từ chối.
