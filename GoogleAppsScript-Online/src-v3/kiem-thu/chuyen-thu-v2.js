// Chuyển 8 khách thử TEST01–08 (V2, thư mục "Test Khách") sang V3: chạy Db.gs thật trong giả lập rồi xuất các dòng để ghi lên sheet.
// Chạy: node kiem-thu/chuyen-thu-v2.js → in bảng đối chiếu + ghi kiem-thu/chuyen-thu-v2.json (các dòng để dán lên file Dữ liệu V3).
// Đã chạy 2026-12-08: 8 công trình TK-26-001…008 trên file Dữ liệu V3 (TEST). Bản nháp báo giá dùng mã <ct>:bao_gia:nhap (GĐ5).
'use strict';
const path = require('path'), fs = require('fs');
const SRC = path.resolve(__dirname, '..');
const { moTruong } = require(path.join(SRC, 'kiem-thu', 'gia-lap.js'));
const D = moTruong();
D.env.email = 'nhattan15291@gmail.com';
const g = D.g, ss = D.ss;
const { DomSoDo, DomBaoGia, DomTienDo, DomChung } = g('({ DomSoDo, DomBaoGia, DomTienDo, DomChung })');

// Mỗi dòng: [ký hiệu cột B, Rộng, Cao, SL, đơn giá báo giá (nếu có)] — chỉ các dòng có ký hiệu hoặc có số liệu.
const MP = 'Mặt ( Lọt Khung ) ', PB = 'Phủ Bì ( Không trừ ) ';
const KHACH = [
  { file: '1d6QVghcHMzW7jeT7e0zozlFRcA1qJeBMYQ75t8ID1nE', ten: 'TEST01 Anh Minh', dc: 'Như Quỳnh – Văn Lâm – Hưng Yên', kinh: 'Cường lực 8 ly', sap: 'Màu ghi', son: 'Ghi sần', lap: '15/12/2026', luuY: 'Thang 3 tầng, kính đủ kích thước', giaTri: null, tong: [7, 15.516],
    dong: [['T1', 1215, 2000, 2], ['', 650, 2000, 1], ['T2', 1215, 2000, 2], ['T3', 1215, 1850, 2]] },
  { file: '1BaVIOrlZ_74_mmduuUfPNAziHF4aExPLf3eCGbzfZxo', ten: 'TEST02 Chị Hoa', dc: 'Bần Yên Nhân – Mỹ Hào – Hưng Yên', kinh: 'Cường lực 10 ly', sap: 'Màu Trắng', son: 'Trắng sứ', lap: '20/12/2026', luuY: 'Có phụ kiện: tay nắm, bản lề sàn, ke góc', giaTri: 11309000, tong: [6, 13.86],
    dong: [['T1', 1100, 2100, 3, 650000], ['', 'Tay nắm inox', 0, 4, 120000], ['', 'Bản lề sàn', 0, 2, 850000], ['T2', 1100, 2100, 3, 650000], ['', 'Ke góc', 0, 8, 15000]] },
  { file: '1VvcoEdVxVn4Iz9zx_eLtvc6jLm1qXChhqlEPybjwCN0', ten: 'TEST03 Anh Tuấn', dc: 'Phố Nối – Yên Mỹ – Hưng Yên', kinh: 'Cường lực 8 ly', sap: 'Màu Cà Phê', son: 'Nâu', lap: '', luuY: 'Còn thiếu số đo, chờ đo lại', giaTri: null, tong: [3, 5.14],
    dong: [['T1', 900, 0, 1], ['', 0, 1800, 1], ['', 900, 1800, 2], ['T2', 1000, 1900, 1]] },
  { file: '1fx7ZbM0uqDM7-0BqZgKFLQS40c8ZECUxzfe-oB7lTTI', ten: 'TEST04 Công ty Hưng Thịnh', dc: 'KCN Thăng Long II – Yên Mỹ – Hưng Yên', kinh: 'Dán an toàn 6.38', sap: 'Màu đen', son: 'Đen mờ', lap: '18/12/2026', luuY: 'Có kính mặt lọt khung và phủ bì', giaTri: null, tong: [7, 12.225],
    dong: [['T1', 1200, 2200, 2], [MP + '1', 800, 600, 2], ['', 800, 450, 1], [PB + '1', 1250, 2250, 1], [PB + '2', 1250, 2250, 1]] },
  { file: '1J8RrlSBPQW5R1WVjy4vTDLaadol8WiKUrMQM0663XfM', ten: 'TEST05 Anh Long', dc: 'Trưng Trắc – Văn Lâm – Hưng Yên', kinh: 'Cường lực 10 ly', sap: 'Màu ghi', son: 'Ghi đậm', lap: '22/12/2026', luuY: 'Nhà 7 tầng, đủ T1–T7', giaTri: null, tong: [15, 35.563],
    dong: [['T1', 1215, 2000, 2], ['', 650, 2000, 1], ['T2', 1215, 2000, 2], ['T3', 1215, 2000, 2], ['T4', 1215, 2000, 2], ['T5', 1215, 2000, 2], ['T6', 1215, 2000, 2], ['T7', 1215, 2100, 2]] },
  { file: '1aQwQAXJ_sN7ReYd60BQB5kqGUiG1oM6F_bmBQzndr6I', ten: 'TEST06 Chị Lan', dc: 'Lạc Đạo – Văn Lâm – Hưng Yên', kinh: 'Cường lực 8 ly', sap: 'Khung hèm', son: '', lap: '', luuY: 'Mới nhận đơn, chưa đi đo', giaTri: null, tong: [0, 0],
    dong: [] },
  { file: '1FUjpoWgDGaHSpdKmT_jp05Jh7tivEgUPYx5YUXt9h8k', ten: 'TEST07 Anh Dũng', dc: 'Tân Quang – Văn Lâm – Hưng Yên', kinh: 'Cường lực 12 ly', sap: 'Màu đen', son: 'Đen bóng', lap: '28/12/2026', luuY: 'Kính lớn, có phụ kiện, kính mặt và phủ bì', giaTri: 21120250, tong: [7, 22.745],
    dong: [['T1', 1500, 2400, 4, 900000], ['', 'Nẹp nhôm', 0, 6, 45000], [MP + '1', 1500, 500, 1, 900000], [PB + '1', 1550, 2450, 2, 950000]] },
  { file: '1L81yVKaJtU9PUsb-ZPVED_8kcZvpZEIH5u3EYkBld2k', ten: 'TEST08 Kho Thử', dc: 'Số 1 Đường Thử, Hà Nội', kinh: 'Kính cường lực 10mm', sap: 'Màu ghi', son: 'Đen mờ', lap: '15/12/2026', luuY: 'Thử nghiệm thu E2E', giaTri: 20294000, tong: [9, 16.37],
    dong: [['T1', 1200, 1500, 1, 1200000], ['', 1300, 1400, 1, 1200000], ['', 1350, 1600, 1, 1200000],
      ['T2', 1000, 2000, 1, 1200000], ['', 1100, 2000, 1, 1200000], ['', 1200, 2000, 1, 1200000], ['', 1350, 0, 1, 1200000],
      ['T3', 'Phụ kiện tay nắm', '', 1, 400000], ['', 'Công vận chuyển', '', 1, 250000],
      [MP + '1', 1200, 1500, 1, 1200000], [PB + '1', 1000, 1200, 1, 1200000], [PB + '2', 900, 1100, 1, 1200000]] }
];

// Dựng số đo V3 + điều chỉnh báo giá từ các dòng của Bảng Số Liệu Gốc.
function dungSoDo(dong) {
  const sd = DomSoDo.rong(), giaTam = {}, giaPK = {};
  let tg = null, n = 0, p = 0;
  const so = v => (v === '' || v === 0 || v === '0' ? '' : v);
  dong.forEach(([ky, r, c, sl, gia]) => {
    if (ky) {
      let m;
      if ((m = /^Mặt.*?(\d+)$/.exec(ky))) tg = { id: 'm' + m[1], ten: 'M' + m[1], kieuLap: 'lot_khung', kyHieu: 'M' + m[1], tam: [] };
      else if ((m = /^Phủ Bì.*?(\d+)$/.exec(ky))) tg = { id: 'pb' + m[1], ten: m[1] === '1' ? 'Phủ bì' : 'Phủ bì ' + m[1], kieuLap: 'phu_bi', kyHieu: 'Tr' + m[1], tam: [] };
      else tg = { id: ky.toLowerCase(), ten: ky, kieuLap: 'lot_khung', kyHieu: ky, tam: [] };
      sd.tang.push(tg);
    }
    if (typeof r === 'string' && r && !/^\d/.test(r)) { // chữ ở cột Rộng = dòng phụ kiện
      const id = 'pk' + (++p);
      sd.phuKien.push({ id, ten: r, donVi: '', sl });
      if (gia !== undefined) giaPK[id] = gia;
      return;
    }
    if (!so(r) && !so(c)) return;
    const id = 'a' + (++n), tam = { id, kyHieu: tg.kyHieu, sl };
    if (so(r)) tam.rong = r;
    if (so(c)) tam.cao = c;
    tg.tam.push(tam);
    if (gia !== undefined) giaTam[id] = gia;
  });
  sd.tang = sd.tang.filter(t => t.tam.length).map(t => { const o = Object.assign({}, t); delete o.kyHieu; return o; });
  // Đơn giá: giá phổ biến nhất làm đơn giá chung; tầng cùng một giá khác thì ghi đè theo tầng; còn lại theo tấm.
  const ds = Object.values(giaTam);
  if (!ds.length && !Object.keys(giaPK).length) return { sd, dc: null };
  const dem = {}; ds.forEach(x => { dem[x] = (dem[x] || 0) + 1; });
  const donGia = Number(Object.keys(dem).sort((a, b) => dem[b] - dem[a])[0]);
  const dc = { donGia, giaTang: {}, giaTam: {}, giaPhuKien: giaPK };
  sd.tang.forEach(t => {
    const gt = t.tam.map(x => giaTam[x.id]);
    if (gt.every(x => x === donGia)) return;
    if (gt.every(x => x === gt[0])) dc.giaTang[t.id] = gt[0];
    else t.tam.forEach(x => { if (giaTam[x.id] !== donGia) dc.giaTam[x.id] = giaTam[x.id]; });
  });
  ['giaTang', 'giaTam'].forEach(k => { if (!Object.keys(dc[k]).length) delete dc[k]; });
  return { sd, dc };
}

const dsBuoc = g('V3_BUOC_MAC_DINH').map((b, i) => ({ ma: b[0], ten: b[1], thuTu: i + 1, thuTien: b[2] }));
const tm = DomTienDo.tomTat(dsBuoc, []);
const bao = [];
let loi = 0;
KHACH.forEach((k, i) => {
  const id = DomChung.maCongTrinh(26, i + 1);
  const { sd, dc } = dungSoDo(k.dong);
  const kq = DomSoDo.tinh(sd);
  const ct = { id, tenKhach: k.ten, diaChi: k.dc, loaiKinh: k.kinh, loaiSap: 'Sập 25mm: ' + k.sap, mauSonNgoai: k.son,
    ngayLap: k.lap ? DomChung.isoNgay(k.lap) : '', luuY: k.luuY, trangThai: 'dang_lam', giaTri: k.giaTri,
    suCo: tm.suCo, buocHienTai: tm.hienTai, nguon: 'v2', fileCuId: k.file };
  g('dbThem_')(ss, 'CongTrinh', ct, 'chuyển dữ liệu thử từ V2');
  g('dbThem_')(ss, 'SoDo', { id, json: sd, tongTam: kq.tongTam, tongM2: kq.tongM2, soTang: kq.soTang }, 'chuyển dữ liệu thử từ V2');
  let tongBG = null;
  if (dc) {
    const bg = DomBaoGia.tinh(kq, dc);
    tongBG = bg.tong;
    g('dbThem_')(ss, 'ChungTu', { id: id + ':bao_gia:nhap', congTrinh: id, loai: 'bao_gia', phienBan: 0, dieuChinh: dc}, 'chuyển dữ liệu thử từ V2 (báo giá nháp)');
    if (bg.tong !== k.giaTri) { loi++; console.log('  ✗ ' + id + ' tổng báo giá ' + bg.tong + ' ≠ V2 ' + k.giaTri); }
  }
  // V2 TỔNG chỉ đếm dòng có đủ rộng × cao; V3 đếm SL của mọi tấm không trống (tấm thiếu chiều nằm ở "Cần xem lại").
  const slDu = DomChung.cong(kq.dong.filter(d => d.m2 !== null).map(d => d.sl));
  if (slDu !== k.tong[0] || Math.abs(kq.tongM2 - k.tong[1]) > 0.0015) { loi++; console.log('  ✗ ' + id + ' tổng ' + [slDu, kq.tongM2] + ' ≠ V2 ' + k.tong); }
  bao.push([id, k.ten, kq.tongTam + ' tấm', kq.tongM2 + ' m²', kq.soTang + ' nhóm', kq.phuKien.length + ' PK', 'xem lại ' + kq.canXem.length, tongBG === null ? '' : tongBG.toLocaleString('vi-VN') + ' đ'].join(' | '));
});
g('v3CauHinhGhi_')(ss, 'soThuTu_26', String(KHACH.length), 'Bộ đếm mã công trình năm 2026');

console.log(bao.join('\n'));
console.log(loi ? loi + ' LỖI' : 'Khớp V2: tổng m², tổng tấm đủ kích thước, tổng báo giá.');
const dump = t => ss.getSheetByName(t).data.slice(1).map(r => r.map(x => (x === undefined ? '' : x)));
const out = { CongTrinh: dump('CongTrinh'), SoDo: dump('SoDo'), ChungTu: dump('ChungTu'), NhatKy: dump('NhatKy'), CauHinh: dump('CauHinh') };
fs.writeFileSync(path.join(__dirname, 'chuyen-thu-v2.json'), JSON.stringify(out));
Object.keys(out).forEach(t => console.log(t, out[t].length, 'dòng ×', Math.max(...out[t].map(r => r.length)), 'cột'));
