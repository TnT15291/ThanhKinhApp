// Tệp bổ sung cho mã Quản lý Đặt Kính ngày 18/11/2026 | bản tối ưu 05-12-2026.
// [GỘP 05-12] Phần xử lý dùng chung với menu nằm trong Mã.gs (kiemTraBang_, themHangCore_,
// xoaHangCore_, timHangThua_). Tệp này chỉ còn phần nhận lệnh từ sheet Thao tác điện thoại.
// Cần dán CẢ HAI tệp bản 05-12 cùng lúc.
// [VẬT TƯ 05-12] Thêm lệnh "Tính vật tư" (cần tệp VatTu.gs). Lệnh này không đòi kiểm tra 5 sheet đồng bộ.

const TAB_DIEN_THOAI = 'Thao tác điện thoại';
const TIEU_DE_DIEN_THOAI = 'THÊM / XÓA HÀNG ĐỒNG BỘ';
const LENH_DIEN_THOAI = ['Thêm hàng', 'Xóa hàng', 'Xóa hàng thừa', 'Tính vật tư'];
const GOI_Y_DIEN_THOAI = 'Tích B6 mà Kết quả không đổi: file này chưa cài điều khiển. Trên máy tính chọn menu QUẢN LÝ ĐẶT KÍNH → Cài điều khiển điện thoại.';

/**
 * Tạo tab Thao tác điện thoại (nếu chưa có) và cài trigger onEdit cho tài khoản đang chạy.
 * Trigger KHÔNG đi theo khi sao chép file: mỗi file khách cần chạy lệnh này một lần.
 */
function caiTabDieuKhienDienThoai() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  try {
    let tab = ss.getSheetByName(TAB_DIEN_THOAI);
    if (tab && tab.getRange('A1').getValue() !== TIEU_DE_DIEN_THOAI) {
      throw new Error('Tên tab Thao tác điện thoại đang được dùng cho dữ liệu khác.');
    }
    if (!tab) {
      tab = ss.insertSheet(TAB_DIEN_THOAI);
      tab.getRange('A1:A8').setValues([
        [TIEU_DE_DIEN_THOAI], ['Lệnh'], ['Dòng bắt đầu / dòng chèn trước'],
        ['Số hàng thêm / dòng cuối khi xóa'], ['Loại kính (chọn khi cần tạo nhóm)'],
        ['Thực hiện'], ['Kết quả'], ['Lấy số dòng từ Bảng Số Liệu Gốc.']
      ]);
      const validation = SpreadsheetApp.newDataValidation().setAllowInvalid(false);
      tab.getRange('B5').setDataValidation(validation.requireValueInList(['Kính thường', 'Phủ bì'], true).build());
      tab.getRange('B6').insertCheckboxes();
      tab.getRange('A1:B8').setWrap(true);
      tab.setColumnWidth(1, 175);
      tab.setColumnWidth(2, 150);
      tab.getRange('A1:B1').setBackground('#15354A').setFontColor('#FFFFFF').setFontWeight('bold');
      tab.getRange('B2:B6').setBackground('#E5F1FA');
    }
    dtCapNhatLenh_(ss); // [VẬT TƯ 05-12] tab cũ cũng được thêm lệnh Tính vật tư
    // [05-12] Ghi gợi ý cho người dùng điện thoại khi file chưa cài trigger (chỉ ghi vào ô trống).
    if (tab.getRange('A9').getValue() === '') tab.getRange('A9').setValue(GOI_Y_DIEN_THOAI).setWrap(true).setFontColor('#6B7280');
    const daCo =ScriptApp.getUserTriggers(ss).some(trigger => trigger.getHandlerFunction() === 'qldkDtNhanLenh');
    if (!daCo) ScriptApp.newTrigger('qldkDtNhanLenh').forSpreadsheet(ss).onEdit().create();
    ss.setActiveSheet(tab);
    const m = daCo ? 'File này đã cài điều khiển điện thoại từ trước (tài khoản của anh). Không cài thêm.'
                   : 'Đã cài điều khiển điện thoại cho file này. Trên điện thoại: điền B2–B5 rồi tích B6.';
    // Chạy từ trình soạn thảo Apps Script thì không có hộp thoại: ghi ra nhật ký.
    try { SpreadsheetApp.getUi().alert('ĐIỀU KHIỂN ĐIỆN THOẠI', m, SpreadsheetApp.getUi().ButtonSet.OK); }
    catch (_) { console.log(m); }
  } catch (e) {
    console.error(e);
    try { baoLoi_(e); } catch (_) { throw e; }
  }
}

/** [VẬT TƯ 05-12] Danh sách lệnh ô B2 (gọi lại an toàn; tab chưa có thì bỏ qua). */
function dtCapNhatLenh_(ss) {
  const tab = ss.getSheetByName(TAB_DIEN_THOAI);
  if (!tab || tab.getRange('A1').getValue() !== TIEU_DE_DIEN_THOAI) return;
  const cu = tab.getRange('B2').getDataValidation();
  const ds = cu && cu.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST ? cu.getCriteriaValues()[0] : [];
  if (LENH_DIEN_THOAI.every(x => ds.indexOf(x) >= 0)) return;
  tab.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().setAllowInvalid(false)
    .requireValueInList(LENH_DIEN_THOAI, true).build());
}

function qldkDtNhanLenh(event) {
  if (!event || event.value !== 'TRUE' || event.range.getA1Notation() !== 'B6') return;
  const tab = event.range.getSheet();
  if (tab.getName() !== TAB_DIEN_THOAI || tab.getRange('A1').getValue() !== TIEU_DE_DIEN_THOAI) return;
  const status = tab.getRange('B7');
  const lock = LockService.getDocumentLock() || LockService.getScriptLock();
  // [05-12] Bản cũ dùng waitLock ngoài try: hết giờ chờ thì B6 vẫn tích và không báo gì.
  if (!lock.tryLock(30000)) {
    status.setValue('Chưa đổi hàng. Đang có thao tác khác chạy; chờ một lát rồi tích lại B6.');
    event.range.uncheck();
    return;
  }
  let dangSuaHang = false, laVatTu = false;
  try {
    if (event.range.isChecked() !== true) return;
    const pending = status.getNote();
    status.clearNote();
    status.setValue('Đang xử lý…');
    SpreadsheetApp.flush();
    const [lenh, dau, soHoacCuoi, loai] = tab.getRange('B2:B5').getValues().flat();
    if (lenh === 'Tính vật tư') { // [VẬT TƯ 05-12] không đổi hàng, không cần 5 sheet đồng bộ
      laVatTu = true;
      if (typeof vtChay_ !== 'function') throw new Error('File này chưa có mã VatTu.gs.');
      status.setValue(vtChay_(tab.getParent()).thongBao);
      return;
    }
    const ban = moBan_(true);
    if (ban.sheets.length !== 5) throw new Error('Cần đủ 5 sheet dữ liệu.');
    const info = kiemTraBang_(ban);
    if (lenh !== 'Xóa hàng thừa' &&
        (!Number.isInteger(dau) || dau < KINH.dongDau || dau > info.tong || !Number.isInteger(soHoacCuoi))) {
      throw new Error('Kiểm tra lại dòng đầu và số hàng hoặc dòng cuối.');
    }
    let result;
    if (lenh === 'Thêm hàng') {
      if (soHoacCuoi < 1 || soHoacCuoi > KINH.maxThem) throw new Error('Chỉ thêm từ 1 đến ' + KINH.maxThem + ' hàng mỗi lần.');
      const chonNhom = () => {
        if (loai === 'Kính thường') return '1';
        if (loai === 'Phủ bì') return '2';
        throw new Error('Chọn Kính thường hoặc Phủ bì tại ô loại kính.');
      };
      result = themHangCore_(ban, info, dau, soHoacCuoi, chonNhom, () => {
        dangSuaHang = true;
        return true;
      });
    } else if (lenh === 'Xóa hàng') {
      if (soHoacCuoi < dau || soHoacCuoi >= info.tong) throw new Error('Dòng cuối phải từ dòng đầu đến trước dòng TỔNG.');
      const rows = Array.from({length: soHoacCuoi - dau + 1}, (_, i) => dau + i);
      dangSuaHang = true;
      result = xoaHangCore_(ban, info, rows);
    } else if (lenh === 'Xóa hàng thừa') {
      const rows = timHangThua_(ban.goc, info.tong);
      if (rows.length === 0) {
        status.setValue('Không phát hiện hàng thừa.');
        return;
      }
      const signature = rows.join(', ');
      if (dau !== rows.length || pending !== signature) {
        tab.getRange('B3').clearContent();
        status.setNote(signature);
        status.setValue('Sẽ xóa ' + rows.length + ' hàng (' + signature + '). Nhập ' + rows.length + ' tại B3 rồi tích lại để xác nhận.');
        return;
      }
      status.clearNote();
      dangSuaHang = true;
      result = xoaHangCore_(ban, info, rows);
    } else {
      throw new Error('Hãy chọn lệnh tại B2.');
    }
    tab.getRange('B3:B5').clearContent();
    status.clearNote();
    status.setValue(result);
  } catch (error) {
    status.setValue((laVatTu ? 'Chưa tính vật tư. ' : dangSuaHang ? 'Có lỗi khi xử lý. Kiểm tra 5 sheet trước khi thử lại. ' : 'Chưa đổi hàng. ') + error.message);
    console.error(error);
  } finally {
    try {
      event.range.uncheck();
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}
