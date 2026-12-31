// Quy tắc cho web/ (React Router + TypeScript). Chỉ xét dòng mới thêm.

// Nơi duy nhất gọi backend (thiết kế mục 11).
const API_FILE = 'web/app/lib/api.ts';
const FETCH = /(?:\b(?:window|globalThis|self)\.|(?<![.\w]))fetch\s*\(|\bXMLHttpRequest\b/;
// ssr: false nên chỉ dùng clientLoader / clientAction.
const SERVER_DATA = /^\s*export\s+(?:async\s+)?(?:function|const)\s+(?:loader|action)\b/;

// Bỏ chú thích khối trong dòng và chú thích cuối dòng (không đụng https://).
const code = (text) =>
  /^\s*\*/.test(text)
    ? ''
    : text.replace(/\/\*.*?(?:\*\/|$)/g, ' ').replace(/(?<![:'"`\w])\/\/.*$/, ' ');

// added: [{ line, text }] của một file.
export function checkJs(added, file) {
  const path = file.replaceAll('\\', '/');
  if (!/^web\/(?!node_modules\/).*\.(?:jsx?|tsx?|mjs)$/.test(path)) return [];
  const problems = [];
  const inApp = path.startsWith('web/app/') && !/\.test\.tsx?$/.test(path);
  for (const { line, text: raw } of added) {
    const text = code(raw);
    const add = (rule, message) => problems.push({ file: path, line, rule, message });
    if (inApp && path !== API_FILE && FETCH.test(text))
      add('UI-FETCH', `Chỉ ${API_FILE} được gọi backend`);
    if (path.startsWith('web/app/components/') && /^\s*import\s+(?!type\b).*lib\/api['"]/.test(text))
      add('UI-DISPLAY', 'components/ chỉ hiển thị: gọi API ở routes/ rồi truyền xuống');
    if (path.startsWith('web/app/routes/') && SERVER_DATA.test(text))
      add('UI-SSR', 'ssr: false, dùng clientLoader / clientAction');
    if (/\bconsole\.(?:log|debug|info)\(/.test(text)) add('UI-LOG', 'Không để console.log');
    if (text.includes('GEMINI_API_KEY')) add('UI-KEY', 'API key chỉ nằm ở backend (quy tắc 7)');
  }
  return problems;
}
