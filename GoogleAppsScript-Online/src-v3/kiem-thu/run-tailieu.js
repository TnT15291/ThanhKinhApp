#!/usr/bin/env node
// Kiểm thử GĐ12 · Ảnh, video, tệp của công trình (domain/taiLieu.js + server/TaiLieu.gs), Drive giả trong gia-lap.giaLapDrive.
// Chạy: node kiem-thu/run-tailieu.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const { moTruong, gieoMau, gieoDongHP, giaLapDrive } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const MB = 1024 * 1024;
function moi() {
  const D = moTruong();
  gieoMau(D); gieoDongHP(D, 'TK-26-031');
  const dr = giaLapDrive(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const doc = (t, o) => J(D.g('dbDocBang_')(D.ss, t, o));
  return { D, dr, goi, doc, g: D.g };
}
let so = 0;
const maMoi = () => 'AN-' + String(++so).padStart(10, '0') + 'abc';
const bytes = (n, k) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 7 + (k || 0)) & 255));
const b64 = buf => buf.toString('base64');
const giong = (arr, buf) => arr.length === buf.length && arr.every((x, i) => (x & 255) === buf[i]);
// Tải một tệp như trình duyệt: ≤ 4 MB một lần, lớn hơn từng phần.
function taiLen(goi, email, ct, buf, o) {
  o = o || {};
  const id = o.id || maMoi();
  const p = { id, congTrinh: ct, ten: o.ten || 'IMG_0001.jpg', mime: o.mime === undefined ? 'image/jpeg' : o.mime, kichThuoc: buf.length, nhom: o.nhom || 'khao_sat', buoc: o.buoc || '', ghiChu: o.ghiChu || '', tamId: o.tamId || '', tangId: o.tangId || '' };
  if (buf.length <= 4 * MB && !o.tungPhan) return Object.assign(goi(email, 'taiLenBatDau', Object.assign({ b64: b64(buf) }, p)), { id });
  const bd = goi(email, 'taiLenBatDau', p);
  if (!bd.ok) return Object.assign(bd, { id });
  if (bd.data.xong) return Object.assign(bd, { id });
  let r = null;
  for (let a = 0; a < buf.length; a += bd.data.phan) {
    r = goi(email, 'taiLenPhan', { phien: bd.data.phien, batDau: a, b64: b64(buf.subarray(a, Math.min(a + bd.data.phan, buf.length))) });
    if (!r.ok) return Object.assign(r, { id, phien: bd.data.phien });
  }
  return Object.assign(r, { id, phien: bd.data.phien });
}

const T = moTruong().g('DomTaiLieu');

phan('Domain: kiểm tra tệp, tên, nhóm', () => {
  const k = T.kiemTra({ ten: 'IMG_1.JPG', mime: 'image/jpeg', kichThuoc: 1000, nhom: 'su_co', buoc: 'b07', ghiChu: '  vỡ góc \r\n ' }, ['b07']);
  ok(k.ok && k.sach.nhom === 'su_co' && k.sach.buoc === 'b07' && k.sach.ghiChu === 'vỡ góc', 'ảnh JPEG hợp lệ, cắt khoảng trắng ghi chú', k);
  ok(!T.kiemTra({ ten: 'cai-dat.exe', mime: 'application/x-msdownload', kichThuoc: 10 }).ok, 'chặn tệp chạy chương trình');
  ok(T.kiemTra({ ten: 'IMG_2.HEIC', mime: '', kichThuoc: 10 }).sach.mime === 'image/heic' && T.kiemTra({ ten: 'IMG_2.HEIC', mime: '', kichThuoc: 10 }).ok, 'ảnh HEIC của iPhone (trình duyệt không cho loại) → đoán theo đuôi');
  ok(T.kiemTra({ ten: 'video.mov', mime: 'video/quicktime', kichThuoc: 50 * MB }).ok && !T.kiemTra({ ten: 'v.mp4', mime: 'video/mp4', kichThuoc: 301 * MB }).ok, 'video 50 MB được, 301 MB bị chặn');
  ok(!T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 0 }).ok && !T.kiemTra({ ten: 'a.xyz', mime: 'application/x-xyz', kichThuoc: 5 }).ok, 'tệp rỗng / loại lạ bị chặn');
  ok(T.kiemTra({ ten: 'a.pdf', mime: 'application/pdf', kichThuoc: 5, nhom: 'la' }).sach.nhom === 'khac', 'nhóm lạ → Khác');
  ok(!T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 5, buoc: 'b99' }, ['b01']).ok, 'bước không có trong quy trình bị chặn');
  ok(T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 5, ghiChu: 'x'.repeat(900) }).sach.ghiChu.length === 500, 'ghi chú tối đa 500 ký tự');
  ok(T.sachTen('a/b:c*?"<>|.jpg') === 'a b c .jpg' && /\.jpg$/.test(T.sachTen('x'.repeat(300) + '.jpg')) && T.sachTen('x'.repeat(300) + '.jpg').length <= 120, 'tên tệp: bỏ ký tự cấm, dài thì cắt nhưng giữ đuôi');
  ok(T.tenTep('TK-26-031', 'su_co', 'IMG 1.jpg', new Date('2026-12-08T23:30:00Z')) === 'TK-26-031 · Sự cố · 2026-12-09 0630 · IMG 1.jpg', 'tên trong Drive theo giờ Việt Nam', T.tenTep('TK-26-031', 'su_co', 'IMG 1.jpg', new Date('2026-12-08T23:30:00Z')));
  ok(T.tenThuMuc({ id: 'TK-26-031', tenKhach: 'Đồng Hải Phát' }) === 'TK-26-031 – Đồng Hải Phát' && T.tenThuMuc({ id: 'TK-26-001' }) === 'TK-26-001', 'tên thư mục công trình');
  ok(T.idThuMuc('https://drive.google.com/drive/folders/1AbCdEfGhIjK_lm?usp=x') === '1AbCdEfGhIjK_lm' && T.idThuMuc('1AbCdEfGhIjK') === '1AbCdEfGhIjK' && T.idThuMuc('Chưa có') === '', 'mã thư mục từ link hoặc mã');
  const d = J(T.demNhom([{ nhom: 'su_co' }, { nhom: 'su_co' }, { nhom: 'la' }]));
  ok(d.tatCa === 3 && d.su_co === 2 && d.khac === 1, 'đếm theo nhóm', d);
});

phan('Domain: chia phần, nén ảnh, quyền', () => {
  const ph = J(T.cacPhan(10 * MB));
  ok(ph.length === 3 && ph[0][1] === 4 * MB && ph[2][1] === 10 * MB && T.PHAN % (256 * 1024) === 0, '10 MB → 3 phần 4 MB (bội số 256 KiB như Drive yêu cầu)', ph);
  ok(T.daNhan('bytes=0-4194303') === 4 * MB && T.daNhan(undefined) === 0, 'đọc Range Drive trả về');
  ok(T.canNen('image/jpeg', 3 * MB, 4000, 3000) && T.canNen('image/png', 100, 3000, 100) && !T.canNen('image/jpeg', 200 * 1024, 1600, 1200) && !T.canNen('image/heic', 5 * MB, 4000, 3000), 'nén: JPEG/PNG lớn thì nén; ảnh nhỏ và HEIC (trình duyệt không đọc) giữ nguyên');
  ok(J(T.kichThuocMoi(4000, 3000)).rong === 2048 && J(T.kichThuocMoi(4000, 3000)).cao === 1536 && J(T.kichThuocMoi(1000, 3000)).cao === 2048, 'giữ tỉ lệ, cạnh dài 2048');
  ok(T.tenJpg('IMG_1.PNG') === 'IMG_1.jpg', 'đổi đuôi sau khi nén');
  const r = { taoBoi: 'tho@gmail.com' };
  ok(T.duocSua(r, 'nv@gmail.com', 'nhan_vien') && T.duocSua(r, 'TH0@gmail.com'.replace('0', 'o'), 'tho') && !T.duocSua(r, 'khac@gmail.com', 'tho') && !T.duocSua(r, 'tho@gmail.com', 'xem'), 'quyền sửa: nhân viên mọi tệp, thợ tệp của mình, Xem không');
  ok(T.docCo(850 * 1024) === '850 KB' && T.docCo(12.44 * MB) === '12,4 MB', 'đọc cỡ tệp');
});

phan('Tải ảnh (một lần): tạo thư mục công trình, ghi bảng, gửi lại không trùng', () => {
  const { dr, goi, doc } = moi();
  const vTruoc = doc('CongTrinh').find(c => c.id === 'TK-26-031').version;
  const buf = bytes(300 * 1024);
  const r = taiLen(goi, 'nv@gmail.com', 'TK-26-031', buf, { ghiChu: 'mặt tiền', nhom: 'khao_sat' });
  ok(r.ok && r.data.xong && r.data.taiLieu.id === r.id, 'tải xong', r.error);
  const ct = doc('CongTrinh').find(c => c.id === 'TK-26-031');
  const tm = dr.thuMuc.get(ct.thuMucHoSo);
  ok(tm && tm.ten === 'TK-26-031 – Đồng Hải Phát' && tm.cha === dr.goc, 'thư mục "mã – tên khách" trong Hồ sơ V3', tm);
  ok(ct.version === vTruoc, 'ghi mã thư mục không tăng version công trình (không gây xung đột người đang sửa)', [vTruoc, ct.version]);
  const tl = doc('TaiLieu')[0], f = dr.tep.get(tl.fileId);
  ok(f && f.cha === ct.thuMucHoSo && giong(f.bytes, buf) && /^TK-26-031 · Khảo sát, đo · \d{4}-\d{2}-\d{2} \d{4} · IMG_0001\.jpg$/.test(f.ten) && f.moTa === 'mặt tiền', 'tệp trong Drive đúng nội dung, tên, mô tả', f && f.ten);
  ok(tl.kichThuoc === buf.length && tl.nhom === 'khao_sat' && tl.taoBoi === 'nv@gmail.com', 'dòng TaiLieu', tl);
  const lai = taiLen(goi, 'nv@gmail.com', 'TK-26-031', buf, { id: r.id });
  ok(lai.ok && lai.data.daCo && dr.tep.size === 1 && doc('TaiLieu').length === 1, 'gửi lại cùng mã (mất mạng lúc nhận trả lời): không tạo tệp trùng');
  taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(1000, 3), { ten: 'b.png', mime: 'image/png' });
  ok(dr.thuMuc.size === 2 && dr.tep.size === 2, 'tệp sau dùng lại thư mục cũ');
  const sai = goi('nv@gmail.com', 'taiLenBatDau', { id: maMoi(), congTrinh: 'TK-26-031', ten: 'c.jpg', mime: 'image/jpeg', kichThuoc: 999, b64: b64(bytes(500)) });
  ok(!sai.ok && /thiếu/.test(sai.error), 'tệp gửi lên thiếu byte bị chặn', sai.error);
  ok(!goi('nv@gmail.com', 'taiLenBatDau', { id: 'x1', congTrinh: 'TK-26-031', ten: 'c.jpg', mime: 'image/jpeg', kichThuoc: 3, b64: 'AAAA' }).ok, 'mã tệp sai dạng bị chặn');
  const kh = taiLen(goi, 'nv@gmail.com', 'TK-26-028', buf, { id: r.id });
  ok(!kh.ok && /công trình khác/.test(kh.error), 'mã đã dùng cho công trình khác bị chặn');
  const b99 = taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(10), { buoc: 'b99' });
  ok(!b99.ok && b99.ma === 'DU_LIEU', 'bước không có bị chặn');
  ok(!taiLen(goi, 'nv@gmail.com', 'TK-99-999', bytes(10)).ok, 'công trình không có bị chặn');
});

phan('Tải video (từng phần 4 MB qua Drive resumable)', () => {
  const { dr, goi, doc } = moi();
  const buf = bytes(10 * MB + 123, 5);
  const r = taiLen(goi, 'nv@gmail.com', 'TK-26-031', buf, { ten: 'VID_01.mp4', mime: 'video/mp4', nhom: 'thi_cong' });
  ok(r.ok && r.data.xong, 'tải xong 3 phần', r.error);
  const tl = doc('TaiLieu')[0], f = dr.tep.get(tl.fileId);
  ok(f && giong(f.bytes, buf) && f.mime === 'video/mp4' && tl.kichThuoc === buf.length, 'nội dung trên Drive khớp từng byte');
  // Gửi lại phần cuối sau khi xong: trả kết quả cũ
  const lai = goi('nv@gmail.com', 'taiLenPhan', { phien: r.phien, batDau: 8 * MB, b64: b64(buf.subarray(8 * MB)) });
  ok(lai.ok && lai.data.xong && lai.data.taiLieu.id === r.id && dr.tep.size === 1 && doc('TaiLieu').length === 1, 'gửi lại phần cuối: không trùng tệp, không trùng dòng');
  // Phần giữa trả 308 + số byte đã nhận
  const bd = goi('nv@gmail.com', 'taiLenBatDau', { id: maMoi(), congTrinh: 'TK-26-031', ten: 'v2.mp4', mime: 'video/mp4', kichThuoc: 9 * MB });
  ok(bd.ok && !bd.data.xong && bd.data.phan === 4 * MB && /^TL\w+$/.test(bd.data.phien), 'mở phiên', bd);
  const p1 = goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 0, b64: b64(bytes(4 * MB)) });
  ok(p1.ok && !p1.data.xong && p1.data.daNhan === 4 * MB, 'phần 1: Drive nhận 4 MB', p1);
  ok(!goi('tho@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 4 * MB, b64: b64(bytes(10)) }).ok, 'người khác gửi vào phiên này bị chặn');
  ok(!goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 8 * MB, b64: b64(bytes(2 * MB)) }).ok, 'phần vượt quá cỡ tệp bị chặn');
  dr.hongPut = 1;
  const hong = goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 4 * MB, b64: b64(bytes(4 * MB)) });
  const thuLai = goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 4 * MB, b64: b64(bytes(4 * MB)) });
  ok(!hong.ok && thuLai.ok && thuLai.data.daNhan === 8 * MB, 'mất mạng giữa chừng: gửi lại đúng phần đó là tiếp được', [hong.error, thuLai.data]);
  const hoi = goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, hoi: true });
  ok(hoi.ok && !hoi.data.xong && hoi.data.daNhan === 8 * MB, 'hỏi Drive đã nhận tới đâu (không biết phần vừa gửi đã tới chưa)', hoi);
  dr.phien.clear();
  const het = goi('nv@gmail.com', 'taiLenPhan', { phien: bd.data.phien, batDau: 8 * MB, b64: b64(bytes(MB)) });
  ok(!het.ok && het.ma === 'HET_PHIEN', 'phiên Drive hết hạn → báo tải lại từ đầu', het);
  ok(!goi('nv@gmail.com', 'taiLenPhan', { phien: 'TLkhongco', batDau: 0, b64: 'AA==' }).ok, 'phiên không có → báo lỗi');
  const lon = goi('nv@gmail.com', 'taiLenBatDau', { id: maMoi(), congTrinh: 'TK-26-031', ten: 'v3.mp4', mime: 'video/mp4', kichThuoc: 5 * MB, b64: b64(bytes(5 * MB)) });
  ok(!lon.ok && /từng phần/.test(lon.error), 'tệp > 4 MB không gửi một lần được');
});

phan('Vai trò: Thợ (công trình được giao, tệp của mình), Xem chỉ xem, thiếu quyền Drive', () => {
  const { dr, goi, doc } = moi();
  const nv = taiLen(goi, 'nv@gmail.com', 'TK-26-033', bytes(100));
  const th = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(100, 1), { nhom: 'su_co', buoc: 'b02', ghiChu: 'tường lệch' });
  ok(nv.ok && th.ok && doc('TaiLieu').length === 2, 'thợ Phú tải ảnh lên công trình được giao (TK-26-033)', th.error);
  ok(!taiLen(goi, 'tho@gmail.com', 'TK-26-031', bytes(100)).ok && !goi('tho@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).ok, 'thợ không tải / xem được công trình không giao');
  const ds = goi('tho@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' });
  ok(ds.ok && ds.data.ds.length === 2 && ds.data.ds[0].id === th.id && ds.data.thuMuc === '' && goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).data.thuMuc, 'thợ xem cả ảnh người khác của công trình mình (mới nhất trước)', ds.data && ds.data.ds.map(x => x.id));
  const tlTho = ds.data.ds.find(x => x.id === th.id), tlNv = ds.data.ds.find(x => x.id === nv.id);
  ok(goi('tho@gmail.com', 'suaTaiLieu', { id: th.id, du: { ghiChu: 'tường lệch 2cm' }, version: tlTho.version, goc: { ghiChu: tlTho.ghiChu } }).ok, 'thợ sửa ghi chú ảnh của mình');
  const s2 = goi('tho@gmail.com', 'suaTaiLieu', { id: nv.id, du: { ghiChu: 'x' }, version: tlNv.version, goc: {} });
  ok(!s2.ok && /mình tải/.test(s2.error), 'thợ không sửa ảnh người khác', s2.error);
  ok(!goi('tho@gmail.com', 'xoaTaiLieu', { id: nv.id, version: tlNv.version }).ok, 'thợ không xóa ảnh người khác');
  ok(goi('xem@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).ok && !taiLen(goi, 'xem@gmail.com', 'TK-26-033', bytes(10)).ok, 'Xem: xem được, không tải được');
  ok(!goi('la@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).ok, 'người chưa có quyền bị chặn');
  dr.chan.add('tho@gmail.com');
  const cam = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(100));
  const camVid = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(5 * MB), { ten: 'v.mp4', mime: 'video/mp4' });
  ok(!cam.ok && /Chia sẻ lại/.test(cam.error) && !camVid.ok && /Chia sẻ lại/.test(camVid.error), 'thiếu quyền Sửa thư mục Hồ sơ → chỉ cách sửa (Chia sẻ lại)', [cam.error, camVid.error]);
});

phan('Sửa, xóa (thùng rác Drive), khôi phục, xung đột', () => {
  const { dr, goi, doc } = moi();
  const a = taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(100), { nhom: 'khac' });
  const tl = goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).data.ds[0];
  const s = goi('nv@gmail.com', 'suaTaiLieu', { id: a.id, du: { nhom: 'nghiem_thu', buoc: 'b10', ghiChu: 'đã lắp xong' }, version: tl.version, goc: { nhom: 'khac', buoc: '', ghiChu: '' } });
  ok(s.ok && s.data.taiLieu.nhom === 'nghiem_thu' && s.data.taiLieu.buoc === 'b10' && s.data.taiLieu.version === 2, 'đổi nhóm, bước, ghi chú', s.error || s.data);
  ok(!goi('nv@gmail.com', 'suaTaiLieu', { id: a.id, du: { nhom: 'la' }, version: 2 }).ok, 'nhóm lạ bị chặn');
  const xd = goi('chu@gmail.com', 'suaTaiLieu', { id: a.id, du: { ghiChu: 'khác' }, version: 1, goc: { ghiChu: '' } });
  ok(!xd.ok && xd.ma === 'XUNG_DOT', 'hai người cùng sửa ghi chú: xung đột', xd.ma);
  const x = goi('nv@gmail.com', 'xoaTaiLieu', { id: a.id, version: 2 });
  ok(x.ok && x.data.thungRac && dr.tep.get(doc('TaiLieu', { caDaXoa: true })[0].fileId).rac && !goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).data.ds.length, 'xóa: ẩn khỏi danh sách, tệp vào thùng rác Drive');
  const k = goi('nv@gmail.com', 'xoaTaiLieu', { id: a.id, version: x.data.taiLieu.version, khoiPhuc: true });
  ok(k.ok && !dr.tep.get(doc('TaiLieu')[0].fileId).rac && goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).data.ds.length === 1, 'khôi phục (Hoàn tác): lấy tệp ra khỏi thùng rác');
  ok(goi('nv@gmail.com', 'xoaTaiLieu', { id: a.id, version: k.data.taiLieu.version, khoiPhuc: true }).data.khongDoi, 'khôi phục tệp đang có: không làm gì');
  // Nhân viên xóa tệp do thợ tải (không phải chủ tệp Drive): vẫn ẩn trong app
  const t = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(10));
  const v = goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).data.ds[0];
  const xt = goi('nv@gmail.com', 'xoaTaiLieu', { id: t.id, version: v.version });
  ok(xt.ok && xt.data.thungRac === false && !goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).data.ds.length, 'không phải chủ tệp: ẩn trong app, báo tệp vẫn trong Drive');
});

phan('Thư mục bị xóa, chưa cài đặt, ảnh nhỏ, nhật ký, kiểm tra dữ liệu', () => {
  const { D, dr, goi, doc, g } = moi();
  taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(100));
  const tm1 = doc('CongTrinh').find(c => c.id === 'TK-26-031').thuMucHoSo;
  dr.thuMuc.get(tm1).rac = true;
  taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(100, 2));
  const tm2 = doc('CongTrinh').find(c => c.id === 'TK-26-031').thuMucHoSo;
  ok(tm2 && tm2 !== tm1 && !dr.thuMuc.get(tm2).rac, 'thư mục công trình bị xóa trong Drive → tạo lại');
  const ds = goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).data.ds;
  taiLen(goi, 'nv@gmail.com', 'TK-26-031', bytes(5 * MB), { ten: 'v.mp4', mime: 'video/mp4' });
  const vid = goi('nv@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-031' }).data.ds.find(x => x.mime === 'video/mp4');
  const an = goi('nv@gmail.com', 'anhNho', { congTrinh: 'TK-26-031', ids: [ds[0].id, vid.id, 'AN-khongco0000'] });
  ok(an.ok && /^data:image\/png;base64,/.test(an.data.anh[ds[0].id]) && an.data.anh[vid.id] === null && !('AN-khongco0000' in an.data.anh), 'ảnh nhỏ từ máy chủ: ảnh có, video chưa có, mã lạ bỏ qua', an.data);
  ok(D.cache.has('v3:an:' + ds[0].fileId), 'ảnh nhỏ được giữ trong bộ đệm');
  ok(!goi('nv@gmail.com', 'anhNho', { congTrinh: 'TK-26-028', ids: [ds[0].id] }).data.anh[ds[0].id], 'ảnh nhỏ không lấy chéo công trình');
  const hs = goi('nv@gmail.com', 'docHoSo', { congTrinh: 'TK-26-031' }).data;
  ok(hs.nhatKy.some(e => e.bang === 'TaiLieu') && hs.nhatKy.some(e => e.bang === 'CongTrinh' && /thư mục/.test(e.ghiChu)), 'nhật ký Hồ sơ có tải tệp + tạo thư mục');
  const dong = g('DomHoSo').dongNhatKy(hs.nhatKy.find(e => e.bang === 'TaiLieu'), {});
  ok(dong.nhom === 'Ảnh & tệp' && dong.chiTiet.some(t => /Nhóm: Khảo sát/.test(t)), 'dòng nhật ký dễ đọc', dong);
  // Kiểm tra dữ liệu: dòng TaiLieu mồ côi
  g('dbThem_')(D.ss, 'TaiLieu', { id: 'AN-moCoi000000', congTrinh: 'TK-99-001', fileId: 'x', ten: 'a', mime: 'image/jpeg', kichThuoc: 1, nhom: 'khac' });
  require('vm').runInContext('v3ThongTinSaoLuu_ = function () { return { ds: [{ ngay: DomChung.isoTuNgay(new Date()) }], tuDong: { bat: true }, loi: "" }; }', D.ctx);
  const kt = goi('chu@gmail.com', 'kiemTraDuLieu').data;
  ok(kt.muc.some(m => /TaiLieu không thuộc công trình nào: TK-99-001|TaiLieu.*AN-moCoi/.test(m.cau)), 'Kiểm tra dữ liệu bắt dòng TaiLieu mồ côi', kt.muc.filter(m => m.nhom === 'Liên kết'));
  // Chưa cài đặt thư mục Hồ sơ
  g('v3CauHinhGhi_')(D.ss, 'thuMucHoSoId', '', '');
  const ch = taiLen(goi, 'nv@gmail.com', 'TK-26-028', bytes(10));
  ok(!ch.ok && /1\. Cài đặt/.test(ch.error), 'chưa có thư mục Hồ sơ → chỉ cách sửa', ch.error);
});

// 13/12/2026 · ảnh / hình vẽ gắn với tấm kính, in kèm đơn đặt kính
phan('Ảnh tấm kính: gắn, gỡ, ảnh để in', () => {
  ok(!T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 10, tamId: 'a 1;x' }).ok && T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 10, tamId: 'a12' }).sach.tamId === 'a12', 'mã tấm hợp lệ / không hợp lệ');
  const ds = [{ id: 1, tamId: 'a', mime: 'image/jpeg', taoLuc: '2' }, { id: 2, tamId: 'a', mime: 'image/png', taoLuc: '1' }, { id: 3, tamId: 'b', mime: 'application/pdf', taoLuc: '1' }, { id: 4, tamId: 'a', mime: 'image/jpeg', trangThai: 'da_xoa' }, { id: 5, mime: 'image/jpeg' }];
  const theo = T.anhTheoTam(ds);
  ok(Object.keys(theo).join() === 'a' && theo.a.map(r => r.id).join() === '2,1', 'nhóm theo tấm: chỉ ảnh còn, cũ trước', theo);
  const { D, goi, doc } = moi();
  // Bảng TaiLieu cũ (trước 13/12) chưa có cột tamId: tải ảnh thường không thêm cột, ảnh tấm thì tự thêm.
  const sh = D.ss.getSheetByName('TaiLieu') || D.ss.insertSheet('TaiLieu'), cotCu = D.g('v3Cot_')('TaiLieu').filter(c => c !== 'tamId');
  sh.getRange(1, 1, 1, cotCu.length + 1).setValues([cotCu.concat([''])]);
  const cot = () => sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const r0 = taiLen(goi, 'nv@gmail.com', 'TK-26-033', bytes(20));
  ok(r0.ok && cot().indexOf('tamId') < 0, 'ảnh thường: không thêm cột', [r0.error, cot()]);
  const r = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(50, 3), { tamId: 'a5', ghiChu: 'Tấm 5' });
  ok(r.ok && r.data.taiLieu.tamId === 'a5', 'thợ gắn ảnh vào tấm', r.error || r.data);
  ok(cot().indexOf('tamId') >= 0 && doc('TaiLieu').find(x => x.id === r.id).tamId === 'a5', 'tự thêm cột tamId, ghi đúng dòng', cot());
  const dsCt = goi('xem@gmail.com', 'docTaiLieu', { congTrinh: 'TK-26-033' }).data.ds;
  ok(dsCt.find(x => x.id === r.id).tamId === 'a5' && dsCt.find(x => x.id === r0.id).tamId === '', 'danh sách trả tamId');
  const ai = goi('xem@gmail.com', 'anhTamIn', { congTrinh: 'TK-26-033', id: r.id });
  ok(ai.ok && /^data:image\/jpeg;base64,/.test(ai.data.dataUrl) && Buffer.from(ai.data.dataUrl.split(',')[1], 'base64').length === 50, 'ảnh để in: nguyên ảnh, dạng data URL', ai);
  ok(goi('xem@gmail.com', 'anhTamIn', { congTrinh: 'TK-26-028', id: r.id }).data.dataUrl === null, 'ảnh của công trình khác: không trả');
  const tl = doc('TaiLieu').find(x => x.id === r.id);
  const go = goi('tho@gmail.com', 'suaTaiLieu', { id: r.id, du: { tamId: '' }, version: tl.version, goc: { tamId: 'a5' } });
  ok(go.ok && go.data.taiLieu.tamId === '' && doc('TaiLieu').find(x => x.id === r.id).tamId === '', 'gỡ khỏi tấm (ảnh vẫn còn)', go.error);
  ok(!goi('nv@gmail.com', 'suaTaiLieu', { id: r.id, du: { tamId: 'x y' }, version: go.data.taiLieu.version }).ok, 'mã tấm sai → từ chối');
});

phan('Hình vẽ của tầng (15/12/2026): mỗi tầng một hình, hình mới thay hình cũ, để in', () => {
  ok(!T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 10, tangId: 'a 1;x' }).ok && T.kiemTra({ ten: 'a.jpg', mime: 'image/jpeg', kichThuoc: 10, tangId: 'g1' }).sach.tangId === 'g1', 'mã tầng hợp lệ / không hợp lệ');
  ok(!T.kiemTra({ ten: 'ban ve.pdf', mime: 'application/pdf', kichThuoc: 10, tangId: 'g1' }).ok, 'hình vẽ của tầng phải là ảnh');
  const theo = T.hinhTheoTang([{ id: 1, tangId: 'g', mime: 'image/jpeg', taoLuc: '2' }, { id: 2, tangId: 'g', mime: 'image/png', taoLuc: '1' }, { id: 3, tangId: 'h', mime: 'image/jpeg', trangThai: 'da_xoa' }, { id: 4, mime: 'image/jpeg' }]);
  ok(Object.keys(theo).join() === 'g' && theo.g.id === 1, 'mỗi tầng lấy hình mới nhất, bỏ hình đã xóa', theo);
  const { D, goi, doc } = moi();
  const sh = D.ss.getSheetByName('TaiLieu') || D.ss.insertSheet('TaiLieu'), cotCu = D.g('v3Cot_')('TaiLieu').filter(c => c !== 'tamId' && c !== 'tangId');
  sh.getRange(1, 1, 1, cotCu.length + 2).setValues([cotCu.concat(['', ''])]);
  const cot = () => sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].filter(Boolean);
  const r1 = taiLen(goi, 'tho@gmail.com', 'TK-26-033', bytes(40, 1), { tangId: 'g1', ghiChu: 'Hình vẽ T1' });
  ok(r1.ok && r1.data.taiLieu.tangId === 'g1' && cot().slice(-2).join() === 'tamId,tangId', 'file cũ: tự thêm cột tamId, tangId đúng thứ tự', [r1.error, cot()]);
  const r2 = taiLen(goi, 'nv@gmail.com', 'TK-26-033', bytes(30, 2), { tangId: 'g1', ghiChu: 'Hình vẽ T1 (vẽ lại)' });
  const r3 = taiLen(goi, 'nv@gmail.com', 'TK-26-033', bytes(30, 3), { tangId: 'g2' });
  const tl = doc('TaiLieu');
  ok(r2.ok && tl.find(x => x.id === r1.id).tangId === '' && tl.find(x => x.id === r2.id).tangId === 'g1' && tl.find(x => x.id === r3.id).tangId === 'g2', 'hình mới thay hình cũ của cùng tầng (hình cũ vẫn còn trong Ảnh & tệp), tầng khác giữ', tl.map(x => [x.id, x.tangId]));
  ok(taiLen(goi, 'nv@gmail.com', 'TK-26-028', bytes(30, 4), { tangId: 'g1' }).ok && doc('TaiLieu').find(x => x.id === r2.id).tangId === 'g1', 'cùng mã tầng ở công trình khác không ảnh hưởng');
  const ai = goi('tho@gmail.com', 'anhTamIn', { congTrinh: 'TK-26-033', id: r2.id });
  ok(ai.ok && Buffer.from(ai.data.dataUrl.split(',')[1], 'base64').length === 30, 'hình vẽ để in (data URL)', ai.error);
  const t2 = doc('TaiLieu').find(x => x.id === r2.id);
  const go = goi('nv@gmail.com', 'suaTaiLieu', { id: r2.id, du: { tangId: '' }, version: t2.version, goc: { tangId: 'g1' } });
  ok(go.ok && go.data.taiLieu.tangId === '', 'gỡ hình khỏi tầng', go.error);
  ok(/thợ chỉ sửa/i.test(goi('tho@gmail.com', 'suaTaiLieu', { id: r3.id, du: { tangId: '' }, version: 1 }).error || ''), 'thợ không gỡ được hình người khác tải');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exitCode = soLoi ? 1 : 0;
