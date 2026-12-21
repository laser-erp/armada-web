/** Разворачивает @import в CSS при чтении файлов тестами (сплит CSS на части <=200 строк). */
import fs from 'node:fs';
import path from 'node:path';
import { syncBuiltinESMExports } from 'node:module';

const originalRead = fs.readFileSync;
const importRe = /@import\s+(?:url\(\s*)?["']?([^"')\s]+)["']?\s*\)?[^;]*;/gi;

function expandCss(file, text, seen = new Set()) {
  const abs = path.resolve(file);
  if (seen.has(abs)) return text;
  seen.add(abs);
  return text.replace(importRe, (match, ref) => {
    if (!ref || ref.startsWith('data:') || /^https?:/i.test(ref)) return match;
    const target = path.resolve(path.dirname(abs), ref.split('?')[0]);
    try {
      const inner = originalRead(target, 'utf8');
      return expandCss(target, inner, seen);
    } catch {
      return match;
    }
  });
}

fs.readFileSync = function patchedReadFileSync(file, options) {
  const data = originalRead.apply(this, arguments);
  if (typeof file !== 'string' || !file.endsWith('.css')) return data;
  const text = Buffer.isBuffer(data) ? data.toString('utf8') : String(data);
  if (!text.includes('@import')) return data;
  const expanded = expandCss(file, text);
  return Buffer.isBuffer(data) ? Buffer.from(expanded) : expanded;
};
syncBuiltinESMExports();
