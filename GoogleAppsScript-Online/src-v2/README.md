# src-v2 – Bản phát triển "Thành Kính V2"

Mọi thứ đang làm cho V2 nằm ở đây: code, tài liệu yêu cầu, file mẫu. Bản thật (`../src/`) không bị ảnh hưởng.

Cách tách và các ID của V2: xem [TACH-BAN-V2.md](TACH-BAN-V2.md).

## Thư mục

| Thư mục | Là gì | Đưa lên Google thế nào |
|---|---|---|
| [bang-tong-hop/](bang-tong-hop/) | Script của **Bảng Tổng Hợp V2** + Web App V2 | `clasp push` **trong thư mục này** (Script ID `1P_KhSR…`) |
| [file-mau/](file-mau/) | Script của **File Mẫu** (mỗi file khách sao từ nó): `Mã`, `DieuKhienDienThoai_BoSung`, `VatTu` | Dán tay vào "File Mẫu TEST – V2". Chưa có `.clasp.json` (xem dưới) |
| [tai-lieu/1-yeu-cau/](tai-lieu/1-yeu-cau/) | Yêu cầu của chủ: `docs.txt` (checklist 28 mục), `Checklist_NghiemThu…xlsx` (107 YC, kịch bản E2E), phụ lục nghiệm thu | Không đưa lên |
| [tai-lieu/2-vat-tu/](tai-lieu/2-vat-tu/) | Tính vật tư / cắt sập: đặc tả MS-1.1, bản bàn giao kỹ thuật, code MS-1.1 gốc (ChatGPT), file V3 xlsx | Không đưa lên |
| [tai-lieu/3-file-mau-xlsx/](tai-lieu/3-file-mau-xlsx/) | File Mẫu mới nhất (Bản chuẩn 06-12, BOT Bản gốc: hàng 8 đã tách ô) và công trình thật Đồng HP để đối chiếu | Không đưa lên |

Dùng chung với bản thật (để nguyên chỗ cũ):

- `../ban-goc-truoc-web/`: script gốc trước khi có web, chỉ để đối chiếu, không sửa.
- `../mau-excel/`: Bảng Tổng Hợp V2.3 và File Mẫu V2.3 (28-11, hàng 8 chưa tách).

## Quy tắc

1. **Mỗi dự án Apps Script là một thư mục riêng.** `clasp push` đẩy tất cả file `.gs/.html` trong thư mục lên dự án. Chạy ở `src-v2/` (thư mục cha) hay để lẫn code File Mẫu vào `bang-tong-hop/` sẽ đẩy nhầm `onOpen`/menu của File Mẫu lên Bảng Tổng Hợp.
2. **Tên file giữ đúng tên trên Apps Script** (`Mã.gs`, `4QuanLyKhachHangMoRong.gs`), để `clasp push` không đổi tên hay xóa file trên mạng.
3. **Trước khi push:** `clasp clone` V2 vào thư mục tạm rồi so với thư mục này. Có thể có người sửa thẳng trên trình chỉnh sửa Apps Script.
4. **Tài liệu không chứa code chạy.** Code MS-1.1 gốc trong `tai-lieu/2-vat-tu/` chỉ để tham khảo; bản dùng là `file-mau/VatTu.gs`.
5. Chức năng thử trên V2 đạt → chép sang `../src/` (bản thật), ghi vào nhật ký trong TACH-BAN-V2.md.

## Đưa File Mẫu lên bằng clasp (khi cần)

1. Mở "File Mẫu TEST – V2" → Tiện ích mở rộng → Apps Script → ⚙️ Cài đặt dự án → chép **Mã tập lệnh**.
2. `clasp clone <Mã tập lệnh>` vào thư mục tạm. So các file với `file-mau/`.
3. Chép `.clasp.json` và `appsscript.json` từ thư mục tạm vào `file-mau/`. Từ đó `clasp push` trong `file-mau/`.

Mỗi file khách giữ bản script riêng: đẩy lên File Mẫu chỉ áp dụng cho khách tạo sau.
