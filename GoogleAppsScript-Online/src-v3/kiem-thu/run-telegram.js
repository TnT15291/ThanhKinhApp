#!/usr/bin/env node
// Kiểm thử gửi chứng từ qua Telegram (server/Telegram.gs): chọn nhóm, kiểm tra tệp, album, đánh dấu đã gửi, quyền, không lộ token, logo.
// Chạy: node kiem-thu/run-telegram.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const D = moTruong();
gieoMau(D); gieoDongHP(D, 'TK-26-031');
const TOKEN = '123456789:' + 'A'.repeat(35);
// Google giả lập thêm: Properties, UrlFetch (ghi lại lời gọi Telegram), Utilities base64/blob, Drive.
const props = { V3_TELEGRAM: JSON.stringify({ nhom: [{ id: 'tg1', ten: 'Nhóm thợ', chatId: '-1001234567890', token: TOKEN }, { id: 'tg2', ten: 'Báo giá khách', chatId: '-1009999999999', token: TOKEN }], macDinh: 'tg2' }) };
D.ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) };
const goiTG = [];
let traLoi = { ok: true, result: {} }, loiMang = null, logoTra = null;
D.ctx.UrlFetchApp = { fetch: (url, o) => {
  if (/api\.telegram\.org/.test(url)) {
    if (loiMang) throw Error(loiMang + ' ' + url);
    goiTG.push({ url, o });
    return { getResponseCode: () => (traLoi.ok ? 200 : 400), getContentText: () => JSON.stringify(traLoi) };
  }
  goiTG.push({ url, logo: true });
  return { getResponseCode: () => (logoTra ? 200 : 404), getBlob: () => logoTra || blob([], 'text/html') };
} };
function blob(bytes, mime, ten) { return { bytes, mime, ten, getBytes: () => bytes, getContentType: () => mime, getName: () => ten }; }
Object.assign(D.ctx.Utilities, {
  base64Decode: s => { if (!/^[A-Za-z0-9+/=]*$/.test(s)) throw Error('Could not decode string.'); return [...Buffer.from(s, 'base64')].map(b => (b > 127 ? b - 256 : b)); },
  base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64'),
  base64EncodeWebSafe: b => Buffer.from(b.map(x => x & 255)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  computeDigest: (alg, s) => [...require('crypto').createHash('md5').update(String(s)).digest()],
  DigestAlgorithm: { MD5: 'MD5' },
  newBlob: (b, mime, ten) => blob(b, mime, ten)
});
const driveTep = {};
D.ctx.DriveApp = { getFileById: id => { if (!driveTep[id]) throw Error('Không có quyền'); return { getBlob: () => driveTep[id] }; } };

const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
const PDF = Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj<<>>endobj\n').toString('base64');
const XLSX = Buffer.concat([Buffer.from([0x50, 0x4B, 0x03, 0x04]), Buffer.alloc(40)]).toString('base64');
const JPG = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(40)]).toString('base64');
const id = 'TK-26-031';

phan('Danh sách nhóm: chỉ tên, không chat id / token; quyền nhân viên', () => {
  const r = goi('nv@gmail.com', 'dsNhomTG');
  ok(r.ok && r.data.nhom.length === 2 && r.data.macDinh === 'tg2', 'nhân viên đọc được 2 nhóm, mặc định tg2', r);
  ok(!JSON.stringify(r).includes(TOKEN) && !JSON.stringify(r).includes('-100123'), 'không có token / chat id');
  ok(/Nhân viên/.test(goi('tho@gmail.com', 'dsNhomTG').error), 'thợ không được');
  ok(/Nhân viên/.test(goi('xem@gmail.com', 'guiTG', {}).error), 'chỉ xem không gửi được');
});

// Giá cho đủ để chốt
goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 665000, 'giaPhuKien.pk1': 250000, 'giaPhuKien.pk2': 300000 }, goc: {} });
const chot = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia' });

phan('Gửi tài liệu bản chốt: một album PDF + Excel, chú thích ở tệp cuối, đánh dấu đã gửi', () => {
  ok(chot.ok, 'chốt báo giá v1', chot.error);
  const banId = chot.data.ban.id;
  goiTG.length = 0;
  const r = goi('nv@gmail.com', 'guiTG', { nhom: 'tg1', congTrinh: id, loai: 'bao_gia', banId, kieu: 'tai_lieu', chuThich: 'Báo giá v1',
    tep: [{ ten: 'Báo giá - Đồng HP - v1.pdf', kieu: 'pdf', b64: PDF }, { ten: 'Báo giá - Đồng HP - v1', kieu: 'xlsx', b64: XLSX }] });
  ok(r.ok && r.data.soTep === 2 && r.data.daGui, 'gửi được', r);
  const g = goiTG[0];
  ok(goiTG.length === 1 && /bot123456789:A+\/sendMediaGroup$/.test(g.url), 'một lần sendMediaGroup', goiTG.map(x => x.url));
  const media = JSON.parse(g.o.payload.media);
  ok(g.o.payload.chat_id === '-1001234567890' && media.length === 2 && media.every(m => m.type === 'document') && !media[0].caption && media[1].caption === 'Báo giá v1', 'album tài liệu, chú thích ở tệp cuối', media);
  ok(g.o.payload.f0.mime === 'application/pdf' && g.o.payload.f1.ten === 'Báo giá - Đồng HP - v1.xlsx', 'đúng loại, tự thêm đuôi .xlsx', [g.o.payload.f0.mime, g.o.payload.f1.ten]);
  const ban = goi('nv@gmail.com', 'docChungTu', { congTrinh: id }).data.ban.find(b => b.id === banId);
  ok(ban && ban.daGui === true, 'ChungTu.daGui = true', ban);
  const nk = D.ss.getSheetByName('NhatKy').data.filter(x => x && x[4] === 'gui_tg');
  ok(nk.length === 1 && nk[0][3] === banId && /Nhóm thợ/.test(nk[0][7]) && !JSON.stringify(nk).includes(TOKEN), 'nhật ký gửi, không có token', nk);
});

phan('Gửi ảnh: 1 ảnh → sendPhoto; nhiều ảnh → album, chú thích ở ảnh đầu', () => {
  goiTG.length = 0;
  let r = goi('nv@gmail.com', 'guiTG', { nhom: 'tg2', congTrinh: id, loai: 'bao_gia', kieu: 'anh', chuThich: 'Ảnh trang 1', tep: [{ ten: 'x - trang 1.jpg', kieu: 'jpg', b64: JPG }] });
  ok(r.ok && /\/sendPhoto$/.test(goiTG[0].url) && goiTG[0].o.payload.photo.mime === 'image/jpeg' && goiTG[0].o.payload.caption === 'Ảnh trang 1', 'sendPhoto', r);
  ok(r.data.daGui === false, 'bản nháp: không đánh dấu đã gửi');
  goiTG.length = 0;
  r = goi('nv@gmail.com', 'guiTG', { nhom: 'tg2', congTrinh: id, loai: 'bao_gia', kieu: 'anh', chuThich: 'Ảnh trang 1–3 / 3', tep: [1, 2, 3].map(i => ({ ten: 't' + i, kieu: 'jpg', b64: JPG })) });
  const media = JSON.parse(goiTG[0].o.payload.media);
  ok(r.ok && /\/sendMediaGroup$/.test(goiTG[0].url) && media.length === 3 && media.every(m => m.type === 'photo') && media[0].caption === 'Ảnh trang 1–3 / 3' && !media[2].caption, 'album ảnh', media);
  const nk = D.ss.getSheetByName('NhatKy').data.filter(x => x && x[4] === 'gui_tg');
  ok(nk[nk.length - 1][3] === id + ':bao_gia:nhap' && /bản nháp/.test(nk[nk.length - 1][7]), 'nhật ký bản nháp ghi theo id nháp', nk[nk.length - 1]);
});

phan('Từ chối tệp sai / thiếu / quá nhiều / trộn ảnh và tài liệu', () => {
  goiTG.length = 0;
  const g = (p, m) => goi('nv@gmail.com', 'guiTG', Object.assign({ nhom: 'tg1', congTrinh: id, loai: 'bao_gia', kieu: 'tai_lieu' }, p));
  ok(/không đúng dạng PDF/.test(g({ tep: [{ ten: 'a.pdf', kieu: 'pdf', b64: JPG }] }).error), 'ảnh đặt tên .pdf → từ chối');
  ok(/không đúng dạng XLSX/.test(g({ tep: [{ ten: 'a.xlsx', kieu: 'xlsx', b64: PDF }] }).error), 'PDF giả xlsx → từ chối');
  ok(/loại không gửi được/.test(g({ tep: [{ ten: 'a.exe', kieu: 'exe', b64: PDF }] }).error), 'loại lạ');
  ok(/Không có tệp/.test(g({ tep: [] }).error), 'không có tệp');
  ok(/tối đa 10 tệp/.test(g({ kieu: 'anh', tep: Array(11).fill({ ten: 'a', kieu: 'jpg', b64: JPG }) }).error), 'quá 10 tệp');
  ok(/gửi riêng/.test(g({ tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }, { ten: 'b', kieu: 'jpg', b64: JPG }] }).error), 'trộn ảnh vào tài liệu');
  ok(/gửi riêng/.test(g({ kieu: 'anh', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] }).error), 'tài liệu gửi kiểu ảnh');
  ok(/Chưa chọn nhóm/.test(g({ nhom: 'khong', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] }).error), 'nhóm không có');
  ok(/Không thấy bản chốt/.test(g({ banId: id + ':dat_kinh:v1', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] }).error), 'bản chốt không có / sai loại');
  ok(/Không thấy công trình/.test(g({ congTrinh: 'TK-00-000', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] }).error), 'công trình không có');
  ok(/Không có loại chứng từ/.test(g({ loai: 'abc', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] }).error), 'loại chứng từ lạ');
  ok(goiTG.length === 0, 'không gọi Telegram lần nào', goiTG.length);
});

phan('Lỗi Telegram / mạng: báo dễ hiểu, không lộ token', () => {
  const p = { nhom: 'tg1', congTrinh: id, loai: 'bao_gia', kieu: 'tai_lieu', tep: [{ ten: 'a', kieu: 'pdf', b64: PDF }] };
  traLoi = { ok: false, description: 'Bad Request: chat not found' };
  let r = goi('nv@gmail.com', 'guiTG', p);
  ok(/chat not found.*chưa được thêm vào nhóm/.test(r.error), 'gợi ý khi sai chat id', r.error);
  traLoi = { ok: true, result: {} }; loiMang = 'Address unavailable:';
  r = goi('nv@gmail.com', 'guiTG', p);
  ok(/Không kết nối được Telegram/.test(r.error) && !r.error.includes(TOKEN) && r.error.includes('123456789:…AAAA'), 'lỗi mạng che token', r.error);
  loiMang = null;
});

phan('Logo công ty: link Drive đọc qua DriveApp, link khác qua UrlFetch, không phải ảnh → trống', () => {
  const ghiLogo = url => { D.g('v3CauHinhGhi_')(D.ss, 'congTy', { ten: 'Công ty TNHH Kính Thành Tín PV', logo: url }, ''); D.cache.clear(); };
  ghiLogo('');
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === '', 'không có logo');
  driveTep['1AbCdEfGhIjKlMnOpQrStUvWxYz012345'] = blob([0x89, 0x50, 0x4E, 0x47], 'image/png');
  ghiLogo('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing');
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === 'data:image/png;base64,iVBORw==', 'Drive → data URL');
  ghiLogo('https://example.com/logo.png'); logoTra = null;
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === '', 'tải lỗi → trống');
  logoTra = blob([0x3C, 0x68], 'text/html'); D.cache.clear();
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === '', 'không phải ảnh → trống');
  logoTra = blob([-1, -40, -1], 'image/jpeg'); D.cache.clear();
  const n = goiTG.filter(x => x.logo).length;
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === 'data:image/jpeg;base64,/9j/', 'jpeg qua UrlFetch');
  ok(goi('xem@gmail.com', 'logoCongTy').data.dataUrl === 'data:image/jpeg;base64,/9j/' && goiTG.filter(x => x.logo).length === n + 1, 'lần sau lấy từ bộ đệm');
});

console.log('\n' + soDat + ' đạt, ' + soLoi + ' lỗi');
process.exit(soLoi ? 1 : 0);
