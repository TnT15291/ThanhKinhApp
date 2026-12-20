#!/usr/bin/env node
/**
 * Sinh app-trong/ = bản V3 TRỐNG DỮ LIỆU, chạy riêng hẳn (file Sheets, script, thư mục Drive, link Web App khác).
 * Lấy nguyên app/ (đã build) rồi chỉ thay: tên file + thư mục Drive, đội thợ mặc định, dữ liệu khách thật nằm trong mã.
 * Script ID của bản trống nằm ở app-trong/.clasp.json (không đưa lên git).
 * Chạy: node build.js && node ban-trong.js   (rồi `clasp push --force` trong app-trong/)
 */
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, 'app'), DICH = path.join(__dirname, 'app-trong');
const THU_MUC_GOC = '1d2L6brmiJIjkNpjOx-eeHtrChYXsoOCj', THU_MUC_TRONG = '1QBNpa-iMjdqznewUIMv5gg4-HyYRlWgT';

// [file, chữ cần thay, chữ mới, số lần (mặc định 1)]. Phải có đúng số lần đó, không thì dừng (mã gốc đã đổi, cần xem lại).
const THAY = [
  ['Cfg.gs', "tenFileDuLieu: 'Thành Kính – Dữ liệu V3 (TEST)'", "tenFileDuLieu: 'Thành Kính – Dữ liệu V3 (bản trống)'"],
  ['Cfg.gs', "tenFileMauIn: 'Thành Kính – Mẫu in V3 (TEST)'", "tenFileMauIn: 'Thành Kính – Mẫu in V3 (bản trống)'"],
  ['Cfg.gs', "thuMucV3Id: '" + THU_MUC_GOC + "'", "thuMucV3Id: '" + THU_MUC_TRONG + "'"],
  ['Cfg.gs', '// Thư mục "Thành Kính V3 (TEST)" trong thư mục TEST. Bản thật sẽ có thư mục riêng (GĐ10).', '// Thư mục "Thành Kính V3 (bản trống)".'],
  ['Cfg.gs', "phienBan: 'V3 · ", "phienBan: 'V3 bản trống · "],
  // Tên thợ chỉ còn dùng cho dữ liệu thử; cài đặt không tự thêm thợ nào.
  ['Cfg.gs', "const V3_THO = ['Tuấn', 'Phú', 'Tuyền', 'Hải', 'Hoàng'];", "const V3_THO = ['Thợ 1', 'Thợ 2', 'Thợ 3', 'Thợ 4', 'Thợ 5'];"],
  ['CaiDat.gs', "  V3_THO.forEach((t, i) => them('tho', 'tho' + (i + 1), t, i + 1));\n", ''],
  ['CaiDat.gs', "6 trạng thái, ' + V3_THO.length + ' thợ.'", "6 trạng thái.'"],
  // Tên ở đầu app (thanh bên máy tính, thanh trên điện thoại) và tên tab trình duyệt.
  ['App.html', 'text:"Thành Kính"})', 'text:"Phú Thành Tín"})', 2],
  ['App.html', '"Thành Kính V3"', '"Phú Thành Tín"'],
  ['Api.gs', ".setTitle('Thành Kính V3')", ".setTitle('Phú Thành Tín')"],
  // Ví dụ trên giao diện: bỏ tên, địa chỉ khách thật.
  ['ManTaoMoi.html', 'Đồng Hải Phát', 'Nguyễn Văn A'],
  ['ManTaoMoi.html', 'Số 43, ngõ 548, Nguyễn Văn Cừ', 'Số 1, đường Trần Phú'],
  ['ManCaiDat.html', 'Đồng Hải Phát', 'Nguyễn Văn A'],
  // Ô chọn Khách hàng của phiếu nhập: chỉ còn tên khách có trên app.
  ['Domain.gs', "khach: ['Hải Phát', 'Asahi', 'Minh Anh', 'Vĩnh Lương', 'Trường Thành', 'Thang HN', 'Fucasi', 'E Home']", 'khach: []'],
  ['DomainJs.html', 'khach:["Hải Phát","Asahi","Minh Anh","Vĩnh Lương","Trường Thành","Thang HN","Fucasi","E Home"]', 'khach:[]']
];

const nguon = fs.readdirSync(APP).filter(f => /\.(gs|html|json)$/.test(f) && f !== '.clasp.json');
if (!nguon.length) throw Error('app/ trống, chạy node build.js trước.');
const noiDung = {};
nguon.forEach(f => { noiDung[f] = fs.readFileSync(path.join(APP, f), 'utf8').replace(/\r\n/g, '\n'); });

THAY.forEach(([f, cu, moi, can = 1]) => {
  const n = (noiDung[f] || '').split(cu).length - 1;
  if (n !== can) throw Error(f + ': chữ cần thay có ' + n + ' lần (cần đúng ' + can + '): ' + cu);
  noiDung[f] = noiDung[f].split(cu).join(moi);
});
// Báo giá thật kèm theo phép thử in GĐ0 → bảng mẫu cùng cỡ 74 × 9.
noiDung['ThuDuLieu.gs'] = '// SINH TỰ ĐỘNG bởi ban-trong.js: số liệu giả cho phép thử in.\n' +
  "const THU_BAO_GIA = { rows: Array.from({ length: 74 }, (_, i) => [i + 1, 'T1', 1000, 1000, 1, 1, 1, 0, 0]) };\n";

// Chốt an toàn: không còn mã thư mục của bản gốc hay dữ liệu khách thật.
const CAM = [THU_MUC_GOC, 'Đồng Hải Phát', 'Nguyễn Văn Cừ', 'V3 (TEST)'];
Object.keys(noiDung).forEach(f => {
  if (/^(Domain\.gs|DomainJs\.html)$/.test(f)) return; // chỉ có trong chú thích / mẫu đọc phiếu
  CAM.forEach(c => { if (noiDung[f].includes(c)) throw Error(f + ' còn chứa "' + c + '"'); });
});

fs.mkdirSync(DICH, { recursive: true });
fs.readdirSync(DICH).filter(f => f !== '.clasp.json' && /\.(gs|html|json)$/.test(f)).forEach(f => fs.unlinkSync(path.join(DICH, f)));
Object.keys(noiDung).forEach(f => fs.writeFileSync(path.join(DICH, f), noiDung[f]));
console.log('app-trong/: ' + nguon.length + ' file, thay ' + THAY.length + ' chỗ + ThuDuLieu.gs');
