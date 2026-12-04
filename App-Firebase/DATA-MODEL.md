# Cấu trúc dữ liệu (Firestore)

Có bốn collection. Tên trường viết bằng tiếng Anh, còn nhãn tiếng Việt nằm trong code (`public/js/domain.js`) và trong `config/app`.

```
users/{email}              Ai được vào app, với vai trò gì
config/app                 Danh sách bước, trạng thái, người phụ trách, gợi ý nhập liệu
customers/{customerId}     Mỗi khách một document: thông tin, tiền, 11 bước
auditLog/{customerId}_v{n} Nhật ký: mỗi lần lưu một khách tạo đúng một dòng
```

## `users/{email}`

ID của document là email Google **viết thường**. Admin thêm email trước, người đó đăng nhập là vào được ngay. Cách này không cần biết UID.

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `role` | `"viewer" \| "staff" \| "admin"` | Giống `TH_WEB_USERS` hiện nay. viewer: chỉ xem. staff: sửa khách. admin: sửa cả cấu hình và người dùng |
| `name` | string | Tên hiển thị |

Admin đầu tiên phải tạo tay trong Firebase Console.

## `config/app`

```js
{
  steps: [ { id: "s01", title: "Nhận đơn từ KH, hẹn ngày đi đo" }, … ],   // thứ tự = thứ tự bước
  statuses: ["Chưa làm", "Đang làm", "Đang chờ", "Đã xong", "Sự cố", "Đã hủy"],
  assignees: ["Tuấn", "Phú", …],
  infoOptions: { glassType: [ … ], stairType: [ … ] }                      // gợi ý, không bắt buộc
}
```

- **Bước được nhận diện bằng `id`, không theo vị trí.** Khi chèn một bước vào giữa, bước mới nhận id mới (ví dụ `s12`), còn dữ liệu cũ của khách không phải dời cột như trên Sheets. Không bao giờ dùng lại id đã xóa.
- `statuses` là danh sách bắt buộc: trạng thái bước chỉ được chọn trong danh sách này. `assignees` chỉ là gợi ý, vẫn gõ được tên khác, vì danh sách nhân viên có thể thay đổi.

## `customers/{customerId}`

`customerId` do Firestore tự sinh. Với khách chuyển từ Sheets sang, dùng luôn File ID của file khách làm `customerId` để đối chiếu cho dễ.

| Trường | Kiểu | Tương ứng trên Sheets |
|---|---|---|
| `info.name` | string, bắt buộc | C5 Khách hàng |
| `info.address` | string | C6 Địa chỉ thi công |
| `info.glassType` | string | C7 Chủng loại kính |
| `info.stairType` | string | C8 Loại Sập |
| `info.installDate` | string | C9 Ngày lắp đặt |
| `info.remark` | string, nhiều dòng | C10 Lưu ý |
| `driveFolderUrl` | string | N11 Link thư mục ảnh/video |
| `sheetFileId` | string | File Sheets của khách (báo giá, in ấn). Rỗng nếu không có |
| `total` | number \| null | Tổng giá trị đơn hàng. `null` = chưa xác định |
| `steps.{stepId}.date` | string | Hàng "Ngày". Dạng `YYYY-MM-DD`, hoặc chữ tự do như trên Sheets |
| `steps.{stepId}.amount` | number \| null | Hàng "Tiền liên quan" |
| `steps.{stepId}.assignee` | string | Hàng "Người phụ trách" |
| `steps.{stepId}.status` | string | Hàng "Trạng thái công việc" |
| `steps.{stepId}.note` | string | Hàng "Ghi chú riêng" |
| `archived` | bool | Ẩn khách thay vì xóa |
| `version` | int | Tăng 1 mỗi lần lưu, bắt đầu từ 1 |
| `createdAt`, `createdBy` | timestamp, email | |
| `updatedAt`, `updatedBy` | timestamp, email | |

Bước chưa có dữ liệu thì không có key trong `steps`. Ô trống lưu là `""`, riêng tiền trống lưu là `null`.

### Những giá trị không lưu mà tính ra (trong `summarize()`)

Các giá trị dưới đây được tính lại mỗi lần cần, vì lưu sẵn thì dễ bị lệch với dữ liệu gốc:

- **Đã thanh toán** = tổng `amount` của các bước, giống công thức `=SUM(N6:X6)`.
- **Còn nợ** = `total − đã thanh toán`. Nếu `total` là `null` thì hiện "Chưa xác định".
- **Tất toán** = `total > 0` và còn nợ `= 0`.
- **Bước hiện tại** = bước cuối cùng có ít nhất một ô có dữ liệu.
- **Sự cố** = có bước nào đang ở trạng thái "Sự cố".

Vài trăm khách mỗi năm thì tải hết về máy rồi tính vẫn nhanh.

## `auditLog/{customerId}_v{version}`

| Trường | Kiểu |
|---|---|
| `customerId` | string |
| `version` | int, bằng `version` mới của khách |
| `by` | email |
| `at` | timestamp |
| `changes` | `[{ path, before, after }]` |

ID của mỗi dòng nhật ký được ghép từ ID khách và `version`. Nhờ vậy, rules buộc **mỗi lần lưu khách phải kèm đúng một dòng nhật ký** trong cùng một lần ghi. Nếu thiếu nhật ký, cả lần ghi bị từ chối.

## Lưu và kiểm tra xung đột (giống web hiện tại)

1. Lúc mở form, app nhớ giá trị cũ của từng ô.
2. Lúc lưu, app gửi danh sách thay đổi `[{ path: "steps.s03.status", old, value }]`.
3. `applyChanges()` chạy trong **transaction** của Firestore. Nó đọc document mới nhất và so từng ô: nếu giá trị hiện tại khác `old`, nghĩa là người khác vừa sửa đúng ô đó, thì báo xung đột và không ghi gì. Các ô người khác sửa nhưng mình không đụng tới thì không tính là xung đột.
4. Nếu không có xung đột, app ghi document khách với `version + 1` và ghi một dòng nhật ký, cả hai trong cùng một transaction.

Chế độ offline của Firestore không chạy được transaction khi mất mạng, nên **thao tác lưu cần có mạng**. Xem dữ liệu thì vẫn được khi mất mạng. Lựa chọn này đúng với quyết định "online + bộ nhớ đệm".
