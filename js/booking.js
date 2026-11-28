/* =========================================================================
   booking.js: đặt tour (phần mở rộng của Bùi Tuyển)
   - Form đặt tour trên trang chi tiết: tính tiền ngay khi đổi số khách, combo giảm 10%.
   - Kiểm tra dữ liệu khi đang nhập; trước khi lưu có bước xem lại toàn bộ thông tin.
   - Tạo mã xác nhận ngẫu nhiên, lưu đơn vào localStorage.
   - Trang "Tour đã đặt": xem và hủy đơn.
   Web chưa nhận thanh toán trực tuyến.
   ========================================================================= */
import {
  KEYS, storage, getTours, formatVND, formatDay, formatDateTime, todayISO, durationText,
  unitPrices, comboPrice, comboSaving, CHILD_RATE, tourImage, plain, storageErrorText,
} from './data.js';
import { currentUser, requireLogin, watchField, validateAll, checkName, checkEmail, checkPhone, withBusy, keepDraft } from './auth.js';
import { icon, escapeHtml, toast, confirmDialog, showLoadError, pagerHtml } from './main.js';
import { emailOn, sendEmail } from './cloud.js';

const MAX_GUESTS = 20;

/* ---------- Kiểm tra từng ô ---------- */

function checkDate(value) {
  if (!value) return 'Chọn ngày khởi hành.';
  if (value < todayISO()) return 'Ngày khởi hành đã qua. Chọn một ngày từ hôm nay trở đi.';
  return '';
}

/* ---------- Đơn đặt tour trong localStorage ---------- */

export function allBookings() {
  const list = storage.get(KEYS.bookings, []);
  return Array.isArray(list) ? list : [];
}

/** Mã xác nhận dạng HTV-7K2M9Q, bỏ các ký tự dễ nhầm như 0/O, 1/I. */
function newCode(existing) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    code = `HTV-${[...bytes].map((b) => chars[b % chars.length]).join('')}`;
  } while (existing.some((b) => b.code === code));
  return code;
}

/* ---------- Form đặt tour ---------- */

function formHtml(t) {
  const saving = comboSaving(t);
  return `
    <div>
      <p class="label">Giá tham khảo</p>
      <p class="book__price num">${formatVND(t.gia)} <small class="muted">/ người lớn</small></p>
      <p class="field__hint">Trẻ em dưới 12 tuổi tính ${Math.round(CHILD_RATE * 100)}% giá.</p>
    </div>
    <div class="field">
      <label for="b-date">Ngày khởi hành</label>
      <input class="input" id="b-date" name="date" type="date" min="${todayISO()}" required aria-describedby="b-date-error">
      <p class="field__error" id="b-date-error"></p>
    </div>
    <div class="book__row">
      <div><label class="book__label" for="b-adults">Người lớn</label><p class="field__hint">Từ 12 tuổi</p></div>
      <div class="stepper">
        <button type="button" data-step="adults:-1" aria-label="Bớt 1 người lớn">−</button>
        <input id="b-adults" name="adults" type="number" inputmode="numeric" min="1" max="${MAX_GUESTS}" value="2">
        <button type="button" data-step="adults:1" aria-label="Thêm 1 người lớn">+</button>
      </div>
    </div>
    <div class="book__row">
      <div><label class="book__label" for="b-children">Trẻ em</label><p class="field__hint">Dưới 12 tuổi</p></div>
      <div class="stepper">
        <button type="button" data-step="children:-1" aria-label="Bớt 1 trẻ em">−</button>
        <input id="b-children" name="children" type="number" inputmode="numeric" min="0" max="${MAX_GUESTS}" value="0">
        <button type="button" data-step="children:1" aria-label="Thêm 1 trẻ em">+</button>
      </div>
    </div>
    <p class="field__error" id="b-guests-error"></p>
    <div class="book__combo">
      <label class="check"><input type="checkbox" name="combo" id="b-combo"><span><strong>Đặt kèm khách sạn + xe, giảm 10%</strong></span></label>
      <small>Khách sạn ${formatVND(t.giaKhachSan)} và xe đưa đón ${formatVND(t.giaXe)} mỗi người. Giá combo ${formatVND(comboPrice(t))} / người lớn, tiết kiệm ${formatVND(saving)}.</small>
    </div>
    <div class="field">
      <label for="b-name">Họ tên</label>
      <input class="input" id="b-name" name="name" autocomplete="name" required aria-describedby="b-name-error">
      <p class="field__error" id="b-name-error"></p>
    </div>
    <div class="field">
      <label for="b-phone">Số điện thoại</label>
      <input class="input" id="b-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0912 345 678" required aria-describedby="b-phone-error">
      <p class="field__error" id="b-phone-error"></p>
    </div>
    <div class="field">
      <label for="b-email">Email</label>
      <input class="input" id="b-email" name="email" type="email" autocomplete="email" required aria-describedby="b-email-error">
      <p class="field__error" id="b-email-error"></p>
    </div>
    <div class="field">
      <label for="b-note">Ghi chú <span class="muted">(không bắt buộc)</span></label>
      <textarea class="textarea" id="b-note" name="note" rows="2" maxlength="300" placeholder="Ví dụ: cần phòng gần thang máy"></textarea>
    </div>
    <div class="book__total"><span>Tạm tính</span><strong class="num" data-total aria-live="polite">0 đ</strong></div>
    <p class="field__hint" data-breakdown></p>
    <button class="btn btn--block" type="submit" data-submit>${icon('ticket')}Đặt tour</button>
    <p class="demo-note">${icon('info')}<span>Trước khi gửi đơn, bạn được xem lại toàn bộ thông tin.</span></p>`;
}

function clampGuests(input, min) {
  const n = Math.round(Number(input.value));
  input.value = String(Number.isFinite(n) ? Math.min(MAX_GUESTS, Math.max(min, n)) : min);
}

/** Tính tiền theo số khách và combo. Trả về các con số để hiển thị và lưu đơn. */
export function calcTotal(t, adults, children, combo) {
  const unit = unitPrices(t, combo);
  return { ...unit, total: adults * unit.adult + children * unit.child };
}

/** Gắn form đặt tour vào trang chi tiết. */
export function mountBooking(t, form) {
  form.innerHTML = formHtml(t);
  const f = form.elements;
  const user = currentUser();

  // Điền sẵn thông tin tài khoản vào các ô còn trống
  const fillUser = () => {
    if (!user) return;
    f.name.value ||= user.name;
    f.email.value ||= user.email;
    f.phone.value ||= user.phone || '';
  };
  if (!user) form.querySelector('[data-submit]').innerHTML = `${icon('log-in')}Đăng nhập để đặt tour`;

  const update = () => {
    const adults = Number(f.adults.value) || 0;
    const children = Number(f.children.value) || 0;
    const { adult, child, total } = calcTotal(t, adults, children, f.combo.checked);
    form.querySelector('[data-total]').textContent = formatVND(total);
    const parts = [`${adults} người lớn × ${formatVND(adult)}`];
    if (children) parts.push(`${children} trẻ em × ${formatVND(child)}`);
    form.querySelector('[data-breakdown]').textContent = `${parts.join(' + ')}${f.combo.checked ? ', đã gồm khách sạn và xe' : ''}.`;
  };

  form.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step]');
    if (!btn) return;
    const [name, delta] = btn.dataset.step.split(':');
    const input = f[name];
    input.value = String(Number(input.value || 0) + Number(delta));
    clampGuests(input, name === 'adults' ? 1 : 0);
    update();
    draft.save();
  });
  f.adults.addEventListener('change', () => { clampGuests(f.adults, 1); update(); });
  f.children.addEventListener('change', () => { clampGuests(f.children, 0); update(); });
  form.addEventListener('input', update);

  // Nội dung nhập dở được tự lưu (kể cả khi phải đi đăng nhập giữa chừng), mở lại trang là điền lại
  const draft = keepDraft(form, `dat-tour-${t.id}`, {
    onChange: (kind) => {
      if (kind === 'discard') fillUser();
      update();
    },
  });
  fillUser();

  const checks = [
    [f.date, watchField(f.date, checkDate)],
    [f.name, watchField(f.name, checkName)],
    [f.phone, watchField(f.phone, checkPhone)],
    [f.email, watchField(f.email, checkEmail)],
  ];

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clampGuests(f.adults, 1);
    clampGuests(f.children, 0);
    update();
    const values = {
      tourId: t.id,
      date: f.date.value,
      adults: Number(f.adults.value),
      children: Number(f.children.value),
      combo: f.combo.checked,
      name: f.name.value.trim(),
      phone: f.phone.value.trim(),
      email: f.email.value.trim().toLowerCase(),
      note: f.note.value.trim(),
    };
    if (!currentUser()) {
      // Bản nháp đã tự lưu; đi đăng nhập, xong quay lại đúng chỗ này và điền lại.
      draft.save();
      location.href = `login.html?next=${encodeURIComponent(`tour.html?id=${t.id}#dat-tour`)}`;
      return;
    }
    if (!validateAll(checks)) return;

    // Bước xác nhận: xem lại thông tin, bấm "Xác nhận đặt tour" thì mới lưu đơn.
    const booking = await reviewBooking(t, values);
    if (!booking) return;
    draft.clear();
    showConfirmation(booking);
    f.note.value = '';
  });

  update();
  if (location.hash === '#dat-tour') {
    requestAnimationFrame(() => form.scrollIntoView({ block: 'start' }));
  }
}

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

/** "2026-12-12" thành "Thứ bảy, 12/12/2026". */
function dayText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${formatDay(iso)}`;
}

function guestText(adults, children) {
  return `${adults} người lớn${children ? `, ${children} trẻ em` : ''}`;
}

/** Tạo đơn từ dữ liệu form rồi lưu vào localStorage. */
function saveBooking(t, values) {
  const list = allBookings();
  const { adult, child, total } = calcTotal(t, values.adults, values.children, values.combo);
  const booking = {
    code: newCode(list),
    tourId: t.id,
    tourTen: t.ten,
    diemDen: t.diemDen,
    thoiGian: durationText(t),
    khoiHanh: t.khoiHanh || t.diemDen,
    ngayDi: values.date,
    nguoiLon: values.adults,
    treEm: values.children,
    combo: values.combo,
    giaNguoiLon: adult,
    giaTreEm: child,
    tongTien: total,
    hoTen: values.name,
    dienThoai: values.phone,
    email: values.email,
    ghiChu: values.note,
    taiKhoan: currentUser()?.email,
    ngayDat: new Date().toISOString(),
  };
  const saved = storage.set(KEYS.bookings, [booking, ...list]);
  if (!saved.ok) {
    return { ok: false, message: storageErrorText('lưu đơn', saved) };
  }
  return { ok: true, booking };
}

/**
 * Hộp "Kiểm tra lại thông tin" trước khi đặt. Trả về đơn đã lưu, hoặc null nếu khách bấm "Sửa lại".
 */
function reviewBooking(t, values) {
  return new Promise((resolve) => {
    const { adult, child, total } = calcTotal(t, values.adults, values.children, values.combo);
    const parts = [`${values.adults} người lớn × ${formatVND(adult)}`];
    if (values.children) parts.push(`${values.children} trẻ em × ${formatVND(child)}`);
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog';
    dialog.setAttribute('aria-labelledby', 'review-title');
    dialog.innerHTML = `
      <form method="dialog" class="dialog__body">
        <div>
          <p class="label">Kiểm tra lại trước khi đặt</p>
          <h2 id="review-title">${escapeHtml(t.ten)}</h2>
        </div>
        <dl class="review">
          <div><dt>Ngày khởi hành</dt><dd>${dayText(values.date)}</dd></div>
          <div><dt>Khởi hành từ</dt><dd>${escapeHtml(t.khoiHanh || t.diemDen)}</dd></div>
          <div><dt>Thời gian</dt><dd>${durationText(t)}</dd></div>
          <div><dt>Số khách</dt><dd>${guestText(values.adults, values.children)}</dd></div>
          <div class="review__wide"><dt>Gói đặt</dt><dd>${values.combo ? 'Tour, khách sạn và xe đưa đón (combo giảm 10%)' : 'Chỉ tour, chưa gồm khách sạn và xe đưa đón'}</dd></div>
          <div class="review__wide"><dt>Người liên hệ</dt><dd>${escapeHtml(values.name)}, ${escapeHtml(values.phone)}<br>${escapeHtml(values.email)}</dd></div>
          ${values.note ? `<div class="review__wide"><dt>Ghi chú</dt><dd>${escapeHtml(values.note)}</dd></div>` : ''}
        </dl>
        <div class="review__total">
          <p class="muted">${parts.join(' + ')}</p>
          <p><span>Tổng tiền</span><strong class="num">${formatVND(total)}</strong></p>
        </div>
        <div class="alert" data-review-alert role="alert" hidden></div>
        <p class="demo-note">${icon('info')}<span>Web chưa nhận thanh toán trực tuyến. Xác nhận xong, bạn nhận mã đặt chỗ và xem lại đơn trong mục Tour đã đặt.</span></p>
        <div class="dialog__actions">
          <button class="btn" type="button" data-confirm>${icon('circle-check')}Xác nhận đặt tour</button>
          <button class="btn btn--ghost" type="submit" value="edit" data-edit>${icon('pencil')}Sửa lại</button>
        </div>
      </form>`;
    document.body.append(dialog);
    const confirmBtn = dialog.querySelector('[data-confirm]');
    const alert = dialog.querySelector('[data-review-alert]');
    let done = null;
    confirmBtn.addEventListener('click', async () => {
      alert.hidden = true;
      const result = await withBusy(confirmBtn, 'Đang gửi đơn...', async () => saveBooking(t, values));
      if (!result) return;
      if (!result.ok) {
        alert.textContent = result.message;
        alert.hidden = false;
        toast(result.message, { type: 'error' });
        return;
      }
      done = result.booking;
      dialog.close();
    });
    // Đang gửi đơn thì không cho đóng hộp bằng phím Esc
    dialog.addEventListener('cancel', (e) => {
      if (confirmBtn.getAttribute('aria-busy') === 'true') e.preventDefault();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(done);
    });
    dialog.showModal();
    confirmBtn.focus();
  });
}

function showConfirmation(b) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby', 'done-title');
  dialog.innerHTML = `
    <div class="dialog__body">
      <p class="label">${icon('circle-check')}Đặt tour thành công</p>
      <h2 id="done-title">${escapeHtml(b.tourTen)}</h2>
      <div>
        <p class="muted">Mã xác nhận của bạn</p>
        <p class="dialog__code">${b.code}</p>
      </div>
      <dl class="summary">
        <div><dt>Khởi hành</dt><dd>${formatDay(b.ngayDi)}, từ ${escapeHtml(b.khoiHanh)}</dd></div>
        <div><dt>Số khách</dt><dd>${guestText(b.nguoiLon, b.treEm)}</dd></div>
        <div><dt>Combo</dt><dd>${b.combo ? 'Có khách sạn và xe' : 'Không'}</dd></div>
        <div><dt>Tổng tiền</dt><dd class="num">${formatVND(b.tongTien)}</dd></div>
      </dl>
      ${!emailOn ? '' : canMail(b.email)
    ? `<p class="email-status" data-email-status role="status"><span class="spinner" aria-hidden="true"></span>Đang gửi email xác nhận tới ${escapeHtml(b.email)}...</p>`
    : `<p class="email-status" data-email-skipped role="status">${icon('info')}<span>${escapeHtml(b.email)} là địa chỉ mẫu nên không có email xác nhận. Muốn nhận email, hãy đặt tour bằng email thật của bạn.</span></p>`}
      <p class="demo-note">${icon('info')}<span>Đơn đã lưu vào mục Tour đã đặt, bạn xem lại hoặc hủy đơn ở đó.</span></p>
      <div class="dialog__actions">
        <a class="btn" href="bookings.html">Xem tour đã đặt</a>
        <button class="btn btn--ghost" type="button" data-close>Đóng</button>
      </div>
    </div>`;
  document.body.append(dialog);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  if (emailOn && canMail(b.email)) emailBooking(b, dialog.querySelector('[data-email-status]'));
}

/**
 * Tên miền dành riêng cho ví dụ (như hanhtrinhviet.example của tài khoản dùng thử) không có hộp thư thật:
 * gửi tới chỉ bị trả về và tốn lượt gửi của EmailJS, nên bỏ qua.
 */
const SAMPLE_MAIL = /@(?:[^@]+\.)?(?:example|test|invalid|localhost)$|@example\.(?:com|net|org)$/i;
const canMail = (email) => !SAMPLE_MAIL.test(String(email).trim());

/** Gửi email xác nhận đơn cho khách (EmailJS). Gửi không được thì báo, đơn vẫn giữ nguyên. */
async function emailBooking(b, statusEl) {
  const result = await sendEmail({
    to_email: b.email,
    customer_name: b.hoTen,
    code: b.code,
    tour_name: b.tourTen,
    start_date: dayText(b.ngayDi),
    departure: b.khoiHanh,
    guests: guestText(b.nguoiLon, b.treEm),
    package: b.combo ? 'Tour, khách sạn và xe đưa đón (combo giảm 10%)' : 'Chỉ tour, chưa gồm khách sạn và xe đưa đón',
    total: formatVND(b.tongTien),
    bookings_url: new URL('bookings.html', location.href).href,
  });
  const list = allBookings();
  const saved = list.find((x) => x.code === b.code);
  if (saved) {
    saved.emailDaGui = result.ok;
    storage.set(KEYS.bookings, list);
  }
  if (!statusEl?.isConnected) return;
  statusEl.innerHTML = result.ok
    ? `${icon('mail')}<span>Đã gửi email xác nhận tới ${escapeHtml(b.email)}. Không thấy thì xem thư mục Spam.</span>`
    : `${icon('circle-alert')}<span>Chưa gửi được email xác nhận (${escapeHtml(result.message)}). Đơn vẫn đã lưu, xem ở mục Tour đã đặt.</span>`;
  statusEl.classList.toggle('is-error', !result.ok);
}

/* ---------- Trang "Tour đã đặt" ---------- */

export async function initBookingsPage() {
  const user = requireLogin();
  if (!user) return;
  const box = document.querySelector('[data-bookings]');
  const summary = document.querySelector('[data-summary]');
  const search = document.querySelector('#bk-q');
  const pages = document.querySelector('[data-pages]');
  const PAGE = 10;
  let page = 1;
  let tours = [];
  try {
    tours = await getTours();
  } catch {
    /* vẫn hiện đơn, chỉ thiếu ảnh */
  }

  const render = () => {
    const all = allBookings()
      .filter((b) => b.taiKhoan === user.email)
      .sort((a, b) => b.ngayDat.localeCompare(a.ngayDat));
    const q = plain(search.value);
    const mine = q ? all.filter((b) => plain(`${b.code} ${b.tourTen} ${b.diemDen}`).includes(q)) : all;
    const total = Math.max(1, Math.ceil(mine.length / PAGE));
    page = Math.min(page, total);
    pages.innerHTML = pagerHtml(page, total);
    if (all.length && !mine.length) {
      summary.textContent = `${all.length} đơn.`;
      box.innerHTML = `
        <div class="empty">
          ${icon('search')}
          <h2>Không có đơn khớp "${escapeHtml(search.value.trim())}"</h2>
          <p class="muted">Tìm theo mã đơn (ví dụ HTV-7K2M9Q) hoặc tên tour.</p>
          <button class="btn btn--ghost" type="button" data-clear-search>${icon('refresh-ccw')}Xóa tìm kiếm</button>
        </div>`;
      return;
    }
    if (!mine.length) {
      summary.textContent = '';
      box.innerHTML = `
        <div class="empty">
          ${icon('ticket')}
          <h2>Bạn chưa đặt tour nào</h2>
          <p class="muted">Chọn một tour, điền ngày đi và số khách, đơn sẽ hiện ở đây kèm mã xác nhận.</p>
          <a class="btn" href="products.html">Xem danh sách tour</a>
        </div>`;
      return;
    }
    const sum = all.reduce((s, b) => s + b.tongTien, 0);
    summary.textContent = `${all.length} đơn, tổng tạm tính ${formatVND(sum)}.`;
    box.innerHTML = mine
      .slice((page - 1) * PAGE, page * PAGE)
      .map((b) => {
        const t = tours.find((x) => x.id === b.tourId);
        const img = t ? tourImage(t, 0, 'sm') : 'images/placeholder.webp';
        const past = b.ngayDi < todayISO();
        return `
        <article class="booking">
          <div class="media media--4x3"><img src="${escapeHtml(img)}" alt="" loading="lazy" width="720" height="540"></div>
          <div>
            <p class="label">Mã ${escapeHtml(b.code)}${past ? ', đã đi' : ''}</p>
            <h2>${t ? `<a class="tour-card__link" href="tour.html?id=${encodeURIComponent(b.tourId)}">${escapeHtml(b.tourTen)}</a>` : escapeHtml(b.tourTen)}</h2>
            <dl>
              <div><dt>Khởi hành</dt><dd>${formatDay(b.ngayDi)}</dd></div>
              <div><dt>Khách</dt><dd>${b.nguoiLon} người lớn${b.treEm ? `, ${b.treEm} trẻ em` : ''}</dd></div>
              <div><dt>Combo</dt><dd>${b.combo ? 'Có' : 'Không'}</dd></div>
              <div><dt>Đặt lúc</dt><dd>${formatDateTime(b.ngayDat)}</dd></div>
            </dl>
          </div>
          <div class="booking__side">
            <strong class="num booking__total">${formatVND(b.tongTien)}</strong>
            <button class="btn btn--danger btn--sm" type="button" data-cancel="${escapeHtml(b.code)}">${icon('x')}Hủy đơn</button>
          </div>
        </article>`;
      })
      .join('');
  };

  search.addEventListener('input', () => {
    page = 1;
    render();
  });
  pages.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn) return;
    page = Number(btn.dataset.page);
    render();
  });
  box.addEventListener('click', async (e) => {
    if (e.target.closest('[data-clear-search]')) {
      search.value = '';
      render();
      search.focus();
      return;
    }
    const btn = e.target.closest('[data-cancel]');
    if (!btn) return;
    const code = btn.dataset.cancel;
    const ok = await confirmDialog({
      title: `Hủy đơn ${code}?`,
      message: 'Đơn sẽ bị xóa khỏi danh sách. Đơn chưa thanh toán nên không mất phí hủy.',
      confirmText: 'Hủy đơn',
      cancelText: 'Giữ đơn',
      danger: true,
    });
    if (!ok) return;
    const saved = storage.set(KEYS.bookings, allBookings().filter((b) => b.code !== code));
    if (!saved.ok) {
      toast(storageErrorText('hủy đơn', saved), { type: 'error' });
      return;
    }
    toast(`Đã hủy đơn ${code}.`);
    render();
    box.querySelector('[data-cancel]')?.focus();
  });

  try {
    render();
  } catch (err) {
    showLoadError(box, err);
  }
}

