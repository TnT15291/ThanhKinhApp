#!/usr/bin/env node
/**
 * Xem thử giao diện V3 trên máy, không cần Google: http://localhost:8765/?email=nv@gmail.com
 *  - Trang ghép từ client/*.html giống HtmlService (include_, boot), domain/ ghép thành DomainJs.
 *  - google.script.run → POST /api → api() chạy trong Google giả lập (kiem-thu/gia-lap.js), có dữ liệu mẫu.
 *  - ?email= chọn người dùng (chu@ quản trị, nv@ nhân viên, xem@ chỉ xem, người khác = chưa có quyền); ?tre=ms giả độ trễ mạng.
 * Chạy: node kiem-thu/xem-thu.js [cổng] [--app]
 *  --app: lấy giao diện từ app/ (bản build.js đã nén, đúng thứ đẩy lên Google) thay vì client/ + domain/.
 *  --app=<thư mục>: như trên nhưng từ thư mục khác (vd. bản `clasp clone` một version). Máy chủ giả vẫn chạy server/ + domain/.
 *  --kho: có sẵn kho ảnh giả của chủ file, in link và khóa ra màn hình.
 *  Trang được nén gzip như Google khi trình duyệt chấp nhận.
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const { moTruong, gieoMau, gieoDongHP, giaLapFileCu, giaLapDrive } = require('./gia-lap');
const ROOT = path.resolve(__dirname, '..'), CONG = Number(process.argv.slice(2).find(x => /^\d+$/.test(x))) || 8765;

const D = moTruong({ url: 'http://localhost:' + CONG + '/' });
gieoMau(D);
// GĐ5: có sẵn số đo Đồng HP để thử Báo giá / Đặt kính / Nghiệm thu. Thêm --trong để giữ TK-26-031 trống (kịch bản GĐ4).
if (process.argv.indexOf('--trong') < 0) gieoDongHP(D, 'TK-26-031');
// GĐ9 · Cài đặt → Dữ liệu cũ: dán link thư mục https://drive.google.com/drive/folders/CUxxxxxxxxxxxxxxxxxxxxxxxxxxxx
// (hoặc mã từng file CU111…, CU222…, CU333…, hoặc Bảng Tổng Hợp TH999…). 1 = Đồng HP thật (khớp), 2 = bản sửa (lệch tổng giá trị, có tiến độ + tiền), 3 = không phải file khách.
// Thử đồng bộ lại: nhập file 2, mở http://localhost:8765/doi-file-cu, rồi bấm Kiểm tra.
(function () {
  const HP = require('./du-lieu/dong-hp-v2.json'), hp2 = JSON.parse(JSON.stringify(HP));
  hp2.ten = 'Anh Bình, Văn Lâm (thử lệch)'; hp2.goc[4][2] = 'Anh Bình 0912 345 678';
  [[13, '2026-11-02', '', 'Tân', 'Đã xong'], [14, '2026-11-04', '', 'Tuấn', 'Đã xong'], [15, '2026-11-06', 20000000, 'Tân', 'Đã xong'], [16, '2026-12-10', '', 'Tuấn', 'Đang làm']]
    .forEach(([c, ngay, tien, nguoi, tt]) => { hp2.goc[4][c] = ngay; hp2.goc[5][c] = tien; hp2.goc[6][c] = nguoi; hp2.goc[7][c] = tt; });
  hp2.goc[5][25] = 80000000; hp2.goc[5][26] = 20000000; hp2.goc[5][27] = 60000000;
  // Bảng Tổng Hợp giả (dán TH999…): liệt kê file 1 và 2 kèm số V2.
  const th = [[], ['Số TT', 'Khách hàng', 'Thông số'], []];
  th[1][14] = 'Link gốc'; th[2][15] = 'Tổng giá trị đơn hàng'; th[2][16] = 'Tổng đã thanh toán'; th[2][17] = 'Tổng còn nợ';
  [['Đồng Hải Phát', 'CU' + '1'.repeat(28), 78046340, 0], ['Anh Bình, Văn Lâm', 'CU' + '2'.repeat(28), 80000000, 20000000]].forEach(([ten, id, gt, thu], i) => {
    const r = 3 + i * 5;
    ['Ngày', 'Tiền liên quan', 'Người phụ trách', 'Trạng thái công việc', 'Ghi chú riêng'].forEach((v, q) => { th[r + q] = [i + 1, ten, v]; });
    th[r][14] = 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; th[r + 1][15] = gt; th[r + 1][16] = thu; th[r + 1][17] = gt - thu;
  });
  const tep = giaLapFileCu(D, { ['CU' + '1'.repeat(28)]: HP, ['CU' + '2'.repeat(28)]: hp2, ['CU' + '3'.repeat(28)]: { ten: 'Bảng chấm công tháng 11', goc: [['Họ tên'], [], [], [], ['Nguyễn Văn A']] },
    ['TH' + '9'.repeat(28)]: { ten: 'Bảng Tổng Hợp V2.3 (thử)', tongHop: th } });
  // Thử đồng bộ lại: mở /doi-file-cu → file 2 "khách làm tiếp trên file cũ" (đổi lưu ý, B4 xong, thu thêm 10 triệu ở B6).
  D.doiFileCu = () => {
    const f = JSON.parse(JSON.stringify(tep.get('CU' + '2'.repeat(28))));
    f.goc[9][2] = 'Khách hẹn lắp sau Tết'; f.goc[4][17] = '2026-12-12'; f.goc[6][17] = 'Phú'; f.goc[7][16] = 'Đã xong'; f.goc[7][17] = 'Đã xong';
    f.goc[4][18] = '2026-12-14'; f.goc[5][18] = 10000000; f.goc[7][18] = 'Đang làm'; f.goc[5][26] += 10000000; f.goc[5][27] -= 10000000;
    tep.set('CU' + '2'.repeat(28), f);
  };
})();
// GĐ8 · Hồ sơ: coi như dữ liệu mẫu được sửa lần cuối 2 giờ trước → lần sửa đầu tiên khi xem thử tạo một phiên bản để thử khôi phục.
(function () {
  const truoc = new Date(Date.now() - 2 * 3600e3).toISOString();
  ['CongTrinh', 'SoDo', 'VatTu', 'ChungTu'].forEach(ten => {
    const b = D.g('dbBang_')(D.ss, ten), n = b.sh.getLastRow();
    for (let r = 2; r <= n; r++) b.sh.getRange(r, b.viTri.capNhatLuc + 1).setValue(truoc);
  });
})();

// Xuất / gửi Telegram: 2 nhóm giả, Telegram giả (in ra console, luôn OK), base64 như Google (byte có dấu).
(function () {
  const props = { V3_TELEGRAM: JSON.stringify({ nhom: [{ id: 'tg1', ten: 'Nhóm thợ (giả)', chatId: '-1001234567890', token: '123456789:' + 'A'.repeat(35) },
    { id: 'tg2', ten: 'Báo giá khách (giả)', chatId: '-1009999999999', token: '123456789:' + 'B'.repeat(35) }], macDinh: 'tg1' }) };
  if (!D.ctx.PropertiesService) D.ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) };
  D.ctx.UrlFetchApp = { fetch: (url, o) => {
    const p = (o && o.payload) || {}, tep = Object.keys(p).filter(k => p[k] && p[k].getBytes).map(k => p[k].getName() + ' (' + p[k].getBytes().length + ' B)');
    console.log('[Telegram giả] ' + url.replace(/bot[^/]+/, 'bot…') + ' · chat ' + p.chat_id + ' · ' + tep.join(', ') + (p.caption ? ' · chú thích ' + String(p.caption).length + ' ký tự' : ''));
    return { getResponseCode: () => 200, getContentText: () => '{"ok":true,"result":{}}' };
  } };
  Object.assign(D.ctx.Utilities, {
    base64Decode: s => [...Buffer.from(String(s), 'base64')].map(b => (b > 127 ? b - 256 : b)),
    base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64'),
    newBlob: (b, mime, ten) => ({ getBytes: () => b, getContentType: () => mime, getName: () => ten })
  });
})();

// GĐ12 · Ảnh & tệp: Drive giả (thư mục, tệp, tải từng phần). Ảnh nhỏ = chính ảnh đã tải (link drive.google.com không mở được ở đây).
const dr = giaLapDrive(D, { anhThat: true });
// --kho: mở sẵn một kho ảnh giả của chủ file (GĐ14), in link và khóa để dán thử vào Cài đặt → Drive & sao lưu.
if (process.argv.indexOf('--kho') > 0) {
  dr.tep.set(D.ss.getId(), { ten: 'Dữ liệu', bytes: [], boi: 'chufile@gmail.com' });
  const kho = dr.moKho('chufile@gmail.com');
  console.log('Kho ảnh giả: ' + kho.url + '  khóa: ' + kho.khoa);
}

function domainJs() {
  const ds = fs.readdirSync(path.join(ROOT, 'domain')).filter(f => f.endsWith('.js')).sort((a, b) => (a === 'chung.js' ? -1 : b === 'chung.js' ? 1 : a.localeCompare(b)));
  return '<script>\n' + ds.map(f => fs.readFileSync(path.join(ROOT, 'domain', f), 'utf8')).join('\n') + '\n</script>\n';
}
const TU_APP = (function () {
  const a = process.argv.find(x => x === '--app' || x.indexOf('--app=') === 0);
  return !a ? null : a === '--app' ? path.join(ROOT, 'app') : path.resolve(a.slice(6));
})();
function include(ten) {
  if (TU_APP) return fs.readFileSync(path.join(TU_APP, ten + '.html'), 'utf8');
  return ten === 'DomainJs' ? domainJs() : fs.readFileSync(path.join(ROOT, 'client', ten + '.html'), 'utf8');
}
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
    if (u.pathname === '/doi-file-cu') { D.doiFileCu(); res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Đã sửa file cũ số 2 (CU222…). Quay lại Cài đặt → Dữ liệu cũ, bấm Kiểm tra.'); return; }
    if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
    const html = trang(q);
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip' });
      res.end(zlib.gzipSync(html));
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    }
  } catch (e) { res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); res.end(e.stack); }
}).listen(CONG, () => console.log('Xem thử V3' + (TU_APP ? ' (giao diện từ ' + TU_APP + ')' : '') + ': http://localhost:' + CONG + '/?email=nv@gmail.com'));
