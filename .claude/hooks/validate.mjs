// Cổng kiểm tra duy nhất. --quick: chỉ kiểm phần đang sửa.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { walk } from './guards/lib.mjs';
import { ROOT } from './guards/git-diff.mjs';

const quick = process.argv.includes('--quick');
const hooks = join(ROOT, '.claude/hooks');
const web = join(ROOT, 'web');
const backend = join(ROOT, 'backend');
const node = (...args) => [process.execPath, args, ROOT];
const npm = (...args) => ['npm', ['run', '--silent', ...args], web];

// Test ghi và xoá dữ liệu: chỉ chấp nhận database thử.
const dbName = process.env.TEST_DATABASE_URL?.match(/\/([^/?]+)(?:\?|$)/)?.[1];
if (process.env.TEST_DATABASE_URL && !/test|tmp/.test(dbName ?? '')) {
  console.error('TEST_DATABASE_URL không trỏ database thử (tên phải chứa test hoặc tmp): dừng.');
  process.exit(1);
}

const changed = (dir) =>
  !quick ||
  spawnSync('git', ['status', '--porcelain', '--', dir], { cwd: ROOT, encoding: 'utf8' }).stdout.trim() !== '';

const steps = [
  ['Guard: kiến trúc · migration · thư viện · web', ...node(join(hooks, 'guards/run.mjs'))],
  ['Guard: Git Diff', ...node(join(hooks, 'guards/git-diff.mjs'))],
];
if (changed('.claude/hooks'))
  steps.push(['Test của guard', ...node('--test', '.claude/hooks/guards/tests/guards.test.mjs')]);

// Ưu tiên công cụ trong backend/.venv, không có thì lấy trên PATH.
const win = process.platform === 'win32';
const tool = (name) => {
  const p = join(backend, '.venv', win ? 'Scripts' : 'bin', win ? `${name}.exe` : name);
  return existsSync(p) ? p : name;
};
const hasPy =
  existsSync(join(backend, 'requirements.txt')) && walk(backend).some((f) => f.endsWith('.py'));
if (!hasPy) console.log('• backend chưa có code Python: bỏ qua.');
else if (changed('backend'))
  steps.push(
    ['Python: ruff format', tool('ruff'), ['format', '--check', '.'], backend],
    ['Python: ruff check', tool('ruff'), ['check', '.'], backend],
    ['Python: pytest', tool('pytest'), ['-q'], backend],
  );

if (!existsSync(join(web, 'package.json'))) console.log('• web chưa có package.json: bỏ qua.');
else if (changed('web')) {
  if (!existsSync(join(web, 'node_modules')))
    console.log('• web chưa npm install: bỏ qua typecheck và build.');
  else
    steps.push(
      ['Web: typecheck', ...npm('--if-present', 'typecheck')],
      ['Web: build', ...npm('build')],
    );
}

const failed = [];
for (const [name, cmd, args, cwd, ok] of steps) {
  const started = Date.now();
  const shell = cmd === 'npm' && process.platform === 'win32';
  const opts = { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 };
  const r = shell
    ? spawnSync(`${cmd} ${args.join(' ')}`, { ...opts, shell })
    : spawnSync(cmd, args, opts);
  const pass = r.status === 0 && (!ok || ok(r.stdout));
  console.log(`${pass ? '✓' : '✗'} ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  if (!pass) {
    failed.push(name);
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`;
    console.log(out.trim().replace(/^/gm, '    '));
  }
}
console.log(
  failed.length
    ? `\nTHẤT BẠI: ${failed.join(', ')}`
    : `\nĐẠT: ${steps.length}/${steps.length} bước.`,
);
process.exit(failed.length ? 1 : 0);
