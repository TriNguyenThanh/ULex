# .claude của ULex

| Muốn đổi | File |
| --- | --- |
| Quyền hạn của AI | `.claude/rules/agent/permissions.md` |
| Cách viết code, đặt tên, API | `.claude/rules/code/` |
| Quy tắc giao diện | `.claude/rules/design/ui-rules.md` |
| Chiều phụ thuộc, bảng của module | `.claude/hooks/guards/py.mjs` |
| Thư viện được phép dùng | `.claude/hooks/config/allowed-deps.json` |
| File bị khoá, file cấm commit | `.claude/hooks/config/locked-paths.json` |

## Lệnh (chạy tại gốc dự án)

| Lệnh | Việc |
| --- | --- |
| `cd .claude/hooks` rồi `npm install` | Bật git hook, mỗi người một lần sau khi clone (không tải thư viện nào) |
| `node .claude/hooks/validate.mjs` | Kiểm tra đầy đủ: guard, `ruff format`, `ruff check`, `pytest`, typecheck và build web |
| `node .claude/hooks/validate.mjs --quick` | Chỉ kiểm phần đang sửa (Claude tự chạy cuối mỗi lượt) |

Trên Linux / macOS cần `git update-index --chmod=+x .claude/hooks/git-hooks/*` khi commit lần đầu.

Muốn sửa file bị khoá (guard, `settings.json`): con người tự commit với `ALLOW_GOVERNANCE_CHANGE=1`.

Dùng GitHub: chép `.claude/hooks/ci/validate.yml` vào `.github/workflows/`; gắn nhãn `governance-approved` khi duyệt đổi file bị khoá.
