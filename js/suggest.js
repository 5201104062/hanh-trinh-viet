/* =========================================================================
   suggest.js: gợi ý tour theo nhu cầu và tour yêu thích (phần mở rộng của Nhật Phi)
   Gợi ý theo quy tắc chấm điểm, không dùng AI:
     + khớp mỗi sở thích: +2 điểm
     + tháng đi nằm trong mùa đẹp: +3 điểm
     + đúng số ngày: +3 điểm, lệch 1 ngày: +1 điểm
     + giá trong ngân sách: +2 điểm; vượt ngân sách: trừ 1 điểm cho mỗi 500.000 đ vượt
   Lấy 3 tour điểm cao nhất, kèm lý do.
   ========================================================================= */
import { KEYS, storage, getTours, TYPES, formatVND, durationText, monthsText, regionName, tourImage, storageErrorText } from './data.js';
import { currentUser, currentPage } from './auth.js';
import { icon, escapeHtml, toast, tourCard, showLoadError } from './main.js';

/* ---------- Tour yêu thích (mỗi tài khoản một danh sách) ---------- */

function allFavorites() {
  const data = storage.get(KEYS.favorites, {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function favoriteIds() {
  const user = currentUser();
  if (!user) return [];
  const list = allFavorites()[user.email];
  return Array.isArray(list) ? list : [];
}

export function favoriteSet() {
  return new Set(favoriteIds());
}

export function toggleFavorite(id) {
  const user = currentUser();
  if (!user) return { ok: false, needLogin: true };
  const data = allFavorites();
  const list = new Set(Array.isArray(data[user.email]) ? data[user.email] : []);
  const on = !list.has(id);
  if (on) list.add(id);
  else list.delete(id);
  data[user.email] = [...list];
  const saved = storage.set(KEYS.favorites, data);
  return saved.ok ? { ok: true, on } : { ok: false, saved };
}

let favoritesBound = false;

/** Bắt sự kiện bấm nút trái tim ở mọi nơi trên trang (gắn một lần cho cả trang). */
export function enableFavorites() {
  if (favoritesBound) return;
  favoritesBound = true;
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fav]');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.fav;
    const result = toggleFavorite(id);
    if (result.needLogin) {
      toast('Đăng nhập để lưu tour yêu thích.', { href: `login.html?next=${encodeURIComponent(currentPage())}`, linkText: 'Đăng nhập' });
      return;
    }
    if (!result.ok) {
      toast(storageErrorText('lưu tour yêu thích', result.saved), { type: 'error' });
      return;
    }
    document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach((b) => b.setAttribute('aria-pressed', String(result.on)));
    btn.classList.remove('is-pop');
    void btn.offsetWidth; // chạy lại hiệu ứng nảy
    btn.classList.add('is-pop');
    toast(result.on ? 'Đã lưu vào tour yêu thích.' : 'Đã bỏ khỏi tour yêu thích.');
    document.dispatchEvent(new CustomEvent('htv:favorite', { detail: { id, on: result.on } }));
  });
}

/** Mục "Tour yêu thích" ở trang Tài khoản. */
export async function initFavoritesSection() {
  const box = document.querySelector('[data-favorites]');
  if (!box || !currentUser()) return;
  enableFavorites();
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(box, err);
    return;
  }
  const render = () => {
    const ids = favoriteIds();
    const list = ids.map((id) => tours.find((t) => t.id === id)).filter(Boolean);
    box.innerHTML = list.length
      ? `<div class="tour-grid">${list.map((t) => tourCard(t, { fav: true })).join('')}</div>`
      : `<div class="empty">${icon('heart')}<h3>Chưa có tour yêu thích</h3><p class="muted">Bấm biểu tượng trái tim trên thẻ tour để lưu lại, lần sau mở đây là thấy ngay để đặt.</p><a class="btn" href="products.html">Xem danh sách tour</a></div>`;
  };
  render();
  document.addEventListener('htv:favorite', render);
}

/* ---------- Gợi ý tour ---------- */

const BUDGET_STEP = 500000;

export function scoreTour(t, c) {
  let score = 0;
  const reasons = [];
  // 1. Sở thích
  if (c.soThich.length) {
    const hit = c.soThich.filter((s) => t.loaiHinh?.includes(s));
    score += hit.length * 2;
    if (hit.length) reasons.push({ ok: true, text: `Hợp sở thích ${hit.map((s) => TYPES[s].ten.toLowerCase()).join(', ')}` });
    else reasons.push({ ok: false, text: 'Không có loại hình bạn chọn' });
  }
  // 2. Mùa đẹp
  if (t.muaDep?.includes(c.thang)) {
    score += 3;
    reasons.push({ ok: true, text: `Tháng ${c.thang} là mùa đẹp ở ${t.diemDen}` });
  } else {
    reasons.push({ ok: false, text: `Tháng ${c.thang} chưa phải mùa đẹp nhất (${monthsText(t.muaDep).toLowerCase()})` });
  }
  // 3. Số ngày
  const diff = Math.abs(t.soNgay - c.soNgay);
  if (diff === 0) {
    score += 3;
    reasons.push({ ok: true, text: `Đúng ${t.soNgay} ngày như bạn chọn` });
  } else if (diff === 1) {
    score += 1;
    reasons.push({ ok: true, text: `${durationText(t)}, gần với ${c.soNgay} ngày bạn chọn` });
  }
  // 4. Ngân sách
  const over = t.gia - c.nganSach;
  if (over <= 0) {
    score += 2;
    reasons.push({ ok: true, text: `Giá ${formatVND(t.gia)}, nằm trong ngân sách` });
  } else {
    score -= Math.min(6, Math.ceil(over / BUDGET_STEP));
    reasons.push({ ok: false, text: `Vượt ngân sách ${formatVND(over)}` });
  }
  const max = c.soThich.length * 2 + 3 + 3 + 2;
  return { t, score, percent: Math.max(0, Math.min(100, Math.round((score / max) * 100))), reasons };
}

export function suggest(tours, c) {
  return tours
    .filter((t) => c.vung === 'all' || t.vung === c.vung)
    .map((t) => scoreTour(t, c))
    .sort((a, b) => b.score - a.score || a.t.gia - b.t.gia)
    .slice(0, 3);
}

function readCriteria(form) {
  const data = new FormData(form);
  return {
    soNgay: Number(data.get('soNgay')) || 3,
    nganSach: Number(data.get('nganSach')) || 4000000,
    soThich: data.getAll('soThich').filter((s) => s in TYPES),
    thang: Number(data.get('thang')) || new Date().getMonth() + 1,
    vung: data.get('vung') || 'all',
  };
}

function applyCriteria(form, c) {
  form.elements.soNgay.value = String(c.soNgay);
  form.elements.nganSach.value = String(c.nganSach);
  form.elements.thang.value = String(c.thang);
  form.elements.vung.value = c.vung;
  form.querySelectorAll('[name="soThich"]').forEach((el) => {
    el.checked = c.soThich.includes(el.value);
  });
}

function resultHtml({ t, percent, reasons }, rank, favs) {
  return `
    <article class="result">
      <a class="media media--4x3" href="tour.html?id=${encodeURIComponent(t.id)}" tabindex="-1" aria-hidden="true">
        <img src="${escapeHtml(tourImage(t, 0, 'sm'))}" alt="" loading="lazy" width="720" height="540">
      </a>
      <div>
        <p class="label result__rank">Gợi ý ${rank}, ${escapeHtml(regionName(t.vung))}</p>
        <h3><a class="tour-card__link" href="tour.html?id=${encodeURIComponent(t.id)}">${escapeHtml(t.ten)}</a></h3>
        <p class="result__price">Giá từ <strong class="price num">${formatVND(t.gia)}</strong> / người lớn</p>
        <p class="score"><span class="score__bar" aria-hidden="true"><span style="width:${percent}%"></span></span><span>Hợp ${percent}%</span></p>
        <ul class="reasons">
          ${reasons.map((r) => `<li class="${r.ok ? '' : 'is-minus'}">${icon(r.ok ? 'circle-check' : 'circle-alert')}<span>${escapeHtml(r.text)}</span></li>`).join('')}
        </ul>
        <div class="dialog__actions">
          <a class="btn btn--sm" href="tour.html?id=${encodeURIComponent(t.id)}#dat-tour">Đặt tour này</a>
          <button class="btn btn--ghost btn--sm" type="button" data-fav="${escapeHtml(t.id)}" aria-pressed="${favs.has(t.id)}">${icon('heart')}Lưu vào yêu thích</button>
        </div>
      </div>
    </article>`;
}

export async function initSuggestPage() {
  const form = document.querySelector('#suggest-form');
  const out = document.querySelector('[data-results]');
  const budgetOut = form.querySelector('[data-budget]');
  enableFavorites();
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(out, err);
    return;
  }
  // Mặc định: tháng sau, 3 ngày, 4 triệu. Lần sau mở lại thì dùng lựa chọn cũ.
  const nextMonth = (new Date().getMonth() + 1) % 12 + 1;
  const saved = storage.get(KEYS.suggestLast, null);
  applyCriteria(form, { soNgay: 3, nganSach: 4000000, soThich: [], thang: nextMonth, vung: 'all', ...(saved || {}) });

  const render = () => {
    const c = readCriteria(form);
    budgetOut.textContent = formatVND(c.nganSach);
    storage.set(KEYS.suggestLast, c);
    const top = suggest(tours, c);
    const favs = new Set(favoriteIds());
    out.innerHTML = `
      <h2 class="sr-only">Kết quả gợi ý</h2>
      <p class="result-count">Chấm điểm ${c.vung === 'all' ? tours.length : tours.filter((t) => t.vung === c.vung).length} tour, đây là 3 tour hợp nhất với bạn.</p>
      ${top.map((r, i) => resultHtml(r, i + 1, favs)).join('')}`;
  };
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    render();
    out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  form.querySelector('[data-reset]')?.addEventListener('click', () => {
    applyCriteria(form, { soNgay: 3, nganSach: 4000000, soThich: [], thang: nextMonth, vung: 'all' });
    render();
  });
  render();
}
