/* =========================================================================
   main.js: phần dùng chung cho mọi trang
   - Header: menu điện thoại, trạng thái tài khoản (đăng nhập hay chưa).
   - Thông báo nhỏ (toast), hộp xác nhận, thẻ tour, hiệu ứng hiện dần khi cuộn.
   Trang nào cũng nạp file này trước, rồi mới nạp module riêng của trang.
   ========================================================================= */
import { formatVND, durationText, regionName, tourImage, imageAlt } from './data.js';
import { currentUser, logout } from './auth.js';

/** Thẻ <svg> lấy biểu tượng từ icons/sprite.svg. */
export function icon(name, cls = 'icon') {
  return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-${name}"></use></svg>`;
}

/** Đổi ký tự đặc biệt trước khi chèn vào HTML, tránh chèn mã độc (XSS). */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/* ---------- Thông báo nhỏ góc màn hình ---------- */

export function toast(message, { type = 'ok', href, linkText } = {}) {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    document.body.append(box);
  }
  const item = document.createElement('div');
  item.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  item.innerHTML = `${icon(type === 'error' ? 'circle-alert' : 'circle-check')}<span>${escapeHtml(message)}</span>${
    href ? ` <a class="toast__link" href="${escapeHtml(href)}">${escapeHtml(linkText || 'Xem')}</a>` : ''
  }`;
  box.append(item);
  setTimeout(() => item.remove(), href ? 6000 : 3500);
}

/* ---------- Hộp xác nhận (thay cho confirm() mặc định) ---------- */

export function confirmDialog({ title, message, confirmText = 'Đồng ý', danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog';
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.innerHTML = `
      <form method="dialog" class="dialog__body">
        <h2 id="confirm-title">${escapeHtml(title)}</h2>
        <p class="muted">${escapeHtml(message)}</p>
        <div class="dialog__actions">
          <button class="btn ${danger ? 'btn--danger' : ''}" value="ok">${escapeHtml(confirmText)}</button>
          <button class="btn btn--ghost" value="cancel" autofocus>Hủy</button>
        </div>
      </form>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok');
      dialog.remove();
    });
    dialog.showModal();
  });
}

/* ---------- Thẻ tour (dùng ở trang chủ, danh sách, gợi ý, tài khoản) ---------- */

export function tourCard(t, { fav = false, level = 3, eager = false } = {}) {
  const h = `h${level}`;
  return `
    <article class="tour-card">
      <a class="tour-card__link" href="tour.html?id=${encodeURIComponent(t.id)}">
        <div class="media media--4x3">
          <img src="${escapeHtml(tourImage(t, 0, 'sm'))}" alt="${escapeHtml(imageAlt(t, 0))}" width="720" height="540" ${eager ? '' : 'loading="lazy"'} decoding="async">
        </div>
        <${h} class="tour-card__title">${escapeHtml(t.ten)}</${h}>
      </a>
      <p class="tour-card__meta">${escapeHtml(regionName(t.vung))}, ${durationText(t)}</p>
      <p class="tour-card__price num">${formatVND(t.gia)}</p>
      <button class="fav-btn" type="button" data-fav="${escapeHtml(t.id)}" aria-pressed="${fav}" aria-label="Yêu thích: ${escapeHtml(t.diemDen)}">${icon('heart')}</button>
    </article>`;
}

/** Thông báo khi không đọc được dữ liệu (thường do mở file bằng cách nhấp đúp). */
export function showLoadError(el) {
  if (!el) return;
  el.innerHTML = `
    <div class="empty">
      ${icon('circle-alert')}
      <h2>Chưa đọc được dữ liệu tour</h2>
      <p class="muted">Trình duyệt không cho đọc file JSON khi mở trang bằng cách nhấp đúp. Hãy mở web bằng Live Server trong VS Code hoặc qua địa chỉ GitHub Pages.</p>
    </div>`;
}

/* ---------- Hiện dần khi cuộn tới (chỉ dùng ở trang chủ) ---------- */

export function revealOnScroll(root = document) {
  const items = root.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- Header ---------- */

function initMobileMenu() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
    toggle.querySelector('use')?.setAttribute('href', `icons/sprite.svg#i-${open ? 'x' : 'menu'}`);
  };
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia('(min-width: 901px)').addEventListener('change', () => setOpen(false));
}

function initAccount() {
  const box = document.querySelector('[data-account]');
  if (!box) return;
  const user = currentUser();
  if (!user) return; // HTML sẵn có nút "Đăng nhập"
  // Tên ngắn hiện trên nút: tên đầy đủ nếu ngắn, không thì lấy 2 chữ cuối (tên gọi của người Việt)
  const words = user.name.trim().split(/\s+/);
  const shortName = user.name.length <= 16 ? user.name.trim() : words.slice(-2).join(' ');
  box.innerHTML = `
    <button class="btn btn--ghost btn--sm account__btn" type="button" aria-expanded="false" aria-controls="account-menu">
      ${icon('user')}<span>${escapeHtml(shortName)}</span>${icon('chevron-down')}
    </button>
    <div class="account__menu" id="account-menu" hidden>
      <p class="account__who"><strong>${escapeHtml(user.name)}</strong><span class="muted">${escapeHtml(user.email)}</span></p>
      <a href="account.html">${icon('user')}Tài khoản</a>
      <a href="bookings.html">${icon('ticket')}Tour đã đặt</a>
      <a href="account.html#yeu-thich">${icon('heart')}Tour yêu thích</a>
      ${user.role === 'admin' ? `<a href="admin.html">${icon('sliders-horizontal')}Quản trị</a>` : ''}
      <button type="button" data-logout>${icon('log-out')}Đăng xuất</button>
    </div>`;
  const button = box.querySelector('.account__btn');
  const menu = box.querySelector('.account__menu');
  const setOpen = (open) => {
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(menu.hidden));
  document.addEventListener('click', (e) => {
    if (!box.contains(e.target)) setOpen(false);
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      button.focus();
    }
  });
  box.querySelector('[data-logout]').addEventListener('click', () => {
    logout();
    location.href = 'index.html';
  });
}

initMobileMenu();
initAccount();
