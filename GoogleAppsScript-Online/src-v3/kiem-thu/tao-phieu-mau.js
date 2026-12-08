#!/usr/bin/env node
// Sinh 3 phiếu nhập trống (Thợ, Nhân viên, Quản trị) vào src-v3/phieu-nhap/ bằng đúng hàm app dùng (DomPhieu.taoSo).
// Chạy: EXCELJS=<thư mục exceljs> node kiem-thu/tao-phieu-mau.js   (hoặc npm i exceljs rồi node kiem-thu/tao-phieu-mau.js)
'use strict';
const fs = require('fs'), path = require('path');
const { moTruong, gieoMau } = require('./gia-lap');
const ExcelJS = require(process.env.EXCELJS || 'exceljs');

const D = moTruong(); gieoMau(D);
const P = D.g('DomPhieu'), dsBuoc = D.g('v3DanhMucTuDong_')(D.g('dbDocBang_')(D.ss, 'DanhMuc')).buoc;
const RA = path.resolve(__dirname, '..', 'phieu-nhap');
fs.mkdirSync(RA, { recursive: true });
(async () => {
  for (const v of ['tho', 'nhan_vien', 'quan_tri']) {
    const wb = P.taoSo(ExcelJS, v, { dsBuoc: JSON.parse(JSON.stringify(dsBuoc)) });
    const ten = P.tenTep(v, null);
    fs.writeFileSync(path.join(RA, ten), Buffer.from(await wb.xlsx.writeBuffer()));
    console.log('→ phieu-nhap/' + ten);
  }
})();
