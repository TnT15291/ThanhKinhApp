// Cấu hình web của dự án Firebase (Project settings → Your apps → Web app → SDK setup → Config).
// Các giá trị này không phải bí mật: ai mở app cũng thấy được. Bảo mật nằm ở firestore.rules.
// authDomain: khi đã đưa lên Firebase Hosting thì đặt là "<project-id>.web.app" (cùng tên miền với app)
// để đăng nhập Google chạy ổn trên iPhone/Safari.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};
