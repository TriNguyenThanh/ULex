import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPython, pyImports } from '../py.mjs';
import { checkJs } from '../js.mjs';
import { inspect, parseAdded } from '../git-diff.mjs';

const rules = (problems) => problems.map((p) => p.rule);
const py = (own, body) => rules(checkPython(body, `backend/ulex/${own}/a.py`));
const imp = (path) => `from ulex.${path.replaceAll('/', '.')} import X\n`;
const js = (path, text) => rules(checkJs([{ line: 1, text }], path));
const config = {
  locked: ['.claude/hooks/'],
  appendOnly: ['backend/migrations/'],
  forbidden: ['**/data/', '**/datasets/', '*.gguf', '*.safetensors'],
};
const diff = (changes = [], added = [], allowGovernance = false) =>
  rules(inspect({ changes, added, config, allowGovernance }));
const line = (path, text) => diff([], [{ path, line: 1, text }]);

test('đọc import Python', () => {
  assert.deepEqual(pyImports('import ulex.qa.service as s, os\n'), ['ulex.qa.service', 'os']);
  assert.deepEqual(pyImports('from ulex.platform import (\n  gemini,\n  llamacpp,\n)\n'), [
    'ulex.platform.gemini',
    'ulex.platform.llamacpp',
  ]);
  assert.deepEqual(pyImports('from ..qa import service\n', 'backend/ulex/notebook/a.py'), ['ulex.qa.service']);
  assert.deepEqual(pyImports('from .repo import Repo\n', 'backend/ulex/qa/a.py'), ['ulex.qa.repo.Repo']);
});

test('chiều phụ thuộc giữa các gói', () => {
  assert.deepEqual(py('qa', imp('retrieval')), []);
  assert.deepEqual(py('notebook', imp('qa')), ['ARCH-MODULE']);
  assert.deepEqual(py('notebook', 'from ..qa import service\n'), ['ARCH-MODULE']);
  assert.deepEqual(py('httpapi', imp('retrieval')), ['ARCH-MODULE']);
  assert.deepEqual(py('qa', imp('platform/gemini')), ['ARCH-IMPL']);
  assert.deepEqual(py('qa', 'from ulex.platform import gemini\n'), ['ARCH-IMPL']);
  assert.deepEqual(py('platform', imp('qa')), []);
  assert.deepEqual(py('platform', imp('httpapi')), ['ARCH-PLATFORM']);
  assert.deepEqual(py('httpapi', 'import psycopg\n'), ['ARCH-DB']);
  assert.deepEqual(rules(checkPython(imp('qa'), 'backend/ulex/notebook/test_a.py')), []);
});

test('không đọc thẳng bảng của module khác', () => {
  assert.deepEqual(py('qa', 'q = "SELECT 1 FROM users"'), ['ARCH-TABLE']);
  assert.deepEqual(py('qa', 'q = "INSERT INTO qa_logs (id) VALUES (%s)"'), []);
  assert.deepEqual(py('retrieval', 'q = "SELECT 1 FROM articles a JOIN documents d ON 1=1"'), []);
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
  assert.deepEqual(line('backend/a.py', '# postgres://ulex:matkhau@localhost:5432/ulex'), []);
  assert.deepEqual(line('web/a.ts', `it.${'only'}("x", () => {})`), ['BYPASS']);
  assert.deepEqual(line('backend/tests/test_a.py', 'pytest.skip("chậm")'), ['BYPASS']);
  assert.deepEqual(line('backend/tests/test_a.py', '@pytest.mark.skip(reason="chậm")'), ['BYPASS']);
  assert.deepEqual(line('backend/ulex/a.py', `x = 1  # ${'noqa'}`), ['BYPASS']);
  assert.deepEqual(line('backend/ulex/a.py', `x: int = y  # type: ${'ignore'}`), ['BYPASS']);
  assert.deepEqual(line('backend/tests/test_a.py', 'pytest.skip("thiếu TEST_DATABASE_URL")'), []);
  assert.deepEqual(
    line('backend/tests/test_a.py', '@pytest.mark.skipif(not URL, reason="thiếu TEST_DATABASE_URL")'),
    [],
  );
});

test('file không được commit hoặc không được sửa', () => {
  const change = (status, path) => diff([{ status, path }]);
  assert.deepEqual(change('A', '.env'), ['SECRET']);
  assert.deepEqual(change('A', 'web/.env.example'), []);
  assert.deepEqual(change('A', 'backend/data/uploads/a.pdf'), ['DATA']);
  assert.deepEqual(change('A', 'training/qwen.gguf'), ['DATA']);
  assert.deepEqual(change('M', 'backend/migrations/00001_init.sql'), ['MIGRATION']);
  assert.deepEqual(change('A', 'backend/migrations/00002_add.sql'), []);
  assert.deepEqual(change('A', 'backend/migrations/00002_add.rollback.sql'), []);
  assert.deepEqual(change('A', 'backend/migrations/00002_Add.sql'), ['MIGRATION']);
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
