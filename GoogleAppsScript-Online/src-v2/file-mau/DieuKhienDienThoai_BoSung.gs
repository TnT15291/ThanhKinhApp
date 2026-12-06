// Tệp bổ sung cho mã Quản lý Đặt Kính ngày 18/11/2026 | bản tối ưu 05-12-2026 | vỏ TKLoi 06-12-2026.
// [TKLoi 06-12] Xử lý lệnh điện thoại nằm ở thư viện TKLoi (dienThoaiNhanLenh). Tệp này giữ phần phải chạy
// trong file: tạo tab, cài trigger onEdit, danh sách lệnh B2. Cần Mã.gs bản vỏ TKLoi (hàm boNhoCu_, baoLoi_).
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

/** [TKLoi 06-12] Xử lý lệnh ở thư viện TKLoi (dienThoaiNhanLenh); tệp này chỉ chuyển lệnh sang. */
function qldkDtNhanLenh(event) {
  TKLoi.dienThoaiNhanLenh(event, { layCu: boNhoCu_, vatTu: typeof vtChay_ === 'function' ? vtChay_ : null });
}
