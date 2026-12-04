// Nội dung ban đầu của document config/app, lấy từ File Mẫu V2.3 (hàng 4, danh sách chọn N7:X8).
// Sau khi đã tạo config/app trên Firestore thì app đọc từ đó; file này chỉ dùng để khởi tạo và để test.
export const DEFAULT_CONFIG = Object.freeze({
  steps: [
    'Nhận đơn từ KH, hẹn ngày đi đo',
    'Đi đo và lấy số liệu',
    'Làm báo giá và nhận cọc',
    'Đặt kính nhà máy, hẹn ngày giao, báo thợ TC',
    'Đặt vật tư, báo thợ xuống hàng',
    'Nhận giao hàng, thanh toán/ứng lần 2',
    'Thi công và báo sự cố',
    'Hoàn thiện và làm biên bản bàn giao',
    'Nhận thanh toán (hẹn ngày tất toán)',
    'Nhắc khách ngày tất toán',
    'Nhận tiền tất toán',
  ].map((title, i) => ({ id: 's' + String(i + 1).padStart(2, '0'), title })),
  statuses: ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'],
  assignees: ['Tuấn', 'Phú', 'Tuyền', 'Hải', 'Hoàng', 'Kế Toán'],
  infoOptions: { glassType: [], stairType: [] },
});
