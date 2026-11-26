/* =========================================================================
   auth.js: tài khoản và góp ý
   - Đăng ký, đăng nhập (có ghi nhớ), đăng xuất, đổi mật khẩu.
   - Mật khẩu được băm SHA-256 kèm "muối" ngẫu nhiên (crypto.subtle) rồi mới lưu.
     Đây là bản giả lập: web thật phải lưu tài khoản trên máy chủ.
   - Kiểm tra dữ liệu ngay khi người dùng đang nhập.
   - Form góp ý ở trang Liên hệ.
   ========================================================================= */
import { KEYS, storage, formatDateTime } from './data.js';

/** Hai tài khoản dùng thử. Chỉ lưu muối và mã băm, không lưu mật khẩu gốc. */
const DEMO_USERS = [
  {
    name: 'Khách dùng thử',
    email: 'demo@hanhtrinhviet.example',
    role: 'user',
    salt: 'd6e850f85f9213062caf1cc088595a57',
    hash: '1571057792c5e9f679d31b372c4d30afcf4b1ad5843644a93b7e03a8416357a6',
    createdAt: '2026-11-26T08:00:00.000Z',
  },
  {
    name: 'Quản trị viên',
    email: 'admin@hanhtrinhviet.example',
    role: 'admin',
    salt: '8eb04a1da07d0bebb3496d433a7e6f8a',
    hash: '98bf21e6a418d70b749b111f98527c041346d9f094d007bb789152fa8fa70b5a',
    createdAt: '2026-11-26T08:00:00.000Z',
  },
];

/* ---------- Kiểm tra dữ liệu nhập ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function checkName(value) {
  const v = value.trim();
  if (!v) return 'Nhập họ tên.';
  if (v.length < 2) return 'Họ tên cần ít nhất 2 ký tự.';
  return '';
}

export function checkEmail(value) {
  const v = value.trim();
  if (!v) return 'Nhập email.';
  if (!EMAIL_RE.test(v)) return 'Email chưa đúng dạng, ví dụ ten@gmail.com.';
  return '';
}

export function checkPassword(value) {
  if (!value) return 'Nhập mật khẩu.';
  if (value.length < 8) return `Mật khẩu cần ít nhất 8 ký tự (đang có ${value.length}).`;
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Mật khẩu cần có cả chữ và số.';
  return '';
}

/**
 * Gắn kiểm tra cho một ô nhập. Lỗi hiện ngay khi đang gõ; ô còn trống thì chỉ báo khi rời ô hoặc bấm gửi.
 * Trả về hàm kiểm tra để gọi lại khi bấm gửi form.
 */
export function watchField(input, check) {
  const error = document.getElementById(`${input.id}-error`);
  let touched = false;
  const run = (force = false) => {
    const message = check(input.value, input);
    const show = message && (touched || force || input.value !== '');
    input.setAttribute('aria-invalid', show ? 'true' : 'false');
    if (error) error.textContent = show ? message : '';
    return !message;
  };
  input.addEventListener('input', () => run());
  input.addEventListener('change', () => run());
  input.addEventListener('blur', () => {
    touched = true;
    run();
  });
  return () => {
    touched = true;
    return run(true);
  };
}

/** Kiểm tra cả form, đưa con trỏ tới ô lỗi đầu tiên. */
export function validateAll(checks) {
  let firstBad = null;
  for (const [input, run] of checks) {
    if (!run() && !firstBad) firstBad = input;
  }
  firstBad?.focus();
  return !firstBad;
}

/** Nút hiện hoặc ẩn mật khẩu nằm cạnh ô mật khẩu. */
function bindPasswordToggles(root) {
  root.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    const input = document.getElementById(btn.dataset.togglePassword);
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
      btn.querySelector('use')?.setAttribute('href', `icons/sprite.svg#i-${show ? 'eye-off' : 'eye'}`);
    });
  });
}

function showAlert(el, message, type = 'error') {
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
  el.hidden = !message;
}

/* ---------- Băm mật khẩu ---------- */

async function sha256(text) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const normalizeEmail = (email) => email.trim().toLowerCase();

/* ---------- Người dùng và phiên đăng nhập ---------- */

export function getUsers() {
  let users = storage.get(KEYS.users, null);
  if (!Array.isArray(users)) {
    users = DEMO_USERS.map((u) => ({ ...u }));
    storage.set(KEYS.users, users);
  }
  return users;
}

function readSession() {
  return storage.get(KEYS.session, null) || storage.get(KEYS.session, null, { session: true });
}

/** Người đang đăng nhập, hoặc null. Không trả về muối và mã băm. */
export function currentUser() {
  const session = readSession();
  if (!session?.email) return null;
  const user = getUsers().find((u) => u.email === session.email);
  return user ? { name: user.name, email: user.email, role: user.role, createdAt: user.createdAt } : null;
}

export function logout() {
  storage.remove(KEYS.session);
  storage.remove(KEYS.session, { session: true });
}

/** Ghi nhớ đăng nhập thì lưu ở localStorage, không thì ở sessionStorage (đóng trình duyệt là mất). */
function startSession(user, remember) {
  logout();
  return storage.set(KEYS.session, { email: user.email, at: new Date().toISOString() }, { session: !remember });
}

export async function register({ name, email, password }) {
  const users = getUsers();
  const mail = normalizeEmail(email);
  if (users.some((u) => u.email === mail)) {
    return { ok: false, field: 'email', message: 'Email này đã có tài khoản. Hãy đăng nhập.' };
  }
  const salt = randomHex();
  const user = { name: name.trim(), email: mail, role: 'user', salt, hash: await sha256(salt + password), createdAt: new Date().toISOString() };
  const saved = storage.set(KEYS.users, [...users, user]);
  if (!saved.ok) return { ok: false, message: 'Không lưu được tài khoản: trình duyệt đang chặn hoặc bộ nhớ đã đầy.' };
  startSession(user, true);
  return { ok: true };
}

export async function login({ email, password, remember }) {
  const user = getUsers().find((u) => u.email === normalizeEmail(email));
  if (!user || user.hash !== (await sha256(user.salt + password))) {
    return { ok: false, message: 'Email hoặc mật khẩu chưa đúng.' };
  }
  const saved = startSession(user, remember);
  if (!saved.ok) return { ok: false, message: 'Không lưu được phiên đăng nhập: trình duyệt đang chặn bộ nhớ.' };
  return { ok: true };
}

export async function changePassword(oldPassword, newPassword) {
  const me = currentUser();
  if (!me) return { ok: false, message: 'Bạn cần đăng nhập lại.' };
  const users = getUsers();
  const user = users.find((u) => u.email === me.email);
  if (user.hash !== (await sha256(user.salt + oldPassword))) {
    return { ok: false, field: 'old', message: 'Mật khẩu hiện tại chưa đúng.' };
  }
  user.salt = randomHex();
  user.hash = await sha256(user.salt + newPassword);
  const saved = storage.set(KEYS.users, users);
  return saved.ok ? { ok: true } : { ok: false, message: 'Không lưu được mật khẩu mới.' };
}

/** Trang cần đăng nhập: chưa đăng nhập thì chuyển sang trang đăng nhập, xong quay lại. */
export function requireLogin() {
  const user = currentUser();
  if (!user) location.replace(`login.html?next=${encodeURIComponent(currentPage())}`);
  return user;
}

export function currentPage() {
  return (location.pathname.split('/').pop() || 'index.html') + location.search + location.hash;
}

/** Chỉ cho quay về một trang trong web này, tránh bị lợi dụng chuyển hướng sang web lạ. */
export function safeNext(next) {
  return /^[a-z-]+\.html(\?[\w=&%.-]*)?(#[\w-]*)?$/i.test(next || '') ? next : 'index.html';
}

/* ---------- Trang Đăng nhập ---------- */

export function initLoginPage() {
  const form = document.querySelector('#login-form');
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  if (currentUser()) {
    location.replace(next === 'index.html' ? 'account.html' : next);
    return;
  }
  if (next !== 'index.html') {
    document.querySelector('[data-login-reason]')?.removeAttribute('hidden');
  }
  document.querySelector('#to-register').href = `register.html?next=${encodeURIComponent(next)}`;
  bindPasswordToggles(form);
  const email = form.elements.email;
  const password = form.elements.password;
  const checks = [
    [email, watchField(email, checkEmail)],
    [password, watchField(password, (v) => (v ? '' : 'Nhập mật khẩu.'))],
  ];
  const alert = form.querySelector('[data-alert]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alert, '');
    if (!validateAll(checks)) return;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    const result = await login({ email: email.value, password: password.value, remember: form.elements.remember.checked });
    button.disabled = false;
    if (!result.ok) {
      showAlert(alert, result.message);
      password.focus();
      return;
    }
    location.href = next;
  });
}

/* ---------- Trang Đăng ký ---------- */

export function initRegisterPage() {
  const form = document.querySelector('#register-form');
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  if (currentUser()) {
    location.replace('account.html');
    return;
  }
  bindPasswordToggles(form);
  const { name, email, password, confirm } = form.elements;
  const checkConfirm = (v) => (!v ? 'Nhập lại mật khẩu.' : v !== password.value ? 'Hai mật khẩu chưa khớp.' : '');
  const runConfirm = watchField(confirm, checkConfirm);
  const checks = [
    [name, watchField(name, checkName)],
    [email, watchField(email, checkEmail)],
    [password, watchField(password, checkPassword)],
    [confirm, runConfirm],
  ];
  password.addEventListener('input', () => {
    if (confirm.value) runConfirm();
  });
  const alert = form.querySelector('[data-alert]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alert, '');
    if (!validateAll(checks)) return;
    const result = await register({ name: name.value, email: email.value, password: password.value });
    if (!result.ok) {
      if (result.field === 'email') {
        email.setAttribute('aria-invalid', 'true');
        document.getElementById(`${email.id}-error`).textContent = result.message;
        email.focus();
      } else {
        showAlert(alert, result.message);
      }
      return;
    }
    location.href = next === 'index.html' ? 'account.html?moi=1' : next;
  });
}

/* ---------- Trang Tài khoản: thông tin và đổi mật khẩu ---------- */

export function initAccountPage() {
  const user = requireLogin();
  if (!user) return;
  const initials = user.name
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  document.querySelector('[data-initials]').textContent = initials;
  document.querySelector('[data-user-name]').textContent = user.name;
  document.querySelector('[data-user-email]').textContent = user.email;
  document.querySelector('[data-user-role]').textContent = user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng';
  document.querySelector('[data-user-since]').textContent = formatDateTime(user.createdAt);
  if (user.role === 'admin') document.querySelector('[data-admin-link]')?.removeAttribute('hidden');
  if (new URLSearchParams(location.search).has('moi')) {
    document.querySelector('[data-welcome]')?.removeAttribute('hidden');
  }
  document.querySelector('[data-logout-here]')?.addEventListener('click', () => {
    logout();
    location.href = 'index.html';
  });

  const form = document.querySelector('#password-form');
  bindPasswordToggles(form);
  const { old, fresh, confirm } = form.elements;
  const runConfirm = watchField(confirm, (v) => (!v ? 'Nhập lại mật khẩu mới.' : v !== fresh.value ? 'Hai mật khẩu chưa khớp.' : ''));
  const checks = [
    [old, watchField(old, (v) => (v ? '' : 'Nhập mật khẩu hiện tại.'))],
    [fresh, watchField(fresh, (v) => checkPassword(v) || (v === old.value ? 'Mật khẩu mới phải khác mật khẩu hiện tại.' : ''))],
    [confirm, runConfirm],
  ];
  fresh.addEventListener('input', () => {
    if (confirm.value) runConfirm();
  });
  const alert = form.querySelector('[data-alert]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alert, '');
    if (!validateAll(checks)) return;
    const result = await changePassword(old.value, fresh.value);
    if (!result.ok) {
      if (result.field === 'old') {
        old.setAttribute('aria-invalid', 'true');
        document.getElementById(`${old.id}-error`).textContent = result.message;
        old.focus();
      } else {
        showAlert(alert, result.message);
      }
      return;
    }
    form.reset();
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
    showAlert(alert, 'Đã đổi mật khẩu. Lần đăng nhập sau hãy dùng mật khẩu mới.', 'ok');
  });
}

/* ---------- Trang Liên hệ: form góp ý ---------- */

export function initContactPage() {
  const form = document.querySelector('#feedback-form');
  const { name, email, type, message } = form.elements;
  const user = currentUser();
  if (user) {
    name.value = user.name;
    email.value = user.email;
  }
  const checkMessage = (v) => {
    const len = v.trim().length;
    if (!len) return 'Nhập nội dung góp ý.';
    if (len < 10) return `Góp ý cần ít nhất 10 ký tự (đang có ${len}).`;
    return '';
  };
  const checks = [
    [name, watchField(name, checkName)],
    [email, watchField(email, checkEmail)],
    [type, watchField(type, (v) => (v ? '' : 'Chọn loại góp ý.'))],
    [message, watchField(message, checkMessage)],
  ];
  const counter = form.querySelector('[data-counter]');
  message.addEventListener('input', () => {
    counter.textContent = `${message.value.length}/500`;
  });
  const alert = form.querySelector('[data-alert]');
  const starsError = document.getElementById('rating-error');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    showAlert(alert, '');
    const rating = Number(form.elements.rating.value || 0);
    starsError.textContent = rating ? '' : 'Chọn số sao cho trải nghiệm của bạn.';
    const fieldsOk = validateAll(checks);
    if (!fieldsOk) return;
    if (!rating) {
      form.querySelector('.stars input')?.focus();
      return;
    }
    const list = storage.get(KEYS.feedback, []);
    const entry = {
      id: `gy-${Date.now()}`,
      name: name.value.trim(),
      email: email.value.trim().toLowerCase(),
      type: type.value,
      rating,
      message: message.value.trim(),
      createdAt: new Date().toISOString(),
    };
    const saved = storage.set(KEYS.feedback, [entry, ...(Array.isArray(list) ? list : [])]);
    if (!saved.ok) {
      showAlert(alert, 'Không lưu được góp ý: trình duyệt đang chặn hoặc bộ nhớ đã đầy.');
      return;
    }
    form.reset();
    counter.textContent = '0/500';
    if (user) {
      name.value = user.name;
      email.value = user.email;
    }
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
    showAlert(alert, 'Đã gửi góp ý. Cảm ơn bạn, nhóm sẽ đọc từng góp ý.', 'ok');
    alert.focus();
  });
}
