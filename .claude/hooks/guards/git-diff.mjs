// Chặn lộ khoá, commit dữ liệu / trọng số, sửa migration cũ, sửa guard và các cách "lách" kiểm tra.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const BYPASS =
  /@ts-(?:ignore|nocheck|expect-error)|eslint-disable|prettier-ignore|\b(?:it|test|describe)\.(?:only|skip)\(|#\s*(?:noqa|type:\s*ignore|pragma:\s*no\s*cover|fmt:\s*off)\b|\bruff:\s*noqa|\bpytest\.(?:skip|xfail|mark\.(?:skip|skipif|xfail))\b|\bunittest\.skip/;
// Test Python được tự bỏ qua khi thiếu môi trường, nhưng phải nêu rõ thiếu gì ngay trên dòng đó.
const ENV_SKIP =
  /\bpytest\.(?:skip|mark\.skipif)\(.*["'][^"']*(?:\b(?:TEST_DATABASE_URL|GEMINI_API_KEY|JUDGE_URL|EMBED_URL)\b|pdftotext)/;
const SECRET =
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|\bAIza[0-9A-Za-z_-]{35}|\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_\w{30,}|\bhf_[A-Za-z0-9]{30,}|\bsk-(?:ant-)?[A-Za-z0-9_-]{24,}|postgres(?:ql)?:\/\/[^:\s/]+:[^@\s<>$*{}]{6,}@(?!127\.|localhost|db[:/]|postgres[:/])/;

// Mục trong danh sách: "a/b/" là thư mục, "a/b" là đúng file, "*.ext" là đuôi, "tên/" ở bất kỳ cấp nào qua "**/".
const under = (path, list = []) =>
  list.some((p) => {
    if (p.startsWith('*.')) return path.endsWith(p.slice(1));
    if (p.startsWith('**/')) return `/${path}`.includes(`/${p.slice(3)}`);
    return p.endsWith('/') ? path.startsWith(p) : path === p;
  });

// changes: [{ status, path }], added: [{ path, line, text }]
export function inspect({ changes, added, config, allowGovernance }) {
  const problems = [];
  const add = (file, line, rule, message) => problems.push({ file, line, rule, message });
  for (const { status, path } of changes) {
    // Thêm mới thì được, sửa / xoá file đã commit mới cần người duyệt.
    if (!allowGovernance && status !== 'A' && under(path, config.locked))
      add(path, 1, 'LOCKED', 'Guard bị khoá: cần con người duyệt (ALLOW_GOVERNANCE_CHANGE=1)');
    if (under(path, config.appendOnly) && path.endsWith('.sql')) {
      if (status !== 'A') add(path, 1, 'MIGRATION', 'Không sửa/xoá migration đã có; tạo file mới');
      else if (!/\/\d+_[a-z0-9_]+(?:\.rollback)?\.sql$/.test(path))
        add(path, 1, 'MIGRATION', 'Tên migration phải là <số>_<ten>.sql (rollback: <số>_<ten>.rollback.sql)');
    }
    if (under(path, config.forbidden) && status !== 'D')
      add(path, 1, 'DATA', 'Dữ liệu hoặc trọng số mô hình: không commit');
    if (/(?:^|\/)\.env(?:\.(?!example$).+)?$/.test(path) && status !== 'D')
      add(path, 1, 'SECRET', 'Không commit file .env');
  }
  for (const { path, line, text } of added) {
    if (SECRET.test(text)) add(path, line, 'SECRET', 'Nghi ngờ lộ khoá bí mật');
    if (!/^(?:web|backend)\/.*\.(?:tsx?|jsx?|mjs|py)$/.test(path) || !BYPASS.test(text)) continue;
    if (path.endsWith('.py') && ENV_SKIP.test(text)) continue;
    add(path, line, 'BYPASS', `Không được lách kiểm tra: ${text.trim().slice(0, 80)}`);
  }
  return problems;
}

export function parseNameStatus(raw) {
  const parts = raw.split('\0').filter(Boolean);
  const out = [];
  for (let i = 0; i + 1 < parts.length; i += 2)
    out.push({ status: parts[i][0], path: parts[i + 1] });
  return out;
}

export function parseAdded(diff) {
  const out = [];
  let path = null;
  let line = 0;
  let inHunk = false;
  for (const row of diff.split('\n')) {
    if (row.startsWith('diff --git')) inHunk = false;
    else if (!inHunk && row.startsWith('+++ '))
      path = row.startsWith('+++ b/') ? row.slice(6).trimEnd() : null;
    else if (row.startsWith('@@')) {
      inHunk = true;
      line = Number(row.match(/\+(\d+)/)?.[1] ?? 1);
    } else if (inHunk && row.startsWith('+') && path)
      out.push({ path, line: line++, text: row.slice(1) });
  }
  return out;
}

const git = (...args) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

// Nội dung file ở mốc so sánh hoặc ở chỉ mục ('' khi chưa có).
export function showAt(ref, path) {
  try {
    return git('show', `${ref}:${path}`);
  } catch {
    return '';
  }
}

const option = (name) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const isStaged = () => process.argv.includes('--staged');

// Thay đổi so với HEAD (mặc định, gồm file chưa theo dõi), --staged hoặc --base=<nhánh>.
// Trả null khi kho chưa có commit nào.
export function collect({ base = option('base'), only = [] } = {}) {
  const staged = isStaged();
  try {
    git('rev-parse', '--verify', 'HEAD');
  } catch {
    return null;
  }
  const range = base ? [`${base}...HEAD`] : staged ? ['--cached'] : ['HEAD'];
  const opts = [
    '--no-renames',
    '--no-ext-diff',
    '--no-color',
    '--src-prefix=a/',
    '--dst-prefix=b/',
  ];
  const at = only.length ? ['--', ...only] : [];
  const changes = parseNameStatus(git('diff', ...opts, '--name-status', '-z', ...range, ...at));
  const added = parseAdded(git('diff', ...opts, '--unified=0', ...range, ...at));
  if (!base && !staged)
    for (const path of git('ls-files', '--others', '--exclude-standard', '-z', ...at)
      .split('\0')
      .filter((p) => p && statSync(join(ROOT, p)).isFile())) {
      changes.push({ status: 'A', path });
      readFileSync(join(ROOT, path), 'utf8')
        .split('\n')
        .forEach((text, i) => added.push({ path, line: i + 1, text }));
    }
  return { changes, added };
}

export const loadConfig = () =>
  JSON.parse(readFileSync(join(ROOT, '.claude/hooks/config/locked-paths.json'), 'utf8'));

function main() {
  const diff = collect();
  if (!diff) {
    console.log('• Chưa có commit đầu tiên nên chưa có mốc so sánh: bỏ qua Git Diff.');
    return 0;
  }
  // File bị khoá chỉ xét lúc commit (--staged) và trên CI (--base), không chặn khi đang làm việc.
  const allowGovernance =
    process.env.ALLOW_GOVERNANCE_CHANGE === '1' || !(isStaged() || option('base'));
  const problems = inspect({ ...diff, config: loadConfig(), allowGovernance });
  if (!problems.length) {
    console.log('✓ Git Diff hợp lệ.');
    return 0;
  }
  console.error(problems.map((p) => `${p.file}:${p.line}  [${p.rule}] ${p.message}`).join('\n'));
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
