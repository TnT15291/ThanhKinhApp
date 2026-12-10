#!/usr/bin/env node
/**
 * Ghép nguồn V3 vào thư mục clasp `app/` (KE-HOACH.md mục 3.7). Không sửa tay trong app/.
 *   server/*.gs  → app/*.gs
 *   client/*.html → app/*.html
 *   domain/*.js  → app/Domain.gs (server) + app/DomainJs.html (trình duyệt), chung.js đứng đầu
 *   dữ liệu thử Đồng HP → app/ThuDuLieu.gs (hằng THU_BAO_GIA, cho phép thử d)
 *   appsscript.json → app/appsscript.json
 *   Giao diện (*.html trong app/) được NÉN: mã trong <script>/<style> rút gọn bằng esbuild (cần `npm install` một lần).
 *   Phía máy chủ (.gs) giữ nguyên để lỗi trên Google còn đọc được. `node build.js --khong-nen` để build không nén.
 * Chạy: node kiem-thu/run.js && node build.js   (rồi `clasp push` trong app/)
 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = __dirname, APP = path.join(ROOT, 'app');
const GIU = new Set(['.clasp.json']); // file trong app/ không bị xóa

fs.mkdirSync(APP, { recursive: true });
for (const f of fs.readdirSync(APP)) if (!GIU.has(f) && fs.statSync(path.join(APP, f)).isFile()) fs.unlinkSync(path.join(APP, f));

const list = (dir, ext) => fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith(ext)).sort() : [];
const copy = (from, to) => fs.copyFileSync(path.join(ROOT, from), path.join(APP, to));
const out = [];

// ---------- Nén giao diện (nen.js) ----------
const NEN = require('./nen');
let nen = process.argv.indexOf('--khong-nen') < 0;
if (nen && !NEN.coNen()) {
  nen = false;
  console.warn('\n!! CHƯA NÉN: thiếu esbuild. Chạy `npm install` trong src-v3 rồi build lại (app vẫn chạy được, chỉ nặng hơn).\n');
}
const daNen = { truoc: 0, sau: 0 };
function nenHtml(ten, html) {
  if (!nen) return html;
  const kq = NEN.nenHtml(html, ten);
  daNen.truoc += Buffer.byteLength(html); daNen.sau += Buffer.byteLength(kq);
  return kq;
}
const ghiHtml = (ten, html) => fs.writeFileSync(path.join(APP, ten), nenHtml(ten, html));

// Apps Script không cho .gs và .html trùng tên (ChungTu.gs + ChungTu.html → "A file with this name already exists").
// Tên file .gs không ảnh hưởng gì khi chạy, nên đổi phía máy chủ thành <Tên>May.gs.
const tenHtml = new Set(list('client', '.html').map(f => f.replace(/\.html$/, '')));
for (const f of list('server', '.gs')) {
  const dich = tenHtml.has(f.replace(/\.gs$/, '')) ? f.replace(/\.gs$/, 'May.gs') : f;
  copy('server/' + f, dich); out.push(dich);
}
for (const f of list('client', '.html')) { ghiHtml(f, fs.readFileSync(path.join(ROOT, 'client', f), 'utf8')); out.push(f); }
copy('appsscript.json', 'appsscript.json'); out.push('appsscript.json');

// chung.js trước: các file khác dùng DomChung.
const domain = list('domain', '.js').sort((a, b) => (a === 'chung.js' ? -1 : b === 'chung.js' ? 1 : a.localeCompare(b)));
if (domain.length) {
  const src = domain.map(f => '// ===== domain/' + f + ' =====\n' + fs.readFileSync(path.join(ROOT, 'domain', f), 'utf8')).join('\n');
  fs.writeFileSync(path.join(APP, 'Domain.gs'), '// SINH TỰ ĐỘNG từ src-v3/domain bởi build.js. Không sửa tay.\n' + src);
  ghiHtml('DomainJs.html', '<script>\n// SINH TỰ ĐỘNG từ src-v3/domain bởi build.js.\n' + src + '\n</script>\n');
  out.push('Domain.gs', 'DomainJs.html');
}

const thu = path.join(ROOT, '..', 'src-v2', 'loi', 'kiem-thu', 'du-lieu', 'bao-gia-dong-hp.json');
const data = JSON.parse(fs.readFileSync(thu, 'utf8'));
if (!Array.isArray(data.rows) || !data.rows.length) throw Error('bao-gia-dong-hp.json không có rows');
const w = Math.max(...data.rows.map(r => r.length));
const rows = data.rows.map(r => r.concat(Array(w - r.length).fill('')));
fs.writeFileSync(path.join(APP, 'ThuDuLieu.gs'),
  '// SINH TỰ ĐỘNG bởi build.js từ src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json (Báo giá Đồng HP).\n' +
  'const THU_BAO_GIA = ' + JSON.stringify({ rows }) + ';\n');
out.push('ThuDuLieu.gs (' + rows.length + '×' + w + ')');

console.log('build → app/: ' + out.join(', '));
if (nen) console.log('nén giao diện: ' + Math.round(daNen.truoc / 1024) + ' KB → ' + Math.round(daNen.sau / 1024) + ' KB');
