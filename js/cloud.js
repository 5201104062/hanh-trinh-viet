/* =========================================================================
   cloud.js: kết nối Firebase Authentication và EmailJS
   - Chỉ tải thư viện Firebase khi cloud-config.js có mã (cloudOn = true).
   - Firebase lo việc lưu tài khoản, kiểm tra mật khẩu (mật khẩu không nằm trong trình duyệt),
     đổi mật khẩu và gửi email đặt lại mật khẩu.
   - EmailJS gửi email xác nhận đặt tour qua API của họ (không cần máy chủ riêng).
   ========================================================================= */
import { FIREBASE, EMAILJS } from './cloud-config.js';

/** Thư viện Firebase bản chính thức, tải từ máy chủ của Google. */
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

export const cloudOn = Boolean(FIREBASE?.apiKey);
export const emailOn = Boolean(EMAILJS?.publicKey);

let loading = null;

/** Tải và khởi động Firebase (một lần), trả về { auth, ...các hàm của firebase-auth }. */
export function firebase() {
  if (!cloudOn) return Promise.reject(new Error('Chưa cấu hình Firebase'));
  loading ||= (async () => {
    const [{ initializeApp }, fb] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
    ]);
    const auth = fb.getAuth(initializeApp(FIREBASE));
    auth.languageCode = 'vi'; // email đặt lại mật khẩu bằng tiếng Việt
    return { auth, ...fb };
  })();
  return loading;
}

/** Đợi Firebase đọc xong phiên đăng nhập đã lưu, trả về người dùng hiện tại hoặc null. */
export async function cloudUser() {
  const fb = await firebase();
  return new Promise((resolve) => {
    const stop = fb.onAuthStateChanged(fb.auth, (user) => {
      stop();
      resolve(user);
    });
  });
}

/** Lỗi Firebase thành câu tiếng Việt: chuyện gì, cách khắc phục. field cho biết lỗi thuộc ô nào. */
export function cloudError(err, { oldPasswordField = false } = {}) {
  const wrong = oldPasswordField
    ? { field: 'old', message: 'Mật khẩu hiện tại chưa đúng. Nhập mật khẩu bạn đang dùng để đăng nhập.' }
    : { message: 'Email hoặc mật khẩu chưa đúng. Kiểm tra lại chữ hoa, chữ thường, hoặc bấm "Quên mật khẩu".' };
  const map = {
    'auth/email-already-in-use': { field: 'email', message: 'Email này đã có tài khoản. Đăng nhập bằng email này, hoặc dùng email khác.' },
    'auth/invalid-email': { field: 'email', message: 'Email chưa đúng dạng, ví dụ ten@gmail.com.' },
    'auth/missing-email': { field: 'email', message: 'Nhập email.' },
    'auth/weak-password': { message: 'Mật khẩu quá yếu. Dùng ít nhất 8 ký tự, có cả chữ và số.' },
    'auth/invalid-credential': wrong,
    'auth/invalid-login-credentials': wrong,
    'auth/wrong-password': wrong,
    'auth/user-not-found': wrong,
    'auth/user-disabled': { message: 'Tài khoản này đang bị khóa. Liên hệ nhóm qua trang Liên hệ để được mở lại.' },
    'auth/too-many-requests': { message: 'Có quá nhiều lần thử sai nên máy chủ tạm khóa vài phút. Đợi một lúc rồi thử lại, hoặc bấm "Quên mật khẩu".' },
    'auth/network-request-failed': { message: 'Chưa kết nối được máy chủ tài khoản. Kiểm tra mạng rồi thử lại.' },
    'auth/requires-recent-login': { message: 'Phiên đăng nhập đã lâu. Đăng xuất, đăng nhập lại rồi làm lại thao tác này.' },
    'auth/unauthorized-continue-uri': { message: 'Địa chỉ web chưa được khai báo trong Firebase (Authorized domains). Báo nhóm thêm địa chỉ này rồi thử lại.' },
  };
  return { ok: false, code: err?.code, ...(map[err?.code] || { message: 'Máy chủ tài khoản đang trục trặc nên chưa làm được. Thử lại sau ít phút.' }) };
}

/**
 * Gửi email qua EmailJS. params là các biến trong mẫu email ({{to_email}}, {{code}}...).
 * Trả về { ok } hoặc { ok: false, message }.
 */
export async function sendEmail(params) {
  if (!emailOn) return { ok: false, skipped: true };
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS.serviceId,
        template_id: EMAILJS.templateId,
        user_id: EMAILJS.publicKey,
        template_params: params,
      }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, message: `máy chủ gửi thư trả lời ${res.status}: ${(await res.text()).slice(0, 120)}` };
  } catch (err) {
    return { ok: false, message: err?.message || 'không kết nối được máy chủ gửi thư' };
  }
}
