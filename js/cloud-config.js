/* =========================================================================
   cloud-config.js: mã kết nối dịch vụ bên ngoài
   - FIREBASE: tài khoản thật (đăng nhập được trên mọi máy, quên mật khẩu qua email).
     Lấy ở Firebase Console > Project settings > Your apps > firebaseConfig.
   - EMAILJS: gửi email xác nhận cho khách khi đặt tour.
     Lấy Service ID, Template ID ở trang EmailJS, Public Key ở Account > General.
   Đây là mã công khai của ứng dụng web (không phải mật khẩu), được phép nằm trong code.
   Tuyệt đối không dán Private Key của EmailJS vào đây.
   Để null thì web chạy như cũ: tài khoản lưu trong trình duyệt, không gửi email.
   ========================================================================= */

/** Dự án Firebase "hanh-trinh-viet". */
export const FIREBASE = {
  apiKey: 'AIzaSyBdU5D-Kx1qtXs1wGEsaVVirb1v0ycZp5I',
  authDomain: 'hanh-trinh-viet.firebaseapp.com',
  projectId: 'hanh-trinh-viet',
  storageBucket: 'hanh-trinh-viet.firebasestorage.app',
  messagingSenderId: '47827879966',
  appId: '1:47827879966:web:853b29eae3a9208556460f',
};

/** EmailJS: dịch vụ Gmail, mẫu "Xác nhận đặt tour", Public Key (không phải Private Key). */
export const EMAILJS = {
  serviceId: 'service_tla35kg',
  templateId: 'template_p85ya1q',
  publicKey: '0TAAfmABtAFGLCS06',
};

/**
 * true khi đã tạo Cloud Firestore trong dự án Firebase (Firestore > Create database) và dán luật bảo mật.
 * Khi đó đơn đặt tour và góp ý lưu trên máy chủ: đăng nhập máy nào cũng thấy đơn của mình, quản trị thấy mọi đơn.
 * false: đơn và góp ý lưu trong localStorage của từng trình duyệt.
 */
export const FIRESTORE = true;

/** Tài khoản có email trong danh sách này được vào trang Quản trị. */
export const ADMIN_EMAILS = ['admin@hanhtrinhviet.example'];
