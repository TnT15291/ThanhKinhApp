/**
 * THÀNH KÍNH | V2.3 | 2QuanLyKhachHangMoRong.gs
 * BẢN VÁ KIỂM TOÁN — chốt chạy thử trên bản sao.
 * TỆP MỞ RỘNG ĐẦY ĐỦ — dùng cùng Code.gs V2.3 đã tích hợp điểm nối trên nền V2.1.
 * Hai tệp cùng dự án Apps Script của Bảng Tổng Hợp; không dán vào M2.
 * Hàm hậu tố Core_ chạy bên trong run_ của Code.gs; không gọi run_ lồng nhau.
 * Không sửa hàng 1 của Tổng Hợp, không đổi khóa V2.1, không di chuyển file Drive.
 * V2.3.1 TỐI ƯU HIỆU NĂNG (tìm "[TỐI ƯU]"): đồng bộ theo lịch bỏ qua file chưa sửa,
 * không ghi lại khối/cấu hình không đổi, không định dạng lại khi bảng không đổi,
 * gom lệnh đọc Note/Link, công thức tổng tiền INDEX thay INDIRECT.
 * V2.3.2 (tìm "[V2.3.2]"): tổng giá trị đơn hàng ≤ 0 coi là "chưa xác định"
 * (báo giá chưa có dòng hàng), tránh Còn nợ âm và tổng nợ hàng 1 bị sai.
 */
const TH23 = Object.freeze({
  history: 'Lịch sử khách hàng đã xóa',
  finance: 'Tài chính',
  master: 'TH_V23_MASTER_ID',
  auto: 'TH_V23_AUTO_ENABLED',
  clock: 'TH_V23_CLOCK_UID',
  paid: 'TH_V23_HIDE_PAID',
  last: 'TH_V23_LAST_SUCCESS',
  pending: 'TH_V23_ARCHIVE_PENDING',
  cursor: 'TH_V23_SYNC_CURSOR',
  cycleErrors: 'TH_V23_SYNC_ERRORS',
  cycleSig: 'TH_V23_SYNC_SIGNATURE',
  scanCursor: 'TH_V23_SCAN_CURSOR',
  seen: 'TH_V23_SEEN_', // + File ID: "thời điểm sửa file|chữ ký cấu trúc" của lần đọc thành công gần nhất
  totalMark: '[TH_V23_TOTAL]',
  paidMark: 'TH_V23_PAID_HIDE',
  filterMark: 'TH_V23_PAID_FILTER',
  clockHandler: 'th23DongBoTheoLich',
  limitMs: 210000,
  limitLichMs: 60000, // [WEB V2] lượt đồng bộ theo lịch giữ khóa Bảng TH tối đa ~1 phút; phần còn lại kỳ sau (5 phút) làm tiếp
  commands: Object.freeze([
    'Quét khách hàng mới','Đồng bộ toàn bộ dữ liệu','Thêm cột bước đồng bộ',
    'Bớt cột bước đồng bộ','Thu gọn tất cả nhóm khách','Mở rộng tất cả nhóm khách',
    'Nâng cấp & Quét khách hàng cũ','Loại bỏ & Lưu lịch sử khách hàng đã xóa',
    'Đồng bộ Dropdown quy trình','Bật đồng bộ tự động 5 phút','Tắt đồng bộ tự động',
    'Ẩn khách đã tất toán','Hiện khách đã tất toán','Chuẩn hóa tài chính File Mẫu và khách'
  ]),
  phone: Object.freeze({auto:'E6',last:'E7',status:'E8',confirm:'E9',list:'E10',token:'E11'})
});

// 1. Hạ tầng chung và hợp đồng kết nối V2.1.
function th23SetProp_(key, value) {
  const s = String(value);
  if (Utilities.newBlob(s).getBytes().length > 9000) throw Error('Bộ nhớ vượt 9KB: '+key);
  props_().setProperty(key,s);
}
function th23Json_(key, value) { th23SetProp_(key,JSON.stringify(value)); }
function th23Pending_() {
  const x=readJson_(TH23.pending,null);
  if (x!==null && (!x || typeof x.id!=='string' || typeof x.token!=='string' || !Number.isInteger(x.historyRow))) throw Error('Nhật ký loại khách lỗi; cần kiểm tra, không tự xóa.');
  return x;
}
function th23NoPending_() { if(th23Pending_()) throw Error('Có giao dịch loại khách chưa hoàn tất. Chạy lại lệnh 8 để phục hồi trước.'); }
function th23AssertRegistry_(ids,map) {
  for(const x of [JSON.stringify([...new Set(ids)]),JSON.stringify(map)]) {
    if(Utilities.newBlob(x).getBytes().length>9000) throw Error('Danh sách khách/RowMap vượt 9KB; chưa ghi thêm khách.');
  }
}
function th23EnsureCols_(sh,end) { if(sh.getMaxColumns()<end) sh.insertColumnsAfter(sh.getMaxColumns(),end-sh.getMaxColumns()); }
function th23CheckRange_(rg,label) { if(!rg.canEdit()) throw Error('Không có quyền sửa '+label+' '+rg.getA1Notation()); }
function th23SafeValue_(v) { return literal_(v); }
function th23Blank_(v) { return v==='' || v===null || v===undefined; }
function th23Norm_(v) { return norm_(v); }
function th23Report_(ss,msg) { const sh=ss.getSheetByName(CFG.shDienThoai); if(sh&&sh.getRange('D6').getNote()==='[TH_V23_PHONE]') sh.getRange(TH23.phone.status).setValue(literal_(String(msg).slice(0,40000))); console.log(msg); }
function th23InvalidateCycle_() {
  [TH23.cursor,TH23.cycleErrors,TH23.cycleSig].forEach(k=>props_().deleteProperty(k));
}
function th23Template_(ss,main) {
  const id=props_().getProperty(CFG.keyTemplateId);
  if(!id || id===ss.getId() || layRegIds_().includes(id)) throw Error('File Mẫu chưa cấu hình hoặc trùng file khách/tổng.');
  if(DriveApp.getFileById(id).isTrashed()===true) throw Error('File Mẫu nằm trong thùng rác.');
  const f=SpreadsheetApp.openById(id), sh=sheet_(f,CFG.shGocKhach), l=layoutKhach_(sh);
  checkCompatible_(main,l,f.getName());
  th23FinanceCols_(sh,l);
  return {f,sh,l};
}
function th23FinanceCols_(sh,l) {
  const cols=[l.endCol+1,l.endCol+2,l.endCol+3];
  if(sh.getMaxColumns()<cols[2]) throw Error('Thiếu ba cột tài chính sau mốc kết thúc.');
  const h=sh.getRange(3,cols[0],1,3).getDisplayValues()[0].map(th23Norm_);
  const valid=[['tong gia tri don hang','tong gia tri'],['tong da thanh toan','tong thanh toan'],['tong con no','con no']];
  if(h.some((x,i)=>!valid[i].includes(x))) throw Error('Tiêu đề ba cột tài chính sau mốc không đúng mẫu.');
  return {total:cols[0],paid:cols[1],debt:cols[2]};
}
function th23FindHeader_(l,label) {
  const hits=l.desc.map((v,i)=>th23Norm_(v)===th23Norm_(label)?i:-1).filter(i=>i>=0);
  if(hits.length!==1) return -1;
  return CFG.gocColBuoc1+hits[0];
}
// Apps Script có thể yêu cầu dấu phân cách đối số theo locale spreadsheet.
// Chỉ chuyển dấu bên ngoài chuỗi, tên sheet có nháy và mảng literal.
// [TỐI ƯU] Ghi nhớ dấu phân cách theo file trong một lần chạy: tránh gọi getSpreadsheetLocale() cho từng ô công thức.
const TH23_SEP_CACHE={};
function th23Separator_(ss) {
  const id=ss.getId();if(TH23_SEP_CACHE[id])return TH23_SEP_CACHE[id];
  const loc=String(ss.getSpreadsheetLocale()||'en_US').replace(/_/g,'-');
  let sep;
  try{sep=new Intl.NumberFormat(loc).formatToParts(1.1).find(x=>x.type==='decimal').value===','?';':',';}
  catch(e){sep=/^(vi|de|fr|it|es|pt|ru|pl|nl|id|tr|da|fi|sv|no|cs|sk|hu|ro|bg|uk|el)(-|$)/i.test(loc)?';':',';}
  return TH23_SEP_CACHE[id]=sep;
}
function th23ConvertFormula_(formula,from,to) {
  if(from===to)return formula;
  let out='',quote='',arrayDepth=0;
  for(let i=0;i<formula.length;i++){
    const ch=formula[i];
    if(quote){out+=ch;if(ch===quote){if(formula[i+1]===quote)out+=formula[++i];else quote='';}continue;}
    if(ch==='"'||ch==="'"){quote=ch;out+=ch;continue;}
    if(ch==='{')arrayDepth++;else if(ch==='}')arrayDepth--;
    if(arrayDepth&&ch===from)throw Error('Công thức mảng literal khác locale cần kiểm tra riêng.');
    // Không nhầm dấu thập phân của locale nguồn với dấu phân cách đối số.
    if(from===';'&&to===','&&ch===','&&/\d/.test(formula[i-1]||'')&&/\d/.test(formula[i+1]||'')){out+='.';continue;}
    if(from===','&&to===';'&&ch==='.'&&/\d/.test(formula[i-1]||'')&&/\d/.test(formula[i+1]||'')){out+=',';continue;}
    out+=ch===from?to:ch;
  }return out;
}
function th23LocalFormula_(sh,formula) {return th23ConvertFormula_(formula,',',th23Separator_(sh.getParent()));}
function th23TransferFormula_(source,target,formula) {return th23ConvertFormula_(formula,th23Separator_(source.getParent()),th23Separator_(target.getParent()));}
function th23QuoteName_() { return "'"+CFG.shBaoGia.replace(/'/g,"''")+"'"; }
function th23SourceName_() { return "'"+CFG.shGocKhach.replace(/'/g,"''")+"'"; }
function th23Name_(sh,fileName) {
  const vals=sh.getRange('C5:C6').getDisplayValues().flat().filter(v=>!laLoiSheet_(v)).map(chuanHoaChuoi1Dong_).filter(Boolean);
  return vals.length?vals.join(' - '):chuanHoaChuoi1Dong_(fileName);
}
function th23MoneyOrBlank_(v) {
  if(th23Blank_(v)||laLoiSheet_(v)) return '';
  try { return parseSoTien_(v); } catch(e) { return ''; }
}
function th23IsTotalLabel_(v) { return /^tong\s*=?$/.test(th23Norm_(v)); }
function th23FindTotalRow_(sh) {
  const last=sh.getLastRow(); if(last<13) return 0;
  const a=sh.getRange(13,1,last-12,1).getDisplayValues();
  let row=0,count=0;
  for(let i=a.length-1;i>=0;i--) if(th23IsTotalLabel_(a[i][0])) { if(!row) row=i+13; count++; }
  if(count!==1) return 0;
  return row;
}
function th23OldTotalFormula_(prefix) {
  // [TỐI ƯU] Thay INDIRECT("A13:A") bằng INDEX(A:A,13):INDEX(A:A,ROWS(A:A)).
  // Vẫn giữ điểm đầu hàng 13 khi M2 chèn/xóa hàng tại hàng 13 (tham chiếu cả cột không dịch),
  // nhưng Sheets biết rõ vùng phụ thuộc nên không phải tính lại sau mọi thao tác như INDIRECT.
  // Regex chấp nhận TỔNG, TỔNG = và khoảng trắng; không nhận tổng phụ.
  const p=prefix||'', col=x=>'INDEX('+p+x+':'+x+',13):INDEX('+p+x+':'+x+',ROWS('+p+x+':'+x+'))';
  const a=col('A'), i=col('I');
  const re='(?i)^\\s*t[ổo]ng\\s*=?\\s*$';
  const match='ARRAYFORMULA(REGEXMATCH(TO_TEXT('+a+'),"'+re+'"))';
  const result='INDEX(FILTER('+i+','+match+',ARRAYFORMULA(LEN(TO_TEXT('+i+'))>0)),1)';
  return '=IFERROR(IF(SUM(ARRAYFORMULA(N('+match+')))=1,IF(ISNUMBER('+result+'),'+result+',VALUE('+result+')),""),"")';
}
function th23NewQuote_(sh) {
  const c=sh.getRange('I9');
  if(c.isPartOfMerge()) return false;
  const label=th23Norm_(sh.getRange('G9').getDisplayValue());
  return /^tong tien\s*=?$/.test(label);
}
function th23FindTotalCell_(sh) {
  if(th23NewQuote_(sh)) return sh.getRange('I9');
  const w=Math.min(sh.getMaxColumns(),Math.max(11,sh.getLastColumn()));
  const notes=sh.getRange(1,1,10,w).getNotes(),hits=[];
  notes.forEach((row,r)=>row.forEach((v,c)=>{
    if(String(v||'').split(/\r?\n/).some(line=>line.trim()===TH23.totalMark))hits.push([r+1,c+1]);
  }));
  if(hits.length>1)throw Error('Có nhiều ô tổng tiền trung gian; không tự chọn.');
  if(!hits.length)return null;
  const cell=sh.getRange(hits[0][0],hits[0][1]),a=cell.getA1Notation();
  // Dấu sở hữu + ô không gộp + có công thức. Không so sánh chuỗi công thức:
  // Google Sheets có thể chuẩn hóa tên hàm, khoảng trắng, dấu ; / , theo locale.
  if(cell.isPartOfMerge())throw Error('Ô tổng tiền trung gian thuộc vùng gộp: '+a);
  if(!/^\s*=/.test(String(cell.getFormula()||'')))throw Error('Ô có dấu tổng tiền trung gian không còn công thức: '+a);
  const v=cell.getValue();
  if(laLoiSheet_(v)||(!th23Blank_(v)&&(typeof v!=='number'||!Number.isFinite(v)))){
    throw Error('Kết quả công thức tổng tiền trung gian không hợp lệ: '+a);
  }
  // Kiểm tra kết quả, không kiểm tra cách viết công thức. Cho phép rỗng khi
  // chưa xác định được tổng chính; không dùng số cũ nếu hàng TỔNG thay đổi.
  const row=th23FindTotalRow_(sh),raw=row?th23MoneyOrBlank_(sh.getRange(row,9).getValue()):'';
  if(raw===''? !th23Blank_(v):v!==raw){
    throw Error('Kết quả ô tổng tiền trung gian chưa khớp hàng TỔNG: '+a);
  }
  return cell;
}
function th23ReserveTotalCell_(sh) {
  const found=th23FindTotalCell_(sh); if(found) return found;
  // Chỉ chọn ngoài bảng in A:I, trên hàng 1–10; không thay đổi chiều cao/rộng.
  // Không thêm cột mới nếu không có ô an toàn trong lưới hiện có.
  const end=Math.min(sh.getMaxColumns(),11);
  for(const r of [9,10,8,7,6,5,4,3,2,1]) for(let c=10;c<=end;c++) {
    const x=sh.getRange(r,c);
    if(x.isPartOfMerge() || !x.canEdit() || x.getFormula() || !th23Blank_(x.getValue()) || x.getNote() || x.getDataValidation()) continue;
    x.setNote(TH23.totalMark);
    try { x.setFormula(th23LocalFormula_(sh,th23OldTotalFormula_())).setNumberFormat('#,##0'); }
    catch(e) { x.clearContent(); x.clearNote(); throw e; }
    return x;
  }
  return null;
}
// [V2.3.2] Tổng giá trị đơn hàng ≤ 0 nghĩa là báo giá chưa có dòng hàng (SUM rỗng = 0):
// coi là "chưa xác định" để Còn nợ không âm và tổng nợ hàng 1 không bị trừ tiền cọc.
function th23PositiveTotal_(v) { return typeof v==='number'&&Number.isFinite(v)&&v>0?v:''; }
function th23ReadTotal_(quote) {
  if(th23NewQuote_(quote)) return th23PositiveTotal_(th23MoneyOrBlank_(quote.getRange('I9').getValue()));
  const row=th23FindTotalRow_(quote);
  if(!row) return '';
  const raw=th23MoneyOrBlank_(quote.getRange(row,9).getValue());
  if(raw==='') return '';
  // Ô trung gian là nguồn chuẩn nếu hợp lệ; đối chiếu hàng TỔNG để tránh dùng giá trị cũ.
  try { const cell=th23FindTotalCell_(quote); if(cell){const cached=th23MoneyOrBlank_(cell.getValue());if(cached===raw)return th23PositiveTotal_(cached);console.warn('Ô trung gian chưa khớp hàng TỔNG: '+quote.getParent().getName());} } catch(e){console.warn(msg_(e));}
  return th23PositiveTotal_(raw);
}
function th23ReadCustomer_(id,main,opened,driveVerified,fileIssues) {
  if((fileIssues||issues_())[id]) throw Error('File đang có dấu lỗi cấu trúc.');
  if(!driveVerified && DriveApp.getFileById(id).isTrashed()===true) throw Error('File đang ở thùng rác.');
  const ss=opened||SpreadsheetApp.openById(id), sh=sheet_(ss,CFG.shGocKhach);
  checkCompatible_(main,layoutKhach_(sh),ss.getName());
  const rows=sh.getRange(5,CFG.gocColBuoc1,5,main.n).getValues();
  rows.forEach((r,i)=>r.forEach((v,j)=>{if(laLoiSheet_(v)) throw Error('Lỗi dữ liệu bước '+(j+1)+' hàng '+(i+5)+': '+v); }));
  const textMoney=rows[1].some(v=>!th23Blank_(v)&&typeof v!=='number');
  rows[1]=rows[1].map(v=>th23Blank_(v)?'':parseSoTien_(v));
  const quote=ss.getSheetByName(CFG.shBaoGia), total=quote?th23ReadTotal_(quote):'';
  return {fileId:id,fileName:ss.getName(),tenKhach:th23Name_(sh,ss.getName()),linkGoc:ss.getUrl(),tongGiaTriDonHang:total,rows5:rows,textMoney};
}
function th23FinanceFormulas_(row,l) {
  const m=row+1, first=colToA1_(CFG.colBuoc1), last=colToA1_(CFG.colBuoc1+l.n-1), a=colToA1_(l.colGiaTri)+m, b=colToA1_(l.colDaTT)+m;
  return {paid:'=SUM('+first+m+':'+last+m+')',debt:'=IF(ISNUMBER('+a+'),'+a+'-'+b+',"Chưa xác định")'};
}
function th23WriteFinance_(sh,row,l,total) {
  const m=row+1, f=th23FinanceFormulas_(row,l);
  if(total!==undefined) sh.getRange(m,l.colGiaTri).setValue(th23MoneyOrBlank_(total));
  sh.getRange(m,l.colDaTT).setFormula(f.paid);
  sh.getRange(m,l.colConNo).setFormula(th23LocalFormula_(sh,f.debt));
}
// [TỐI ƯU] So sánh giá trị đọc lại từ Sheets. Mọi khác biệt (kể cả khác kiểu do Sheets tự
// chuyển chuỗi thành số/ngày) chỉ dẫn tới việc ghi lại như bản cũ — không bao giờ bỏ sót thay đổi.
function th23SameValue_(a,b) {
  const isDate=x=>Object.prototype.toString.call(x)==='[object Date]';
  if(isDate(a)||isDate(b))return isDate(a)&&isDate(b)&&a.getTime()===b.getTime();
  return a===b||(th23Blank_(a)&&th23Blank_(b));
}
function th23SameFormula_(sh,cur,formula) {return !!cur&&(cur===formula||cur===th23LocalFormula_(sh,formula));}
// Chỉ đọc. Trả true khi khối khách trên Bảng Tổng Hợp đã đúng hệt dữ liệu nguồn:
// cùng Note ID, Link gốc ở hàng đầu, 4 hàng Link còn lại trống, cùng dữ liệu bước và cùng công thức tài chính.
// Bất kỳ nghi vấn nào → false để đi đường ghi đầy đủ có kiểm tra an toàn như cũ.
function th23BlockUnchanged_(sh,row,kh,l) {
  if(sh.getMaxRows()<row+4)return false;
  if(sh.getRange(row,CFG.colKhach,5,1).getNotes().some(a=>idTuNote_(a[0])!==kh.fileId))return false;
  const link=sh.getRange(row,l.linkCol,5,1),lv=link.getValues(),lf=link.getFormulas();
  if(th23Blank_(lv[0][0])&&!lf[0][0])return false;
  for(let i=1;i<5;i++)if(!th23Blank_(lv[i][0])||lf[i][0])return false;
  const cur=sh.getRange(row,CFG.colKhach,5,l.n+2).getValues();
  for(let i=0;i<5;i++){
    const want=[kh.tenKhach,CFG.thongSo[i],...kh.rows5[i]];
    for(let j=0;j<want.length;j++)if(!th23SameValue_(cur[i][j],want[j]))return false;
  }
  const m=row+1,c0=Math.min(l.colGiaTri,l.colDaTT,l.colConNo),c1=Math.max(l.colGiaTri,l.colDaTT,l.colConNo);
  const fr=sh.getRange(m,c0,1,c1-c0+1),fv=fr.getValues()[0],ff=fr.getFormulas()[0],f=th23FinanceFormulas_(row,l);
  if(ff[l.colGiaTri-c0]||!th23SameValue_(fv[l.colGiaTri-c0],th23MoneyOrBlank_(kh.tongGiaTriDonHang)))return false;
  return th23SameFormula_(sh,ff[l.colDaTT-c0],f.paid)&&th23SameFormula_(sh,ff[l.colConNo-c0],f.debt);
}
function th23WriteBlock_(sh,row,kh,l,isNew) {
  if(isNew) ensureRows_(sh,row+4);
  // [WEB] Note trống (mất do sửa tay) không chặn: khối đã được indexBlocks_ xác minh bằng Note còn lại + Link gốc,
  // và được ghi bù ở cuối hàm. Chỉ chặn khi Note trỏ sang File ID khác.
  else if(sh.getRange(row,CFG.colKhach,5,1).getNotes().flat().some(n=>{const x=idTuNote_(n);return !!x&&x!==kh.fileId;})) throw Error('Note ID thay đổi; không ghi đè.');
  // [TỐI ƯU] Đọc 5 ô Link gốc một lần thay vì đọc riêng ô đầu và 4 ô còn lại; RichText chỉ đọc khi cần.
  const linkRg=sh.getRange(row,l.linkCol,5,1),lv=linkRg.getValues(),lf=linkRg.getFormulas(),duplicates=[];
  if(lv[0][0]===''&&!lf[0][0])linkRg.getCell(1,1).setValue(kh.linkGoc);
  let er=null;
  for(let i=1;i<5;i++)if(!th23Blank_(lv[i][0])||lf[i][0]) {
    er=er||linkRg.getRichTextValues();
    const other=idTuLink_(lv[i][0])||idTuLink_(lf[i][0])||idTuLink_(er[i][0]&&er[i][0].getLinkUrl());
    if(other===kh.fileId)duplicates.push(i+1);
    else throw Error('Có dữ liệu riêng ở cột Link gốc hàng '+(row+i)+'; không ghi đè.');
  }
  duplicates.forEach(i=>linkRg.getCell(i,1).clearContent());
  const matrix=CFG.thongSo.map((s,i)=>[literal_(kh.tenKhach),s,...kh.rows5[i].map(literal_)]);
  sh.getRange(row,CFG.colKhach,5,l.n+2).setValues(matrix);
  th23WriteFinance_(sh,row,l,kh.tongGiaTriDonHang);
  // [WEB] Khối cũ thiếu Note cũng được ghi bù (trước đây chỉ ghi khi tạo khối mới).
  const cells=sh.getRange(row,CFG.colKhach,5,1),notes=cells.getNotes();
  if(isNew||notes.some(a=>idTuNote_(a[0])!==kh.fileId))cells.setNotes(notes.map(a=>[noteVoiId_(a[0],kh.fileId)]));
  if(isNew)taoNhomNeuThieu_(sh,row);
}
function th23FillId_(ss,sh) {
  const c=sh.getRange('N12'), old=c.getValue();
  if(old===ss.getId()) return;
  if(c.isPartOfMerge() && c.getMergedRanges()[0].getA1Notation().split(':')[0]!=='N12') throw Error('N12 không phải ô đầu vùng gộp.');
  if(c.getFormula() || (!th23Blank_(old) && !/^\(?tự động nhận diện khi quét\)?$/i.test(String(old).trim()))) throw Error('N12 có dữ liệu/ID khác; không ghi đè.');
  th23CheckRange_(c,'File ID'); c.setValue(ss.getId());
}

// 2. Sao chép quy trình, quy tắc xác thực, sheet tài chính.
function th23Validation_(rule,target,oldValue) {
  if(!rule) return null;
  const types=SpreadsheetApp.DataValidationCriteria, type=rule.getCriteriaType(), args=rule.getCriteriaValues();
  let choices;
  if(type===types.VALUE_IN_LIST) choices=args[0].map(String);
  else if(type===types.VALUE_IN_RANGE) choices=args[0].getDisplayValues().flat().map(String).filter(v=>v!=='');
  else throw Error('Dropdown không phải danh sách tại '+target.getA1Notation());
  choices=[...new Set(choices)]; if(!choices.length) throw Error('Dropdown nguồn rỗng.');
  const b=SpreadsheetApp.newDataValidation().requireValueInList(choices,args[1]!==false);
  // Giữ giá trị cũ ngoài danh sách mà không thêm tên đó vào danh sách chuẩn.
  const outside=!th23Blank_(oldValue)&&!choices.includes(String(oldValue));
  b.setAllowInvalid(outside||rule.getAllowInvalid());
  const help=rule.getHelpText(); if(help) b.setHelpText(help);
  return b.build();
}
function th23DropdownPlan_(tpl,sh,n) {
  const source=tpl.getRange(7,CFG.gocColBuoc1,2,n).getDataValidations();
  const target=sh.getRange(7,CFG.gocColBuoc1,2,n), vals=target.getValues();
  th23CheckRange_(target,'Dropdown');
  return source.map((r,i)=>r.map((rule,j)=>{if(!rule) throw Error('File Mẫu thiếu Dropdown hàng '+(7+i)+' bước '+(j+1));return th23Validation_(rule,target.getCell(i+1,j+1),vals[i][j]);}));
}
function th23CheckTemplateDropdown_(tpl,n) { th23DropdownPlan_(tpl,tpl,n); }
function th23SyncDropdownCore_(ss) {
  th23NoPending_();
  const main=layoutTongHop_(sheet_(ss,CFG.shTongHop)), t=th23Template_(ss,main), ids=layRegIds_(), errors=[];let ok=0;
  th23CheckTemplateDropdown_(t.sh,main.n);
  for(const id of ids) try {
    if(issues_()[id]) throw Error('Có dấu lỗi cấu trúc.');
    if(DriveApp.getFileById(id).isTrashed()===true) throw Error('File ở thùng rác.');
    const f=SpreadsheetApp.openById(id), sh=sheet_(f,CFG.shGocKhach);checkCompatible_(main,layoutKhach_(sh),f.getName());
    const target=sh.getRange(7,CFG.gocColBuoc1,2,main.n);
    target.setDataValidations(th23DropdownPlan_(t.sh,sh,main.n));ok++;
  } catch(e) {errors.push(id+': '+msg_(e));}
  return 'Dropdown: '+ok+'/'+ids.length+' file. Giá trị đã chọn giữ nguyên. Màu chip tùy API.'+(errors.length?' | Lỗi: '+errors.join('; '):'');
}
function th23LenhDongBoDropdown() { const ss=active_();return run_(ss,()=>th23SyncDropdownCore_(ss)); }
function th23RangeInside_(r,outer) {return r.getRow()>=outer.getRow()&&r.getLastRow()<=outer.getLastRow()&&r.getColumn()>=outer.getColumn()&&r.getLastColumn()<=outer.getLastColumn();}
function th23RangeOverlap_(a,b) {return a.getRow()<=b.getLastRow()&&b.getRow()<=a.getLastRow()&&a.getColumn()<=b.getLastColumn()&&b.getColumn()<=a.getLastColumn();}
function th23PartialPlan_(src,dst,l) {
  const width=l.endCol+3-11, srcRg=src.getRange(1,12,12,width), dstRg=dst.getRange(1,12,12,width);
  th23CheckRange_(dstRg,'Vùng quy trình');
  const sv=srcRg.getValues(), sf=srcRg.getFormulas(), sn=srcRg.getNotes(), tv=dstRg.getValues(), tf=dstRg.getFormulas(), tn=dstRg.getNotes();
  const srcMerges=srcRg.getMergedRanges(), dstMerges=dstRg.getMergedRanges();
  if(srcMerges.some(m=>!th23RangeInside_(m,srcRg))||dstMerges.some(m=>!th23RangeInside_(m,dstRg))) throw Error('Ô gộp vượt phạm vi L1 đến tài chính hàng 12.');
  const mergeNames=new Set(srcMerges.map(m=>m.getA1Notation()));
  if(dstMerges.some(m=>!mergeNames.has(m.getA1Notation()))) throw Error('Ô gộp khách không khớp mẫu, chưa nâng cấp.');
  const markers=dst.getRange(3,CFG.gocColBuoc1,1,dst.getMaxColumns()-CFG.gocColBuoc1+1).getDisplayValues()[0];
  if(markers.some((v,i)=>v===CFG.mocHetQuyTrinh && i!==l.n)) throw Error('Mốc kết thúc khách lệch số bước; cần xử lý riêng.');
  // Dữ liệu từng bước chỉ được giữ nếu tiêu đề/mô tả khớp vị trí mẫu.
  for(let j=0;j<l.n;j++) {
    const k=j+2, h=tv[2][k], desc=tv[3][k];
    if(!th23Blank_(h)&&stepNumber_(h)!==j+1) throw Error('Bước '+(j+1)+' lệch vị trí.');
    if(!th23Blank_(desc)&&th23Norm_(desc)!==th23Norm_(l.desc[j])) throw Error('Mô tả bước '+(j+1)+' khác mẫu.');
    if([4,5,6,7,8].some(r=>!th23Blank_(tv[r][k])||tf[r][k]) && (stepNumber_(h)!==j+1 || th23Norm_(desc)!==th23Norm_(l.desc[j]))) throw Error('Bước '+(j+1)+' có dữ liệu nhưng thiếu nhận diện chắc chắn.');
  }
  const preserve=[];
  for(let r=0;r<12;r++) for(let c=0;c<width;c++) {
    const occupied=!th23Blank_(tv[r][c])||!!tf[r][c]||!!tn[r][c];
    if(!occupied) continue;
    const row=r+1,col=c+12, isInput=row>=5&&row<=9&&col>=14&&col<l.endCol;
    const isSpecial=col===14&&(row===11||row===12);
    const same=tf[r][c]?tf[r][c]===sf[r][c]:!sf[r][c]&&th23Norm_(tv[r][c])===th23Norm_(sv[r][c]);
    const isManaged=(row===6&&col>l.endCol)||(row===10&&col===14)||(col===12&&row>=5&&row<=9);
    if(isInput||isSpecial||same||(isManaged&&!!tf[r][c])||(row===10&&col===14&&['khong','su co'].includes(th23Norm_(tv[r][c])))) preserve.push({r,c,value:tv[r][c],formula:tf[r][c],note:tn[r][c]});
    else throw Error('Có dữ liệu khác mẫu tại '+colToA1_(col)+row+'; không ghi đè.');
  }
  return {srcRg,dstRg,sv,sf,sn,tv,tf,tn,srcMerges,dstMerges,preserve,width};
}
function th23CopyConditional_(src,dst,srcRange,dstRange) {
  const existing=dst.getConditionalFormatRules(), additions=[];
  // Không sửa/xóa rule người dùng; chỉ sao chép rule hoàn toàn thuộc vùng quy trình.
  for(const rule of src.getConditionalFormatRules()) {
    const ranges=rule.getRanges(); if(!ranges.length||!ranges.every(r=>th23RangeInside_(r,srcRange))) continue;
    const targets=ranges.map(r=>dst.getRange(r.getRow(),r.getColumn(),r.getNumRows(),r.getNumColumns()));
    const occupied=existing.some(x=>x.getRanges().some(a=>targets.some(b=>th23RangeOverlap_(a,b))));
    if(!occupied) additions.push(rule.copy().setRanges(targets).build());
  }
  if(additions.length) dst.setConditionalFormatRules(existing.concat(additions));
}
function th23CopyWorkflow_(tpl,ss,sh,l) {
  const end=l.endCol+3;th23EnsureCols_(sh,end);
  const p=th23PartialPlan_(tpl,sh,l);
  const oldNames=new Set(p.dstMerges.map(m=>m.getA1Notation()));
  // Sheet.copyTo là cầu nối định dạng giữa hai spreadsheet. Không copy Range trực tiếp khác file.
  let temp;
  // Dọn đúng sheet tạm thuộc V2.3 nếu một lần nâng cấp trước bị ngắt giữa chừng.
  const tempMark='[TH_V23_TEMP:'+ss.getId()+']';
  ss.getSheets().filter(x=>/^__TH23_TMP_/.test(x.getName())&&x.getRange('A1').getNote()===tempMark).forEach(x=>ss.deleteSheet(x));
  try {
    temp=tpl.copyTo(ss); temp.setName('__TH23_TMP_'+Utilities.getUuid().slice(0,12));temp.getRange('A1').setNote(tempMark);
    // Bỏ ô gộp chỉ trên sheet tạm để sao chép định dạng từng ô an toàn.
    temp.getRange(1,12,12,p.width).breakApart();
    // Không bỏ ô gộp đang có trên khách: format chỉ từng ô chưa gộp hoặc ô đầu vùng gộp.
    const dstMerged=p.dstMerges;
    if(!dstMerged.length) temp.getRange(1,12,12,p.width).copyTo(p.dstRg,SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);
    else for(let r=1;r<=12;r++) {
      for(let c=12;c<=end;){
        if(sh.getRange(r,c).isPartOfMerge()){c++;continue;}
        let j=c+1;while(j<=end&&!sh.getRange(r,j).isPartOfMerge())j++;
        temp.getRange(r,c,1,j-c).copyTo(sh.getRange(r,c,1,j-c),SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);c=j;
      }
    }
    const preserve=new Map(p.preserve.map(x=>[x.r+':'+x.c,x]));
    const mergedNonAnchor=new Set();
    p.srcMerges.forEach(m=>{for(let r=m.getRow();r<=m.getLastRow();r++)for(let c=m.getColumn();c<=m.getLastColumn();c++)if(r!==m.getRow()||c!==m.getColumn())mergedNonAnchor.add((r-1)+':'+(c-12));});
    function desired(r,c){
      const key=r+':'+c,input=r>=4&&r<=8&&c>=2&&c<l.n+2;
      if(mergedNonAnchor.has(key)||input)return '';
      if(r===11&&c===2)return '(Tự động nhận diện khi quét)';
      if(r===10&&c===2&&/^https?:/i.test(String(p.sv[r][c])))return '(Dán link thư mục Drive 5TB của khách)';
      return p.sf[r][c]?th23TransferFormula_(tpl,sh,p.sf[r][c]):literal_(p.sv[r][c]);
    }
    if(!preserve.size&&!dstMerged.length){
      p.dstRg.setValues(Array.from({length:12},(_,r)=>Array.from({length:p.width},(_,c)=>desired(r,c))));
      p.dstRg.setNotes(p.sn.map((row,r)=>row.map((v,c)=>(r>=4&&r<=8&&c>=2&&c<l.n+2)||(r===11&&c===2)?'':v)));
    }else for(let r=0;r<12;r++)for(let c=0;c<p.width;c++){
      const key=r+':'+c;if(preserve.has(key)||mergedNonAnchor.has(key))continue;
      const x=sh.getRange(r+1,c+12),v=desired(r,c);if(!th23Blank_(v))x.setValue(v);
      if(p.sn[r][c]&&!(r>=4&&r<=8&&c>=2&&c<l.n+2)&&!(r===11&&c===2))x.setNote(p.sn[r][c]);
    }
    for(const m of p.srcMerges) if(!oldNames.has(m.getA1Notation())) sh.getRange(m.getA1Notation()).merge();
    sh.getRange(7,CFG.gocColBuoc1,2,l.n).setDataValidations(th23DropdownPlan_(tpl,sh,l.n));
    th23CopyConditional_(tpl,sh,p.srcRg,p.dstRg);
    // Chỉ đổi độ rộng cột không có dữ liệu/công thức ở hàng 13 trở xuống.
    const bottom=sh.getLastRow();
    const lower=bottom>=13?sh.getRange(13,12,bottom-12,p.width):null;
    const v=lower?lower.getValues():[], f=lower?lower.getFormulas():[];
    for(let c=0;c<p.width;c++) if(!v.some((r,i)=>!th23Blank_(r[c])||f[i][c])) sh.setColumnWidth(12+c,tpl.getColumnWidth(12+c));
  } finally { if(temp) ss.deleteSheet(temp); }
  checkCompatible_(l,layoutKhach_(sh),ss.getName());
}
function th23SetFormulaSafe_(cell,formula) {
  formula=th23LocalFormula_(cell.getSheet(),formula);
  if(cell.getFormula()===formula)return;
  th23CheckRange_(cell,'Công thức');
  if(cell.isPartOfMerge()&&cell.getMergedRanges()[0].getA1Notation().split(':')[0]!==cell.getA1Notation()) throw Error('Ô không phải đầu vùng gộp: '+cell.getA1Notation());
  cell.setFormula(formula);
}
function th23RepairCustomerFinance_(ss,sh,l,allowReserve) {
  const fc=th23FinanceCols_(sh,l), quote=ss.getSheetByName(CFG.shBaoGia);
  for(const c of [sh.getRange(6,fc.total),sh.getRange(6,fc.paid),sh.getRange(6,fc.debt),sh.getRange('N10')]) {
    th23CheckRange_(c,'Công thức tài chính/quy trình');
    if(c.isPartOfMerge()&&c.getMergedRanges()[0].getA1Notation().split(':')[0]!==c.getA1Notation())throw Error('Ô gộp không tương thích '+c.getA1Notation());
  }
  const label=th23Norm_(sh.getRange('L10').getDisplayValue());
  if(label&&!label.includes('canh bao su co'))throw Error('L10 không phải vùng cảnh báo sự cố; không ghi đè N10.');
  let cell=null,reserveWarning='';
  if(quote)try{cell=allowReserve?th23ReserveTotalCell_(quote):th23FindTotalCell_(quote);}catch(e){reserveWarning=msg_(e);}
  // [TỐI ƯU] Ô trung gian do V2.3 tạo (có dấu sở hữu) còn công thức INDIRECT cũ → đổi sang dạng INDEX.
  // Không chạm ô I9 của báo giá mẫu mới (không có dấu sở hữu).
  if(cell&&String(cell.getNote()||'').split(/\r?\n/).some(x=>x.trim()===TH23.totalMark)&&/INDIRECT\(/i.test(String(cell.getFormula()||''))) {
    try{th23SetFormulaSafe_(cell,th23OldTotalFormula_());}catch(e){reserveWarning=reserveWarning||msg_(e);}
  }
  const a=colToA1_(fc.total)+'6', b=colToA1_(fc.paid)+'6', first=colToA1_(CFG.gocColBuoc1), last=colToA1_(CFG.gocColBuoc1+l.n-1);
  const warning=reserveWarning?[reserveWarning]:[];
  if(!quote){th23SetFormulaSafe_(sh.getRange(a),'=""');warning.push('Thiếu sheet báo giá; chưa xác định tổng tiền');}
  else if(cell) {
    const ref=th23QuoteName_()+'!'+cell.getA1Notation();
    // [V2.3.2] Tổng ≤ 0 (báo giá chưa có dòng hàng) → để trống, Còn nợ hiện "Chưa xác định".
    th23SetFormulaSafe_(sh.getRange(a),'=IF(AND(ISNUMBER('+ref+'),'+ref+'>0),'+ref+',"")');
  } else {
    // Không ghi số tĩnh; công thức vẫn đọc động khi không có ô trung gian an toàn.
    // [V2.3.2] Bọc thêm điều kiện > 0; không đổi th23OldTotalFormula_ vì ô trung gian phải khớp đúng hàng TỔNG.
    const body=th23OldTotalFormula_(th23QuoteName_()+'!').slice(1);
    th23SetFormulaSafe_(sh.getRange(a),'=IFERROR(IF(N('+body+')>0,'+body+',""),"")');warning.push('Chưa có ô tổng tiền trung gian an toàn');
  }
  th23SetFormulaSafe_(sh.getRange(b),'=SUM('+first+'6:'+last+'6)');
  th23SetFormulaSafe_(sh.getRange(6,fc.debt),'=IF(ISNUMBER('+a+'),'+a+'-'+b+',"Chưa xác định")');
  th23SetFormulaSafe_(sh.getRange('N10'),'=IF(COUNTIF('+first+'8:'+last+'8,"Sự cố")>0,"Sự cố","Không")');
  return {fc,warning};
}
function th23CheckFinanceSheet_(sh) {
  const labels=sh.getRange('A10:A18').getDisplayValues().flat().map(th23Norm_);
  if(!labels[0].includes('ngay hoan thien')||!labels[1].includes('tong gia tri')||!labels[2].includes('thanh toan')||!labels[3].includes('con no'))throw Error('Sheet Tài chính không tương thích; không sửa.');
  for(const a of ['C10','C11','C12','C13']) {const c=sh.getRange(a);th23CheckRange_(c,'Tài chính');if(c.isPartOfMerge()&&c.getMergedRanges()[0].getA1Notation().split(':')[0]!==a)throw Error('Ô gộp Tài chính không tương thích '+a);}
}
function th23RepairFinanceSheet_(ss,sh,l,fc,tpl,allowCopy) {
  let finance=ss.getSheetByName(TH23.finance), made=false;
  if(!finance&&allowCopy&&tpl) {
    const source=tpl.getSheetByName(TH23.finance); if(!source)return 'File Mẫu không có Tài chính';
    th23CheckFinanceSheet_(source);
    finance=source.copyTo(ss);made=true;
    try {
      finance.setName(TH23.finance);
      // Chỉ chuyển công thức gốc; không giữ dữ liệu chi phí riêng trên mẫu.
      const src=source.getDataRange(), forms=src.getFormulas(), vals=src.getValues();
      for(let r=0;r<forms.length;r++)for(let c=0;c<forms[r].length;c++)if(forms[r][c])finance.getRange(r+1,c+1).setFormula(th23TransferFormula_(source,finance,forms[r][c]));
      for(const a of ['C14','C15','C17']) if(!finance.getRange(a).getFormula()) finance.getRange(a).clearContent();
      // Vùng D/E tiền/ghi chú có thể chứa thông tin nhập riêng; chỉ xóa hằng số ngoài nhãn A/B trong các dòng tiền.
      for(let r=11;r<=18;r++)for(let c=4;c<=5;c++){const x=finance.getRange(r,c);if(!x.isPartOfMerge()&&!x.getFormula()&&!th23Blank_(x.getValue()))x.clearContent();}
    } catch(e) {ss.deleteSheet(finance);throw e;}
  }
  if(!finance)return '';
  try {
    th23CheckFinanceSheet_(finance);
    const prefix=th23SourceName_()+'!', hand=th23FindHeader_(l,'Hoàn thiện và làm biên bản bàn giao');
    const d=hand>0?prefix+colToA1_(hand)+'5':null;
    const a=prefix+colToA1_(fc.total)+'6', b=prefix+colToA1_(fc.paid)+'6', c=prefix+colToA1_(fc.debt)+'6';
    th23SetFormulaSafe_(finance.getRange('C10'),d?'=IF('+d+'="","",'+d+')':'=""');
    th23SetFormulaSafe_(finance.getRange('C11'),'=IF(ISNUMBER('+a+'),'+a+',"")');
    th23SetFormulaSafe_(finance.getRange('C12'),'='+b);
    th23SetFormulaSafe_(finance.getRange('C13'),'='+c);
    return hand<0?'Không còn đúng một bước bàn giao; C10 để trống':'';
  }catch(e){if(made)ss.deleteSheet(finance);throw e;}
}
// File khách đã đúng chuẩn V2.3 (bố cục bước, ba cột tài chính, thông số M5:M9, nhãn L10:L12)? Sai → báo lỗi, không sửa gì.
function th23CheckStandard_(f,sh,main) {
  const l=layoutKhach_(sh);checkCompatible_(main,l,f.getName());th23FinanceCols_(sh,l);
  if(sh.getRange('M5:M9').getDisplayValues().flat().some((v,i)=>th23Norm_(v)!==th23Norm_(CFG.thongSo[i])))throw Error('Thiếu thông số chuẩn M5:M9.');
  const labels=sh.getRange('L10:L12').getDisplayValues().flat().map(th23Norm_);
  if(!labels[0].includes('canh bao su co')||!labels[1].includes('link')||!labels[2].includes('id file'))throw Error('Thiếu nhãn bổ sung L10:L12.');
  return l;
}
function th23PrepareCustomer_(f,t,main,allowUpgrade) {
  const sh=sheet_(f,CFG.shGocKhach), id=f.getId();
  if(id===t.f.getId()) throw Error('Không nâng cấp chính File Mẫu như khách.');
  let l, valid=false;
  try{th23CheckStandard_(f,sh,main);valid=true;}catch(e){if(!allowUpgrade)throw e;}
  if(!valid) th23CopyWorkflow_(t.sh,f,sh,t.l);
  l=layoutKhach_(sh);checkCompatible_(main,l,f.getName());
  const repair=th23RepairCustomerFinance_(f,sh,l,true);
  th23FillId_(f,sh);
  const warnings=repair.warning.slice();
  try{const w=th23RepairFinanceSheet_(f,sh,l,repair.fc,t.f,allowUpgrade);if(w)warnings.push(w);}catch(e){warnings.push('Tài chính: '+msg_(e));}
  SpreadsheetApp.flush();
  return {upgraded:!valid,warnings};
}

// 3. Quét, đăng ký và đồng bộ. Code.gs V2.3 đã nối quetKhach_/dongBo_ vào các hàm Core_.
function th23MasterContext_(ss,writeIds) {
  const sh=sheet_(ss,CFG.shTongHop), l=layoutTongHop_(sh), ids=layRegIds_(), map=layRowMap_();
  const idx=indexBlocks_(sh,l,map,writeIds);
  // Không dùng vị trí lưu cũ nếu Note/Link chỉ sang file khác.
  Object.entries(map).forEach(([id,row])=>{
    const actual=Object.keys(idx.map).find(k=>idx.map[k]===Number(row));
    if(actual && actual!==id && !idx.map[id]) idx.blocked.add(id);
  });
  return {sh,l,ids,map,idx,names:cachedNames_(ss)};
}
function th23RegistryMap_(ctx,ids) {
  const out={};
  for(const id of ids) {
    if(ctx.idx.map[id])out[id]=ctx.idx.map[id];
    else if(ctx.map[id]!==undefined)out[id]=ctx.map[id];
  }
  return out;
}
function th23ConfigRowNote_(note,id) {
  const rest=String(note||'').split(/\r?\n/).filter(x=>!x.startsWith('[TH_V23_CONFIG_ID:')).join('\n');
  return id?rest+(rest?'\n':'')+'[TH_V23_CONFIG_ID:'+id+']':rest;
}
function th23ConfigCountNote_(note,n) {
  const rest=String(note||'').split(/\r?\n/).filter(x=>!x.startsWith('[TH_V23_CONFIG_ROWS:')).join('\n');
  return rest+(rest?'\n':'')+'[TH_V23_CONFIG_ROWS:'+n+']';
}
function th23ConfigKnown_(previousIds) {
  const known=new Set(layRegIds_().concat(previousIds||[])),pending=th23Pending_();
  if(pending)known.add(pending.id);
  return known;
}
function th23ConfigList_(sh,known,targetCount) {
  // Không dùng getLastRow() toàn sheet làm ranh giới quản lý.
  // V2.1: chỉ tiếp nhận các hàng liên tục, đúng STT và ID đã đăng ký.
  // V2.3: bổ sung Note sở hữu từng ID tại C và độ dài danh sách tại C5.
  const headerNote=String(sh.getRange('C5').getNote()||'');
  const countLines=headerNote.split(/\r?\n/).filter(x=>x.startsWith('[TH_V23_CONFIG_ROWS:'));
  const countMatch=countLines.length===1?countLines[0].match(/^\[TH_V23_CONFIG_ROWS:(\d+)\]$/):null;
  if(countLines.length&&!countMatch)throw Error('Note phạm vi danh sách cấu hình không hợp lệ; không ghi đè.');
  const declared=countMatch?Number(countMatch[1]):0,capacity=Math.max(0,sh.getMaxRows()-5);
  if(!Number.isSafeInteger(declared)||declared>capacity||declared>9000)throw Error('Phạm vi danh sách cấu hình không hợp lệ; cần kiểm tra C5.');
  const len=Math.min(capacity,Math.max(countMatch?0:known.size,declared,targetCount||0)+1);
  const rg=len?sh.getRange(6,1,len,3):null;
  const values=rg?rg.getValues():[],forms=rg?rg.getFormulas():[],notes=rg?rg.getNotes():[],dv=rg?rg.getDataValidations():[];
  const owned=[],seen=new Set();
  const empty=i=>values[i].every(th23Blank_)&&!forms[i].some(Boolean)&&!notes[i].some(Boolean)&&!dv[i].some(Boolean);
  for(let i=0;i<len;i++) {
    const v=values[i],id=v[2];
    const marks=String(notes[i][2]||'').split(/\r?\n/).filter(x=>x.startsWith('[TH_V23_CONFIG_ID:'));
    const mark=marks.length===1?marks[0].match(/^\[TH_V23_CONFIG_ID:([\w-]{10,})\]$/):null;
    if(marks.length&&(!mark||mark[1]!==id))throw Error('Dấu sở hữu danh sách cấu hình không khớp tại C'+(i+6));
    // Khi đã lưu ranh giới, một hàng ngoài ranh giới không có dấu sở hữu
    // không được tự nhận chỉ vì trùng File ID trong registry.
    const legacyOwned=known.has(id)&&(!countMatch||i<declared);
    const recognized=typeof id==='string'&&/^[\w-]{10,}$/.test(id)&&(legacyOwned||!!mark);
    const shape=String(v[0])===String(i+1)&&typeof v[1]==='string'&&v[1].trim()!==''&&!forms[i].some(Boolean);
    if(recognized) {
      if(!shape||i!==owned.length||seen.has(id))throw Error('Danh sách cấu hình lệch/đứt đoạn/trùng ID tại hàng '+(i+6)+'; không tự sửa.');
      owned.push({id,name:v[1]});seen.add(id);
    } else if(i<declared&&!empty(i)) {
      // Không dùng độ dài lưu cũ làm lý do ghi đè một hàng không xác minh được.
      throw Error('Hàng '+(i+6)+' thuộc phạm vi cũ nhưng không xác minh được quyền quản lý.');
    }
  }
  return {owned,headerNote,values,forms,notes,dv,empty};
}
function th23ReadConfigNames_(ss) {
  const sh=ss.getSheetByName(CFG.shCauHinh),out={};
  if(!sh||sh.getMaxRows()<5||sh.getMaxColumns()<3)return out;
  const head=sh.getRange('A5:C5').getValues()[0];
  if(head[0]!=='STT'||head[1]!=='Tên file'||head[2]!=='File ID')return out;
  const list=th23ConfigList_(sh,th23ConfigKnown_(),0);
  for(const x of list.owned)out[x.id]=x.name;
  return out;
}
function th23CheckConfigWrite_(ss,ids,previousIds) {
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[\w-]{10,}$/.test(id)))throw Error('Danh sách ID cấu hình không hợp lệ.');
  const sh=ss.getSheetByName(CFG.shCauHinh);
  if(!sh)return null;
  if(sh.getMaxRows()<5||sh.getMaxColumns()<3)throw Error('Sheet cấu hình không đủ vùng A1:C5.');
  const a=sh.getRange('A1:B3'),h=sh.getRange('A5:C5');
  const labels=['Thư mục khách hàng chung (ID)','File mẫu chuẩn (ID)','Cập nhật lúc'],headers=['STT','Tên file','File ID'];
  const old=a.getValues(),head=h.getValues()[0];
  if(a.getFormulas().some(r=>r.some(Boolean))||h.getFormulas().some(r=>r.some(Boolean)))throw Error('Vùng cấu hình có công thức riêng; không ghi đè.');
  if(old.some((r,i)=>(!th23Blank_(r[0])&&r[0]!==labels[i])||(th23Blank_(r[0])&&!th23Blank_(r[1])))||head.some((v,i)=>!th23Blank_(v)&&v!==headers[i]))throw Error('Vùng cấu hình có dữ liệu khác; không ghi đè.');
  for(const x of [a,h]){th23CheckRange_(x,'Cấu hình');if(x.isPartOfMerge())throw Error('Ô gộp cản trở vùng cấu hình '+x.getA1Notation());}
  const list=th23ConfigList_(sh,th23ConfigKnown_(previousIds),ids.length),used=list.owned.length;
  // Chỉ kiểm tra vùng thực sự sẽ ghi. Không chạm dữ liệu ở ngoài A:C,
  // hàng 4, hoặc các hàng nằm ngoài danh sách đã xác minh/vùng cần mở rộng.
  for(let i=used;i<ids.length&&i<list.values.length;i++)if(!list.empty(i))throw Error('Danh sách cấu hình sắp ghi đè dữ liệu ngoài phạm vi quản lý tại hàng '+(i+6));
  const span=Math.min(Math.max(used,ids.length),sh.getMaxRows()-5);
  if(span>0){const r=sh.getRange(6,1,span,3);th23CheckRange_(r,'Danh sách cấu hình');if(r.isPartOfMerge())throw Error('Ô gộp cản trở danh sách cấu hình.');}
  return list;
}
function th23WriteConfig_(ss,ids,names,previousIds) {
  // Tiền kiểm trước khi ghi bất cứ ô dữ liệu nào. Tạo sheet chỉ khi chưa có.
  let sh=ss.getSheetByName(CFG.shCauHinh);
  if(!sh)sh=ss.insertSheet(CFG.shCauHinh);
  const plan=th23CheckConfigWrite_(ss,ids,previousIds),used=plan.owned.length;
  ensureRows_(sh,Math.max(5,ids.length+5));
  const labels=['Thư mục khách hàng chung (ID)','File mẫu chuẩn (ID)','Cập nhật lúc'];
  sh.getRange('A1:B3').setValues(labels.map((v,i)=>[v,[props_().getProperty(CFG.keyFolderId)||'',props_().getProperty(CFG.keyTemplateId)||'',new Date()][i]]));
  sh.getRange('A5:C5').setValues([['STT','Tên file','File ID']]);
  if(ids.length) {
    sh.getRange(6,1,ids.length,3).setValues(ids.map((id,i)=>[i+1,literal_(names[id]||id),id]));
    sh.getRange(6,3,ids.length,1).setNotes(ids.map((id,i)=>[th23ConfigRowNote_(plan.notes[i]?plan.notes[i][2]:'',id)]));
  }
  if(used>ids.length) {
    const n=used-ids.length,r=6+ids.length;
    // Chỉ xóa đuôi đã xác minh thuộc danh sách; giữ Note khác của người dùng.
    sh.getRange(r,3,n,1).setNotes(Array.from({length:n},(_,i)=>[th23ConfigRowNote_(plan.notes[ids.length+i][2],null)]));
    sh.getRange(r,1,n,3).clearContent();
  }
  sh.getRange('C5').setNote(th23ConfigCountNote_(plan.headerNote,ids.length));
}
// [TỐI ƯU] Theo dõi danh sách ID đang có trên sheet Cấu hình để bỏ qua lần ghi lại không cần thiết.
function th23TrackConfig_(ctx,list) {ctx.cfgOwned=list?list.owned.map(x=>x.id):null;return list;}
function th23TrackName_(ctx,id,name) {if(ctx.names[id]!==name){ctx.names[id]=name;ctx.namesChanged=true;}}
function th23SameList_(a,b) {return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);}
function th23SameMap_(a,b) {
  const ka=Object.keys(a||{}),kb=Object.keys(b||{});
  return ka.length===kb.length&&ka.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&Number(a[k])===Number(b[k]));
}
function th23CommitRegistry_(ss,ctx,ids) {
  const previousIds=ctx.ids.slice();
  const map=th23RegistryMap_(ctx,ids);th23AssertRegistry_(ids,map);
  // Không đổi ID, vị trí, tên và sheet Cấu hình đã khớp → không ghi lại (trước đây ghi mỗi lần đồng bộ).
  if(!ctx.namesChanged&&ctx.cfgOwned&&th23SameList_(ctx.cfgOwned,ids)&&th23SameList_(layRegIds_(),ids)&&th23SameMap_(layRowMap_(),map)){ctx.map=map;ctx.ids=ids;return false;}
  th23CheckConfigWrite_(ss,ids,previousIds);
  saveRegistry_(ids,map);ctx.map=map;ctx.ids=ids;
  th23WriteConfig_(ss,ids,ctx.names,previousIds);
  ctx.cfgOwned=ids.slice();ctx.namesChanged=false;
  return true;
}
function th23CheckBlockWrite_(ctx,row,isNew) {
  const {sh,l}=ctx;ensureRows_(sh,row+4);
  const managed=[sh.getRange(row,2,5,l.n+2),sh.getRange(row+1,l.colGiaTri),sh.getRange(row+1,l.colDaTT),sh.getRange(row+1,l.colConNo)];
  managed.push(sh.getRange(row,l.linkCol,5,1));
  managed.forEach(r=>{th23CheckRange_(r,'Khối khách');if(r.isPartOfMerge())throw Error('Ô gộp cản trở khối khách '+r.getA1Notation());});
}
function th23RegisterOrWrite_(ss,ctx,kh,isScan) {
  const id=kh.fileId;
  if(ctx.idx.blocked.has(id))throw Error('Khối File ID chưa xác minh được.');
  let row=ctx.idx.map[id], isNew=!row;
  if(!row) {
    // Nếu khối cũ bị sửa sai, không lấy RowMap làm bằng chứng ghi đè.
    if(ctx.map[id]!==undefined && ctx.idx.errors.length)throw Error('Khối cũ mất nhận diện và bảng có lỗi; chưa khôi phục.');
    row=ctx.idx.free.length?ctx.idx.free[0]:Math.max(CFG.rowStartKH,ctx.idx.end+1);
  }
  const previousIds=ctx.ids.slice();
  const newlyRegistered=!previousIds.includes(id);
  // [TỐI ƯU] Khối đã có và dữ liệu không đổi → chỉ đọc, không kiểm tra quyền/ô gộp, không ghi.
  if(!isNew&&!newlyRegistered&&th23BlockUnchanged_(ctx.sh,row,kh,ctx.l)){th23TrackName_(ctx,id,kh.fileName);return 'unchanged';}
  const nextIds=newlyRegistered?previousIds.concat(id):previousIds.slice(), nextMap=th23RegistryMap_(ctx,nextIds);nextMap[id]=row;
  th23AssertRegistry_(nextIds,nextMap);
  if(isNew||newlyRegistered)th23CheckConfigWrite_(ss,nextIds,previousIds);
  th23CheckBlockWrite_(ctx,row,isNew);
  th23WriteBlock_(ctx.sh,row,kh,ctx.l,isNew);
  if(isNew){ctx.idx.free=ctx.idx.free.filter(x=>x!==row);ctx.idx.end=Math.max(ctx.idx.end,row+4);ctx.idx.map[id]=row;ctx.layoutChanged=true;}
  th23TrackName_(ctx,id,kh.fileName);
  if(isNew||newlyRegistered) {
    saveRegistry_(nextIds,nextMap);ctx.ids=nextIds;ctx.map=nextMap;
    th23WriteConfig_(ss,nextIds,ctx.names,previousIds);
    ctx.cfgOwned=nextIds.slice();ctx.namesChanged=false;
  }
  return isNew?'new':'existing';
}
function th23ScanCore_(ss,upgrade) {
  th23NoPending_();th23InvalidateCycle_();
  const start=Date.now(),ctx=th23MasterContext_(ss,true), tpl=th23Template_(ss,ctx.l),folder=props_().getProperty(CFG.keyFolderId);
  if(!folder)throw Error('Chưa thiết lập thư mục chung.');
  th23CheckTemplateDropdown_(tpl.sh,ctx.l.n);
  th23TrackConfig_(ctx,th23CheckConfigWrite_(ss,ctx.ids));
  const signature=th23Digest_(JSON.stringify([folder,upgrade,tpl.f.getId(),ctx.l.n,ctx.l.desc]));
  let it=null, saved=readJson_(TH23.scanCursor,null);
  if(saved&&saved.signature===signature)try{it=DriveApp.continueFileIterator(saved.token);}catch(e){console.warn('Phiên quét hết hạn; quét lại an toàn.');}
  const resumed=!!it;
  if(!it){props_().deleteProperty(TH23.scanCursor);it=DriveApp.getFolderById(folder).getFilesByType(MimeType.GOOGLE_SHEETS);}
  const known=new Set(ctx.ids),errors=ctx.idx.errors.slice(),warnings=[];
  if(upgrade&&!resumed)try{warnings.push(th23RepairTemplateCore_(ss));}catch(e){warnings.push('File Mẫu: '+msg_(e));}
  let added=0,recovered=0,upgraded=0,standard=0,unknown=0,skipped=0,timeout=false;
  const fileIssues=issues_();
  while(it.hasNext()) {
    if(Date.now()-start>TH23.limitMs){timeout=true;break;}
    const file=it.next(),id=file.getId();
    // [TỐI ƯU] Bỏ qua khách đã đăng ký trước khi gọi isTrashed() (mỗi lần gọi là một yêu cầu Drive).
    if(id===ss.getId()||id===tpl.f.getId()||(known.has(id)&&!upgrade)){skipped++;continue;}
    if(file.isTrashed()===true){skipped++;continue;}
    try {
      if(ctx.idx.blocked.has(id)||fileIssues[id])throw Error('File/khối có dấu lỗi, cần kiểm tra riêng.');
      // Kiểm tra sức chứa trước khi thay đổi file khách.
      const estimate=ctx.ids.includes(id)?ctx.ids:ctx.ids.concat(id), estMap=th23RegistryMap_(ctx,estimate);
      estMap[id]=ctx.idx.map[id]||ctx.idx.free[0]||Math.max(4,ctx.idx.end+1);th23AssertRegistry_(estimate,estMap);
      if(!ctx.ids.includes(id))th23CheckConfigWrite_(ss,estimate,ctx.ids);
      const f=SpreadsheetApp.openById(id);
      const p=th23PrepareCustomer_(f,tpl,ctx.l,upgrade);
      if(p.upgraded)upgraded++;else standard++;
      p.warnings.forEach(w=>warnings.push(f.getName()+': '+w));
      const kh=th23ReadCustomer_(id,ctx.l,f,true,fileIssues);
      if(kh.tongGiaTriDonHang===''){unknown++;warnings.push(f.getName()+': chưa xác định tổng tiền');}
      if(kh.textMoney)warnings.push(f.getName()+': có tiền lưu dạng chữ; kiểm tra SUM ở file nguồn. Bảng Tổng Hợp đã chuẩn hóa số.');
      const status=th23RegisterOrWrite_(ss,ctx,kh,true);
      if(!known.has(id)){if(status==='new')added++;else recovered++;}
      known.add(id);
      // Không lưu dấu đọc cho file vừa nâng cấp/sửa: lần đồng bộ sau sẽ đọc lại để chắc chắn.
    }catch(e){errors.push(file.getName()+': '+msg_(e));}
  }
  if(timeout)th23Json_(TH23.scanCursor,{signature,token:it.getContinuationToken()});else props_().deleteProperty(TH23.scanCursor);
  th23CommitRegistry_(ss,ctx,ctx.ids);
  // [TỐI ƯU] Quét thường mà không thêm/khôi phục khối nào thì bảng không đổi → không định dạng lại.
  if(upgrade||ctx.layoutChanged){
    th23FormatMain_(ctx.sh,ctx.l,ctx.idx);th23ExtendStatusRules_(ctx.sh,ctx.l,ctx.idx.end);
    SpreadsheetApp.flush();try{th23RefreshPaidCore_(ss,ctx);}catch(e){warnings.push('Bộ lọc: '+msg_(e));}
  }
  let result=(added?'Đã thêm '+added+' khách hàng mới vào Bảng Tổng Hợp.':'Hiện không thêm khách hàng nào mới')+' | Nâng cấp '+upgraded+' | Đã đạt chuẩn '+standard+' | Khôi phục đăng ký '+recovered+' | Chưa có giá '+unknown+' | Bỏ qua '+skipped;
  if(timeout)result+=' | Đã chạm giới hạn thời gian; chạy lại lệnh để xử lý tiếp.';
  if(errors.length)result+=' | Lỗi '+errors.length+': '+errors.join('; ');
  if(warnings.length)result+=' | Cảnh báo: '+warnings.join('; ');
  return result;
}
function th23LenhNangCapVaQuet() {const ss=active_();return run_(ss,()=>th23ScanCore_(ss,true));}
function th23Signature_(ids,l) {return JSON.stringify([ids,l.n,l.desc]);}
function th23Digest_(s) {return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s));}
// [TỐI ƯU] Dấu đọc: thời điểm sửa file trên Drive + chữ ký cấu trúc bước. Đổi số/mô tả bước → mọi dấu tự mất hiệu lực.
function th23StampSig_(l) {return th23Digest_(JSON.stringify([l.n,l.desc.map(norm_)])).slice(0,16);}
function th23ReadStamps_() {
  const all=props_().getProperties(),out={};
  for(const k in all)if(k.indexOf(TH23.seen)===0)out[k.slice(TH23.seen.length)]=all[k];
  return out;
}
function th23ClearStamps_(ids) {const p=props_();(ids||Object.keys(th23ReadStamps_())).forEach(id=>p.deleteProperty(TH23.seen+id));}
function th23SyncCore_(ss,scheduled) {
  th23NoPending_();
  const start=Date.now(), ctx=th23MasterContext_(ss,true), ids=ctx.ids.slice(), errors=ctx.idx.errors.slice(), warn=[];
  if(!ids.length){th23InvalidateCycle_();const m='Chưa có khách hàng nào được đăng ký để đồng bộ.';th23Report_(ss,m);return m;}
  th23TrackConfig_(ctx,th23CheckConfigWrite_(ss,ids));
  const signature=th23Digest_(th23Signature_(ids,ctx.l));
  let cursor=0, priorErrors=0;
  if(props_().getProperty(TH23.cycleSig)===signature) {
    cursor=Number(props_().getProperty(TH23.cursor)||0);priorErrors=Number(props_().getProperty(TH23.cycleErrors)||0);
    if(!Number.isInteger(cursor)||cursor<0||cursor>=ids.length)cursor=0;
  }
  if(!cursor){priorErrors=0;th23InvalidateCycle_();}
  let ok=0,i=cursor,failed=errors.length,changed=0,unchanged=0,notModified=0;
  // Đồng bộ theo lịch: bỏ qua file chưa sửa kể từ lần đọc thành công gần nhất (không mở file).
  // Đồng bộ thủ công (menu/điện thoại): luôn đọc toàn bộ, đồng thời làm mới dấu đọc.
  const fileIssues=issues_(), incremental=!!scheduled, stamps=th23ReadStamps_(), stampSig=th23StampSig_(ctx.l), newStamps={};
  const limit=scheduled?TH23.limitLichMs:TH23.limitMs;
  for(;i<ids.length;i++) {
    if(Date.now()-start>limit)break;
    const id=ids[i];
    try {
      if(fileIssues[id])throw Error('File đang có dấu lỗi cấu trúc.');
      const file=DriveApp.getFileById(id);
      if(file.isTrashed()===true)throw Error('File đang ở thùng rác.');
      // Lấy thời điểm sửa TRƯỚC khi đọc nội dung: nếu file bị sửa trong lúc đọc, lần sau dấu sẽ khác và đọc lại.
      const stamp=file.getLastUpdated().getTime()+'|'+stampSig;
      if(incremental&&stamps[id]===stamp&&ctx.idx.map[id]&&!ctx.idx.blocked.has(id)){ok++;notModified++;continue;}
      const kh=th23ReadCustomer_(id,ctx.l,null,true,fileIssues);
      const status=th23RegisterOrWrite_(ss,ctx,kh,false);ok++;
      if(status==='unchanged')unchanged++;else changed++;
      if(stamps[id]!==stamp)newStamps[TH23.seen+id]=stamp;
      if(kh.tongGiaTriDonHang==='')warn.push(kh.tenKhach+': chưa xác định tổng tiền');
      if(kh.textMoney)warn.push(kh.tenKhach+': có tiền lưu dạng chữ, kiểm tra SUM tại nguồn.');
    }catch(e){failed++;errors.push((ctx.names[id]||id)+': '+msg_(e));}
  }
  if(Object.keys(newStamps).length)props_().setProperties(newStamps,false);
  th23CommitRegistry_(ss,ctx,ctx.ids);
  // [TỐI ƯU] Định dạng lại/áp lại bộ lọc: luôn làm khi chạy tay; chạy theo lịch chỉ làm khi có thay đổi liên quan.
  const fullRefresh=!scheduled||!!ctx.layoutChanged, hidePaid=props_().getProperty(TH23.paid)==='1';
  if(fullRefresh){th23FormatMain_(ctx.sh,ctx.l,ctx.idx);th23ExtendStatusRules_(ctx.sh,ctx.l,ctx.idx.end);}
  if(fullRefresh||(changed&&hidePaid)){SpreadsheetApp.flush();try{th23RefreshPaidCore_(ss,ctx);}catch(e){failed++;errors.push('Bộ lọc: '+msg_(e));}}
  if((changed||fullRefresh)&&typeof webDashInvalidate_==='function')webDashInvalidate_(); // [WEB V2] lệnh tay đã bỏ bộ đệm qua run_()
  const complete=i>=ids.length;
  if(!complete){th23SetProp_(TH23.cycleSig,signature);th23SetProp_(TH23.cursor,i);th23SetProp_(TH23.cycleErrors,priorErrors+failed);}
  else th23InvalidateCycle_();
  if(complete&&priorErrors+failed===0)th23SetLastSuccess_(ss,new Date());
  const result='Đồng bộ '+ok+'/'+(i-cursor)+' file đã xử lý ('+changed+' cập nhật, '+unchanged+' không đổi, '+notModified+' chưa sửa nên không mở); '+i+'/'+ids.length+' trong chu kỳ.'+(!complete?' Còn file chưa xử lý'+(scheduled?'; sẽ tiếp tục kỳ lịch sau.':'; chạy lại lệnh hoặc bật đồng bộ tự động.'):'')+(priorErrors+failed?' | Lỗi chu kỳ: '+(priorErrors+failed):'')+(errors.length?' | '+errors.join('; '):'')+(warn.length?' | Cảnh báo: '+warn.join('; '):'');
  th23Report_(ss,result);return result;
}
function th23SetLastSuccess_(ss,d) {
  th23SetProp_(TH23.last,d.toISOString());const sh=ss.getSheetByName(CFG.shDienThoai);if(sh&&sh.getRange('D6').getNote()==='[TH_V23_PHONE]')sh.getRange(TH23.phone.last).setValue(d).setNumberFormat('dd/mm/yyyy hh:mm:ss');
}
function th23ExtendStatusRules_(sh,l,end) {
  // Chỉ mở rộng 6 rule trạng thái hiện hữu; không thay màu, không đụng rule hàng 1.
  if(end<4)return;
  const rules=sh.getConditionalFormatRules();let changed=false;
  const out=rules.map(rule=>{
    const cond=rule.getBooleanCondition();if(!cond)return rule;
    if(cond.getCriteriaType()!==SpreadsheetApp.BooleanCriteria.TEXT_EQUAL_TO)return rule;
    const v=cond.getCriteriaValues()[0];if(th23Blank_(v))return rule;
    let local=false;
    const ranges=rule.getRanges().map(r=>{
      if(r.getRow()!==4||r.getColumn()<3||r.getColumn()>4||r.getLastColumn()<4||r.getLastColumn()>CFG.colBuoc1+l.n-1)return r;
      const last=Math.max(r.getLastRow(),end),right=CFG.colBuoc1+l.n-1;
      if(last===r.getLastRow()&&right===r.getLastColumn())return r;
      local=true;return sh.getRange(4,r.getColumn(),last-3,right-r.getColumn()+1);
    });
    if(!local)return rule;changed=true;return rule.copy().setRanges(ranges).build();
  });
  if(changed)sh.setConditionalFormatRules(out);
}

// 4. Ẩn/hiện tất toán. Ưu tiên bộ lọc cột C hiện có; fallback có Note trạng thái riêng.
function th23IsPaid_(total,debt) {return typeof total==='number'&&Number.isFinite(total)&&total>0&&typeof debt==='number'&&Number.isFinite(debt)&&debt===0;}
function th23PaidFormula_(l) {
  const row='ROW()-MOD(ROW()-4,5)+1',a='INDEX($'+colToA1_(l.colGiaTri)+':$'+colToA1_(l.colGiaTri)+','+row+')',b='INDEX($'+colToA1_(l.colConNo)+':$'+colToA1_(l.colConNo)+','+row+')';
  return '=IF(ROW()<4,TRUE,IFERROR(AND(N("'+TH23.filterMark+'")=0,NOT(AND(ISNUMBER('+a+'),'+a+'>0,ISNUMBER('+b+'),'+b+'=0))),TRUE))';
}
function th23OwnCriteria_(criteria) {
  return !!criteria&&criteria.getCriteriaType()===SpreadsheetApp.BooleanCriteria.CUSTOM_FORMULA&&String(criteria.getCriteriaValues()[0]).includes(TH23.filterMark);
}
function th23FilterSnapshot_(f) {
  const r=f.getRange(), criteria=[];
  for(let c=r.getColumn();c<=r.getLastColumn();c++) {const x=f.getColumnFilterCriteria(c);if(x)criteria.push([c,x]);}
  return {row:r.getRow(),col:r.getColumn(),rows:r.getNumRows(),cols:r.getNumColumns(),criteria};
}
function th23ApplyFilter_(sh,l,end,hide) {
  let f=sh.getFilter();
  if(!hide){if(f&&f.getRange().getColumn()<=3&&f.getRange().getLastColumn()>=3&&th23OwnCriteria_(f.getColumnFilterCriteria(3)))f.removeColumnFilterCriteria(3);return true;}
  if(f) {
    const r=f.getRange();
    if(r.getRow()>=4||r.getColumn()>3||r.getLastColumn()<3)return false;
    const old=f.getColumnFilterCriteria(3);
    if(old&&!th23OwnCriteria_(old))return false; // không ghi đè bộ lọc riêng của người dùng
    if(r.getLastRow()<end){
      // Chỉ mở rộng bộ lọc C đơn cột đã xác minh; không đổi filter nhiều cột của người dùng.
      if(r.getColumn()!==3||r.getNumColumns()!==1)return false;
      const snap=th23FilterSnapshot_(f);f.remove();
      try{f=sh.getRange(snap.row,3,end-snap.row+1,1).createFilter();}
      catch(e){const restore=sh.getRange(snap.row,snap.col,snap.rows,snap.cols).createFilter();snap.criteria.forEach(([c,x])=>restore.setColumnFilterCriteria(c,x));throw e;}
    }
  } else f=sh.getRange(3,3,Math.max(2,end-2),1).createFilter();
  const rule=SpreadsheetApp.newFilterCriteria().whenFormulaSatisfied(th23LocalFormula_(sh,th23PaidFormula_(l))).build();
  // Áp lại mỗi lần đồng bộ để cập nhật giá trị/công thức vừa thay đổi.
  f.setColumnFilterCriteria(3,rule);return true;
}
function th23Group_(sh,row) {
  for(let d=sh.getRowGroupDepth(row+1);d>0;d--){const g=sh.getRowGroup(row+1,d);if(g&&g.getRange().getRow()===row+1&&g.getRange().getNumRows()===4)return g;}
  return null;
}
function th23PaidPattern_(note) {
  const re=new RegExp('(?:^|\\n)\\['+TH23.paidMark+':([01]{5})\\](?:\\n|$)');
  const m=String(note||'').match(re);return m?m[1]:null;
}
function th23PaidNote_(sh,row) {return th23PaidPattern_(sh.getRange(row,2).getNote());}
// [TỐI ƯU] Đọc Note cột B của toàn bộ khối một lần; trả hàm tra cứu theo hàng.
function th23PaidNotes_(sh,rows) {
  if(!rows.length)return ()=>null;
  const top=Math.min(...rows),notes=sh.getRange(top,2,Math.max(...rows)-top+1,1).getNotes();
  return row=>th23PaidPattern_(notes[row-top][0]);
}
function th23SetPaidNote_(sh,row,pattern) {
  const c=sh.getRange(row,2),note=String(c.getNote()||'').split('\n').filter(s=>!s.startsWith('['+TH23.paidMark+':')).join('\n');
  c.setNote(pattern?note+(note?'\n':'')+'['+TH23.paidMark+':'+pattern+']':note);
}
function th23ManualHide_(sh,row,hide,old) {
  if(old===undefined)old=th23PaidNote_(sh,row);
  if(hide) {
    if(!old){const pattern=Array.from({length:5},(_,i)=>sh.isRowHiddenByUser(row+i)?'1':'0').join('');th23SetPaidNote_(sh,row,pattern);}
    sh.hideRows(row,5);
  }else if(old) {
    const g=th23Group_(sh,row), collapsed=g&&g.isCollapsed();
    for(let i=0;i<5;i++)if(old[i]==='0')sh.showRows(row+i,1);
    if(collapsed)g.collapse();
    th23SetPaidNote_(sh,row,null);
  }
}
function th23RefreshPaidCore_(ss,reuseCtx) {
  // [TỐI ƯU] Quét/đồng bộ truyền lại bối cảnh vừa dùng (đã cập nhật khối mới) thay vì đọc lại toàn bảng.
  const ctx=reuseCtx||th23MasterContext_(ss,false), sh=ctx.sh,l=ctx.l,hide=props_().getProperty(TH23.paid)==='1';
  const rows=Object.values(ctx.idx.map);if(!rows.length){th23ApplyFilter_(sh,l,4,false);return 'Không có khách để lọc.';}
  if(hide&&ctx.idx.errors.length){ // Không áp dụng công thức theo khối chưa xác minh.
    th23ApplyFilter_(sh,l,ctx.idx.end,false);throw Error('Có khối khách lệch, chưa áp dụng lọc tất toán: '+ctx.idx.errors.join('; '));
  }
  let useFilter=false;
  try{useFilter=th23ApplyFilter_(sh,l,ctx.idx.end,hide);}catch(e){console.warn('Bộ lọc không tương thích: '+msg_(e));th23ApplyFilter_(sh,l,ctx.idx.end,false);}
  if(hide&&!useFilter)th23ApplyFilter_(sh,l,ctx.idx.end,false);
  const max=Math.max(...rows)+1, money=sh.getRange(4,Math.min(l.colGiaTri,l.colConNo),max-3,Math.abs(l.colGiaTri-l.colConNo)+1).getValues(),base=Math.min(l.colGiaTri,l.colConNo);
  let paid=0;const oldPattern=th23PaidNotes_(sh,rows);
  for(const row of rows){const m=money[row+1-4],p=th23IsPaid_(m[l.colGiaTri-base],m[l.colConNo-base]);if(p)paid++;th23ManualHide_(sh,row,hide&&!useFilter&&p,oldPattern(row));}
  return hide?'Ẩn '+paid+' khách tất toán ('+(useFilter?'bộ lọc':'ẩn theo khối có Note riêng')+').':'Đã bỏ điều kiện ẩn khách tất toán; giữ nhóm và bộ lọc khác.';
}
function th23SetPaidCore_(ss,hide) {th23NoPending_();th23SetProp_(TH23.paid,hide?'1':'0');SpreadsheetApp.flush();return th23RefreshPaidCore_(ss);}
function th23LenhAnTatToan(){const ss=active_();return run_(ss,()=>th23SetPaidCore_(ss,true));}
function th23LenhHienTatToan(){const ss=active_();return run_(ss,()=>th23SetPaidCore_(ss,false));}
function th23GroupCore_(ss,collapse) {
  th23NoPending_();const ctx=th23MasterContext_(ss,false),sh=ctx.sh,errors=ctx.idx.errors.slice();
  const blockRows=Object.values(ctx.idx.map),oldPattern=th23PaidNotes_(sh,blockRows);
  for(const row of blockRows)try {
    // Nếu fallback đang ẩn cả khối, không gọi showRows/collapse/expand lên khối đó.
    if(oldPattern(row))continue;
    const g=th23Group_(sh,row);
    if(g){if(collapse)g.collapse();else g.expand();}
    else if(collapse)sh.hideRows(row+1,4);else sh.showRows(row+1,4);
    if(!collapse)sh.showRows(row+1,4);sh.showRows(row,1);
  }catch(e){errors.push('Hàng '+row+': '+msg_(e));}
  SpreadsheetApp.flush();const paid=th23RefreshPaidCore_(ss,ctx);
  return (collapse?'Đã thu gọn':'Đã mở rộng')+' nhóm khách. '+paid+(errors.length?' | Lỗi: '+errors.join('; '):'');
}

// 5. Lưu lịch sử và loại đăng ký, với nhật ký phục hồi sau gián đoạn.
function th23TrashList_(ss) {
  const ids=layRegIds_(),names=cachedNames_(ss),tpl=props_().getProperty(CFG.keyTemplateId),list=[],errors=[];
  for(const id of ids) {
    if(id===ss.getId()||id===tpl){errors.push(id+': trùng file hệ thống; không xử lý');continue;}
    try {const file=DriveApp.getFileById(id);if(file.isTrashed()===true)list.push({id,name:names[id]||file.getName()});}
    catch(e){errors.push((names[id]||id)+': không xác minh được thùng rác, giữ đăng ký ('+msg_(e)+')');}
  }
  return {list,errors};
}
function th23TrashToken_(list) {return th23Digest_(JSON.stringify(list.map(x=>x.id).sort()));}
function th23AssertTrash_(ss,id) {
  if(id===ss.getId()||id===props_().getProperty(CFG.keyTemplateId))throw Error('Không loại file hệ thống.');
  if(DriveApp.getFileById(id).isTrashed()!==true)throw Error('File không còn trong thùng rác; không loại.');
}
function th23History_(ss) {
  let h=ss.getSheetByName(TH23.history);
  if(!h){h=ss.insertSheet(TH23.history);h.getRange('A1').setValue('LỊCH SỬ KHÁCH HÀNG ĐÃ XÓA – V2.3').setFontWeight('bold');}
  return h;
}
function th23Snapshot_(ss,ctx,id,row) {
  const {sh,l}=ctx,rg=sh.getRange(row,1,5,l.width);
  const ids=sh.getRange(row,2,5,1).getNotes().flat().map(idTuNote_);
  if(ids.some(x=>x!==id)||ctx.idx.map[id]!==row)throw Error('Khối khách không còn đúng ID.');
  if(rg.getMergedRanges().some(m=>!th23RangeInside_(m,rg)))throw Error('Có ô gộp vượt khối 5 hàng; không xóa.');
  const lastManaged=Math.max(l.colGhiChu,l.colGiaTri,l.colDaTT,l.colConNo,l.linkCol,CFG.colBuoc1+l.n-1);
  if(l.width>lastManaged){const extra=sh.getRange(row,lastManaged+1,5,l.width-lastManaged);if(extra.getValues().some(r=>r.some(v=>!th23Blank_(v)))||extra.getFormulas().some(r=>r.some(Boolean))||extra.getNotes().some(r=>r.some(Boolean)))throw Error('Có dữ liệu ngoài vùng khách, không xóa toàn hàng.');}
  const values=rg.getValues(), notes=rg.getNotes(), headers=sh.getRange(2,1,2,l.width).getValues();
  const link=sh.getRange(row,l.linkCol),url=link.getRichTextValue();
  const candidate=(url&&url.getLinkUrl())||String(link.getValue());
  const linkText=idTuLink_(candidate)===id?candidate:'https://docs.google.com/spreadsheets/d/'+id+'/edit';
  return {values,notes,headers,linkText,name:String(values[0][1]),fileName:ctx.names[id]||id,width:l.width,range:rg};
}
function th23SnapshotHash_(snap) {return th23Digest_(JSON.stringify([snap.values,snap.headers,snap.linkText,snap.name]));}
function th23ArchiveMark_(p) {return '[TH_V23_ARCHIVE:'+p.token+']';}
function th23HistoryWrite_(ss,p,snap,ctx) {
  const h=th23History_(ss), r=p.historyRow,w=Math.max(8,snap.width);
  ensureRows_(h,r+8);th23EnsureCols_(h,w);
  const region=h.getRange(r,1,9,w),anchor=h.getRange(r,1),mark=th23ArchiveMark_(p);
  th23CheckRange_(region,'Lịch sử');
  if(anchor.getNote()!==mark) {
    if(region.getValues().some(a=>a.some(v=>!th23Blank_(v)))||region.getFormulas().some(a=>a.some(Boolean))||region.getNotes().some(a=>a.some(Boolean)))throw Error('Vùng lưu lịch sử đã có dữ liệu; không ghi đè.');
    anchor.setNote(mark);
  }
  // Nếu gián đoạn trước khi hoàn tất lưu, chỉ ghi lại vùng có mã giao dịch trùng.
  h.getRange(r,1,1,w).clearContent();
  h.getRange(r,1).setValue('BẢN GHI '+p.token+' | ĐANG LƯU').setFontWeight('bold');
  h.getRange(r+1,1,1,8).setValues([['Thời điểm',new Date(p.time),'File ID',p.id,'Tên file',literal_(snap.fileName),'Link gốc',literal_(snap.linkText)]]);
  h.getRange(r+1,2).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  ctx.sh.getRange(2,1,2,snap.width).copyTo(h.getRange(r+2,1,2,snap.width),SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);
  h.getRange(r+2,1,2,snap.width).setValues(snap.headers.map(a=>a.map(literal_)));
  snap.range.copyTo(h.getRange(r+4,1,5,snap.width),SpreadsheetApp.CopyPasteType.PASTE_FORMAT,false);
  h.getRange(r+4,1,5,snap.width).setValues(snap.values.map(a=>a.map(literal_)));
  h.getRange(r+4,1,5,snap.width).setNotes(snap.notes);
  // Link gốc lưu thêm ở metadata; giữ giá trị tĩnh và định dạng, không giữ công thức.
  SpreadsheetApp.flush();
  const actual=h.getRange(r+4,1,5,snap.width).getValues();
  if(JSON.stringify(actual)!==JSON.stringify(snap.values)||h.getRange(r+2,1,7,snap.width).getFormulas().some(a=>a.some(Boolean)))throw Error('Kiểm tra bản lưu không khớp; chưa xóa khối gốc.');
  anchor.setValue('BẢN GHI '+p.token+' | ĐÃ LƯU');
  SpreadsheetApp.flush();
}
function th23HistoryState_(ss,p,state) {
  const h=sheet_(ss,TH23.history),a=h.getRange(p.historyRow,1);
  if(a.getNote()!==th23ArchiveMark_(p))throw Error('Không xác minh được bản lịch sử.');
  a.setValue('BẢN GHI '+p.token+' | '+state);
}
function th23FinalizeRemoval_(ss,p) {
  const h=sheet_(ss,TH23.history),r=p.historyRow,a=h.getRange(r,1);
  if(a.getNote()!==th23ArchiveMark_(p)||!p.hash||!Number.isInteger(p.width)||p.width<3||h.getRange(r+1,4).getValue()!==p.id)throw Error('Không xác minh được lịch sử trước khi gỡ đăng ký.');
  const vals=h.getRange(r+4,1,5,p.width).getValues(),headers=h.getRange(r+2,1,2,p.width).getValues();
  const snapshot={values:vals,headers,linkText:String(h.getRange(r+1,8).getValue()),name:String(vals[0][1])};
  if(th23SnapshotHash_(snapshot)!==p.hash||h.getRange(r+2,1,7,p.width).getFormulas().some(x=>x.some(Boolean)))throw Error('Lịch sử không còn toàn vẹn; giữ đăng ký và nhật ký.');
  const ctx=th23MasterContext_(ss,false);
  // Không dùng RowMap cũ để khẳng định rằng khối đã xóa; xác minh Note + Link.
  const actual=indexBlocks_(ctx.sh,ctx.l,{},false);
  if(actual.map[p.id]||actual.blocked.has(p.id)||actual.errors.length)throw Error('Không xác minh được khối đã xóa; giữ nhật ký.');
  const ids=ctx.ids.filter(id=>id!==p.id);delete ctx.map[p.id];delete ctx.idx.map[p.id];
  // Sau xóa hàng, chỉ chấp nhận vị trí nhận diện mới; vị trí mất khối không giữ RowMap đã lệch.
  const map={};for(const id of ids)if(actual.map[id])map[id]=actual.map[id];
  const previousIds=ctx.ids.slice();
  th23AssertRegistry_(ids,map);th23CheckConfigWrite_(ss,ids,previousIds);saveRegistry_(ids,map);
  const issues=issues_();delete issues[p.id];th23Json_(CFG.keyIssues,issues);
  th23WriteConfig_(ss,ids,ctx.names,previousIds);
  th23FormatMain_(ctx.sh,ctx.l,actual);
  th23HistoryState_(ss,p,'ĐÃ LOẠI KHỎI BẢNG CHÍNH');
  SpreadsheetApp.flush();props_().deleteProperty(TH23.pending);th23InvalidateCycle_();th23ClearStamps_([p.id]);
}
function th23ResumeRemoval_(ss) {
  let p=th23Pending_();if(!p)return '';
  const ctx=th23MasterContext_(ss,true), actual=indexBlocks_(ctx.sh,ctx.l,{},false), row=actual.map[p.id];
  if(actual.errors.length||actual.blocked.has(p.id))throw Error('Có khối dữ liệu lệch; cần kiểm tra trước khi phục hồi giao dịch.');
  if(!row) {
    if(p.stage!=='archived'&&p.stage!=='deleted')throw Error('Khối không còn nhưng bản lưu chưa xác nhận; cần kiểm tra thủ công.');
    th23FinalizeRemoval_(ss,p);return 'Đã hoàn tất giao dịch loại khách '+p.id;
  }
  if(p.stage==='deleted')throw Error('Khối đã xuất hiện lại trong giao dịch chưa hoàn tất; cần kiểm tra.');
  let trash;
  try{trash=DriveApp.getFileById(p.id).isTrashed()===true;}catch(e){throw Error('Chưa xác minh được thùng rác; giữ khối và nhật ký.');}
  if(!trash) {
    const h=ss.getSheetByName(TH23.history),a=h&&h.getRange(p.historyRow,1);
    if(a&&a.getNote()===th23ArchiveMark_(p))th23HistoryState_(ss,p,'HỦY LOẠI – FILE ĐÃ KHÔI PHỤC');
    props_().deleteProperty(TH23.pending);return 'File đã khôi phục; giữ khách và lịch sử đã lưu.';
  }
  const snap=th23Snapshot_(ss,ctx,p.id,row),hash=th23SnapshotHash_(snap);
  if(p.stage==='archived'&&p.hash!==hash) {
    th23HistoryState_(ss,p,'HỦY LOẠI – DỮ LIỆU ĐÃ THAY ĐỔI');props_().deleteProperty(TH23.pending);
    throw Error('Dữ liệu khách thay đổi sau lưu. Chạy lại lệnh 8 để xác nhận bản mới.');
  }
  if(p.stage==='prepared') {
    th23HistoryWrite_(ss,p,snap,ctx);p.stage='archived';p.hash=hash;p.width=snap.width;th23Json_(TH23.pending,p);
  }
  const h=sheet_(ss,TH23.history),r=p.historyRow;
  if(h.getRange(r,1).getNote()!==th23ArchiveMark_(p)||JSON.stringify(h.getRange(r+4,1,5,snap.width).getValues())!==JSON.stringify(snap.values)||JSON.stringify(h.getRange(r+2,1,2,snap.width).getValues())!==JSON.stringify(snap.headers)||h.getRange(r+2,1,7,snap.width).getFormulas().some(a=>a.some(Boolean)))throw Error('Bản lịch sử chưa toàn vẹn; không xóa.');
  th23AssertTrash_(ss,p.id); // kiểm tra lại ngay trước thao tác phá hủy
  th23CheckConfigWrite_(ss,ctx.ids.filter(id=>id!==p.id),ctx.ids);
  th23CheckRange_(ctx.sh.getRange(row,1,5,ctx.sh.getMaxColumns()),'Xóa 5 hàng');
  ctx.sh.deleteRows(row,5);SpreadsheetApp.flush();
  p.stage='deleted';th23Json_(TH23.pending,p);
  th23FinalizeRemoval_(ss,p);return 'Đã lưu và loại '+snap.name;
}
function th23RemoveCore_(ss,confirmedIds) {
  const messages=[],errors=[];let count=0;
  if(th23Pending_())messages.push(th23ResumeRemoval_(ss));
  const start=Date.now();
  for(const id of confirmedIds) {
    if(Date.now()-start>TH23.limitMs){errors.push('Chạm giới hạn thời gian; xác nhận lại phần còn lại.');break;}
    try {
      th23AssertTrash_(ss,id);
      const ctx=th23MasterContext_(ss,true);if(!ctx.ids.includes(id))continue;
      if(ctx.idx.errors.length||ctx.idx.blocked.has(id))throw Error('Bảng có khối lệch, chưa loại khách.');
      const row=ctx.idx.map[id];if(!row)throw Error('Không tìm được khối 5 hàng để lưu lịch sử.');
      th23Snapshot_(ss,ctx,id,row);
      const h=th23History_(ss),p={id,token:Utilities.getUuid(),historyRow:Math.max(3,h.getLastRow()+2),time:new Date().toISOString(),stage:'prepared'};
      th23Json_(TH23.pending,p);messages.push(th23ResumeRemoval_(ss));count++;
    }catch(e){errors.push(id+': '+msg_(e));if(th23Pending_())break;}
  }
  if(!th23Pending_()){SpreadsheetApp.flush();try{messages.push(th23RefreshPaidCore_(ss));}catch(e){errors.push(msg_(e));}}
  return 'Đã xử lý '+count+' khách. '+messages.join(' | ')+(errors.length?' | Lỗi: '+errors.join('; '):'');
}
function th23LenhLoaiKhachDaXoa() {
  const ss=active_(),ui=SpreadsheetApp.getUi();
  if(th23Pending_()) {
    if(ui.alert('PHỤC HỒI GIAO DỊCH','Có giao dịch đã xác nhận trước đó chưa hoàn tất. Tiếp tục kiểm tra và phục hồi?',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
    return run_(ss,()=>th23RemoveCore_(ss,[]));
  }
  const plan=th23TrashList_(ss);
  if(!plan.list.length){const m='Không có file đã xác minh nằm trong thùng rác.'+(plan.errors.length?' | '+plan.errors.join('; '):'');baoTrangThai_(ss,m);return m;}
  const desc=plan.list.map(x=>x.name+' ('+x.id+')').join('\n');
  if(ui.alert('XÁC NHẬN LƯU LỊCH SỬ VÀ LOẠI KHÁCH',desc+'\nChỉ loại sau khi lưu thành công.',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
  return run_(ss,()=>{
    const current=th23TrashList_(ss);
    if(th23TrashToken_(current.list)!==th23TrashToken_(plan.list))throw Error('Danh sách thùng rác đã thay đổi. Chạy lại lệnh để xác nhận.');
    return th23RemoveCore_(ss,plan.list.map(x=>x.id))+(current.errors.length?' | Giữ đăng ký: '+current.errors.join('; '):'');
  });
}
function th23PhoneRemoveCore_(ss,sh) {
  const p=TH23.phone;
  if(th23Pending_()) {
    if(sh.getRange(p.confirm).getValue()!==true){sh.getRange(p.list).setValue('Có giao dịch chưa hoàn tất. Tích xác nhận E9 rồi chạy lệnh 8.');return 'Cần xác nhận phục hồi giao dịch.';}
    sh.getRange(p.confirm).setValue(false);return th23RemoveCore_(ss,[]);
  }
  const plan=th23TrashList_(ss),token=th23TrashToken_(plan.list),old=sh.getRange(p.token).getValue(),confirm=sh.getRange(p.confirm).getValue()===true;
  sh.getRange(p.confirm).setValue(false);
  if(!plan.list.length){sh.getRange(p.list).setValue('Không có file xác minh nằm trong thùng rác. '+plan.errors.join('; '));sh.getRange(p.token).clearContent();return 'Không có khách cần loại.';}
  if(!confirm||old!==token) {
    sh.getRange(p.list).setValue(literal_((plan.list.map(x=>x.name+' | '+x.id).join('\n')+(plan.errors.length?'\nGiữ đăng ký: '+plan.errors.join('; '):'')).slice(0,40000)));
    sh.getRange(p.token).setValue(token);return 'Kiểm tra danh sách E10, tích E9, chạy lại lệnh 8 để xác nhận.';
  }
  const result=th23RemoveCore_(ss,plan.list.map(x=>x.id));sh.getRange(p.token).clearContent();sh.getRange(p.list).setValue(literal_(result.slice(0,40000)));return result;
}

// 6. Điều khiển và trigger định kỳ. Không tạo thêm onEdit tại đây.
function th23NormalizePhoneCommand_(value) {
  const command=chuanHoaChuoi1Dong_(value);
  // Tương thích lựa chọn B2 của bản V2.3 trước khi bổ sung chữ "5 phút".
  return command==='Bật đồng bộ tự động'?TH23.commands[9]:command;
}
function th23EnsurePhoneCell_(sh,a,label,type) {
  const c=sh.getRange(a);if(c.isPartOfMerge()||!c.canEdit())throw Error('Ô điều khiển không an toàn: '+a);
  if(c.getFormula())throw Error('Ô điều khiển có công thức: '+a);
  if(type==='label'&&!th23Blank_(c.getValue())&&c.getValue()!==label)throw Error('Ô nhãn đã có dữ liệu: '+a);
  if(type==='checkbox'&&!th23Blank_(c.getValue())&&typeof c.getValue()!=='boolean')throw Error('Ô checkbox có dữ liệu khác: '+a);
  return c;
}
function th23PreparePhoneCore_(ss) {
  let sh=ss.getSheetByName(CFG.shDienThoai),made=false;
  if(!sh){sh=ss.insertSheet(CFG.shDienThoai);made=true;}
  th23EnsureCols_(sh,5);ensureRows_(sh,11);
  const labels={'A1':'THAO TÁC ĐIỆN THOẠI – TỔNG HỢP','A2':'Lệnh','A6':'Thực hiện','A7':'Kết quả','D2':'Vị trí bước','D3':'Mô tả bước mới','D4':'Xác nhận xóa bước','D6':'Bật đồng bộ 5 phút','D7':'Đồng bộ thành công gần nhất','D8':'Trạng thái đồng bộ','D9':'Xác nhận loại khách','D10':'Danh sách cần xác nhận','D11':'Mã xác nhận (hệ thống)'};
  for(const [a,v] of Object.entries(labels)) {
    // Với sheet đã tồn tại, A1/A2/A6/A7 có thể là tiêu đề trang trí do người dùng đặt.
    if(!made&&/^A/.test(a))continue;
    th23EnsurePhoneCell_(sh,a,v,'label');
  }
  const marker=sh.getRange('D6').getNote();
  const owned=marker==='[TH_V23_PHONE]';
  for(const a of ['B2','B6','B7','E2','E3','E4','E6','E7','E8','E9','E10','E11']) {
    const c=sh.getRange(a);if(!c.canEdit()||c.isPartOfMerge()||c.getFormula())throw Error('Ô điều khiển không an toàn '+a);
    if(!owned&&/^E(?:6|7|8|9|10|11)$/.test(a)&&(!th23Blank_(c.getValue())||c.getNote()||c.getDataValidation()))throw Error('Vùng bổ sung đã có dữ liệu tại '+a+'; không ghi đè.');
  }
  for(const n of [2,3,4])if(th23Blank_(sh.getRange('D'+n).getValue())&&!th23Blank_(sh.getRange('E'+n).getValue()))throw Error('E'+n+' có dữ liệu chưa xác minh; không tự nhận làm tham số.');
  for(const a of ['B6','E4','E6','E9'])th23EnsurePhoneCell_(sh,a,'','checkbox');
  for(const [a,v] of Object.entries(labels))if(made||!/^A/.test(a))sh.getRange(a).setValue(v);
  sh.getRange('D6').setNote('[TH_V23_PHONE]');
  const b2=sh.getRange('B2'), oldCommand=b2.getValue(), command=th23NormalizePhoneCommand_(oldCommand);
  b2.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TH23.commands,true).setAllowInvalid(false).build());
  const staleCommand=!th23Blank_(oldCommand)&&!TH23.commands.includes(command);
  if(staleCommand)b2.clearContent();
  else if(TH23.commands.includes(command)&&oldCommand!==command)b2.setValue(command);
  const checkbox=SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build();
  for(const a of ['B6','E4','E6','E9'])sh.getRange(a).setDataValidation(checkbox);
  sh.getRange('B6').setValue(false);sh.getRange('E4').setValue(false);sh.getRange('E9').setValue(false);
  sh.getRange('E6').setValue(props_().getProperty(TH23.auto)==='1');
  const last=props_().getProperty(TH23.last);if(last)sh.getRange('E7').setValue(new Date(last)).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  sh.getRange('E11').clearContent();
  if(made){sh.setColumnWidth(1,190);sh.setColumnWidth(2,340);sh.setColumnWidth(4,245);sh.setColumnWidth(5,420);sh.getRange('A1:E1').setFontWeight('bold');sh.getRange('B7').setWrap(true);sh.getRange('E8:E10').setWrap(true);}
  th23SetProp_(TH23.master,ss.getId());
  return 'Đã thiết lập vùng điều khiển V2.3 ('+TH23.commands.length+' lệnh B2). Giữ nguyên Trang tính2 và trigger onEdit hiện có.'+(staleCommand?' Lựa chọn B2 cũ không hợp lệ đã được bỏ; chọn lại lệnh.':'');
}
function th23AutoCore_(ss,enable) {
  if(enable)th23NoPending_();
  const sh=sheet_(ss,CFG.shDienThoai),p=TH23.phone;
  if(sh.getRange('D6').getNote()!=='[TH_V23_PHONE]')throw Error('Cần thiết lập vùng điều khiển V2.3 trước.');
  const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===TH23.clockHandler&&t.getEventType()===ScriptApp.EventType.CLOCK);
  const oldUid=props_().getProperty(TH23.clock);
  if(enable) {
    if(oldUid&&!triggers.some(t=>t.getUniqueId()===oldUid))throw Error('Trigger đã đăng ký nhưng tài khoản hiện tại không thấy. Dùng tài khoản đã tạo trigger để tránh tạo trùng, hoặc chạy "Nhận đồng bộ tự động về tài khoản này".');/*[WEB] gợi ý lệnh bàn giao*/
    let keeper=triggers.find(t=>t.getUniqueId()===oldUid)||triggers[0],created=false;
    if(!keeper){keeper=ScriptApp.newTrigger(TH23.clockHandler).timeBased().everyMinutes(5).create();created=true;}
    try{props_().setProperties({[TH23.master]:ss.getId(),[TH23.clock]:keeper.getUniqueId(),[TH23.auto]:'1'},false);}
    catch(e){if(created)ScriptApp.deleteTrigger(keeper);throw e;}
    triggers.filter(t=>t.getUniqueId()!==keeper.getUniqueId()).forEach(t=>ScriptApp.deleteTrigger(t));
    sh.getRange(p.auto).setValue(true);th23Report_(ss,'Đã bật lịch đồng bộ 5 phút.');return 'Đã bật đồng bộ tự động 5 phút/lần.';
  }
  th23SetProp_(TH23.auto,'0');sh.getRange(p.auto).setValue(false);
  for(const t of triggers)ScriptApp.deleteTrigger(t);
  if(!oldUid||triggers.some(t=>t.getUniqueId()===oldUid))props_().deleteProperty(TH23.clock);
  th23InvalidateCycle_();th23Report_(ss,'Đã tắt đồng bộ tự động.');
  return 'Đã tắt đồng bộ tự động; đồng bộ thủ công vẫn hoạt động.'+(oldUid&&!triggers.some(t=>t.getUniqueId()===oldUid)?' Trigger thuộc tài khoản khác đã bị vô hiệu bằng trạng thái; muốn bật lại dưới tài khoản này thì chạy "Nhận đồng bộ tự động về tài khoản này".':'');
}
function th23LenhBatTuDong(){const ss=active_();return run_(ss,()=>th23AutoCore_(ss,true));}
function th23LenhTatTuDong(){const ss=active_();return run_(ss,()=>th23AutoCore_(ss,false));}
function th23DongBoTheoLich(e) {
  // Không dùng getActiveSpreadsheet() cho lịch; chỉ mở master đã lưu và xác minh UID.
  const p=props_();if(p.getProperty(TH23.auto)!=='1'||!e||String(e.triggerUid)!==p.getProperty(TH23.clock))return;
  const id=p.getProperty(TH23.master);if(!id)throw Error('Thiếu ID Bảng Tổng Hợp cho trigger.');
  const ss=SpreadsheetApp.openById(id),lock=LockService.getDocumentLock();
  if(!lock||!lock.tryLock(1000)){console.log('Bỏ kỳ lịch: hệ thống đang bận.');return;}
  try {
    if(p.getProperty(TH23.auto)!=='1'||String(e.triggerUid)!==p.getProperty(TH23.clock))return;
    th23SyncCore_(ss,true);SpreadsheetApp.flush();
  }catch(err){th23Report_(ss,'Lỗi đồng bộ tự động: '+msg_(err));console.error(err);throw err;}
  finally{lock.releaseLock();}
}
function th23PhoneAutoEdit_(e) {
  // Gọi ở đầu onEditTongHopDaCapQuyen sau khi kiểm tra triggerUid của V2.1.
  if(!e||!e.range||String(e.triggerUid)!==props_().getProperty(CFG.keyTrigger))return false;
  const sh=e.range.getSheet();if(sh.getName()!==CFG.shDienThoai||e.range.getA1Notation()!==TH23.phone.auto)return false;
  const enable=String(e.value).toUpperCase()==='TRUE';
  try {run_(e.source,()=>th23AutoCore_(e.source,enable));}
  finally {sh.getRange(TH23.phone.auto).setValue(props_().getProperty(TH23.auto)==='1');}
  return true;
}
function th23PhoneCommandCore_(ss,sh,command) {
  switch(th23NormalizePhoneCommand_(command)) {
    case TH23.commands[6]:return th23ScanCore_(ss,true);
    case TH23.commands[7]:return th23PhoneRemoveCore_(ss,sh);
    case TH23.commands[8]:return th23SyncDropdownCore_(ss);
    case TH23.commands[9]:return th23AutoCore_(ss,true);
    case TH23.commands[10]:return th23AutoCore_(ss,false);
    case TH23.commands[11]:return th23SetPaidCore_(ss,true);
    case TH23.commands[12]:return th23SetPaidCore_(ss,false);
    case TH23.commands[13]:return th23RepairAllFinanceCore_(ss);
    default:throw Error('Chưa chọn lệnh hợp lệ tại B2.');
  }
}
function th23AppendMenu_(menu) {
  return menu.addItem('7. '+TH23.commands[6],'th23LenhNangCapVaQuet')
    .addItem('8. '+TH23.commands[7],'th23LenhLoaiKhachDaXoa')
    .addItem('9. '+TH23.commands[8],'th23LenhDongBoDropdown')
    .addSeparator().addItem(TH23.commands[9],'th23LenhBatTuDong')
    .addItem(TH23.commands[10],'th23LenhTatTuDong')
    .addItem(TH23.commands[11],'th23LenhAnTatToan').addItem(TH23.commands[12],'th23LenhHienTatToan')
    .addItem(TH23.commands[13],'th23LenhChuanHoaTaiChinh');
}

// 7. Điểm nối thêm/bớt bước, giữ N10:N12 cố định và giữ dữ liệu hàng 13+.
function th23AfterSourceStep_(sh,n) {
  danhLaiSoBuocKhach_(sh,n);const l=layoutKhach_(sh),ss=sh.getParent();
  // N10:N12 là metadata cố định, không dịch cùng bước. Chỉ sửa công thức cảnh báo.
  const label=th23Norm_(sh.getRange('L10').getDisplayValue());
  if(label.includes('canh bao su co')){
    const last=colToA1_(CFG.gocColBuoc1+n-1);
    th23SetFormulaSafe_(sh.getRange('N10'),'=IF(COUNTIF(N8:'+last+'8,"Sự cố")>0,"Sự cố","Không")');
  }
  // Các khách V2.1 chưa có ba cột tài chính vẫn được giữ chức năng thêm/bớt bước.
  // Không ghi đè dữ liệu khác nếu thiếu tiêu đề mới; lệnh 7 bổ sung sau.
  let fc;
  try{fc=th23FinanceCols_(sh,l);}catch(e){console.warn(ss.getName()+': '+msg_(e));return;}
  const repair=th23RepairCustomerFinance_(ss,sh,l,true);
  th23RepairFinanceSheet_(ss,sh,l,repair.fc,null,false);
}
function th23InsertSourceStep_(sh,pos,desc,n) {
  const c=CFG.gocColBuoc1+pos-1;
  if(sh.getLastColumn()>=sh.getMaxColumns())sh.insertColumnsAfter(sh.getMaxColumns(),1);
  // Hàng 10–12 không cần dịch: chứa metadata cố định của hệ thống V2.3.
  sh.getRange(1,c,9,1).insertCells(SpreadsheetApp.Dimension.COLUMNS);
  const src=pos>1?c-1:c+1;
  copyStepStyle_(sh.getRange(1,src,9,1),sh.getRange(1,c,9,1));
  copyFormulaOnly_(sh.getRange(1,src,4,1),sh.getRange(1,c,4,1));
  sh.getRange(4,c).setValue(literal_(desc));sh.getRange(5,c,5,1).clearContent();
  th23AfterSourceStep_(sh,n+1);
}
function th23DeleteSourceStep_(sh,pos,n) {
  sh.getRange(1,CFG.gocColBuoc1+pos-1,9,1).deleteCells(SpreadsheetApp.Dimension.COLUMNS);
  th23AfterSourceStep_(sh,n-1);
}
function th23AfterMainStructureCore_(ss) {
  th23InvalidateCycle_();const ctx=th23MasterContext_(ss,true);
  for(const row of Object.values(ctx.idx.map))th23WriteFinance_(ctx.sh,row,ctx.l,undefined);
  th23FormatMain_(ctx.sh,ctx.l,ctx.idx);th23ExtendStatusRules_(ctx.sh,ctx.l,ctx.idx.end);
  SpreadsheetApp.flush();return th23RefreshPaidCore_(ss);
}
function th23RepairTemplateCore_(ss) {
  th23NoPending_();const main=layoutTongHop_(sheet_(ss,CFG.shTongHop)),t=th23Template_(ss,main);
  const repair=th23RepairCustomerFinance_(t.f,t.sh,t.l,false),warnings=repair.warning.slice();
  const w=th23RepairFinanceSheet_(t.f,t.sh,t.l,repair.fc,null,false);if(w)warnings.push(w);
  return 'Đã chuẩn hóa công thức File Mẫu.'+(warnings.length?' | '+warnings.join('; '):'');
}
function th23RepairAllFinanceCore_(ss) {
  th23NoPending_();const ctx=th23MasterContext_(ss,false),t=th23Template_(ss,ctx.l),warnings=[];let ok=0;
  warnings.push(th23RepairTemplateCore_(ss));
  for(const id of ctx.ids)try{
    if(issues_()[id]||DriveApp.getFileById(id).isTrashed()===true)throw Error('File có lỗi cấu trúc hoặc ở thùng rác.');
    const f=SpreadsheetApp.openById(id),sh=sheet_(f,CFG.shGocKhach),l=layoutKhach_(sh);checkCompatible_(ctx.l,l,f.getName());
    const repair=th23RepairCustomerFinance_(f,sh,l,true);const w=th23RepairFinanceSheet_(f,sh,l,repair.fc,t.f,true);th23FillId_(f,sh);
    repair.warning.forEach(x=>warnings.push(f.getName()+': '+x));if(w)warnings.push(f.getName()+': '+w);ok++;
  }catch(e){warnings.push((ctx.names[id]||id)+': '+msg_(e));}
  return 'Chuẩn hóa tài chính '+ok+'/'+ctx.ids.length+' khách. '+warnings.join(' | ');
}
function th23LenhChuanHoaTaiChinh() {
  const ss=active_();return run_(ss,()=>th23RepairAllFinanceCore_(ss));
}
function th23BeforeResetCore_(ss) {
  th23NoPending_();th23SetProp_(TH23.paid,'0');th23RefreshPaidCore_(ss);th23InvalidateCycle_();props_().deleteProperty(TH23.scanCursor);th23ClearStamps_();
}

// Định dạng kế thừa V2.1, chỉ bỏ nền vàng của Link gốc; giữ nền trang trí khác.
function th23FormatMain_(sh,l,index) {
  const rows=Object.values(index.map).sort((a,b)=>a-b);if(!rows.length)return;
  let segment=[],start=0;
  function flush(){if(segment.length)sh.getRange(start,1,segment.length,1).setValues(segment);segment=[];}
  const main=[],sub=[],dates=[],money=[],yellow=[],links=[];
  const first=colToA1_(CFG.colBuoc1),last=colToA1_(CFG.colBuoc1+l.n-1);
  rows.forEach((r,i)=>{
    if(!segment.length||r!==start+segment.length){flush();start=r;}
    for(let j=0;j<5;j++)segment.push([i+1]);
    main.push('B'+r);sub.push('B'+(r+1)+':B'+(r+4));dates.push(first+r+':'+last+r);
    const m=r+1;money.push(first+m+':'+last+m);
    [l.colGiaTri,l.colDaTT,l.colConNo].forEach(c=>money.push(colToA1_(c)+m));
    if(l.linkCol>=3&&l.linkCol<=l.colConNo){
      if(l.linkCol>3)yellow.push('C'+m+':'+colToA1_(l.linkCol-1)+m);
      if(l.linkCol<l.colConNo)yellow.push(colToA1_(l.linkCol+1)+m+':'+colToA1_(l.colConNo)+m);
    }else yellow.push('C'+m+':'+colToA1_(l.colConNo)+m);
    links.push(r,r+1);
  });flush();
  sh.getRangeList(main).setFontWeight('bold').setFontColor(CFG.mauChuKhachChinh).setBackground(CFG.mauNenKhachChinh);
  sh.getRangeList(sub).setFontWeight('normal').setFontColor(CFG.mauChuKhachPhu).setBackground(CFG.mauNenKhachPhu);
  sh.getRangeList(dates).setNumberFormat('dd/mm/yyyy');sh.getRangeList(money).setNumberFormat('#,##0');
  if(yellow.length)sh.getRangeList(yellow).setBackground(CFG.mauNenTienLienQuan);
  // Chỉ đọc từ hàng Link gốc đầu tiên đến hàng Link gốc cuối cùng.
  // Chỉ số mảng là tọa độ tương đối với chính vùng đọc, không theo thứ tự khách.
  const bgStart=links[0],bgEnd=links[links.length-1];
  const bg=sh.getRange(bgStart,l.linkCol,bgEnd-bgStart+1,1).getBackgrounds(),clear=[];
  for(const r of links) {
    const offset=r-bgStart;
    if(offset<0||offset>=bg.length)throw Error('Chỉ số nền Link gốc ngoài vùng đọc: '+r);
    if(String(bg[offset][0]).toUpperCase()===CFG.mauNenTienLienQuan.toUpperCase())clear.push(colToA1_(l.linkCol)+r);
  }
  if(clear.length)sh.getRangeList(clear).setBackground(null);
}
