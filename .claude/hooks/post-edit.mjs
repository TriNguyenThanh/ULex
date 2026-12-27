// Claude Code gọi sau mỗi lần Edit/Write. Thoát mã 2 => Claude nhận lỗi và phải sửa.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { checkFile, checkDeps, checkMigrations, format } from './guards/lib.mjs';
import { ROOT, collect, inspect, loadConfig } from './guards/git-diff.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const target = JSON.parse(input || '{}')?.tool_input?.file_path;
if (!target) process.exit(0);
const full = resolve(target);
const rel = relative(ROOT, full).replaceAll('\\', '/');
if (rel.startsWith('..') || isAbsolute(rel) || !existsSync(full)) process.exit(0);

const errors = [];
// Báo ngay migration cũ bị sửa, khoá bí mật, dữ liệu; LOCKED để dành cho lúc commit.
const diff = collect({ only: [rel] });
if (diff)
  errors.push(...inspect({ ...diff, config: loadConfig(), allowGovernance: true }).map(format));
if (rel.startsWith('backend/migrations/')) errors.push(...checkMigrations().map(format));
if (/^(?:web|backend)\//.test(rel)) errors.push(...checkFile(full).map(format));
if (/^(?:web\/package\.json|backend\/go\.mod)$/.test(rel))
  errors.push(...checkDeps().map(format));
if (/^backend\/.*\.go$/.test(rel)) {
  const r = spawnSync('gofmt', ['-l', full], { encoding: 'utf8' });
  if (r.error) errors.push(`Không chạy được gofmt: ${r.error.message}`);
  else if (r.status !== 0 && r.stderr) errors.push(r.stderr.trim());
  else if (r.stdout?.trim()) errors.push(`${rel}: chưa gofmt. Chạy: gofmt -w ${rel}`);
}
if (errors.length) {
  console.error(`Vi phạm quy tắc dự án, phải sửa trước khi tiếp tục:\n${errors.join('\n')}`);
  process.exit(2);
}
