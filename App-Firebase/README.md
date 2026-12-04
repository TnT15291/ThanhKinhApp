# Thành Kính – App Firebase (máy tính + điện thoại)

App mới dạng PWA, dữ liệu đặt trên Firebase. Thư mục này tách hẳn khỏi bản Google Apps Script trong `../GoogleAppsScript-Online/`, và bản Apps Script đó vẫn đang được dùng thật.

- Kế hoạch và tiến độ: [PLAN.md](PLAN.md)
- Cấu trúc dữ liệu, cách kiểm tra xung đột: [DATA-MODEL.md](DATA-MODEL.md)

## Mục tiêu

- **Nhanh:** mỗi thao tác khoảng 0,1–0,3 giây, thay vì chờ 1–3 giây như Apps Script.
- **Một bộ code** chạy được cả máy tính lẫn điện thoại.
- **Không còn giới hạn khoảng 170 khách** như sổ đăng ký trong Document Properties hiện nay.
- Khi mất mạng vẫn mở được app và xem được dữ liệu đã tải. Thao tác lưu thì cần có mạng.

## Đã quyết định (2026-12-03)

- **Online, không làm offline-first.** Nhân viên hiếm khi làm việc ở chỗ không có mạng. Thứ cần cải thiện là tốc độ, không phải khả năng chạy offline.
- **Firebase:** Firestore đặt ở Singapore (`asia-southeast1`) và bật bộ nhớ đệm trên máy. Đăng nhập bằng Google. Dùng gói miễn phí Spark.
- **PWA, không có bước build:** chỉ gồm HTML/CSS/JS thuần, Firebase SDK nạp từ CDN với phiên bản ghim cố định. Đưa lên Firebase Hosting.
- **Hai người cùng sửa:** kiểm tra theo từng ô, giống web hiện tại. Ai sửa trùng ô người khác vừa sửa thì bị báo xung đột. Sửa khác ô thì cả hai đều được lưu.
- **Phân quyền:** viewer / staff / admin nằm trong `users/{email}` và được Firestore Rules kiểm tra.
- **Báo giá và in ấn: dùng kiểu kết hợp.** File Sheets của từng khách giữ nguyên, app lưu File ID tới file đó.

## Cấu trúc thư mục

```
public/                 Toàn bộ app (đưa nguyên thư mục này lên Hosting)
  index.html, app.css   Khung giao diện, cùng bộ màu với web hiện tại
  manifest.webmanifest  Thông tin để cài lên màn hình chính
  sw.js                 Service worker: mất mạng vẫn mở được app
  js/app.js             Màn hình: đăng nhập → kiểm tra quyền → màn hình chính
  js/firebase.js        Kết nối Firebase (Auth + Firestore có bộ nhớ đệm)
  js/firebase-config.js Cấu hình dự án Firebase (điền ở giai đoạn 1)
  js/domain.js          Logic nghiệp vụ: tiền, bước hiện tại, xung đột, kiểm tra dữ liệu nhập
  js/default-config.js  11 bước, trạng thái, người phụ trách lấy từ File Mẫu V2.3
firestore.rules         Quyền truy cập (ranh giới bảo mật thật)
tests/domain.test.js    Test logic nghiệp vụ: npm test
tests/rules.test.js     Test rules trên emulator: npm run test:rules (cần Java)
tests/e2e_shell.py      Test trên trình duyệt thật (Playwright): npm run test:e2e
```

## Chạy thử trên máy

Cần có Node, Java 21 (Temurin) và Python có Playwright (`py -m pip install playwright`, rồi `py -m playwright install chromium`). Lần đầu chạy `npm install`.

```
npm test             # logic nghiệp vụ (tiền, bước, xung đột)
npm run test:rules   # quyền truy cập, chạy trên emulator Firestore, không đụng dữ liệu thật
npm run test:e2e     # mở app trong Chromium, thử cả lúc mất mạng
npm run serve        # tự mở xem: http://localhost:5173
```

Service worker chỉ chạy trên `localhost` hoặc `https`. Sau khi sửa `sw.js` thì đổi tên `CACHE` (ví dụ `thanhkinh-v2`) để máy người dùng nhận bản mới.

## Tạo dự án Firebase (giai đoạn 1)

1. Vào [console.firebase.google.com](https://console.firebase.google.com) và tạo dự án. Không cần Google Analytics.
2. **Firestore Database:** Create database, chọn vùng `asia-southeast1` (Singapore), chọn *production mode*.
3. **Authentication:** Get started, bật Sign-in method → Google.
4. **Project settings:** thêm Web app (biểu tượng `</>`), rồi chép `apiKey`, `projectId`, `appId` vào `public/js/firebase-config.js`. Ô `authDomain` đặt là `<project-id>.web.app`.
5. Trong Firestore, tạo tay document `users/<email của anh/chị, viết thường>` với `role: "admin"` và `name: "..."`.
6. Cài công cụ và đưa lên mạng: `npm i -g firebase-tools`, `firebase login`, `firebase use <project-id>`, `firebase deploy`.
