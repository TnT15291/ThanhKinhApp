/**
 * THƯ VIỆN TKLoi – LÕI THÊM/XÓA HÀNG 5 SHEET (Cách A, 06-12-2026, bản V2)
 * Một bản code dùng chung cho: menu QUẢN LÝ ĐẶT KÍNH và tab Thao tác điện thoại của MỌI file khách
 * (script trong file khách chỉ là vỏ mỏng gọi TKLoi.*), và Web App (gọi với file mở bằng openById).
 *
 * Khác bản chạy trong file (Mã.gs 05-12/06-12), cách làm và kết quả trên 5 sheet giữ nguyên:
 *  - Mọi hàm nhận file (ss) qua tham số / sh.getParent(), không dùng "file đang mở" (Web không có).
 *  - Bộ nhớ mẫu công thức chuyển từ Document Properties (thư viện không đọc được kho của file khách)
 *    sang sheet ẩn __QLDK_BO_NHO__ TRONG file khách. File cũ: lần chạy đầu tự chép bộ nhớ cũ sang
 *    (vỏ file khách đưa hàm boNhoCu_ đọc Document Properties của chính nó).
 *  - Khóa: LockService của thư viện là MỘT khóa chung cho mọi file, nên dùng khóa riêng theo ID file
 *    (khoaFile) – menu, điện thoại và Web cùng chờ nhau trên một file, file khác không phải chờ.
 *  - Hàm công khai (gọi được qua TKLoi.) không có dấu "_" cuối tên; hàm có "_" là nội bộ.
 *
 * Nguồn gốc: QUẢN LÝ ĐẶT KÍNH – 5 SHEET | 18-11-2026 | bản tối ưu 05-12-2026
 * Chỉ chạy các lệnh đồng bộ ở giai đoạn 1, trước khi chỉnh sửa cấu trúc riêng ở Sheet 2–5.
 * Tất cả công thức trong hàng mới được sao chép theo mẫu công thức R1C1 trên CHÍNH SHEET ĐÓ.
 *
 * [TỐI ƯU 05-12] Cách làm và kết quả giữ nguyên bản 18-11; chỉ gom lệnh đọc/ghi Sheets:
 *  - đọc công thức mẫu, tên nhóm, bộ nhớ (Properties) một lần thay vì từng ô/từng hàng;
 *  - chép định dạng hàng mới theo kiểu nhân đôi (1→2→4…) thay vì từng hàng;
 *  - ghi công thức theo từng dải cột liền nhau, gộp H:I một lệnh cho cả vùng.
 * [GỘP 05-12] Phần xử lý dùng chung cho menu và Thao tác điện thoại:
 *  kiemTraBang_, themHangCore_, xoaHangCore_, timHangThua_.
 * Giữ mọi tên hàm cũ để tệp DieuKhienDienThoai_BoSung bản cũ vẫn chạy được.
 */
const KINH = Object.freeze({
  goc: 'Bảng Số Liệu Gốc',
  batBuoc: ['Bảng Số Liệu Gốc','Bảng Đặt Hàng Nhà Máy','Bảng Chốt Báo Giá Khách Hàng'],
  tuyChon: ['In Bảng Kê','Biên Bản'],
  dongDau: 13,
  cotNhom: 2,
  cotRong: 3,
  cotCao: 4,
  tenTong: /TONG/i,
  key: 'QLDK_MAU_V2_',
  sheetMau: '__QLDK_MAU_NOI_BO__',
  sheetBoNho: '__QLDK_BO_NHO__',  // [TKLoi] bộ nhớ mẫu công thức, thay Document Properties
  daChuyen: 'QLDK__DA_CHUYEN_BO_NHO', // [TKLoi] dấu: đã chép bộ nhớ cũ sang sheet
  maxThem: 200,
  mucTruRong: 'K5',
  mucTruCao: 'K6'
});
const TKLOI_PHIEN_BAN = 'TKLoi V2 06-12-2026';

/** [TKLoi] Hằng số cấu hình (để vỏ file khách / Web đọc). */
function cauHinh() { return KINH; }
function phienBan() { return TKLOI_PHIEN_BAN; }

// ===== [TKLoi] BỘ NHỚ TRONG FILE (sheet ẩn __QLDK_BO_NHO__: cột A khóa, cột B giá trị dạng JSON) =====
// Cùng cách dùng như PropertiesService: getProperty / getProperties / setProperty / setProperties / deleteProperty.
// Giá trị ghi dạng JSON ("…") để Sheets không hiểu nhầm thành công thức (mẫu dòng TỔNG bắt đầu bằng "=").
const BN_ = {};
function boNho(ss) { return boNho_(ss); }
function boNho_(ss) {
  const id = ss.getId();
  if (BN_[id]) return BN_[id];
  const map = {};
  let sh = ss.getSheetByName(KINH.sheetBoNho);
  if (sh) {
    const n = sh.getLastRow();
    if (n > 0) sh.getRange(1, 1, n, 2).getValues().forEach(r => {
      const k = String(r[0] === null || r[0] === undefined ? '' : r[0]);
      if (k) map[k] = giaiMaBoNho_(r[1]);
    });
  }
  const ghi = () => {
    if (!sh) {
      sh = taoSheetAn_(ss, KINH.sheetBoNho);
      sh.getRange(1, 1, sh.getMaxRows(), 2).setNumberFormat('@');
    }
    const keys = Object.keys(map).sort(), cu = sh.getLastRow();
    if (keys.length) sh.getRange(1, 1, keys.length, 2).setValues(keys.map(k => [k, JSON.stringify(map[k])]));
    if (cu > keys.length) sh.getRange(keys.length + 1, 1, cu - keys.length, 2).clearContent();
  };
  const api = {
    getProperty: k => Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null,
    getProperties: () => Object.assign({}, map),
    setProperty: (k, v) => { map[k] = String(v); ghi(); return api; },
    setProperties: o => { Object.keys(o).forEach(k => { map[k] = String(o[k]); }); ghi(); return api; },
    deleteProperty: k => { if (Object.prototype.hasOwnProperty.call(map, k)) { delete map[k]; ghi(); } return api; }
  };
  BN_[id] = api;
  return api;
}
function giaiMaBoNho_(v) {
  const s = String(v === null || v === undefined ? '' : v);
  try { const x = JSON.parse(s); return typeof x === 'string' ? x : s; } catch (e) { return s; }
}
/** Tạo sheet ẩn ở cuối file, trả lại sheet đang xem như trước (insertSheet làm đổi sheet đang xem). */
function taoSheetAn_(ss, ten) {
  let dangXem = null;
  try { dangXem = ss.getActiveSheet(); } catch (e) {}
  const sh = ss.insertSheet(ten, ss.getNumSheets());
  sh.hideSheet();
  if (dangXem) try { ss.setActiveSheet(dangXem); } catch (e) {}
  return sh;
}
/**
 * [TKLoi] Chép bộ nhớ cũ (Document Properties của file khách, khóa QLDK_*) sang sheet bộ nhớ, một lần.
 * layCu: hàm của vỏ file khách trả PropertiesService.getDocumentProperties().getProperties(); Web không có → bỏ qua.
 * Khóa đã có trong sheet thì giữ (sheet là bản mới hơn).
 */
function chuyenBoNhoCu(ss, layCu) { return chuyenBoNhoCu_(ss, layCu); }
function chuyenBoNhoCu_(ss, layCu) {
  if (typeof layCu !== 'function') return 0;
  const bn = boNho_(ss);
  if (bn.getProperty(KINH.daChuyen)) return 0;
  const cu = layCu() || {}, them = {};
  Object.keys(cu).forEach(k => { if (/^QLDK_/.test(k) && bn.getProperty(k) === null) them[k] = cu[k]; });
  const n = Object.keys(them).length;
  if (!n) return 0; // Không có gì để chép: không tạo sheet, lần sau kiểm tra lại (rẻ).
  them[KINH.daChuyen] = new Date().toISOString() + ' (' + n + ' khóa)';
  bn.setProperties(them);
  return n;
}

// ===== [TKLoi] KHÓA THEO FILE =====
// Khóa của thư viện (LockService) là chung cho mọi file dùng thư viện, nên chỉ giữ nó trong tích tắc để
// ghi/xóa "phiếu khóa" KHOA_<ID file> ở Script Properties của thư viện (cũng dùng chung). Phiếu tự hết hạn
// sau 6 phút (giới hạn một lần chạy Apps Script), phòng khi một lần chạy bị dừng giữa chừng.
const KHOA_HAN_MS = 6 * 60 * 1000;
function khoaFile(ss, fn, choMs) {
  const sp = PropertiesService.getScriptProperties();
  const key = 'KHOA_' + ss.getId(), phieu = Utilities.getUuid();
  const soLan = Math.max(1, Math.ceil((choMs === undefined ? 15000 : choMs) / 500));
  for (let i = 0; ; i++) {
    const chung = LockService.getScriptLock();
    chung.waitLock(20000);
    let duoc = false;
    try {
      let cu = null;
      try { cu = JSON.parse(sp.getProperty(key) || 'null'); } catch (e) {}
      if (!cu || !(cu.het > Date.now())) { sp.setProperty(key, JSON.stringify({ phieu, het: Date.now() + KHOA_HAN_MS })); duoc = true; }
    } finally { chung.releaseLock(); }
    if (duoc) break;
    if (i + 1 >= soLan) { const e = new Error('Đang có thao tác khác chạy; hãy thử lại.'); e.ban = true; throw e; }
    Utilities.sleep(500);
  }
  try { return fn(); }
  finally {
    const chung = LockService.getScriptLock();
    try {
      chung.waitLock(20000);
      try { const cu = JSON.parse(sp.getProperty(key) || 'null'); if (cu && cu.phieu === phieu) sp.deleteProperty(key); }
      finally { chung.releaseLock(); }
    } catch (e) { console.warn('Không trả được khóa file ' + key + ': ' + e.message); } // phiếu tự hết hạn sau 6 phút
  }
}

/** Nhận biết tên nhóm phủ bì dù khác hoa/thường, dấu, khoảng trắng, số thứ tự. */
function laPhuBi_(s) {
  const t = String(s || '').normalize('NFD')
    .replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D')
    .toLowerCase().replace(/[^a-z0-9]/g,'');
  return t.includes('phubi') && t.includes('khongtru');
}
function laTong_(v) {
  return KINH.tenTong.test(String(v || '').normalize('NFD').replace(/[̀-ͯ]/g,''));
}
function baoLoi(err) { return baoLoi_(err); }
function baoLoi_(err) {
  SpreadsheetApp.getUi().alert('KHÔNG THỰC HIỆN', String(err && err.message || err), SpreadsheetApp.getUi().ButtonSet.OK);
}
/**
 * [TKLoi] Khóa cho lệnh chạy từ menu (file đang mở): như khoa_ cũ – bận thì báo, lỗi thì hiện hộp thoại.
 * layCu: hàm đọc bộ nhớ cũ của file khách (xem chuyenBoNhoCu_). Dùng cho cả NangCapCongThuc/VatTu của file.
 */
function khoaMenu(layCu, fn) { return khoaMenu_(layCu, fn); }
function khoaMenu_(layCu, fn) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  try { khoaFile(ss, () => { chuyenBoNhoCu_(ss, layCu); fn(); }); }
  catch (e) { if (!e.ban) console.error(e); baoLoi_(e); }
}
function moBan(ss, batBuoc) { return moBan_(ss, batBuoc); }
function moBan_(ss, batBuoc) {
  const ds = KINH.batBuoc.map(n => ss.getSheetByName(n));
  if (batBuoc && ds.some(x => !x)) throw new Error('Thiếu Sheet bắt buộc: ' + KINH.batBuoc.filter((n,i)=>!ds[i]).join(', '));
  const optional = KINH.tuyChon.map(n=>ss.getSheetByName(n)).filter(Boolean);
  return {ss, goc: ds[0], sheets: ds.filter(Boolean).concat(optional)};
}
function timDongTong_(sh) {
  const first=KINH.dongDau, n=sh.getLastRow()-first+1;
  if(n<=0) throw new Error('Sheet '+sh.getName()+' không có vùng dữ liệu.');
  const col=sh.getRange(first,1,n,1).getDisplayValues();
  const matches=[];
  for(let i=0;i<col.length;i++) if(laTong_(col[i][0])) matches.push(first+i);
  if(matches.length!==1) throw new Error('Sheet '+sh.getName()+': cần đúng một dòng TỔNG trong cột A, sau hàng 12 (hiện thấy '+matches.length+').');
  return matches[0];
}
function nhomGoc_(goc,tong) {
  if(tong===KINH.dongDau)return []; // Bảng đã xóa sạch: dòng TỔNG nằm ngay sau tiêu đề.
  const cells=goc.getRange(KINH.dongDau,KINH.cotNhom,tong-KINH.dongDau,1).getDisplayValues();
  const starts=[];
  cells.forEach((v,i)=>{if(String(v[0]).trim())starts.push({start:i+KINH.dongDau,name:String(v[0]).trim()});});
  if(!starts.length || starts[0].start!==KINH.dongDau) throw new Error('Cột B Sheet 1 phải có tên tầng tại hàng '+KINH.dongDau+'.');
  return starts.map((g,i)=>({...g,end:i+1<starts.length?starts[i+1].start-1:tong-1,
    loai:laPhuBi_(g.name)?'phubi':'thuong'}));
}
/** [GỘP 05-12] Kiểm tra cấu trúc 5 sheet, không đòi đang đứng ở Sheet 1 (dùng cho điện thoại). */
function kiemTraBang_(ban) {
  const tong=timDongTong_(ban.goc);
  const groups=nhomGoc_(ban.goc,tong);
  const tienTo=groups.findIndex(g=>g.loai==='phubi');
  if(tienTo>=0 && groups.slice(tienTo).some(g=>g.loai!=='phubi'))
    throw new Error('Nhóm Phủ Bì (Không trừ) phải nằm cuối vùng dữ liệu Sheet 1.');
  for(const sh of ban.sheets) {
    const t=timDongTong_(sh);
    if(t!==tong) throw new Error('Sheet '+sh.getName()+' có dòng TỔNG tại '+t+', khác Sheet 1 ('+tong+'). Có thể đã sang giai đoạn 2. KHÔNG đồng bộ.');
    // Bảo vệ trước các ô gộp dọc cắt ra ngoài vùng dữ liệu.
    const merges=tong>KINH.dongDau?sh.getRange(KINH.dongDau,2,tong-KINH.dongDau,1).getMergedRanges():[];
    for(const m of merges) {
      if(m.getColumn()!==2 || m.getNumColumns()!==1 || m.getRow()<KINH.dongDau || m.getLastRow()>=tong)
        throw new Error('Ô gộp cột B tại '+sh.getName()+' ('+m.getA1Notation()+') không phù hợp để tự động thay đổi.');
    }
  }
  return {tong,groups};
}
function kiemTraTruoc_(ban) {
  if(SpreadsheetApp.getActiveSheet().getName()!==KINH.goc)
    throw new Error('Chỉ sử dụng nút tại Sheet 1 – '+KINH.goc+'.');
  return kiemTraBang_(ban);
}
function loaiTai_(groups,r,tong) {
  const g=groups.find(g=>g.start<=r && r<=g.end);
  if(g) return g.loai;
  if(r===tong && groups.length) return groups[groups.length-1].loai;
  throw new Error('Không xác định được nhóm kính ở hàng '+r+'.');
}
function saoChepDinhDangHang_(fromSheet,fromRow,toSheet,toRow,width) {
  // Không sao chép cột B vì ô gộp dọc chỉ chiếm một phần hàng mẫu.
  // Cột B được dựng lại riêng, tránh lỗi "copy part of a merged cell".
  fromSheet.getRange(fromRow,1,1,1).copyTo(
    toSheet.getRange(toRow,1,1,1),SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);
  if(width>=3) fromSheet.getRange(fromRow,3,1,width-2).copyTo(
    toSheet.getRange(toRow,3,1,width-2),SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);
}
/**
 * [TỐI ƯU 05-12] Chép định dạng hàng mẫu xuống n hàng mới: chép hàng đầu từ mẫu,
 * rồi nhân đôi khối đã có (1→2→4…). Mỗi lần chép đúng kích thước nguồn = đích,
 * cùng kiểu PASTE_FORMAT và cùng bỏ qua cột B như saoChepDinhDangHang_.
 * 20 hàng: 6 lần chép thay vì 20.
 */
function saoChepDinhDangNhieuHang_(fromSheet,fromRow,sh,r,n,width) {
  if(n<1)return;
  saoChepDinhDangHang_(fromSheet,fromRow,sh,r,width);
  const fmt=SpreadsheetApp.CopyPasteType.PASTE_FORMAT;
  for(let done=1;done<n;) {
    const k=Math.min(done,n-done);
    sh.getRange(r,1,k,1).copyTo(sh.getRange(r+done,1,k,1),fmt,false);
    if(width>=3) sh.getRange(r,3,k,width-2).copyTo(sh.getRange(r+done,3,k,width-2),fmt,false);
    done+=k;
  }
}

function luuMauTuBang_(ban,info) {
  const p=boNho_(ban.ss);
  let backup=ban.ss.getSheetByName(KINH.sheetMau);
  if(!backup) backup=taoSheetAn_(ban.ss,KINH.sheetMau);
  if(!info.groups.length)return; // Không thay thế mẫu đã lưu bằng bảng rỗng.
  const snapshot={version:2,savedAt:new Date().toISOString(),groups:info.groups.map(g=>({name:g.name,loai:g.loai}))};
  const ghi={}; // [TỐI ƯU 05-12] gom lại, ghi bộ nhớ một lần ở cuối.
  let backupCols=backup.getMaxColumns();
  for(const sh of ban.sheets) {
    const width=sh.getLastColumn();
    const formulas=sh.getRange(KINH.dongDau,1,info.tong-KINH.dongDau,width).getFormulasR1C1();
    const values=sh.getRange(KINH.dongDau,1,info.tong-KINH.dongDau,width).getValues();
    for(const loai of ['thuong','phubi']) {
      const candidates=info.groups.filter(g=>g.loai===loai);
      if(!candidates.length) continue; // Không ghi đè mẫu dự phòng khi đã xóa sạch vùng này.
      let chosen=null, score=-1;
      for(const g of candidates) for(let r=g.start;r<=g.end;r++) {
        const f=formulas[r-KINH.dongDau];
        const n=f.filter(Boolean).length;
        if(n>score) { score=n; chosen=r; }
      }
      if(chosen===null) continue;
      const k=KINH.key+sh.getSheetId()+'_'+loai;
      const idx=chosen-KINH.dongDau;
      const sourceGroup=candidates.find(g=>g.start<=chosen&&chosen<=g.end);
      // [TỐI ƯU 05-12] Tên nhóm lấy từ mảng đã đọc (cột B, hàng đầu nhóm) thay vì đọc lại ô.
      const label=width>=2?values[sourceGroup.start-KINH.dongDau][1]:sh.getRange(sourceGroup.start,2).getValue();
      // Hàng mẫu định dạng ẩn: lưu theo vị trí trong danh sách Sheet (2 mẫu mỗi Sheet).
      const backupRow=(ban.sheets.indexOf(sh)*2)+(loai==='thuong'?1:2);
      if(backupCols<width){backup.insertColumnsAfter(backupCols,width-backupCols);backupCols=width;}
      const backupRange=backup.getRange(backupRow,1,1,width);
      // Xóa ô gộp cũ trong hàng mẫu (nếu có) trước khi cập nhật.
      for(const m of backupRange.getMergedRanges())m.breakApart();
      saoChepDinhDangHang_(sh,chosen,backup,backupRow,width);
      const hi=width>=9&&sh.getRange(chosen,8,1,2).getMergedRanges().some(m=>m.getColumn()===8&&m.getNumColumns()===2&&m.getNumRows()===1);
      const saved={formulas:formulas[idx],defaults:defaults_(values[idx],formulas[idx]),width,backupRow,label,mergeHI:hi};
      ghi[k]=JSON.stringify(saved);
    }
  }
  ghi[KINH.key+'RANH_GIOI']=JSON.stringify(snapshot);
  p.setProperties(ghi,false);
}
function defaults_(vals,forms) {
  const obj={};
  // Chỉ sao chép các ô nhập mặc định hữu ích, không sao chép kích thước/khách hàng.
  for(const col of [6,8,11]) {
    const idx=col-1;
    if(idx<vals.length && !forms[idx] && vals[idx]!=='' && vals[idx]!==null) obj[col]=vals[idx];
  }
  return obj;
}

/**
 * Thiết lập mức trừ từ công thức C/D hiện có trên Sheet 2 (chỉ 1 lần).
 * Thay chữ -15 cuối công thức mẫu bằng -$K$5 / -$K$6.
 * Không sửa công thức vùng Phủ Bì, không xây công thức kích thước mới.
 * Sau đó chỉ cần sửa K5/K6, không cần chạy lại hàm.
 */
/** [TKLoi] Lệnh menu (vỏ file khách: function thietLapMucTru(){TKLoi.menuThietLapMucTru(boNhoCu_);}). */
function menuThietLapMucTru(layCu) {
  khoaMenu_(layCu,()=>{
    const ban=moBan_(SpreadsheetApp.getActiveSpreadsheet(),true),info=kiemTraTruoc_(ban);
    const sh=ban.ss.getSheetByName(KINH.batBuoc[1]);
    const ui=SpreadsheetApp.getUi();
    if(ui.alert('THIẾT LẬP MỨC TRỪ',
      'Chuyển công thức hiện có ở vùng kính thường Sheet 2 từ phép trừ 15 cố định sang tham chiếu $K$5 / $K$6?\nChỉ cần thực hiện một lần.',
      ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
    if(sh.getRange('J5').getValue() && sh.getRange('J5').getValue()!=='Trừ rộng (mm)' ||
       sh.getRange('J6').getValue() && sh.getRange('J6').getValue()!=='Trừ cao (mm)')
      throw new Error('J5/J6 đã có dữ liệu khác; không ghi đè. Hãy chọn vị trí khác cho mức trừ trước khi lập trình lại.');
    if(sh.getRange('K5').getValue()==='')sh.getRange('K5').setValue(15);
    if(sh.getRange('K6').getValue()==='')sh.getRange('K6').setValue(15);
    sh.getRange('J5').setValue('Trừ rộng (mm)');
    sh.getRange('J6').setValue('Trừ cao (mm)');
    sh.getRange('K5:K6').setBackground('#FFF2CC').setFontWeight('bold');
    let modified=0;
    for(const g of info.groups.filter(g=>g.loai==='thuong')){
      const rg=sh.getRange(g.start,3,g.end-g.start+1,2);
      const ff=rg.getFormulas();
      for(let i=0;i<ff.length;i++)for(let j=0;j<2;j++){
        const old=ff[i][j];
        if(!old)continue;
        const next=old.replace(/-\s*15(?:\.0+)?\s*$/,j===0?'-$K$5':'-$K$6');
        if(next!==old){sh.getRange(g.start+i,3+j).setFormula(next);modified++;}
      }
    }
    luuMauTuBang_(ban,info);
    ui.alert('Đã thiết lập K5/K6 và cập nhật '+modified+' công thức mẫu Sheet 2.\nTừ nay anh chỉ cần sửa số tại K5/K6.');
  });
}

/** [TKLoi] Lệnh menu (vỏ file khách: function luuMauDuPhong(){TKLoi.menuLuuMauDuPhong(boNhoCu_);}). */
function menuLuuMauDuPhong(layCu) {
  khoaMenu_(layCu,()=>{
    const ban=moBan_(SpreadsheetApp.getActiveSpreadsheet(),true), info=kiemTraTruoc_(ban);
    luuMauTuBang_(ban,info);
    SpreadsheetApp.getUi().alert('Đã lưu mẫu công thức của các vùng hiện có. Đây là bước chuẩn bị an toàn, KHÔNG thay đổi dữ liệu trong bảng.');
  });
}
function timMau_(sh,group,info,prefer) {
  const width=sh.getLastColumn();
  // Ưu tiên lấy đúng nhóm, trên chính Sheet đang xử lý.
  // [TỐI ƯU 05-12] Đọc công thức cả nhóm một lần; chọn hàng đầu tiên có nhiều công thức nhất như cũ.
  if(group.end>=group.start) {
    const all=sh.getRange(group.start,1,group.end-group.start+1,width).getFormulasR1C1();
    let best=0,bestScore=-1;
    all.forEach((f,i)=>{const score=f.filter(Boolean).length;if(score>bestScore){best=i;bestScore=score;}});
    const bestRow=group.start+best;
    const vals=sh.getRange(bestRow,1,1,width).getValues()[0];
    return {row:bestRow,formulas:all[best],defaults:defaults_(vals,all[best]),width};
  }
  const key=KINH.key+sh.getSheetId()+'_'+prefer;
  const saved=boNho_(sh.getParent()).getProperty(key);
  if(saved) return {row:0,...JSON.parse(saved)};
  throw new Error('Không có công thức mẫu cho '+sh.getName()+' / '+prefer+'.');
}
function layNhanNhom_(sh,groups) {
  // [TỐI ƯU 05-12] Đọc cột B một lần rồi lấy ô đầu mỗi nhóm.
  if(!groups.length)return [];
  const last=Math.max(...groups.map(g=>g.start));
  const col=sh.getRange(KINH.dongDau,2,last-KINH.dongDau+1,1).getValues();
  return groups.map(g=>col[g.start-KINH.dongDau][0]);
}
function boGopCotB_(sh,tong) {
  if(tong<=KINH.dongDau)return;
  const range=sh.getRange(KINH.dongDau,2,tong-KINH.dongDau,1);
  for(const m of range.getMergedRanges()) m.breakApart();
}
function dungLaiCotB_(sh, groups, labels, first, last) {
  if(last<first) return;
  // Chỉ thay đổi các ô cột B thuộc vùng bảng dữ liệu.
  sh.getRange(first,2,last-first+1,1).clearContent();
  for(let i=0;i<groups.length;i++) {
    const g=groups[i];
    if(g.start>g.end)continue;
    if(g.end>g.start) sh.getRange(g.start,2,g.end-g.start+1,1).mergeVertically();
    if(labels[i]!=='' && labels[i]!==null) sh.getRange(g.start,2).setValue(labels[i]);
  }
}
function nhomSauChen_(groups,r,n,tong) {
  if(r===tong && groups.length) return groups.map((g,i)=>i===groups.length-1?{...g,end:g.end+n}:{...g});
  return groups.map(g=>{
    if(g.end<r)return {...g};
    if(g.start>r)return {...g,start:g.start+n,end:g.end+n};
    return {...g,end:g.end+n};
  });
}
function nhomSauXoa_(groups, deleted, oldTotal) {
  const prefix=[0];
  for(let r=KINH.dongDau;r<oldTotal;r++) prefix.push(prefix[prefix.length-1]+(deleted.has(r)?1:0));
  const countBefore=r=>prefix[r-KINH.dongDau];
  return groups.map(g=>{
    let first=0,last=0;
    for(let r=g.start;r<=g.end;r++) if(!deleted.has(r)) {
      const now=r-countBefore(r);
      if(!first)first=now;
      last=now;
    }
    return {...g,originalStart:g.start,start:first,end:last,con:first>0};
  }).filter(g=>g.con);
}
function phanDoanNhomChen_(groups,r,tong) {
  if(!groups.length)return null;
  if(r===tong)return groups[groups.length-1];
  const group=groups.find(g=>g.start<=r && r<=g.end);
  if(!group)throw new Error('Không tìm được nhóm tại hàng '+r);
  return group;
}
function veCongThucMoi_(sh,r,n,template) {
  const w=sh.getLastColumn();
  // Định dạng: chỉ lấy từ mẫu của chính Sheet và đúng nhóm.
  if(template.row) {
    saoChepDinhDangNhieuHang_(sh,template.row,sh,r,n,w);
  } else if(template.backupRow) {
    const backup=sh.getParent().getSheetByName(KINH.sheetMau);
    if(!backup)throw new Error('Thiếu Sheet mẫu định dạng nội bộ.');
    saoChepDinhDangNhieuHang_(backup,template.backupRow,sh,r,n,w);
  }
  // Chỉ ghi vào các cột có công thức, tránh chạm vào phần phụ của ô gộp H:I.
  // R1C1 giữ nguyên quan hệ tham chiếu tương đối theo hàng mới.
  // [TỐI ƯU 05-12] Các cột có công thức nằm liền nhau được ghi chung một lệnh.
  const maxC=Math.min(w,template.formulas.length);
  for(let c=1;c<=maxC;) {
    if(!template.formulas[c-1] || c===2){c++;continue;}
    let end=c;
    while(end+1<=maxC && end+1!==2 && template.formulas[end]) end++;
    const row=template.formulas.slice(c-1,end);
    sh.getRange(r,c,n,end-c+1).setFormulasR1C1(Array.from({length:n},()=>row));
    c=end+1;
  }
  for(const [c,val] of Object.entries(template.defaults||{})) {
    const col=Number(c);
    if(col<=w && !template.formulas[col-1])
      sh.getRange(r,col,n,1).setValues(Array.from({length:n},()=>[val]));
  }
  if(sh.getName()===KINH.goc)sh.getRange(r,3,n,2).clearContent();
  sh.getRange(r,2,n,1).clearContent();
  // Đảm bảo các hàng bổ sung vẫn gộp H:I như mẫu trên Sheet 1/2.
  if(w>=9) {
    const h=template.row?sh.getRange(template.row,8,1,2):null;
    if((h&&h.getMergedRanges().some(m=>m.getColumn()===8&&m.getNumColumns()===2&&m.getNumRows()===1)) || (!h&&template.mergeHI)) {
      // [TỐI ƯU 05-12] Đọc ô gộp của cả vùng một lần. Hàng nào đã gộp đúng H:I thì bỏ qua;
      // chưa hàng nào gộp → một lệnh mergeAcross cho cả vùng; gặp ô gộp kiểu khác → làm từng hàng như cũ.
      const vung=sh.getRange(r,8,n,2), gop=vung.getMergedRanges();
      const daGop=new Set(gop.filter(m=>m.getColumn()===8&&m.getNumColumns()===2&&m.getNumRows()===1).map(m=>m.getRow()));
      if(!gop.length) vung.mergeAcross();
      else if(daGop.size===gop.length) {
        for(let k=0;k<n;k++) if(!daGop.has(r+k)) sh.getRange(r+k,8,1,2).mergeAcross();
      } else for(let k=0;k<n;k++) {
        const target=sh.getRange(r+k,8,1,2);
        if(!target.isPartOfMerge())target.mergeAcross();
      }
    }
  }
}
function danhSoLai_(sh,total) {
  if(total<=KINH.dongDau)return;
  // Số thứ tự không phải mã định danh; chỉ đánh lại cột A các dòng dữ liệu.
  const values=Array.from({length:total-KINH.dongDau},(_,i)=>[i+1]);
  sh.getRange(KINH.dongDau,1,values.length,1).setValues(values);
}
/**
 * [V2.4 06-12] Mẫu của một công thức dòng TỔNG: =SUM(X13:X138) như cũ, và thêm
 * =SUMIF(G13:G138,">0",F13:F138) (File Mẫu V2.4). Mọi vùng phải nằm gọn trong MỘT cột.
 * Trả công thức có chỗ trống {D} (hàng đầu) và {C} (hàng cuối), hoặc null nếu không nhận dạng được
 * (công thức tổng phức tạp hoặc do người dùng tự tạo: không đụng tới).
 */
const TONG_VUNG_ = /(\$?)([A-Z]{1,3})(\$?)(\d+)(\s*:\s*)(\$?)([A-Z]{1,3})(\$?)(\d+)/gi;
function mauDongTong_(f) {
  if(!f || !/^=(SUM|SUMIF)\(/i.test(f)) return null;
  const vung=[...f.matchAll(TONG_VUNG_)];
  if(!vung.length || vung.some(m=>m[2].toUpperCase()!==m[7].toUpperCase())) return null;
  const tpl=f.replace(TONG_VUNG_,(all,a,c1,b,r1,sep,a2,c2,b2)=>a+c1+b+'{D}'+sep+a2+c2+b2+'{C}');
  // Ngoài các vùng ra chỉ còn tên hàm, dấu phân cách (phẩy, hoặc chấm phẩy ở file locale vi_VN), ngoặc,
  // khoảng trắng và điều kiện ">0".
  const conLai=tpl.replace(/[A-Z$]{1,4}\{D\}\s*:\s*[A-Z$]{1,4}\{C\}/gi,'');
  return /^=(SUM|SUMIF)\(\s*([,;]\s*("[<>=]*-?\d*"\s*)?[,;]?\s*)*\)$/i.test(conLai) ? tpl : null;
}
function apMauDongTong_(tpl,tong) {
  return tpl.replace(/\{D\}/g,KINH.dongDau).replace(/\{C\}/g,tong-1);
}
/** [V2.4 06-12] Ghi nhớ mẫu công thức dòng TỔNG của một sheet (để dựng lại khi bảng bị xóa sạch rồi thêm lại). */
function nhoDongTong_(sh,tong) {
  const ff=sh.getRange(tong,1,1,sh.getLastColumn()).getFormulas()[0], ghi={};
  ff.forEach((f,idx)=>{const tpl=mauDongTong_(f);if(tpl)ghi[KINH.key+'TONGF_'+sh.getSheetId()+'_'+(idx+1)]=tpl;});
  if(Object.keys(ghi).length)boNho_(sh.getParent()).setProperties(ghi,false);
}
function capNhatDongTong_(sh,tong) {
  // Chỉ sửa tổng dạng =SUM(C13:C110) / =SUMIF(G13:G110,">0",F13:F110) (mỗi vùng một cột), không đụng
  // đến công thức tổng phức tạp hoặc các công thức báo cáo do người dùng tự tạo.
  const width=sh.getLastColumn();
  const ff=sh.getRange(tong,1,1,width).getFormulas()[0];
  // [TỐI ƯU 05-12] Đọc bộ nhớ một lần, ghi những cột đã đổi một lần ở cuối.
  const p=boNho_(sh.getParent()),nho=p.getProperties(),ghi={};
  ff.forEach((f,idx)=>{
    const kF=KINH.key+'TONGF_'+sh.getSheetId()+'_'+(idx+1);
    const kCu=KINH.key+'TONG_'+sh.getSheetId()+'_'+(idx+1); // bộ nhớ bản trước 06-12: chỉ tên cột của =SUM
    const nhoMau=nho[kF]||(nho[kCu]?'=SUM('+nho[kCu]+'{D}:'+nho[kCu]+'{C})':null);
    if((f==='=0'||/#REF!/i.test(f)) && tong>KINH.dongDau && nhoMau){
      sh.getRange(tong,idx+1).setFormula(apMauDongTong_(nhoMau,tong));
      return;
    }
    const tpl=mauDongTong_(f);
    if(!tpl)return;
    if(nho[kF]!==tpl)ghi[kF]=tpl;
    sh.getRange(tong,idx+1).setFormula(tong<=KINH.dongDau?'=0':apMauDongTong_(tpl,tong));
  });
  if(Object.keys(ghi).length)p.setProperties(ghi,false);
}

/**
 * [GỘP 05-12] Thêm n hàng trước hàng r trên mọi sheet. Dùng chung cho menu và điện thoại.
 * chonNhom(tieuDe, noiDung) trả '1' (kính thường), '2' (Phủ Bì) hoặc rỗng để hủy.
 * xacNhan(noiDung) trả true để làm. Trả câu kết quả, hoặc undefined nếu người dùng hủy.
 */
function themHangCore_(ban, info, r, n, chonNhom, xacNhan) {
  let group=phanDoanNhomChen_(info.groups,r,info.tong);
  let newGroup=false;
  const bn=boNho_(ban.ss);
  const backupExists=(loai)=>ban.sheets.every(sh=>bn.getProperty(KINH.key+sh.getSheetId()+'_'+loai));
  if(!group) {
    const kind=chonNhom('BẢNG ĐANG RỖNG',
      'Nhập 1 để tạo nhóm kính thường, hoặc 2 để tạo nhóm Phủ Bì (Không trừ).');
    if(!kind)return;
    if(kind!=='1'&&kind!=='2')throw new Error('Chỉ nhập 1 hoặc 2.');
    const loai=kind==='2'?'phubi':'thuong';
    if(!backupExists(loai))throw new Error('Không có mẫu dự phòng loại '+loai+'.');
    group={start:r,end:r-1,name:loai==='phubi'?'Phủ Bì (Không trừ) 1':'T1',loai};
    newGroup=true;
  } else if(r===info.tong && group.loai==='thuong' && backupExists('phubi')) {
    const kind=chonNhom('CHỌN NHÓM ĐỂ THÊM',
      'Nhập 1 = thêm vào nhóm thường cuối cùng; 2 = tạo lại nhóm Phủ Bì (Không trừ) ở cuối.');
    if(!kind)return;
    if(kind!=='1'&&kind!=='2')throw new Error('Chỉ nhập 1 hoặc 2.');
    if(kind==='2') {
      group={start:r,end:r-1,name:'Phủ Bì (Không trừ) 1',loai:'phubi'};
      newGroup=true;
    }
  }
  // Lưu mẫu trước khi chèn; giữ dự phòng cho các vùng đã có.
  luuMauTuBang_(ban,info);
  const layouts=ban.sheets.map(sh=>({sh,labels:layNhanNhom_(sh,info.groups),
    template:!newGroup?timMau_(sh,group,info,group.loai):
      (()=>{const v=bn.getProperty(KINH.key+sh.getSheetId()+'_'+group.loai);
        return {row:0,...JSON.parse(v)};})()}));
  if(!xacNhan('Thêm '+n+' hàng trước hàng '+r+' ở '+ban.sheets.length+' Sheet?\nNhóm: '+group.name))return;
  // Các bước tiền kiểm đã hoàn thành. Không thao tác ở vùng đầu bảng.
  for(const x of layouts)boGopCotB_(x.sh,info.tong);
  for(const x of layouts)x.sh.insertRowsBefore(r,n);
  const newGroups=newGroup?info.groups.concat([{...group,start:r,end:r+n-1}]):
    nhomSauChen_(info.groups,r,n,info.tong);
  for(const x of layouts) {
    // Hàng mẫu nằm sau vị trí chèn sẽ được dịch xuống n hàng.
    if(x.template.row>=r)x.template.row+=n;
    veCongThucMoi_(x.sh,r,n,x.template);
    dungLaiCotB_(x.sh,newGroups,newGroup?
      x.labels.concat([x.sh.getName()===KINH.goc?group.name:(x.template.label||group.name)]):x.labels,
      KINH.dongDau,info.tong+n-1);
    danhSoLai_(x.sh,info.tong+n);
    capNhatDongTong_(x.sh,info.tong+n);
  }
  return 'Đã thêm '+n+' hàng đồng bộ trên '+ban.sheets.length+' Sheet.';
}

/** [GỘP 05-12] Xóa các hàng rows (số hàng Sheet 1) trên mọi sheet, không hỏi lại. */
function xoaHangCore_(ban,info,rows){
  const deleted=new Set(rows),count=rows.length;
  if(!count)return '';
  const remaining=nhomSauXoa_(info.groups,deleted,info.tong);
  const layouts=ban.sheets.map(sh=>({sh,labels:layNhanNhom_(sh,info.groups)}));
  luuMauTuBang_(ban,info);
  const blocks=doanLienTiep_(rows);
  for(const x of layouts)boGopCotB_(x.sh,info.tong);
  for(const x of layouts) for(const b of blocks)x.sh.deleteRows(b.start,b.count);
  const afterTotal=info.tong-count;
  for(const x of layouts) {
    // Ánh xạ theo thứ tự nhóm tồn tại (không dựa vào số hàng vật lý).
    const used=new Set();
    const exactLabels=remaining.map(g=>{
      const ix=info.groups.findIndex((orig,i)=>!used.has(i)&&orig.start===g.originalStart);
      if(ix<0)throw new Error('Không thể ánh xạ tên nhóm sau khi xóa.');
      used.add(ix);return x.labels[ix];
    });
    dungLaiCotB_(x.sh,remaining,exactLabels,KINH.dongDau,afterTotal-1);
    danhSoLai_(x.sh,afterTotal);
    capNhatDongTong_(x.sh,afterTotal);
  }
  return 'Đã xóa '+count+' hàng đồng bộ trên '+ban.sheets.length+' Sheet.';
}

/** [GỘP 05-12] Các hàng dữ liệu Sheet 1 không có Rộng và không có Cao. */
function timHangThua_(goc,tong) {
  const n=tong-KINH.dongDau;
  if(n===0)return [];
  const dims=goc.getRange(KINH.dongDau,KINH.cotRong,n,2).getValues();
  const rows=[];
  // [TKLoi 06-12] Dòng phụ kiện (File Mẫu V2.4: TÊN ở cột Rộng, Cao trống) không phải hàng thừa.
  for(let i=0;i<n;i++)if(!coKichThuoc_(dims[i][0])&&!coKichThuoc_(dims[i][1])&&!laTenPhuKien_(dims[i][0]))rows.push(KINH.dongDau+i);
  return rows;
}
/** [TKLoi 06-12] Ô Rộng chứa chữ (không phải số) = tên phụ kiện theo quy ước File Mẫu V2.4. */
function laTenPhuKien_(v){
  if(typeof v!=='string')return false;
  const s=v.trim();
  return s!==''&&!Number.isFinite(Number(s.replace(',','.')));
}

/** [TKLoi] Lệnh menu (vỏ file khách: function themHang(){TKLoi.menuThemHang(boNhoCu_);}). */
function menuThemHang(layCu) {
  khoaMenu_(layCu,()=>{
    const ban=moBan_(SpreadsheetApp.getActiveSpreadsheet(),true), info=kiemTraTruoc_(ban);
    const sel=ban.goc.getActiveRange();
    const r=sel.getRow();
    if(sel.getNumRows()!==1||r<KINH.dongDau||r>info.tong)
      throw new Error('Hãy chọn đúng một hàng dữ liệu hoặc dòng TỔNG để thêm phía trước.');
    const ui=SpreadsheetApp.getUi();
    const input=ui.prompt('THÊM HÀNG','Nhập số hàng muốn thêm (1–'+KINH.maxThem+'). Hàng được chèn trước hàng '+r+'.',ui.ButtonSet.OK_CANCEL);
    if(input.getSelectedButton()!==ui.Button.OK)return;
    const raw=input.getResponseText().trim();
    if(!/^\d+$/.test(raw)||Number(raw)<1||Number(raw)>KINH.maxThem)
      throw new Error('Số hàng phải là số nguyên từ 1 đến '+KINH.maxThem+'.');
    const n=Number(raw);
    const chonNhom=(tieuDe,noiDung)=>{
      const resp=ui.prompt(tieuDe,noiDung,ui.ButtonSet.OK_CANCEL);
      if(resp.getSelectedButton()!==ui.Button.OK)return '';
      return resp.getResponseText().trim()||'?'; // ô trống → báo "Chỉ nhập 1 hoặc 2" như cũ
    };
    const xacNhan=noiDung=>ui.alert('XÁC NHẬN THÊM',noiDung,ui.ButtonSet.YES_NO)===ui.Button.YES;
    const kq=themHangCore_(ban,info,r,n,chonNhom,xacNhan);
    if(kq)ban.ss.toast(kq);
  });
}
/** [TKLoi] Lệnh menu (vỏ file khách: function xoaHang(){TKLoi.menuXoaHang(boNhoCu_);}). */
function menuXoaHang(layCu) {
  khoaMenu_(layCu,()=>{
    const ban=moBan_(SpreadsheetApp.getActiveSpreadsheet(),true),info=kiemTraTruoc_(ban),ui=SpreadsheetApp.getUi();
    const selected=ban.goc.getActiveRange();
    const start=selected.getRow(),end=start+selected.getNumRows()-1;
    if(start<KINH.dongDau||end>=info.tong)
      throw new Error('Chỉ chọn các hàng dữ liệu từ '+KINH.dongDau+' đến '+(info.tong-1)+'. Không chọn dòng tổng.');
    const rows=Array.from({length:end-start+1},(_,i)=>start+i);
    xoaDanhSach_(ban,info,rows,'XÓA HÀNG',ui);
  });
}
function coKichThuoc_(v){
  if(v===null||v==='')return false;
  const num=typeof v==='number'?v:Number(String(v).trim().replace(',','.'));
  return Number.isFinite(num)&&num>0;
}
/** [TKLoi] Lệnh menu (vỏ file khách: function xoaHangThua(){TKLoi.menuXoaHangThua(boNhoCu_);}). */
function menuXoaHangThua(layCu) {
  khoaMenu_(layCu,()=>{
    const ban=moBan_(SpreadsheetApp.getActiveSpreadsheet(),true),info=kiemTraTruoc_(ban),ui=SpreadsheetApp.getUi();
    if(info.tong-KINH.dongDau===0){ui.alert('Bảng đã không còn hàng dữ liệu để xóa.');return;}
    const toDelete=timHangThua_(ban.goc,info.tong);
    if(!toDelete.length){ui.alert('Không phát hiện hàng thừa.');return;}
    const bo=new Set(toDelete);
    const erased=info.groups.filter(g=>Array.from({length:g.end-g.start+1},(_,i)=>g.start+i).every(r=>bo.has(r))).map(g=>g.name);
    const msg='Phát hiện '+toDelete.length+' hàng thừa trên Sheet 1.\nSẽ xóa cùng các hàng này ở '+ban.sheets.length+' Sheet.'+
      (erased.length?'\n\nCác tầng bị xóa sạch (kèm tên): '+erased.join(', '):'')+'\n\nAnh có đồng ý?';
    xoaDanhSach_(ban,info,toDelete,'XÓA HÀNG THỪA',ui,msg);
  });
}
function doanLienTiep_(numbers){
  if(!numbers.length)return [];
  const a=numbers.slice().sort((x,y)=>x-y), blocks=[];
  let start=a[0],end=start;
  for(let i=1;i<a.length;i++) {
    if(a[i]===end+1){end=a[i];continue;}
    blocks.push({start,count:end-start+1});start=end=a[i];
  }
  blocks.push({start,count:end-start+1});
  return blocks.reverse(); // xóa từ dưới lên để không lệch số hàng.
}
function xoaDanhSach_(ban,info,rows,title,ui,customMessage){
  if(!rows.length)return;
  const firstMessage=customMessage||('Xóa '+rows.length+' hàng đã chọn trên '+ban.sheets.length+' Sheet?');
  if(ui.alert(title,firstMessage,ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
  ban.ss.toast(xoaHangCore_(ban,info,rows));
}

// ===== [TKLoi] HÀM CÔNG KHAI (gọi qua TKLoi.<tên>) – bọc đúng hàm nội bộ, không đổi cách làm =====
// Vỏ file khách dùng các hàm này cho NangCapCongThuc.gs / VatTu.gs; Web App dùng với file mở bằng openById.
function kiemTraBang(ban) { return kiemTraBang_(ban); }
function timDongTong(sh) { return timDongTong_(sh); }
function nhomGoc(goc, tong) { return nhomGoc_(goc, tong); }
function loaiTai(groups, r, tong) { return loaiTai_(groups, r, tong); }
function luuMauTuBang(ban, info) { return luuMauTuBang_(ban, info); }
function nhoDongTong(sh, tong) { return nhoDongTong_(sh, tong); }
function capNhatDongTong(sh, tong) { return capNhatDongTong_(sh, tong); }
/** chonNhom(tieuDe, noiDung) → '1' | '2' | '' (hủy); xacNhan(noiDung) → true để làm. */
function themHangCore(ban, info, r, n, chonNhom, xacNhan) { return themHangCore_(ban, info, r, n, chonNhom, xacNhan); }
function xoaHangCore(ban, info, rows) { return xoaHangCore_(ban, info, rows); }
function timHangThua(goc, tong) { return timHangThua_(goc, tong); }
