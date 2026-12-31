# Quy tắc viết code

Quy tắc nghiệp vụ bắt buộc ở `CLAUDE.md` gốc. Dưới đây là cách viết.

## Chung

- Sửa tối thiểu. File mới nên dưới 400 dòng, mỗi file một việc.
- Không code chết, không `console.log`, không TODO mồ côi.
- Thư viện phải có trong `.claude/hooks/config/allowed-deps.json`; thêm mới phải hỏi.

## Python (`backend/`)

- Python 3.12, FastAPI. `ruff format`, `ruff check` sạch. Có type hint cho hàm public.
- Hàm có I/O là `async def`. Không gọi hàm chặn (`requests`, `time.sleep`, `psycopg` bản đồng bộ) trong code `async`.
- Lỗi kỹ thuật là exception, đẩy lên, không nuốt. Từ chối là kết quả `refused`, không phải exception.
- Không bắt `asyncio.CancelledError` rồi bỏ qua: huỷ request phải dừng được lời gọi mô hình.
- Handler chỉ đọc request rồi gọi service. Kiểm chủ sổ ở cả handler lẫn service.
- Interface là `typing.Protocol`, khai ở gói sử dụng. Module không import `ulex.platform.gemini`, `ulex.platform.llamacpp`.
- SQL viết tay trong `repo.py` của module, tham số `%(ten)s`, không ghép chuỗi. Không dùng ORM.
- Dữ liệu vào ra của API là model Pydantic.

## Web (`web/`)

- TypeScript, `ssr: false`, dùng `clientLoader` / `clientAction`.
- Chỉ `lib/api.ts` gọi backend. `components/` chỉ hiển thị.
- Tiến trình hỏi đáp dùng `useReducer`. Không thêm thư viện store hay thư viện gọi API.
- Dữ liệu đang tải khác với dữ liệu rỗng.
- Không `dangerouslySetInnerHTML` với nội dung điều luật hay câu trả lời.

## Test

- Python: `pytest`, test service và HTTP (`httpx.AsyncClient` gọi thẳng app) với bản giả của interface (`JUDGE=mock`).
- Test cần database hay mô hình thì bỏ qua khi thiếu môi trường, nêu tên biến ngay trên dòng `pytest.skip(...)` hoặc `@pytest.mark.skipif(...)`.
- Database thử đặt qua `TEST_DATABASE_URL`, tên chứa `test` hoặc `tmp`.
- Sửa lỗi phải thêm test tái hiện lỗi. Đổi quyền phải có test bị từ chối.
