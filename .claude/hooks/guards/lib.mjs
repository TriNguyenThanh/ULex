import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { checkGo, checkTables } from './go.mjs';
import { checkJs } from './js.mjs';
import { ROOT, collect } from './git-diff.mjs';

const SKIP = new Set(['node_modules', 'build', '.react-router', '.git', 'data']);
const WEB = join(ROOT, 'web');
const BACKEND = join(ROOT, 'backend');

export function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name)) return [];
    const full = join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

const relOf = (full) => relative(ROOT, full).replaceAll('\\', '/');
const read = (full) => readFileSync(full, 'utf8').replaceAll('\r\n', '\n');

export function checkDeps() {
  const allowed = JSON.parse(
    readFileSync(join(ROOT, '.claude/hooks/config/allowed-deps.json'), 'utf8'),
  );
  const problems = [];
  const add = (file, name) =>
    problems.push({
      file,
      line: 1,
      rule: 'DEPS',
      message: `${name} chưa có trong .claude/hooks/config/allowed-deps.json (hỏi trước khi thêm)`,
    });
  if (existsSync(join(WEB, 'package.json'))) {
    const pkg = JSON.parse(read(join(WEB, 'package.json')));
    for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies'])
      for (const name of Object.keys(pkg[kind] ?? {}))
        if (!(allowed.web[kind] ?? []).includes(name)) add('web/package.json', name);
  }
  if (existsSync(join(BACKEND, 'go.mod')))
    for (const line of read(join(BACKEND, 'go.mod')).split('\n')) {
      const m = line.match(/^(?:require\s+|\s+)([\w.-]+\.[\w./-]+)\s+v/);
      if (m && !line.includes('// indirect') && !allowed.backend.includes(m[1]))
        add('backend/go.mod', m[1]);
    }
  return problems;
}

// Luật cấu trúc: quét cả file.
export function checkStructure(full) {
  const rel = relOf(full);
  if (rel.startsWith('backend/') && rel.endsWith('.go')) return checkGo(read(full), rel);
  const own = rel.match(/^backend\/internal\/([^/]+)\/.*\.sql$/)?.[1];
  if (!own) return [];
  const problems = [];
  checkTables(read(full), own, (rule, message) =>
    problems.push({ file: rel, line: 1, rule, message }),
  );
  return problems;
}

// Số migration phải duy nhất, không index HNSW.
export function checkMigrations() {
  const dir = join(BACKEND, 'migrations');
  const seen = new Map();
  const problems = [];
  for (const full of walk(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const name = relative(dir, full).replaceAll('\\', '/');
    const add = (message) =>
      problems.push({ file: relOf(full), line: 1, rule: 'MIGRATION', message });
    const version = name.match(/^(\d+)_[a-z0-9_]+\.sql$/)?.[1];
    if (!version) add('Tên phải là <số>_<ten>.sql, nằm thẳng trong backend/migrations/');
    else if (seen.has(Number(version))) add(`Trùng số với ${seen.get(Number(version))}`);
    else seen.set(Number(version), name);
    if (/\busing\s+hnsw\b/i.test(read(full)))
      add('Không dùng index HNSW: mỗi sổ chỉ vài nghìn điều');
  }
  return problems;
}

// Luật web: chỉ xét dòng mới thêm.
export function checkAdded(diff) {
  if (!diff) return [];
  const byFile = new Map();
  for (const a of diff.added) {
    if (!a.path.startsWith('web/')) continue;
    if (!byFile.has(a.path)) byFile.set(a.path, []);
    byFile.get(a.path).push(a);
  }
  return [...byFile].flatMap(([path, added]) => checkJs(added, path));
}

export function checkFile(full) {
  const rel = relOf(full);
  const out = checkStructure(full);
  if (rel.startsWith('web/')) out.push(...checkAdded(collect({ only: [rel] })));
  return out;
}

export function checkAll() {
  return [
    ...checkDeps(),
    ...checkMigrations(),
    ...walk(BACKEND).flatMap(checkStructure),
    ...checkAdded(collect()),
  ];
}

export const format = (p) => `${p.file}:${p.line}  [${p.rule}] ${p.message}`;
