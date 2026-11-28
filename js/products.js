/* =========================================================================
   products.js: hiển thị tour
   - Trang chủ: tuyến Bắc, Trung, Nam; tour đang vào mùa đẹp.
   - Danh sách tour (phần mở rộng của Thanh Hà): tìm khi đang gõ (không cần gõ dấu),
     lọc theo vùng, loại hình, khoảng giá, số ngày; sắp xếp; phân trang.
     Bộ lọc được ghi lên địa chỉ trang, nên tải lại trang hay gửi link vẫn giữ nguyên.
   - Chi tiết tour: bộ ảnh, lịch trình, form đặt tour, tour cùng vùng.
   - Trang giới thiệu: danh sách nguồn ảnh lấy từ dữ liệu.
   ========================================================================= */
import {
  getTours, findTour, REGIONS, TYPES, MEMBERS, plain, durationText, monthsText,
  regionName, regionInline, tourImage, imageAlt,
} from './data.js';
import { icon, escapeHtml, tourCard, showLoadError, revealOnScroll, replay, pagerHtml } from './main.js';
import { favoriteSet, enableFavorites } from './suggest.js';
import { mountBooking } from './booking.js';

const PAGE_SIZE = 9;

const PRICE_RANGES = {
  'duoi-2': { ten: 'Dưới 2 triệu', min: 0, max: 2000000 },
  '2-35': { ten: 'Từ 2 đến 3,5 triệu', min: 2000000, max: 3500000 },
  'tren-35': { ten: 'Từ 3,5 triệu', min: 3500000, max: Infinity },
};

const SORTS = {
  'bac-nam': { ten: 'Từ Bắc vào Nam', fn: () => 0 },
  'gia-tang': { ten: 'Giá thấp đến cao', fn: (a, b) => a.gia - b.gia },
  'gia-giam': { ten: 'Giá cao đến thấp', fn: (a, b) => b.gia - a.gia },
  'ngay-tang': { ten: 'Ít ngày trước', fn: (a, b) => a.soNgay - b.soNgay || a.gia - b.gia },
  ten: { ten: 'Tên từ A đến Z', fn: (a, b) => a.ten.localeCompare(b.ten, 'vi') },
};

/* =========================================================================
   Trang chủ
   ========================================================================= */

export async function initHome() {
  revealOnScroll();
  enableFavorites();
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(document.querySelector('[data-route-grid]'), err);
    return;
  }
  const favs = favoriteSet();

  // Tuyến Bắc, Trung, Nam: mỗi miền là một tab
  const tabs = [...document.querySelectorAll('.route__btn')];
  const grid = document.querySelector('[data-route-grid]');
  const more = document.querySelector('[data-route-more]');
  const panel = document.getElementById('route-panel');
  tabs.forEach((tab) => {
    const n = tours.filter((t) => t.vung === tab.dataset.region).length;
    tab.querySelector('.route__count').textContent = `${n} tour`;
  });
  const select = (tab, focus = false, animate = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    if (focus) tab.focus();
    const vung = tab.dataset.region;
    const list = tours.filter((t) => t.vung === vung);
    grid.innerHTML = list.slice(0, 6).map((t) => tourCard(t, { fav: favs.has(t.id) })).join('');
    if (animate) replay(grid); // đổi miền: thẻ tour hiện dần
    panel.setAttribute('aria-labelledby', tab.id);
    more.href = `products.html?vung=${vung}`;
    more.textContent = `Xem cả ${list.length} tour ${regionInline(vung)}`;
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab, false, true));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      select(tabs[(i + step + tabs.length) % tabs.length], true, true);
    });
  });
  select(tabs[0]);

  // Ảnh xếp lớp giới thiệu trang Chọn hành trình
  const stack = document.querySelector('[data-teaser]');
  if (stack) {
    const picks = ['ha-giang-4n3d', 'hoi-an-2n1d', 'phu-quoc-4n3d'].map((id) => findTour(tours, id)).filter(Boolean);
    stack.innerHTML = picks.map((t) => `<img src="${escapeHtml(tourImage(t, 0, 'sm'))}" alt="" loading="lazy" width="720" height="540">`).join('');
  }

  // Tour đang vào mùa đẹp trong tháng này
  const month = new Date().getMonth() + 1;
  const inSeason = tours.filter((t) => t.muaDep?.includes(month));
  const seasonBox = document.querySelector('[data-season]');
  if (seasonBox) {
    if (!inSeason.length) {
      seasonBox.hidden = true;
    } else {
      seasonBox.querySelector('[data-season-title]').textContent = `Đẹp nhất vào tháng ${month}`;
      seasonBox.querySelector('[data-season-note]').textContent = `${inSeason.length} tour đang vào mùa đẹp, xếp từ Bắc vào Nam.`;
      seasonBox.querySelector('[data-season-list]').innerHTML = inSeason.map((t) => tourCard(t, { fav: favs.has(t.id) })).join('');
    }
  }
}

/* =========================================================================
   Danh sách tour: tìm kiếm, lọc, sắp xếp
   ========================================================================= */

function readState() {
  const p = new URLSearchParams(location.search);
  const list = (key, allowed) => (p.get(key) || '').split(',').filter((v) => v in allowed);
  return {
    q: p.get('q') || '',
    vung: list('vung', REGIONS),
    loai: list('loai', TYPES),
    gia: p.get('gia') in PRICE_RANGES ? p.get('gia') : '',
    ngay: ['2', '3', '4'].includes(p.get('ngay')) ? p.get('ngay') : '',
    sap: p.get('sap') in SORTS ? p.get('sap') : 'bac-nam',
    trang: Math.max(1, Number(p.get('trang')) || 1),
  };
}

function writeState(s) {
  const p = new URLSearchParams();
  if (s.q) p.set('q', s.q);
  if (s.vung.length) p.set('vung', s.vung.join(','));
  if (s.loai.length) p.set('loai', s.loai.join(','));
  if (s.gia) p.set('gia', s.gia);
  if (s.ngay) p.set('ngay', s.ngay);
  if (s.sap !== 'bac-nam') p.set('sap', s.sap);
  if (s.trang > 1) p.set('trang', String(s.trang));
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

/** Mỗi chữ người dùng gõ phải khớp với phần đầu của một chữ trong thông tin tour ("lon" khớp "Long"). */
function matchesWords(t, words) {
  const text = plain([t.ten, t.diemDen, t.tinh, t.khuVuc, t.moTa, ...(t.noiBat || [])].join(' '));
  const tokens = text.split(/[^a-z0-9]+/);
  const squashed = tokens.join('');
  return words.every((w) => tokens.some((tok) => tok.startsWith(w)) || (w.length >= 4 && squashed.includes(w)));
}

/** Điểm liên quan: khớp nguyên cụm ở điểm đến được ưu tiên nhất, rồi tới tên tour. */
function relevance(t, phrase) {
  return (plain(t.diemDen).includes(phrase) ? 4 : 0) + (plain(t.ten).includes(phrase) ? 2 : 0) + (plain(`${t.tinh} ${t.khuVuc}`).includes(phrase) ? 1 : 0);
}

export function filterTours(tours, s) {
  const phrase = plain(s.q);
  const words = phrase.split(/\s+/).filter(Boolean);
  const price = PRICE_RANGES[s.gia];
  const list = tours
    .filter((t) => {
      if (words.length && !matchesWords(t, words)) return false;
      if (s.vung.length && !s.vung.includes(t.vung)) return false;
      if (s.loai.length && !s.loai.some((l) => t.loaiHinh?.includes(l))) return false;
      if (price && (t.gia < price.min || t.gia >= price.max)) return false;
      if (s.ngay && (s.ngay === '4' ? t.soNgay < 4 : t.soNgay !== Number(s.ngay))) return false;
      return true;
    })
    .sort(SORTS[s.sap].fn);
  // Đang tìm theo chữ và để sắp xếp mặc định: tour khớp sát nhất lên đầu
  if (words.length && s.sap === 'bac-nam') list.sort((a, b) => relevance(b, phrase) - relevance(a, phrase));
  return list;
}

export async function initProducts() {
  enableFavorites();
  const grid = document.querySelector('[data-grid]');
  const count = document.querySelector('[data-count]');
  const pages = document.querySelector('[data-pages]');
  const form = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const sort = document.querySelector('#sort');
  const toggle = document.querySelector('.filters-toggle');
  const chipsBox = document.querySelector('[data-active-filters]');
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(grid, err);
    return;
  }
  const state = readState();

  // Đưa trạng thái (từ địa chỉ trang hoặc vừa bỏ chip) lên các ô lọc
  const syncForm = () => {
    form.querySelectorAll('[name="vung"]').forEach((el) => { el.checked = state.vung.includes(el.value); });
    form.querySelectorAll('[name="loai"]').forEach((el) => { el.checked = state.loai.includes(el.value); });
    form.querySelectorAll('[name="gia"]').forEach((el) => { el.checked = el.value === state.gia; });
    form.querySelectorAll('[name="ngay"]').forEach((el) => { el.checked = el.value === state.ngay; });
  };
  search.value = state.q;
  sort.value = state.sap;
  syncForm();

  const activeCount = () => state.vung.length + state.loai.length + (state.gia ? 1 : 0) + (state.ngay ? 1 : 0);

  const render = ({ scroll = false, animate = false } = {}) => {
    const result = filterTours(tours, state);
    const totalPages = Math.max(1, Math.ceil(result.length / PAGE_SIZE));
    state.trang = Math.min(state.trang, totalPages);
    writeState(state);
    const n = activeCount();
    toggle.querySelector('[data-filter-label]').textContent = n ? `Lọc tour (${n})` : 'Lọc tour';
    // Lựa chọn đang bật hiện thành chip ngay dưới thanh công cụ, bấm chip để bỏ
    const chips = [
      ...state.vung.map((v) => [`vung:${v}`, REGIONS[v]]),
      ...state.loai.map((v) => [`loai:${v}`, TYPES[v]?.ten]),
      ...(state.gia ? [[`gia:${state.gia}`, PRICE_RANGES[state.gia].ten]] : []),
      ...(state.ngay ? [[`ngay:${state.ngay}`, state.ngay === '4' ? 'Từ 4 ngày' : `${state.ngay} ngày`]] : []),
    ];
    chipsBox.innerHTML = chips.length
      ? chips.map(([k, label]) => `<button type="button" class="chip-x" data-remove="${escapeHtml(k)}" aria-label="Bỏ lọc ${escapeHtml(label)}">${escapeHtml(label)}${icon('x')}</button>`).join('')
        + '<button type="button" class="btn btn--ghost btn--sm" data-clear-all>Xóa tất cả bộ lọc</button>'
      : '';

    if (!result.length) {
      count.textContent = 'Không có tour nào khớp.';
      grid.innerHTML = `
        <div class="empty">
          ${icon('search')}
          <h2>Chưa có tour khớp với lựa chọn của bạn</h2>
          <p class="muted">${state.q ? `Không thấy tour nào có chữ "${escapeHtml(state.q)}". ` : ''}Thử bỏ bớt bộ lọc, hoặc gõ tên tỉnh, thành phố khác.</p>
          <button class="btn btn--ghost" type="button" data-clear-all>${icon('refresh-ccw')}Xóa tìm kiếm và bộ lọc</button>
        </div>`;
      pages.innerHTML = pagerHtml(1, 1);
      return;
    }
    const start = (state.trang - 1) * PAGE_SIZE;
    const shown = result.slice(start, start + PAGE_SIZE);
    count.textContent = `Tìm thấy ${result.length} tour${totalPages > 1 ? `, trang ${state.trang}/${totalPages}` : ''}.`;
    const favs = favoriteSet();
    grid.innerHTML = shown.map((t, i) => tourCard(t, { fav: favs.has(t.id), level: 2, eager: i < 3 })).join('');
    if (animate) replay(grid);
    pages.innerHTML = pagerHtml(state.trang, totalPages);
    if (scroll) count.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // Tìm khi đang gõ: chờ người dùng ngừng gõ 150 ms rồi mới lọc
  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = search.value.trim();
      state.trang = 1;
      render({ animate: true });
    }, 150);
  });
  sort.addEventListener('change', () => {
    state.sap = sort.value;
    state.trang = 1;
    render({ animate: true });
  });
  form.addEventListener('change', () => {
    const data = new FormData(form);
    state.vung = data.getAll('vung');
    state.loai = data.getAll('loai');
    state.gia = data.get('gia') || '';
    state.ngay = data.get('ngay') || '';
    state.trang = 1;
    render({ animate: true });
  });
  // Xóa hết lựa chọn bằng tay (không gọi form.reset(), vì nó sẽ phát lại sự kiện reset ở dưới)
  const clearAll = () => {
    form.querySelectorAll('input').forEach((el) => {
      el.checked = el.type === 'radio' && el.value === '';
    });
    search.value = '';
    Object.assign(state, { q: '', vung: [], loai: [], gia: '', ngay: '', trang: 1 });
    render({ animate: true });
  };
  form.addEventListener('reset', (e) => {
    e.preventDefault();
    clearAll();
  });
  grid.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear-all]')) {
      clearAll();
      search.focus();
    }
  });
  pages.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn) return;
    state.trang = Number(btn.dataset.page);
    render({ scroll: true, animate: true });
  });
  toggle.addEventListener('click', () => {
    const open = !form.classList.contains('is-open');
    form.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  chipsBox.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-remove]');
    if (chip) {
      const [key, value] = chip.dataset.remove.split(':');
      if (key === 'vung' || key === 'loai') state[key] = state[key].filter((x) => x !== value);
      else state[key] = '';
      syncForm();
      state.trang = 1;
      render({ animate: true });
      (chipsBox.querySelector('.chip-x') || toggle).focus();
      return;
    }
    if (e.target.closest('[data-clear-all]')) {
      clearAll();
      toggle.focus();
    }
  });
  // Phím "/" đưa con trỏ vào ô tìm (khi không đang gõ ở ô khác)
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();
    search.focus();
  });
  render();
}

/* =========================================================================
   Chi tiết tour
   ========================================================================= */

/** Phương tiện và chỗ ở của tour (giá tour chưa gồm hai khoản này, đặt combo thì có cả hai). */
function servicesHtml(t) {
  if (!t.phuongTien && !t.khachSan) return '';
  const item = (ic, title, text) => text ? `
    <li>
      <span class="services__icon">${icon(ic)}</span>
      <div><h3>${title}</h3><p>${escapeHtml(text)}</p></div>
    </li>` : '';
  return `
    <h2>Phương tiện và chỗ ở</h2>
    <ul class="services">
      ${item('bus', 'Phương tiện', t.phuongTien)}
      ${item('bed', `Chỗ ở ${t.soDem ? `${t.soDem} đêm` : ''}`.trim(), t.khachSan)}
    </ul>
    <p class="field__hint">Giá tour chưa gồm chỗ ở và xe đưa đón. Chọn đặt kèm khách sạn và xe ở form đặt tour để có cả hai, giảm 10%.</p>`;
}

/**
 * Bản đồ OpenStreetMap quanh điểm đến (nhúng bằng iframe, không cần khóa API).
 * Khung bản đồ chọn vùng hiển thị theo mức phóng zoom của tour; tour chưa có tọa độ thì chỉ có link tìm trên bản đồ.
 */
function mapHtml(t) {
  const place = `${t.diemDen}, ${t.tinh}`;
  const lat = Number(t.viDo);
  const lon = Number(t.kinhDo);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return `
      <h2>Bản đồ</h2>
      <p><a class="text-link" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(place)}" target="_blank" rel="noopener">${icon('map-pin')}Xem ${escapeHtml(t.diemDen)} trên bản đồ</a></p>`;
  }
  const z = Number(t.zoom) || 12;
  const deg = 360 / 2 ** z; // độ rộng một ô bản đồ 256px ở mức phóng z
  const dLon = deg * 1.2;
  const dLat = deg * 0.5 * Math.cos((lat * Math.PI) / 180);
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((v) => v.toFixed(4)).join(',');
  const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
  const big = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${z}/${lat}/${lon}`;
  return `
    <h2>Bản đồ</h2>
    <figure class="map">
      <div class="map__frame">
        <p class="map__loading">${icon('map-pin')}Đang tải bản đồ ${escapeHtml(t.diemDen)}...</p>
        <iframe src="${escapeHtml(embed)}" title="Bản đồ khu vực ${escapeHtml(t.diemDen)}" loading="lazy"></iframe>
      </div>
      <figcaption>
        <span>${icon('map-pin')}${escapeHtml(place)}</span>
        <a class="text-link" href="${escapeHtml(big)}" target="_blank" rel="noopener">Mở bản đồ lớn${icon('external-link')}</a>
        <small class="muted">Dữ liệu bản đồ © những người đóng góp OpenStreetMap</small>
      </figcaption>
    </figure>`;
}

function creditText(t, i) {
  const c = t.nguonAnh?.[i];
  if (!c) return '';
  const who = c.tacGia ? `${escapeHtml(c.tacGia)}, ` : '';
  const lic = escapeHtml(c.giayPhep || '');
  return c.link
    ? `Ảnh: ${who}<a href="${escapeHtml(c.link)}" target="_blank" rel="noopener">${lic || 'nguồn ảnh'}</a>`
    : `Ảnh: ${who}${lic}`;
}

function galleryHtml(t) {
  const imgs = (t.anh?.length ? t.anh : [tourImage(t)]).slice(0, 3);
  const button = (src, i, cls) => `
    <button type="button" class="${cls}" data-open="${i}" aria-label="Xem ảnh lớn ${i + 1} trên ${imgs.length}">
      <div class="media"><img src="${escapeHtml(src)}" alt="${escapeHtml(imageAlt(t, i))}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} width="1280" height="853"></div>
    </button>`;
  if (imgs.length === 1) return `<div class="gallery gallery--single">${button(imgs[0], 0, 'gallery__main')}</div>`;
  return `
    <div class="gallery">
      ${button(imgs[0], 0, 'gallery__main')}
      <div class="gallery__side">${imgs.slice(1).map((src, i) => button(src, i + 1, 'gallery__thumb')).join('')}</div>
    </div>`;
}

function openLightbox(t, start) {
  const imgs = (t.anh?.length ? t.anh : [tourImage(t)]).slice(0, 3);
  let i = start;
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog lightbox';
  dialog.setAttribute('aria-label', `Ảnh ${t.diemDen}`);
  dialog.innerHTML = `
    <img src="" alt="">
    <div class="lightbox__bar">
      <span data-caption></span>
      <span class="lightbox__nav">
        ${imgs.length > 1 ? `<button class="icon-btn" type="button" data-move="-1" aria-label="Xem ảnh trước" aria-keyshortcuts="ArrowLeft" data-tip="Xem ảnh trước (←)" data-tip-pos="top">${icon('chevron-left')}</button>
        <button class="icon-btn" type="button" data-move="1" aria-label="Xem ảnh sau" aria-keyshortcuts="ArrowRight" data-tip="Xem ảnh sau (→)" data-tip-pos="top">${icon('chevron-right')}</button>` : ''}
        <button class="icon-btn" type="button" data-close aria-label="Đóng ảnh lớn" aria-keyshortcuts="Escape" data-tip="Đóng ảnh lớn (Esc)" data-tip-pos="top end">${icon('x')}</button>
      </span>
    </div>`;
  const img = dialog.querySelector('img');
  const show = () => {
    img.src = imgs[i];
    img.alt = imageAlt(t, i);
    dialog.querySelector('[data-caption]').innerHTML = `${i + 1}/${imgs.length}. ${creditText(t, i)}`;
  };
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    const move = e.target.closest('[data-move]');
    if (move) {
      i = (i + Number(move.dataset.move) + imgs.length) % imgs.length;
      show();
    }
  });
  dialog.addEventListener('keydown', (e) => {
    if (imgs.length < 2) return;
    if (e.key === 'ArrowRight') { i = (i + 1) % imgs.length; show(); }
    if (e.key === 'ArrowLeft') { i = (i - 1 + imgs.length) % imgs.length; show(); }
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  show();
  dialog.showModal();
}

export async function initTourDetail() {
  enableFavorites();
  const root = document.querySelector('[data-tour]');
  const crumb = document.querySelector('[data-crumb]');
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(root, err);
    return;
  }
  const id = new URLSearchParams(location.search).get('id');
  const t = findTour(tours, id);
  if (!t) {
    crumb.textContent = 'Không tìm thấy';
    root.innerHTML = `
      <div class="empty">
        ${icon('circle-alert')}
        <h1>Không tìm thấy tour này</h1>
        <p class="muted">Đường dẫn có thể bị sai, hoặc tour đã được gỡ khỏi danh sách.</p>
        <a class="btn" href="products.html">Xem các tour khác</a>
      </div>`;
    return;
  }
  document.title = `${t.ten} | Hành Trình Việt`;
  crumb.textContent = t.diemDen;
  const favs = favoriteSet();
  const credits = (t.anh || []).map((_, i) => creditText(t, i)).filter(Boolean);

  root.innerHTML = `
    ${galleryHtml(t)}
    <div class="detail">
      <article>
        <p class="label">${escapeHtml(t.khuVuc || regionName(t.vung))}</p>
        <div class="detail__headline">
          <h1 class="detail__title">${escapeHtml(t.ten)}</h1>
          <button class="fav-btn fav-btn--inline" type="button" data-fav="${escapeHtml(t.id)}" aria-pressed="${favs.has(t.id)}" aria-label="Yêu thích: ${escapeHtml(t.diemDen)}">${icon('heart')}</button>
        </div>
        <p class="detail__where">${icon('map-pin')}${escapeHtml(t.diemDen)}, ${escapeHtml(t.tinh)}</p>
        <dl class="facts">
          <div><dt class="label">Thời gian</dt><dd>${durationText(t)}</dd></div>
          <div><dt class="label">Khởi hành</dt><dd>${escapeHtml(t.khoiHanh || t.diemDen)}</dd></div>
          <div><dt class="label">Mùa đẹp</dt><dd>${monthsText(t.muaDep)}</dd></div>
          <div><dt class="label">Loại hình</dt><dd>${(t.loaiHinh || []).map((l) => TYPES[l]?.ten).filter(Boolean).join(', ')}</dd></div>
        </dl>
        <div class="prose">
          <p class="detail__lead">${escapeHtml(t.moTa)}</p>
          ${t.noiBat?.length ? `
          <h2>Điểm nổi bật</h2>
          <ul class="highlights">${t.noiBat.map((x) => `<li>${icon('check')}<span>${escapeHtml(x)}</span></li>`).join('')}</ul>` : ''}
          <h2>Lịch trình</h2>
          <ol class="itinerary">
            ${(t.lichTrinh || []).map((d) => `
              <li>
                <p class="label">Ngày ${d.ngay}</p>
                <h3>${escapeHtml(d.tieuDe)}</h3>
                <p>${escapeHtml(d.hoatDong)}</p>
              </li>`).join('')}
          </ol>
          ${servicesHtml(t)}
          ${mapHtml(t)}
          <p class="field__hint">Giá tham khảo cho mùa thường, có thể thay đổi vào dịp lễ, Tết. Người phụ trách tour: ${escapeHtml(t.nguoiDang || 'nhóm')}.</p>
          ${credits.length ? `<p class="credit">${credits.join('<br>')}</p>` : ''}
        </div>
      </article>
      <form class="book" id="dat-tour" novalidate aria-label="Đặt tour ${escapeHtml(t.diemDen)}"></form>
    </div>`;

  mountBooking(t, root.querySelector('#dat-tour'));
  root.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => openLightbox(t, Number(btn.dataset.open))));

  const related = tours.filter((x) => x.vung === t.vung && x.id !== t.id).slice(0, 3);
  const relBox = document.querySelector('[data-related]');
  if (relBox && related.length) {
    relBox.hidden = false;
    relBox.querySelector('[data-related-title]').textContent = `Tour khác ở ${regionInline(t.vung)}`;
    relBox.querySelector('[data-related-list]').innerHTML = related.map((x) => tourCard(x, { fav: favs.has(x.id) })).join('');
  }
}

/* =========================================================================
   Trang giới thiệu: số tour mỗi bạn và nguồn ảnh
   ========================================================================= */

export async function initAboutPage() {
  const list = document.querySelector('[data-credits]');
  let tours;
  try {
    tours = await getTours();
  } catch (err) {
    showLoadError(list, err);
    return;
  }
  document.querySelectorAll('[data-member-count]').forEach((el) => {
    const m = MEMBERS.find((x) => x.id === el.dataset.memberCount);
    const n = tours.filter((t) => t.nguoiDang === m?.tenNgan).length;
    el.textContent = `${n} tour`;
  });
  const items = tours.flatMap((t) =>
    (t.nguonAnh || []).map((c, i) => ({ t, c, i })).filter(({ c }) => c && (c.tacGia || c.link)),
  );
  list.innerHTML = items.length
    ? items
        .map(({ t, c }) => `<li><strong>${escapeHtml(c.moTa || t.diemDen)}</strong>: ${escapeHtml(c.tacGia || 'Không rõ tác giả')}, ${
          c.link ? `<a href="${escapeHtml(c.link)}" target="_blank" rel="noopener">${escapeHtml(c.giayPhep || 'xem nguồn')}</a>` : escapeHtml(c.giayPhep || '')
        }</li>`)
        .join('')
    : '<li>Chưa có thông tin nguồn ảnh.</li>';
}
