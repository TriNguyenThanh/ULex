import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkGo } from '../go.mjs';
import { checkJs } from '../js.mjs';
import { inspect, parseAdded } from '../git-diff.mjs';

const rules = (problems) => problems.map((p) => p.rule);
const go = (own, body) => rules(checkGo(body, `backend/internal/${own}/a.go`));
const imp = (path) => `package x\nimport "ulex/internal/${path}"\n`;
const js = (path, text) => rules(checkJs([{ line: 1, text }], path));
const config = {
  locked: ['.claude/hooks/'],
  appendOnly: ['backend/migrations/'],
  forbidden: ['**/data/', '**/datasets/', '*.gguf', '*.safetensors'],
};
const diff = (changes = [], added = [], allowGovernance = false) =>
  rules(inspect({ changes, added, config, allowGovernance }));
const line = (path, text) => diff([], [{ path, line: 1, text }]);

test('chiều phụ thuộc giữa các gói', () => {
  assert.deepEqual(go('qa', imp('retrieval')), []);
  assert.deepEqual(go('notebook', imp('qa')), ['ARCH-MODULE']);
  assert.deepEqual(go('httpapi', imp('retrieval')), ['ARCH-MODULE']);
  assert.deepEqual(go('qa', imp('platform/gemini')), ['ARCH-IMPL']);
  assert.deepEqual(go('platform', imp('qa')), []);
  assert.deepEqual(go('platform', imp('httpapi')), ['ARCH-PLATFORM']);
});

test('không đọc thẳng bảng của module khác', () => {
  assert.deepEqual(go('qa', 'const q = `SELECT 1 FROM users`'), ['ARCH-TABLE']);
  assert.deepEqual(go('qa', 'const q = `INSERT INTO qa_logs (id) VALUES ($1)`'), []);
  assert.deepEqual(go('retrieval', 'const q = `SELECT 1 FROM articles a JOIN documents d ON 1=1`'), []);
});

test('web: nơi gọi API, clientLoader, khoá', () => {
  assert.deepEqual(js('web/app/routes/a.tsx', 'await fetch("/api/me")'), ['UI-FETCH']);
  assert.deepEqual(js('web/app/lib/api.ts', 'await fetch("/api/me")'), []);
  assert.deepEqual(js('web/app/components/A.tsx', 'import { ask } from "../lib/api";'), ['UI-DISPLAY']);
  assert.deepEqual(js('web/app/components/A.tsx', 'import type { Claim } from "../lib/api";'), []);
  assert.deepEqual(js('web/app/routes/a.tsx', 'export async function loader() {}'), ['UI-SSR']);
  assert.deepEqual(js('web/app/routes/a.tsx', 'export async function clientLoader() {}'), []);
  assert.deepEqual(js('web/app/routes/a.tsx', 'const k = process.env.GEMINI_API_KEY'), ['UI-KEY']);
});

test('khoá bí mật và cách lách kiểm tra', () => {
  // Ghép chuỗi để chính file test này không bị báo lộ khoá.
  assert.deepEqual(line('docs/a.md', `key AIza${'a'.repeat(35)}`), ['SECRET']);
  assert.deepEqual(line('backend/a.go', '// postgres://ulex:matkhau@localhost:5432/ulex'), []);
  assert.deepEqual(line('web/a.ts', `it.${'only'}("x", () => {})`), ['BYPASS']);
  assert.deepEqual(line('backend/a_test.go', 't.Skip("chậm")'), ['BYPASS']);
  assert.deepEqual(line('backend/a_test.go', 't.Skip("thiếu TEST_DATABASE_URL")'), []);
});

test('file không được commit hoặc không được sửa', () => {
  const change = (status, path) => diff([{ status, path }]);
  assert.deepEqual(change('A', '.env'), ['SECRET']);
  assert.deepEqual(change('A', 'web/.env.example'), []);
  assert.deepEqual(change('A', 'backend/data/uploads/a.pdf'), ['DATA']);
  assert.deepEqual(change('A', 'training/qwen.gguf'), ['DATA']);
  assert.deepEqual(change('M', 'backend/migrations/00001_init.sql'), ['MIGRATION']);
  assert.deepEqual(change('A', 'backend/migrations/00002_add.sql'), []);
  assert.deepEqual(change('M', '.claude/hooks/stop.mjs'), ['LOCKED']);
  assert.deepEqual(change('A', '.claude/hooks/stop.mjs'), []);
});

test('đọc dòng mới từ git diff', () => {
  const raw = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -0,0 +5,2 @@\n+một\n+hai\n';
  assert.deepEqual(parseAdded(raw), [
    { path: 'x', line: 5, text: 'một' },
    { path: 'x', line: 6, text: 'hai' },
  ]);
});
