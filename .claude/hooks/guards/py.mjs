// Khoá kiến trúc Python: chiều phụ thuộc, ranh giới bảng, nơi được chọn bản cài đặt.
// Nguồn: CLAUDE.md (quy tắc 9, 10) và docs/system/thiet-ke.md mục 3, 4.

// Trả tên đầy đủ của mọi thứ được import; "from a import b" cho ra "a.b".
export function pyImports(source, file = '') {
  const pkg = file.replaceAll('\\', '/').replace(/^backend\//, '').split('/').slice(0, -1);
  const out = [];
  for (const m of source.matchAll(/^[ \t]*import[ \t]+([^\n#;]+)/gm))
    for (const part of m[1].split(',')) out.push(part.trim().split(/\s+/)[0]);
  for (const m of source.matchAll(/^[ \t]*from[ \t]+(\.*)([\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n#;]+)/gm)) {
    const [, dots, mod, names] = m;
    const base = dots ? pkg.slice(0, pkg.length - (dots.length - 1)) : [];
    const from = [...base, ...mod.split('.')].filter(Boolean).join('.');
    for (const name of names.replace(/[()]/g, '').split(',')) {
      const n = name.trim().split(/\s+/)[0];
      if (n) out.push(n === '*' ? from : `${from}.${n}`);
    }
  }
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

// Bảng do gói nào sở hữu (thiết kế mục 4).
const TABLES = {
  users: 'auth',
  sessions: 'auth',
  notebooks: 'notebook',
  documents: 'notebook',
  articles: 'notebook',
  catalog_laws: 'notebook',
  qa_logs: 'qa',
};
// retrieval không sở hữu bảng nào nhưng câu tìm vector (module.md, retrieval) đọc articles, documents.
const READ_OK = { retrieval: ['articles', 'documents'] };
// Chỉ bắt từ khoá SQL viết hoa để không nhầm với chữ thường trong chú thích.
const SQL_TABLE = /\b(?:FROM|JOIN|INTO|UPDATE)\s+(?:public\.)?([a-z_]+)\b/g;
const TEST_FILE = /(?:^|\/)(?:test_[^/]*|[^/]*_test|conftest)\.py$/;

export function checkPython(source, file) {
  const path = file.replaceAll('\\', '/');
  const problems = [];
  const add = (rule, message) => problems.push({ file: path, line: 1, rule, message });
  const own = path.match(/^backend\/ulex\/([^/]+)\//)?.[1];
  if (!own || TEST_FILE.test(path)) return problems;
  const known = Object.hasOwn(ALLOWED, own);

  for (const imp of pyImports(source, path)) {
    const [root, target, sub] = imp.split('.');
    if (root === 'ulex' && own === 'platform' && target === 'httpapi')
      add('ARCH-PLATFORM', 'platform không được import httpapi');
    if (!known) continue;
    if (root === 'ulex' && target && target !== own && Object.hasOwn(ALLOWED, target) && !ALLOWED[own].includes(target))
      add('ARCH-MODULE', `Gói "${own}" không được import "${target}" (thiết kế mục 4)`);
    if (root === 'ulex' && own !== 'httpapi' && target === 'platform' && /^(?:gemini|llamacpp)$/.test(sub ?? ''))
      add('ARCH-IMPL', `"${own}" khai interface, chỉ ulex/main.py chọn platform/${sub}`);
    if (own === 'httpapi' && /^(?:psycopg|psycopg_pool|pgvector)$/.test(root))
      add('ARCH-DB', 'httpapi không truy cập database: gọi service của module');
  }

  if (known) checkTables(source, own, add);
  return problems;
}

// Dùng cho cả file .py và file .sql nằm trong module.
export function checkTables(source, own, add) {
  for (const [, table] of source.matchAll(SQL_TABLE))
    if (Object.hasOwn(TABLES, table) && TABLES[table] !== own && !READ_OK[own]?.includes(table))
      add('ARCH-TABLE', `"${own}" đụng bảng "${table}" của "${TABLES[table]}": gọi service của module đó`);
}
