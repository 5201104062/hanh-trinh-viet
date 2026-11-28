/* =========================================================================
   main.js: phần dùng chung cho mọi trang
   - Header: menu điện thoại, trạng thái tài khoản (đăng nhập hay chưa).
   - Thông báo nhỏ (toast), hộp xác nhận, thẻ tour, hiệu ứng hiện dần khi cuộn.
   Trang nào cũng nạp file này trước, rồi mới nạp module riêng của trang.
   ========================================================================= */
import { formatVND, durationText, tourImage, imageAlt, monthsText, plain } from './data.js';
import { currentUser, logout, watchCloudSession, setBusy } from './auth.js';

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

export function confirmDialog({ title, message, confirmText = 'Đồng ý', cancelText = 'Hủy', danger = false }) {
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
          <button class="btn btn--ghost" value="cancel" autofocus>${escapeHtml(cancelText)}</button>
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

/** Tên gọn của phương tiện chính, lấy từ mô tả phương tiện của tour. */
export function transportLabel(t) {
  const s = plain(t.phuongTien || '');
  const rules = [['giuong nam', 'Xe giường nằm'], ['limousine', 'Xe limousine'], ['29 cho', 'Xe 29 chỗ'], ['16 cho', 'Xe 16 chỗ'], ['tau cao toc', 'Tàu cao tốc'], ['may bay', 'Máy bay']];
  return rules.find(([k]) => s.includes(k))?.[1] || 'Xe đưa đón';
}

/** Loại chỗ ở, ví dụ "Khách sạn 3★", "Du thuyền", "KS + homestay" (số đêm đã ghi ở dòng thời gian). */
export function stayLabel(t) {
  if (!t.soDem) return 'Đi về trong ngày';
  const s = plain(t.khachSan || '');
  const star = s.match(/(\d) sao/)?.[1];
  if (s.includes('du thuyen')) return 'Du thuyền';
  if (s.includes('nha san')) return 'Nhà sàn';
  if (s.includes('resort')) return `Resort${star ? ` ${star}★` : ''}`;
  if (star && s.includes('homestay') && !s.startsWith('homestay')) return 'KS + homestay';
  if (star) return `Khách sạn ${star}★`;
  if (s.includes('homestay')) return 'Homestay';
  return 'Khách sạn';
}

/**
 * Thẻ tour: ảnh vuông (khoảng 2/3 chiều cao thẻ), góc ảnh ghi điểm đến;
 * phần chữ có tên tour, hộp phương tiện và chỗ ở, mùa đẹp và giá.
 * Cả thẻ bấm được nhờ lớp phủ của liên kết tên tour, nút yêu thích nằm trên lớp phủ đó.
 */
export function tourCard(t, { fav = false, level = 3, eager = false } = {}) {
  const h = `h${level}`;
  const small = tourImage(t, 0, 'sm');
  const large = tourImage(t, 0);
  const srcset = small !== large ? ` srcset="${escapeHtml(small)} 600w, ${escapeHtml(large)} 960w" sizes="(max-width: 640px) 100vw, (max-width: 1080px) 50vw, 400px"` : '';
  const inSeason = t.muaDep?.includes(new Date().getMonth() + 1);
  return `
    <article class="tour-card">
      <div class="tour-card__media">
        <img src="${escapeHtml(small)}"${srcset} alt="${escapeHtml(imageAlt(t, 0))}" width="720" height="540" ${eager ? '' : 'loading="lazy"'} decoding="async">
        <span class="tour-card__badge">${icon('map-pin')}${escapeHtml(t.diemDen)}</span>
      </div>
      <div class="tour-card__body">
        <${h} class="tour-card__title"><a class="tour-card__link" href="tour.html?id=${encodeURIComponent(t.id)}">${escapeHtml(t.ten)}</a></${h}>
        <dl class="tour-card__facts">
          <div><dt>${icon('bus')}<span class="sr-only">Phương tiện</span></dt><dd><span>${escapeHtml(transportLabel(t))}</span><span>Từ ${escapeHtml(t.khoiHanh || t.diemDen)}</span></dd></div>
          <div><dt>${icon('bed')}<span class="sr-only">Chỗ ở</span></dt><dd><span>${escapeHtml(stayLabel(t))}</span><span>${durationText(t)}</span></dd></div>
        </dl>
        <div class="tour-card__foot">
          <p class="tour-card__season${inSeason ? ' is-on' : ''}"><span>${inSeason ? 'Đang vào mùa đẹp' : 'Mùa đẹp'}</span>${escapeHtml(monthsText(t.muaDep))}</p>
          <p class="tour-card__cost"><span>Giá từ <strong class="tour-card__price num">${formatVND(t.gia)}</strong></span><span>Khởi hành mọi ngày</span></p>
        </div>
      </div>
      <button class="fav-btn" type="button" data-fav="${escapeHtml(t.id)}" aria-pressed="${fav}" aria-label="Lưu vào yêu thích: ${escapeHtml(t.diemDen)}" data-tip="Lưu vào yêu thích" data-tip-pos="end">${icon('heart')}</button>
    </article>`;
}

/** Thẻ xám giữ chỗ trong lúc chờ dữ liệu (giống hình dạng thẻ tour thật). */
export function skeletonCards(n = 3) {
  const card = '<div class="tour-card tour-card--skeleton" aria-hidden="true"><div class="tour-card__media sk"></div><div class="tour-card__body"><span class="sk sk-line"></span><span class="sk sk-line sk-line--short"></span><span class="sk sk-box"></span><span class="sk sk-line sk-line--short"></span></div></div>';
  return `<p class="sr-only">Đang tải danh sách tour...</p>${card.repeat(n)}`;
}

/** Thông báo khi không đọc được dữ liệu tour: nói rõ vì sao, nút tải lại và nút chép chi tiết lỗi để báo nhóm. */
export function showLoadError(el, err, { title = 'Chưa tải được danh sách tour', message, retry } = {}) {
  if (!el) return;
  const local = location.protocol === 'file:';
  const detail = `${err?.message || err || 'Không rõ lỗi'}${err?.code ? ` (${err.code})` : ''} | ${location.href} | ${new Date().toISOString()}`;
  el.innerHTML = `
    <div class="empty" role="alert">
      ${icon('circle-alert')}
      <h2>${escapeHtml(title)}</h2>
      <p class="muted">${escapeHtml(message || (local
        ? 'Trình duyệt không cho đọc file JSON khi mở trang bằng cách nhấp đúp. Mở web bằng Live Server trong VS Code hoặc qua địa chỉ GitHub Pages.'
        : 'Mạng đang chập chờn hoặc máy chủ chưa phản hồi nên chưa có dữ liệu tour. Kiểm tra mạng rồi tải lại trang.'))}</p>
      <div class="dialog__actions">
        <button class="btn" type="button" data-reload>${icon('refresh-ccw')}${retry ? 'Thử lại' : 'Tải lại trang'}</button>
        <button class="btn btn--ghost" type="button" data-copy-error>Sao chép chi tiết lỗi</button>
      </div>
    </div>`;
  el.querySelector('[data-reload]').addEventListener('click', (e) => {
    if (!retry) {
      location.reload();
      return;
    }
    setBusy(e.currentTarget, true, 'Đang thử lại...');
    retry();
  });
  el.querySelector('[data-copy-error]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(detail);
      toast('Đã chép chi tiết lỗi. Dán vào tin nhắn gửi nhóm.');
    } catch {
      toast('Chưa chép được. Chụp màn hình trang này gửi nhóm.', { type: 'error' });
    }
  });
}

/** Phân trang: luôn hiện, kể cả khi chỉ có 1 trang; nút Trang trước, Trang sau mờ đi nhưng vẫn đọc được. */
export function pagerHtml(current, total) {
  const btn = (page, label, attrs = '') => `<li><button type="button" data-page="${page}" ${attrs}>${label}</button></li>`;
  return [
    btn(current - 1, `${icon('chevron-left')}Trang trước`, current <= 1 ? 'disabled' : ''),
    ...Array.from({ length: total }, (_, i) => i + 1)
      .map((p) => btn(p, p, `aria-label="Trang ${p}"${p === current ? ' aria-current="page"' : ''}`)),
    btn(current + 1, `Trang sau${icon('chevron-right')}`, current >= total ? 'disabled' : ''),
  ].join('');
}

/** Chạy lại hiệu ứng CSS gắn với một lớp (dùng khi nội dung vừa được thay mới). */
export function replay(el, cls = 'is-swap') {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth; // buộc trình duyệt vẽ lại để hiệu ứng chạy từ đầu
  el.classList.add(cls);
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
    toggle.dataset.tip = open ? 'Đóng menu' : 'Mở menu';
    toggle.querySelector('use')?.setAttribute('href', `icons/sprite.svg#i-${open ? 'x' : 'menu'}`);
  };
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia('(min-width: 1081px)').addEventListener('change', () => setOpen(false));
}

function initAccount() {
  const box = document.querySelector('[data-account]');
  if (!box) return;
  const guestHtml = box.innerHTML; // HTML sẵn có nút "Đăng nhập"
  const render = () => {
    const user = currentUser();
    if (!user) {
      box.innerHTML = guestHtml;
      return;
    }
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
  };
  const setOpen = (open) => {
    const menu = box.querySelector('.account__menu');
    if (!menu) return;
    menu.hidden = !open;
    box.querySelector('.account__btn').setAttribute('aria-expanded', String(open));
  };
  box.addEventListener('click', (e) => {
    if (e.target.closest('.account__btn')) setOpen(box.querySelector('.account__menu').hidden);
    if (e.target.closest('[data-logout]')) {
      logout().then(() => { location.href = 'index.html'; });
    }
  });
  document.addEventListener('click', (e) => {
    if (!box.contains(e.target)) setOpen(false);
  });
  box.addEventListener('keydown', (e) => {
    const menu = box.querySelector('.account__menu');
    if (e.key === 'Escape' && menu && !menu.hidden) {
      setOpen(false);
      box.querySelector('.account__btn').focus();
    }
  });
  render();
  document.addEventListener('htv:user-updated', render); // vừa sửa tên ở trang Tài khoản
}

initMobileMenu();
initAccount();
watchCloudSession(); // chỉ chạy khi có mã Firebase
