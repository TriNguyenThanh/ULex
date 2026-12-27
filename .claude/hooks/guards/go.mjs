// Khoá kiến trúc Go: chiều phụ thuộc, ranh giới bảng, nơi được chọn bản cài đặt.
// Nguồn: CLAUDE.md (quy tắc 9, 10) và docs/system/thiet-ke.md mục 3.

export function goImports(source) {
  const out = [];
  for (const m of source.matchAll(/(?:^|;)\s*import\s*(?:[\w.]+\s+)?["`]([^"`]+)["`]/gm))
    out.push(m[1]);
  for (const block of source.matchAll(/(?:^|;)\s*import\s*\(([\s\S]*?)\n?\s*\)/gm))
    for (const m of block[1].matchAll(/["`]([^"`\n]+)["`]/g)) out.push(m[1]);
  return out;
}

// Gói được phép import gói nào. platform không nằm trong danh sách: xét riêng.
const ALLOWED = {
  auth: [],
  notebook: [],
  ingest: ['notebook'],
  retrieval: ['notebook'],
  qa: ['retrieval', 'notebook'],
  httpapi: ['auth', 'notebook', 'ingest', 'qa'],
};

// Bảng do gói nào sở hữu (thiết kế mục 3).
const TABLES = {
  users: 'auth',
  sessions: 'auth',
  notebooks: 'notebook',
  documents: 'notebook',
  articles: 'notebook',
  catalog_laws: 'notebook',
  qa_logs: 'qa',
};
// retrieval không sở hữu bảng nào nhưng câu tìm vector (thiết kế mục 8) đọc articles, documents.
const READ_OK = { retrieval: ['articles', 'documents'] };
// Chỉ bắt từ khoá SQL viết hoa để không nhầm với chữ thường trong chú thích.
const SQL_TABLE = /\b(?:FROM|JOIN|INTO|UPDATE)\s+(?:public\.)?([a-z_]+)\b/g;

export function checkGo(source, file) {
  const path = file.replaceAll('\\', '/');
  const problems = [];
  const add = (rule, message) => problems.push({ file: path, line: 1, rule, message });
  const own = path.match(/^backend\/internal\/([^/]+)\//)?.[1];
  if (!own || path.endsWith('_test.go')) return problems;
  const known = Object.hasOwn(ALLOWED, own);

  for (const imp of goImports(source)) {
    const [, target, sub] = imp.match(/\/internal\/([^/]+)(?:\/([^/]+))?/) ?? [];
    if (own === 'platform' && target === 'httpapi')
      add('ARCH-PLATFORM', 'platform không được import httpapi');
    if (!known) continue;
    if (target && target !== own && Object.hasOwn(ALLOWED, target) && !ALLOWED[own].includes(target))
      add('ARCH-MODULE', `Gói "${own}" không được import "${target}" (thiết kế mục 3)`);
    if (own !== 'httpapi' && target === 'platform' && /^(?:gemini|llamacpp)$/.test(sub ?? ''))
      add('ARCH-IMPL', `"${own}" khai interface, chỉ cmd/server/main.go chọn platform/${sub}`);
    if (own === 'httpapi' && /jackc\/pgx|^database\/sql/.test(imp))
      add('ARCH-DB', 'httpapi không truy cập database: gọi service của module');
  }

  if (known) checkTables(source, own, add);
  return problems;
}

// Dùng cho cả file .go và file .sql của sqlc nằm trong module.
export function checkTables(source, own, add) {
  for (const [, table] of source.matchAll(SQL_TABLE))
    if (Object.hasOwn(TABLES, table) && TABLES[table] !== own && !READ_OK[own]?.includes(table))
      add('ARCH-TABLE', `"${own}" đụng bảng "${table}" của "${TABLES[table]}": gọi service của module đó`);
}
