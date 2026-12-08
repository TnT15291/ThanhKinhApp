#!/usr/bin/env node
/**
 * Xem thử giao diện V3 trên máy, không cần Google: http://localhost:8765/?email=nv@gmail.com
 *  - Trang ghép từ client/*.html giống HtmlService (include_, boot), domain/ ghép thành DomainJs.
 *  - google.script.run → POST /api → api() chạy trong Google giả lập (kiem-thu/gia-lap.js), có dữ liệu mẫu.
 *  - ?email= chọn người dùng (chu@ quản trị, nv@ nhân viên, xem@ chỉ xem, người khác = chưa có quyền); ?tre=ms giả độ trễ mạng.
 * Chạy: node kiem-thu/xem-thu.js [cổng]
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');
const ROOT = path.resolve(__dirname, '..'), CONG = Number(process.argv.slice(2).find(x => /^\d+$/.test(x))) || 8765;

const D = moTruong({ url: 'http://localhost:' + CONG + '/' });
gieoMau(D);
// GĐ5: có sẵn số đo Đồng HP để thử Báo giá / Đặt kính / Nghiệm thu. Thêm --trong để giữ TK-26-031 trống (kịch bản GĐ4).
if (process.argv.indexOf('--trong') < 0) gieoDongHP(D, 'TK-26-031');
// GĐ8 · Hồ sơ: coi như dữ liệu mẫu được sửa lần cuối 2 giờ trước → lần sửa đầu tiên khi xem thử tạo một phiên bản để thử khôi phục.
(function () {
  const truoc = new Date(Date.now() - 2 * 3600e3).toISOString();
  ['CongTrinh', 'SoDo', 'VatTu', 'ChungTu'].forEach(ten => {
    const b = D.g('dbBang_')(D.ss, ten), n = b.sh.getLastRow();
    for (let r = 2; r <= n; r++) b.sh.getRange(r, b.viTri.capNhatLuc + 1).setValue(truoc);
  });
})();

function domainJs() {
  const ds = fs.readdirSync(path.join(ROOT, 'domain')).filter(f => f.endsWith('.js')).sort((a, b) => (a === 'chung.js' ? -1 : b === 'chung.js' ? 1 : a.localeCompare(b)));
  return '<script>\n' + ds.map(f => fs.readFileSync(path.join(ROOT, 'domain', f), 'utf8')).join('\n') + '\n</script>\n';
}
function include(ten) { return ten === 'DomainJs' ? domainJs() : fs.readFileSync(path.join(ROOT, 'client', ten + '.html'), 'utf8'); }
function trang(q) {
  let tpl = null;
  D.ctx.HtmlService = {
    createTemplateFromFile: n => (tpl = { ten: n, evaluate() { return { setTitle() { return this; }, addMetaTag() { return this; } }; } }),
    createHtmlOutputFromFile: n => ({ getContent: () => include(n) })
  };
  D.env.email = q.email || '';
  D.g('doGet')({ parameter: q });
  const shim = '<script>window.__EMAIL=' + JSON.stringify(q.email || '') + ';window.__TRE=' + (Number(q.tre) || 250) + ';\n' + fs.readFileSync(path.join(__dirname, 'xem-thu-shim.js'), 'utf8') + '</script>';
  return include(tpl.ten)
    .replace(/<\?!=\s*include_\('(\w+)'\);?\s*\?>/g, (_, n) => include(n))
    .replace(/<\?!=\s*boot\s*\?>/, tpl.boot)
    .replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' + shim);
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost'), q = Object.fromEntries(u.searchParams);
  try {
    if (req.method === 'POST' && u.pathname === '/api') {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', () => {
        let out;
        try {
          const { fn, args, email } = JSON.parse(body);
          if (fn !== 'api') throw Error('Chỉ gọi được api()');
          D.env.email = email || '';
          out = { kq: JSON.parse(JSON.stringify(D.g('api')(...args))) };
        } catch (e) { out = { loi: e.message }; }
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(out));
      });
      return;
    }
    if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(trang(q));
  } catch (e) { res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); res.end(e.stack); }
}).listen(CONG, () => console.log('Xem thử V3: http://localhost:' + CONG + '/?email=nv@gmail.com'));
