# Thành Kính V3 – Các điểm cần anh/chị chốt

Ngày gửi: 08/12/2026

Phần mềm Thành Kính V3 đang được làm theo từng giai đoạn. Một số điểm dưới đây cần anh/chị quyết định trước khi làm tiếp phần bản in, thu chi, vật tư và chuyển dữ liệu khách cũ.

Cách trả lời: đánh dấu vào ô ☐ của phương án anh/chị chọn và ghi thêm ý kiến nếu có. Phương án có chữ “(Đề xuất)” là cách bên làm phần mềm khuyên dùng. Câu nào anh/chị chưa trả lời thì phần mềm tạm làm theo đề xuất, sau này vẫn đổi được.

**Ba câu đầu (1, 2, 3) cần chốt sớm nhất** vì ảnh hưởng tới phần đang làm.

## Tóm tắt

| **Câu** | **Nội dung** | **Đề xuất** | **Mức độ** |
|---|---|---|---|
| 1 | Bản in chứng từ: giữ y hệt hay làm gọn | Giữ y hệt bố cục cũ | Gấp |
| 2 | Nhân viên có quyền sửa file dữ liệu | Đồng ý, kèm biện pháp bảo vệ | Gấp |
| 3 | Duyệt bản thiết kế giao diện | Duyệt | Gấp |
| 4 | Cách làm tròn tiền | Chỉ làm tròn tổng |  |
| 5 | Cách nhập đơn giá | Một giá chung, sửa riêng khi cần |  |
| 6 | Tiền theo bước → phiếu thu | Dùng phiếu thu |  |
| 7 | Mã công trình | TK-26-031 |  |
| 8 | Chuyển khách cũ sang hệ mới | Khách chưa tới Bước 4 |  |
| 9 | Tấm không có ký hiệu tầng (“nhóm M”) | Theo kiểu lắp Phủ bì |  |
| 10 | Sập sơn ngoài: quy trình cắt phôi sơn | Cần anh/chị mô tả |  |
| 11 | Mặt trước: tấm nào là trán, tấm nào là sườn | Thợ đánh dấu khi nhập số đo |  |
| 12 | Nhà cung cấp và tồn kho vật tư | Có danh sách NCC, chưa quản lý tồn kho |  |

## Phần A. Cần chốt sớm

### Câu 1. Bản in chứng từ

Hiện nay mỗi khách có 5 sheet in: Bảng Số Liệu Gốc, Bảng Chốt Báo Giá Khách Hàng, Bảng Đặt Hàng Nhà Máy, In Bảng Kê và Biên Bản. Trong hệ mới, số đo chỉ nhập một lần; các bản in được tạo ra từ số đo đó khi bấm In.

Anh/chị muốn bản in trông như thế nào?

**Chọn một phương án:**

- [x] **A.** Giữ y hệt bố cục 5 sheet hiện nay. Dễ đối chiếu với file cũ khi nghiệm thu.  **(Đề xuất)**
- [ ] **B.** Làm gọn lại: trang 1 báo giá gộp theo tầng (mỗi tầng một dòng tổng), trang 2 là chi tiết từng tấm.
- [ ] **C.** Có cả hai, chọn kiểu khi bấm In (làm A trước, B làm thêm sau).

**Ý kiến / ghi chú của anh/chị:**

Biên bản và bản kê thì có bổ xung phần đánh chữ và giữ liệu công nợ, ngày…Real time

### Câu 2. Quyền của nhân viên trên file dữ liệu

Nhân viên đăng nhập phần mềm bằng Gmail cá nhân. Để phần mềm biết ai đang làm gì (ghi đúng tên người sửa, người thu tiền), mỗi người chạy phần mềm bằng tài khoản của chính mình. Vì vậy mỗi nhân viên phải được cấp quyền Chỉnh sửa trên file dữ liệu trung tâm.

Nhân viên không cần mở file này, mọi thao tác làm trên phần mềm. Rủi ro là có người tự mở file và sửa tay. Để giảm rủi ro, phần mềm sẽ: ẩn và khóa cảnh báo các bảng dữ liệu; ghi nhật ký ai sửa gì, lúc nào; sao lưu tự động mỗi ngày và khôi phục được bản cũ; có lệnh “Kiểm tra dữ liệu” để phát hiện chỗ bị sửa tay.

**Chọn một phương án:**

- [x] **A.** Đồng ý cấp quyền Chỉnh sửa cho nhân viên, kèm các biện pháp bảo vệ ở trên.  **(Đề xuất)**
- [ ] **B.** Chuyển công ty sang Google Workspace (tài khoản email công ty, có trả phí hằng tháng); khi đó nhân viên không cần quyền sửa file.
- [ ] **C.** Làm cách đăng nhập riêng bằng mã nhân viên và mật khẩu (tốn thêm thời gian làm, phải tự quản lý mật khẩu).

**Ý kiến / ghi chú của anh/chị:**

### Câu 3. Duyệt bản thiết kế giao diện

Bản thiết kế 7 màn hình chính (Hôm nay, Công trình, trang công trình, Số đo, Báo giá, Thu chi, điện thoại) xem tại đường link sau (cần đăng nhập Claude):

[https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE](https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE)

Các màn Hôm nay, Công trình, Tiến độ và Số đo đã chạy thử được trên bản V3.

**Chọn một phương án:**

- [x] **A.** Duyệt, làm tiếp theo thiết kế này.  **(Đề xuất)**
- [ ] **B.** Duyệt, nhưng cần sửa một số chỗ (ghi bên dưới).
- [ ] **C.** Chưa duyệt, cần gặp trao đổi lại.

**Ý kiến / ghi chú của anh/chị:**

## Phần B. Tính tiền và dữ liệu

### Câu 4. Làm tròn tiền

Khi tính thành tiền (m² × đơn giá), số tiền thường có số lẻ. Ví dụ công trình Đồng Hải Phát: tổng chưa làm tròn là 78.046.340,02 đ.

**Chọn một phương án:**

- [x] **A.** Chỉ làm tròn số tổng cuối cùng → 78.046.340 đ, giống file hiện nay.  **(Đề xuất)**
- [ ] **B.** Làm tròn từng dòng (hoặc từng tầng) rồi cộng lại → có thể lệch vài đồng, ví dụ 78.046.342 đ.

**Ý kiến / ghi chú của anh/chị:**

### Câu 5. Cách nhập đơn giá

Một công trình có nhiều tầng (T1, T2…, Phủ bì). Hiện nay đơn giá được gõ ở từng dòng trên bảng báo giá.

**Chọn một phương án:**

- [x] **A.** Nhập một đơn giá chung cho cả công trình; tầng hoặc tấm nào khác giá thì sửa riêng tầng/tấm đó.  **(Đề xuất)**
- [ ] **B.** Mỗi tầng bắt buộc nhập đơn giá riêng.

**Ý kiến / ghi chú của anh/chị:**

### Câu 6. Ghi tiền khách trả bằng phiếu thu

Hiện nay tiền khách trả được ghi vào ô “Tiền liên quan” của từng bước (nhận cọc, thanh toán…). Mỗi bước chỉ có một ô, nên khó ghi khi khách trả nhiều lần hoặc trả trước/sau bước.

Hệ mới đề xuất: mỗi lần nhận tiền lập một phiếu thu (ngày, số tiền, người thu, hình thức tiền mặt/chuyển khoản, ghi chú), có thể gắn vào một bước. Tổng đã thu và còn nợ tự cộng từ các phiếu thu; vẫn xem được tiền theo từng bước như cũ.

**Chọn một phương án:**

- [x] **A.** Đồng ý dùng phiếu thu.  **(Đề xuất)**
- [ ] **B.** Giữ cách cũ: mỗi bước một ô tiền.

**Ý kiến / ghi chú của anh/chị:**

### Câu 7. Mã công trình

Mỗi công trình sẽ có một mã ngắn để tìm nhanh và ghi trên chứng từ. Đề xuất dạng TK-26-031: TK = Thành Kính, 26 = năm 2026, 031 = công trình thứ 31 trong năm.

**Chọn một phương án:**

- [x] **A.** Đồng ý dạng TK-26-031.  **(Đề xuất)**
- [ ] **B.** Dùng dạng khác (ghi mẫu bên dưới).

**Ý kiến / ghi chú của anh/chị:**

## Phần C. Chuyển khách cũ sang hệ mới

### Câu 8. Chuyển những khách nào, từ ngày nào

Khi hệ mới chạy chính thức, công trình mới sẽ tạo trên hệ mới. Với khách đang làm dở trên file cũ, phần mềm có thể đọc file cũ để chuyển sang (không sửa file cũ).

Đề xuất: khách chưa tới Bước 4 (Đặt kính nhà máy) thì chuyển sang hệ mới; khách đã qua Bước 4 thì làm nốt trên file cũ cho tới khi xong.

**Chọn một phương án:**

- [ ] **A.** Theo đề xuất: chuyển khách chưa tới Bước 4.  **(Đề xuất)**
- [x] **B.** Chuyển tất cả khách đang làm dở.
- [ ] **C.** Không chuyển; chỉ công trình mới làm trên hệ mới.

**Ý kiến / ghi chú của anh/chị:**

**Ngày bắt đầu dùng hệ mới cho công trình mới:** ......../......../20........

### Câu 9. Tấm kính không có ký hiệu tầng (“nhóm M”)

Trong file Đồng Hải Phát có 8 tấm 466 × 2300 (dòng 50–57) không ghi ký hiệu tầng và nằm ngay sau nhóm Phủ bì. Khi chuyển dữ liệu và tính vật tư, phần mềm cần biết các tấm loại này thuộc nhóm nào.

Hiện nay Bảng Đặt Hàng Nhà Máy không trừ 15 mm cho các dòng này, tức là đang tính như Phủ bì.

**Chọn một phương án:**

- [ ] **A.** Tính như Phủ bì (không trừ kích thước khi đặt nhà máy).  **(Đề xuất)**
- [ ] **B.** Tính như Lọt khung (trừ 15 mm mỗi chiều).
- [ ] **C.** Là loại khác (ghi rõ bên dưới: tên gọi, cách lắp, có dùng sập/keo/bát không).

**Ý kiến / ghi chú của anh/chị:**

Chỉ kich thước trong ô gộp có chữ Tr, hoặc trường hợp tùy chỉnh thì mới không trừ bì

## Phần D. Vật tư và cắt sập

Các câu này dùng cho chức năng “Tính vật tư và sơ đồ cắt sập”. Phần mềm đã tính được số cây sập, keo, bát, V inox theo các quy tắc anh/chị đã chốt; còn các điểm sau chưa có quy tắc.

### Câu 10. Sập sơn ngoài

Với màu sập có sẵn (ghi, trắng, cà phê, đen), phần mềm xếp cắt từ cây nguyên 6 m. Với sập sơn ngoài, hiện phần mềm chỉ đưa số cây để tham khảo và chưa giao bảng cắt cho thợ, vì chưa rõ quy trình.

**Anh/chị cho biết:**

a) Sập sơn ngoài được cắt trước rồi mới mang đi sơn, hay sơn cả cây rồi mới cắt?

b) Khi gửi đi sơn có cần cộng thêm độ dư cho mỗi đoạn hoặc mỗi cây không? Nếu có thì bao nhiêu mm?

c) Đơn gửi sơn cần ghi những gì (màu, số cây/số đoạn, nơi sơn…)?

**Ý kiến / ghi chú của anh/chị:**

Xem lại quy tắc cắt sơn sập:  
Cắt không dài quá 3 mét, vì xưởng sơn k chứa được.  
Cắt không quá 5 loại kích thước bằng nhau, vì thợ sơn không chịu cắt quá nhiều loại.  
Cắt mối kích thước phải dư ít nhất 1cm so với kích thước thật, vì chưa phải mực hệt tại công trình.

### Câu 11. Tấm mặt trước: trán và sườn

Ở các nhóm mặt trước (Tr1–Tr7), số bát phụ thuộc vai trò từng tấm: trán (Cao ≤ 500 mm → 2 bát; Cao > 500 mm → 4 bát), sườn 2 bát. File hiện nay không ghi tấm nào là trán, tấm nào là sườn, nên phần mềm chưa tự biết được.

**Chọn một phương án:**

- [ ] **A.** Khi nhập số đo, người nhập đánh dấu mỗi tấm mặt trước là Trán / Sườn trái / Sườn phải.  **(Đề xuất)**
- [ ] **B.** Phần mềm tự đoán theo quy ước (ghi rõ quy ước bên dưới, ví dụ “dòng đầu của nhóm là trán”).

**Ý kiến / ghi chú của anh/chị:**

Trán: Chiều ngang thường bằng hoặc gần bằng chiều ngang mặt sau, chiều cao thường từ 300-1200. Ít nhất 4 kích thước chiều rộng của 1 tầng là gống nhau ( thì đó là chiều rộng của 2 cạnh trái phải bằng nhau).  
Sườn: Chiều rộng: = 250 - 800 . Ciều cao thì luôn > 2000

### Câu 12. Nhà cung cấp và tồn kho

Hiện phần mềm lập đơn đặt vật tư nhưng giá và nhà cung cấp vẫn phải gõ tay; sập thừa sau khi cắt chỉ được liệt kê, không trừ vào kho.

**Chọn một phương án:**

- [x] **A.** Lập danh sách nhà cung cấp và giá mặc định cho từng loại vật tư; chưa cần quản lý tồn kho.  **(Đề xuất)**
- [ ] **B.** Có danh sách nhà cung cấp và quản lý cả tồn kho (sập thừa được nhập kho và dùng lại cho công trình sau).
- [ ] **C.** Chưa cần, vẫn gõ tay như hiện nay.

**Nếu chọn A hoặc B, anh/chị gửi kèm danh sách nhà cung cấp (tên, số điện thoại, vật tư cung cấp).**

**Ý kiến / ghi chú của anh/chị:**

## Xác nhận

Người chốt: .................................................................    Chức vụ: ......................................

Ngày: ......../......../20........                    Ký tên: ....................................................
