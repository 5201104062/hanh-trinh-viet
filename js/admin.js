/* =========================================================================
   admin.js: trang quản trị (phần mở rộng của Hoàng Vĩnh)
   - Chỉ tài khoản quản trị mới vào được.
   - Thống kê: số tour theo miền và theo người đăng, số đơn đặt, số góp ý.
   - Thêm, sửa, xóa tour. Tour gốc (file JSON) không bị sửa trực tiếp:
     bản sửa lưu trong localStorage và ghi đè khi hiển thị; tour gốc bị xóa thì được ghi vào danh sách ẩn.
   - Tải ảnh lên: thu nhỏ và nén sang WebP bằng canvas trước khi lưu,
     vì localStorage chỉ chứa được khoảng 5 MB. Báo lỗi khi bộ nhớ đầy (QuotaExceededError).
   ========================================================================= */
import {
  KEYS, storage, getTours, MEMBERS, REGIONS, TYPES, formatVND, formatDay, formatDateTime, durationText, plain,
  tourImage, regionName,
} from './data.js';
import { requireLogin, logout, setBusy, wait } from './auth.js';
import { icon, escapeHtml, toast, confirmDialog, showLoadError } from './main.js';

const MAX_IMAGES = 3;
const IMAGE_MAX_WIDTH = 1200;
const IMAGE_QUALITY = 0.78;
const SOURCE_LABEL = { goc: 'Gốc', 'da-sua': 'Đã sửa', moi: 'Mới thêm' };

let tours = [];
let editing = null; // tour đang sửa, null nếu đang thêm mới
let pendingImages = null; // ảnh vừa chọn và đã nén, chưa lưu

/* ---------- Đọc, ghi dữ liệu quản trị ---------- */

function customTours() {
  const list = storage.get(KEYS.customTours, []);
  return Array.isArray(list) ? list : [];
}

function hiddenIds() {
  const list = storage.get(KEYS.hiddenTours, []);
  return Array.isArray(list) ? list : [];
}

function quotaMessage(result) {
  return result.quota
    ? 'Bộ nhớ trình duyệt đã đầy (localStorage chỉ chứa khoảng 5 MB). Hãy bớt ảnh hoặc xóa bớt tour tự thêm rồi lưu lại.'
    : 'Trình duyệt đang chặn bộ nhớ, chưa lưu được.';
}

async function reload() {
  tours = await getTours({ fresh: true });
  renderStats();
  renderTours();
}

/* ---------- Nén ảnh bằng canvas ---------- */

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh')); };
    img.src = url;
  });
}

/** Thu nhỏ về tối đa 1200px chiều ngang và nén WebP. Trình duyệt không hỗ trợ WebP thì dùng JPEG. */
export async function compressImage(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, IMAGE_MAX_WIDTH / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  let dataUrl = canvas.toDataURL('image/webp', IMAGE_QUALITY);
  if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', IMAGE_QUALITY);
  return { dataUrl, before: file.size, after: Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75) };
}

const kb = (bytes) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(bytes / 1024)} KB`;

/* ---------- Thống kê ---------- */

function renderStats() {
  const bookings = storage.get(KEYS.bookings, []);
  const feedback = storage.get(KEYS.feedback, []);
  const byRegion = Object.keys(REGIONS).map((v) => `${REGIONS[v]} ${tours.filter((t) => t.vung === v).length}`).join(', ');
  const revenue = bookings.reduce((s, b) => s + (b.tongTien || 0), 0);
  const avg = feedback.length ? feedback.reduce((s, f) => s + (f.rating || 0), 0) / feedback.length : 0;
  const custom = tours.filter((t) => t.nguon !== 'goc').length;
  document.querySelector('[data-stats]').innerHTML = `
    <div class="stat"><p class="label">Tour</p><strong>${tours.length}</strong><p class="field__hint">${byRegion}</p></div>
    <div class="stat"><p class="label">Đơn đặt tour</p><strong>${bookings.length}</strong><p class="field__hint">Tổng tạm tính ${formatVND(revenue)}</p></div>
    <div class="stat"><p class="label">Góp ý</p><strong>${feedback.length}</strong><p class="field__hint">${feedback.length ? `Trung bình ${avg.toFixed(1).replace('.', ',')} sao` : 'Chưa có góp ý'}</p></div>
    <div class="stat"><p class="label">Đã thêm hoặc sửa</p><strong>${custom}</strong><p class="field__hint">${hiddenIds().length} tour gốc đã ẩn</p></div>`;

  document.querySelector('[data-members]').innerHTML = MEMBERS.map((m) => {
    const n = tours.filter((t) => t.nguoiDang === m.tenNgan).length;
    return `<tr><td>${escapeHtml(m.ten)}</td><td>${escapeHtml(m.khuVuc)}</td><td class="num">${n}</td><td>${n >= 5 ? `${icon('circle-check')} Đủ 5 tour` : `${icon('circle-alert')} Còn thiếu ${5 - n}`}</td></tr>`;
  }).join('');
}

/* ---------- Bảng tour ---------- */

function renderTours() {
  const q = plain(document.querySelector('#admin-search').value);
  const list = tours.filter((t) => !q || plain(`${t.ten} ${t.diemDen} ${t.tinh} ${t.nguoiDang}`).includes(q));
  document.querySelector('[data-tour-count]').textContent = `${list.length} tour`;
  document.querySelector('[data-tours]').innerHTML = list.length
    ? list.map((t) => `
      <tr>
        <td><img src="${escapeHtml(tourImage(t, 0, 'sm'))}" alt="" loading="lazy" width="64" height="48"></td>
        <td class="table__name"><a class="tour-card__link" href="tour.html?id=${encodeURIComponent(t.id)}">${escapeHtml(t.ten)}</a></td>
        <td>${escapeHtml(regionName(t.vung))}</td>
        <td>${durationText(t)}</td>
        <td class="num">${formatVND(t.gia)}</td>
        <td>${escapeHtml(t.nguoiDang || '')}</td>
        <td><span class="badge badge--${t.nguon}">${SOURCE_LABEL[t.nguon] || ''}</span></td>
        <td>
          <div class="actions">
            <button class="btn btn--ghost btn--sm" type="button" data-edit="${escapeHtml(t.id)}" aria-label="Sửa ${escapeHtml(t.ten)}">${icon('pencil')}Sửa</button>
            <button class="btn btn--danger btn--sm" type="button" data-delete="${escapeHtml(t.id)}" aria-label="Xóa ${escapeHtml(t.ten)}">${icon('trash-2')}Xóa</button>
          </div>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="8">Không có tour nào khớp từ khóa.</td></tr>';
}

/* ---------- Đơn đặt và góp ý ---------- */

function renderBookings() {
  const list = storage.get(KEYS.bookings, []);
  document.querySelector('[data-bookings]').innerHTML = list.length
    ? list.map((b) => `
      <tr>
        <td class="num">${escapeHtml(b.code)}</td>
        <td class="table__name">${escapeHtml(b.tourTen)}</td>
        <td>${escapeHtml(b.hoTen)}<br><span class="muted">${escapeHtml(b.taiKhoan)}</span></td>
        <td>${formatDay(b.ngayDi)}</td>
        <td>${b.nguoiLon} NL${b.treEm ? `, ${b.treEm} TE` : ''}${b.combo ? ', combo' : ''}</td>
        <td class="num">${formatVND(b.tongTien)}</td>
        <td>${formatDateTime(b.ngayDat)}</td>
      </tr>`).join('')
    : '<tr><td colspan="7">Chưa có đơn đặt tour.</td></tr>';
}

function renderFeedback() {
  const list = storage.get(KEYS.feedback, []);
  document.querySelector('[data-feedback]').innerHTML = list.length
    ? list.map((f) => `
      <tr>
        <td>${formatDateTime(f.createdAt)}</td>
        <td>${escapeHtml(f.name)}<br><span class="muted">${escapeHtml(f.email)}</span></td>
        <td>${escapeHtml(f.type)}</td>
        <td class="num" aria-label="${f.rating} trên 5 sao">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</td>
        <td class="table__message">${escapeHtml(f.message)}</td>
        <td><button class="btn btn--danger btn--sm" type="button" data-delete-feedback="${escapeHtml(f.id)}" aria-label="Xóa góp ý của ${escapeHtml(f.name)}">${icon('trash-2')}</button></td>
      </tr>`).join('')
    : '<tr><td colspan="6">Chưa có góp ý.</td></tr>';
}

/* ---------- Form thêm, sửa tour ---------- */

function fillForm(t) {
  const f = document.querySelector('#tour-form');
  f.reset();
  pendingImages = null;
  document.querySelector('#tour-form-title').textContent = t ? `Sửa tour: ${t.diemDen}` : 'Thêm tour mới';
  f.querySelectorAll('[aria-invalid]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
  f.querySelectorAll('.field__error').forEach((el) => { el.textContent = ''; });
  f.querySelector('[data-form-alert]').hidden = true;
  const set = (name, value) => { f.elements[name].value = value ?? ''; };
  set('ten', t?.ten);
  set('diemDen', t?.diemDen);
  set('tinh', t?.tinh);
  set('vung', t?.vung || 'bac');
  set('khuVuc', t?.khuVuc);
  set('soNgay', t?.soNgay ?? 2);
  set('soDem', t?.soDem ?? 1);
  set('gia', t?.gia);
  set('giaKhachSan', t?.giaKhachSan);
  set('giaXe', t?.giaXe);
  set('viDo', t?.viDo);
  set('kinhDo', t?.kinhDo);
  set('khoiHanh', t?.khoiHanh);
  set('phuongTien', t?.phuongTien);
  set('khachSan', t?.khachSan);
  set('moTa', t?.moTa);
  set('noiBat', (t?.noiBat || []).join('\n'));
  set('lichTrinh', (t?.lichTrinh || []).map((d) => `${d.tieuDe}: ${d.hoatDong}`).join('\n'));
  set('nguoiDang', t?.nguoiDang || MEMBERS[0].tenNgan);
  set('nguonAnh', t?.nguonAnh?.[0]?.tacGia ? `${t.nguonAnh[0].tacGia}${t.nguonAnh[0].giayPhep ? `, ${t.nguonAnh[0].giayPhep}` : ''}` : '');
  f.querySelectorAll('[name="loaiHinh"]').forEach((el) => { el.checked = !!t?.loaiHinh?.includes(el.value); });
  f.querySelectorAll('[name="muaDep"]').forEach((el) => { el.checked = !!t?.muaDep?.includes(Number(el.value)); });
  renderPreviews(t?.anh || [], t ? 'Ảnh hiện tại. Chọn ảnh mới nếu muốn thay.' : 'Chưa có ảnh. Tour không có ảnh sẽ dùng ảnh mặc định.');
}

function renderPreviews(srcs, note) {
  document.querySelector('[data-previews]').innerHTML = srcs.map((s) => `<img src="${escapeHtml(s)}" alt="" width="96" height="72">`).join('');
  document.querySelector('[data-image-note]').textContent = note;
}

/** Kiểm tra form, trả về dữ liệu tour hoặc null nếu còn lỗi. */
function readForm() {
  const f = document.querySelector('#tour-form');
  const v = (name) => f.elements[name].value.trim();
  const errors = {};
  if (v('ten').length < 5) errors.ten = 'Tên tour cần ít nhất 5 ký tự.';
  if (!v('diemDen')) errors.diemDen = 'Nhập điểm đến.';
  if (!v('tinh')) errors.tinh = 'Nhập tỉnh, thành phố.';
  const soNgay = Number(v('soNgay'));
  const soDem = Number(v('soDem'));
  if (!Number.isInteger(soNgay) || soNgay < 1 || soNgay > 15) errors.soNgay = 'Số ngày từ 1 đến 15.';
  if (!Number.isInteger(soDem) || soDem < 0 || soDem > soNgay) errors.soDem = 'Số đêm không lớn hơn số ngày.';
  for (const key of ['gia', 'giaKhachSan', 'giaXe']) {
    const n = Number(v(key));
    if (v(key) === '' || !Number.isFinite(n) || n < 0) errors[key] = 'Nhập số tiền, ví dụ 2490000.';
  }
  if (Number(v('gia')) < 100000) errors.gia = errors.gia || 'Giá tour tối thiểu 100.000 đ.';
  if (v('viDo') && !(Number(v('viDo')) >= 8 && Number(v('viDo')) <= 24)) errors.viDo = 'Vĩ độ ở Việt Nam nằm trong khoảng 8 đến 24.';
  if (v('kinhDo') && !(Number(v('kinhDo')) >= 102 && Number(v('kinhDo')) <= 110)) errors.kinhDo = 'Kinh độ ở Việt Nam nằm trong khoảng 102 đến 110.';
  if (v('kinhDo') && !v('viDo')) errors.viDo = 'Nhập cả vĩ độ để hiện bản đồ.';
  if (v('moTa').length < 20) errors.moTa = 'Mô tả cần ít nhất 20 ký tự.';
  const days = v('lichTrinh').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!days.length) errors.lichTrinh = 'Nhập ít nhất 1 ngày, mỗi dòng một ngày.';
  const loaiHinh = [...f.querySelectorAll('[name="loaiHinh"]:checked')].map((el) => el.value);
  const muaDep = [...f.querySelectorAll('[name="muaDep"]:checked')].map((el) => Number(el.value));
  if (!loaiHinh.length) errors.loaiHinh = 'Chọn ít nhất 1 loại hình.';
  if (!muaDep.length) errors.muaDep = 'Chọn ít nhất 1 tháng.';

  f.querySelectorAll('.field__error[id$="-error"]').forEach((el) => {
    const key = el.id.replace(/^f-/, '').replace(/-error$/, '');
    el.textContent = errors[key] || '';
    f.querySelector(`#f-${key}`)?.setAttribute('aria-invalid', errors[key] ? 'true' : 'false');
  });
  const firstKey = Object.keys(errors)[0];
  if (firstKey) {
    (f.querySelector(`#f-${firstKey}`) || f.querySelector(`[name="${firstKey}"]`))?.focus();
    return null;
  }

  const credit = v('nguonAnh');
  return {
    ten: v('ten'),
    vung: v('vung'),
    khuVuc: v('khuVuc') || REGIONS[v('vung')],
    diemDen: v('diemDen'),
    tinh: v('tinh'),
    viDo: v('viDo') ? Number(v('viDo')) : undefined,
    kinhDo: v('kinhDo') ? Number(v('kinhDo')) : undefined,
    zoom: editing?.zoom,
    soNgay,
    soDem,
    gia: Number(v('gia')),
    giaKhachSan: Number(v('giaKhachSan')),
    giaXe: Number(v('giaXe')),
    khoiHanh: v('khoiHanh') || undefined,
    phuongTien: v('phuongTien') || undefined,
    khachSan: v('khachSan') || undefined,
    moTa: v('moTa'),
    noiBat: v('noiBat').split('\n').map((l) => l.trim()).filter(Boolean),
    lichTrinh: days.map((line, i) => {
      const [title, ...rest] = line.split(':');
      return { ngay: i + 1, tieuDe: title.trim(), hoatDong: rest.join(':').trim() || title.trim() };
    }),
    loaiHinh,
    muaDep: muaDep.sort((a, b) => a - b),
    nguoiDang: v('nguoiDang'),
    credit,
  };
}

function makeId(data) {
  const base = `${plain(data.diemDen).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tour'}-${data.soNgay}n${data.soDem}d`;
  let id = base;
  let k = 2;
  while (tours.some((t) => t.id === id) || hiddenIds().includes(id)) id = `${base}-${k++}`;
  return id;
}

async function saveForm(e) {
  e.preventDefault();
  const data = readForm();
  if (!data) return;
  const alert = document.querySelector('[data-form-alert]');
  const id = editing ? editing.id : makeId(data);
  const { credit, ...fields } = data;
  let anh = editing?.anh || [];
  let nguonAnh = editing?.nguonAnh || [];
  if (pendingImages?.length) {
    anh = pendingImages;
    nguonAnh = pendingImages.map(() => ({ tacGia: credit || 'Ảnh do nhóm tải lên', giayPhep: '', moTa: `Phong cảnh ${data.diemDen}` }));
  } else if (credit && nguonAnh.length && credit !== `${nguonAnh[0].tacGia}${nguonAnh[0].giayPhep ? `, ${nguonAnh[0].giayPhep}` : ''}`) {
    nguonAnh = nguonAnh.map((c) => ({ ...c, tacGia: credit, giayPhep: '' }));
  }
  const tour = { id, ...fields, anh, nguonAnh, ngayCapNhat: new Date().toISOString() };
  Object.keys(tour).forEach((k) => { if (tour[k] === undefined) delete tour[k]; });
  delete tour.nguon;

  const button = document.querySelector('#tour-form [type="submit"]');
  setBusy(button, true, 'Đang lưu tour...');
  await wait(400);
  setBusy(button, false);
  const list = customTours().filter((t) => t.id !== id);
  const result = storage.set(KEYS.customTours, [...list, tour]);
  if (!result.ok) {
    alert.textContent = quotaMessage(result);
    alert.hidden = false;
    return;
  }
  document.querySelector('#tour-dialog').close();
  toast(editing ? `Đã lưu thay đổi cho tour ${tour.diemDen}.` : `Đã thêm tour ${tour.diemDen}.`, { href: `tour.html?id=${encodeURIComponent(id)}`, linkText: 'Xem tour' });
  editing = null;
  await reload();
}

async function deleteTour(id) {
  const t = tours.find((x) => x.id === id);
  if (!t) return;
  const ok = await confirmDialog({
    title: `Xóa tour ${t.diemDen}?`,
    message: t.nguon === 'moi'
      ? 'Tour này do trang quản trị thêm vào, xóa rồi sẽ không khôi phục được.'
      : 'Tour gốc sẽ bị ẩn khỏi web. Có thể lấy lại bằng nút "Khôi phục dữ liệu gốc".',
    confirmText: 'Xóa tour',
    danger: true,
  });
  if (!ok) return;
  const r1 = storage.set(KEYS.customTours, customTours().filter((x) => x.id !== id));
  const r2 = t.nguon === 'moi' ? { ok: true } : storage.set(KEYS.hiddenTours, [...new Set([...hiddenIds(), id])]);
  if (!r1.ok || !r2.ok) {
    toast(quotaMessage(r1.ok ? r2 : r1), { type: 'error' });
    return;
  }
  toast(`Đã xóa tour ${t.diemDen}.`);
  await reload();
}

/* ---------- Khởi động trang ---------- */

export async function initAdminPage() {
  const user = requireLogin();
  if (!user) return;
  const guard = document.querySelector('[data-guard]');
  if (user.role !== 'admin') {
    guard.hidden = false;
    guard.querySelector('[data-guard-email]').textContent = user.email;
    guard.querySelector('[data-switch]').addEventListener('click', () => {
      logout();
      location.href = 'login.html?next=admin.html';
    });
    return;
  }
  const root = document.querySelector('[data-admin]');
  root.hidden = false;
  try {
    tours = await getTours({ fresh: true });
  } catch {
    showLoadError(root);
    return;
  }

  // Các ô chọn trong form: người đăng, loại hình, tháng
  const f = document.querySelector('#tour-form');
  f.elements.nguoiDang.innerHTML = MEMBERS.map((m) => `<option value="${escapeHtml(m.tenNgan)}">${escapeHtml(m.ten)}</option>`).join('');
  f.querySelector('[data-types]').innerHTML = Object.entries(TYPES)
    .map(([k, t]) => `<label class="chip"><input type="checkbox" name="loaiHinh" value="${k}"><span>${t.ten}</span></label>`).join('');
  f.querySelector('[data-months]').innerHTML = Array.from({ length: 12 }, (_, i) => i + 1)
    .map((m) => `<label class="chip"><input type="checkbox" name="muaDep" value="${m}"><span>T${m}</span></label>`).join('');

  renderStats();
  renderTours();
  renderBookings();
  renderFeedback();

  const dialog = document.querySelector('#tour-dialog');
  document.querySelector('#admin-search').addEventListener('input', renderTours);
  document.querySelector('[data-add]').addEventListener('click', () => {
    editing = null;
    fillForm(null);
    dialog.showModal();
  });
  document.querySelector('[data-tours]').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');
    if (edit) {
      editing = tours.find((t) => t.id === edit.dataset.edit) || null;
      fillForm(editing);
      dialog.showModal();
    }
    if (del) deleteTour(del.dataset.delete);
  });
  dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  f.addEventListener('submit', saveForm);

  // Chọn ảnh: nén ngay để xem trước và biết dung lượng
  f.elements.anh.addEventListener('change', async () => {
    const files = [...f.elements.anh.files].filter((file) => file.type.startsWith('image/')).slice(0, MAX_IMAGES);
    if (!files.length) return;
    document.querySelector('[data-image-note]').textContent = 'Đang nén ảnh...';
    try {
      const results = await Promise.all(files.map(compressImage));
      pendingImages = results.map((r) => r.dataUrl);
      const before = results.reduce((s, r) => s + r.before, 0);
      const after = results.reduce((s, r) => s + r.after, 0);
      renderPreviews(pendingImages, `${results.length} ảnh, đã nén từ ${kb(before)} còn ${kb(after)} (WebP, tối đa ${IMAGE_MAX_WIDTH}px).`);
    } catch {
      pendingImages = null;
      document.querySelector('[data-image-note]').textContent = 'Không đọc được ảnh này. Hãy chọn ảnh JPG, PNG hoặc WebP.';
    }
  });

  document.querySelector('[data-reset-data]').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Khôi phục dữ liệu gốc?',
      message: 'Mọi tour đã thêm, sửa hoặc xóa ở trang này sẽ trở về như trong các file JSON. Đơn đặt tour và góp ý vẫn giữ nguyên.',
      confirmText: 'Khôi phục',
      danger: true,
    });
    if (!ok) return;
    storage.remove(KEYS.customTours);
    storage.remove(KEYS.hiddenTours);
    toast('Đã khôi phục 25 tour gốc.');
    await reload();
  });

  document.querySelector('[data-feedback]').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-feedback]');
    if (!btn) return;
    const ok = await confirmDialog({ title: 'Xóa góp ý này?', message: 'Góp ý sẽ bị xóa khỏi trình duyệt.', confirmText: 'Xóa', danger: true });
    if (!ok) return;
    const list = storage.get(KEYS.feedback, []).filter((x) => x.id !== btn.dataset.deleteFeedback);
    const r = storage.set(KEYS.feedback, list);
    if (!r.ok) {
      toast(quotaMessage(r), { type: 'error' });
      return;
    }
    renderFeedback();
    renderStats();
  });
}
