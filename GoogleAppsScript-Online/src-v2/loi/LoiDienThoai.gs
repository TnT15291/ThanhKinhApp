/**
 * [TKLoi] Xử lý lệnh từ tab "Thao tác điện thoại" của file khách (bản 05-12 chuyển vào thư viện).
 * Vỏ file khách giữ: tạo tab, cài trigger onEdit (ScriptApp phải chạy trong file), danh sách lệnh B2.
 *   function qldkDtNhanLenh(e) {
 *     TKLoi.dienThoaiNhanLenh(e, {layCu: boNhoCu_, vatTu: typeof vtChay_ === 'function' ? vtChay_ : null});
 *   }
 * vatTu: hàm Tính vật tư của file (VatTu.gs chạy trong file), thư viện không thấy hàm của file nên phải đưa vào.
 */
const DT_ = Object.freeze({ tab: 'Thao tác điện thoại', tieuDe: 'THÊM / XÓA HÀNG ĐỒNG BỘ' });

function dienThoaiNhanLenh(event, tuyChon) {
  tuyChon = tuyChon || {};
  if (!event || event.value !== 'TRUE' || event.range.getA1Notation() !== 'B6') return;
  const tab = event.range.getSheet();
  if (tab.getName() !== DT_.tab || tab.getRange('A1').getValue() !== DT_.tieuDe) return;
  const status = tab.getRange('B7');
  try {
    khoaFile(tab.getParent(), () => dtXuLy_(event, tab, status, tuyChon), 30000);
  } catch (e) {
    if (!e.ban) throw e;
    // [05-12] Bản cũ dùng waitLock ngoài try: hết giờ chờ thì B6 vẫn tích và không báo gì.
    status.setValue('Chưa đổi hàng. Đang có thao tác khác chạy; chờ một lát rồi tích lại B6.');
    event.range.uncheck();
  }
}

function dtXuLy_(event, tab, status, tuyChon) {
  let dangSuaHang = false, laVatTu = false;
  try {
    if (event.range.isChecked() !== true) return;
    const ss = tab.getParent();
    chuyenBoNhoCu_(ss, tuyChon.layCu);
    const pending = status.getNote();
    status.clearNote();
    status.setValue('Đang xử lý…');
    SpreadsheetApp.flush();
    const [lenh, dau, soHoacCuoi, loai] = tab.getRange('B2:B5').getValues().flat();
    if (lenh === 'Tính vật tư') { // [VẬT TƯ 05-12] không đổi hàng, không cần 5 sheet đồng bộ
      laVatTu = true;
      if (typeof tuyChon.vatTu !== 'function') throw new Error('File này chưa có mã VatTu.gs.');
      status.setValue(tuyChon.vatTu(ss).thongBao);
      return;
    }
    const ban = moBan_(ss, true);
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
    event.range.uncheck();
    SpreadsheetApp.flush();
  }
}
