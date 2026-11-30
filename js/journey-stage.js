/* =========================================================================
   journey-stage.js: Web Component <journey-stage> (phần mở rộng của Khánh Nguyên)
   Trang "Chọn hành trình": các tour xếp thành hàng ảnh lùi dần về phía sau.
   - Chiều sâu làm hoàn toàn bằng CSS: thẻ sau nhỏ hơn (scale), mờ hơn (blur), nhạt hơn (opacity).
     transform-origin: 50% 100% giữ đáy thẻ luôn chạm sàn.
   - Đổi tour: kéo chuột, vuốt, nút mũi tên, phím ← →. Tự chạy mỗi 5 giây, có nút tạm dừng.
   - Panel bên phải luôn đồng bộ với sân khấu; giá combo tính từ dữ liệu.
   - Người dùng bật "giảm chuyển động" thì tắt tự chạy và hiệu ứng.
   Dùng: <journey-stage></journey-stage>. Thẻ tự đọc dữ liệu, tự vẽ giao diện.
   ========================================================================= */
import { getTours, REGIONS, formatVND, durationText, monthsText, comboPrice, comboSaving, tourImage, regionName } from './data.js';
import { icon, escapeHtml, showLoadError } from './main.js';

const SLIDE_MS = 5000; // thời gian mỗi tour khi tự chạy
const SCALE = 0.8; // thẻ phía sau nhỏ còn 80% thẻ phía trước
const SWIPE_PX = 50; // kéo quá 50px thì đổi tour
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 640px)');
const pad = (n) => String(n).padStart(2, '0');

class JourneyStage extends HTMLElement {
  constructor() {
    super();
    this.all = []; // mọi tour
    this.list = []; // tour sau khi lọc theo miền
    this.index = 0; // tour đang đứng đầu hàng
    this.filter = 'all';
    this.holds = new Set(); // các lý do đang tạm dừng: user, hover, focus, hidden, drag, sheet
    this.drag = null;
  }

  async connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    this.renderShell();
    try {
      this.all = await getTours();
    } catch (err) {
      showLoadError(this.$track, err);
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get('vung') in REGIONS) this.filter = params.get('vung');
    this.bindEvents();
    this.setStatic(reduceMotion.matches);
    this.applyFilter(params.get('id'));
  }

  /* ---------- Khung giao diện ---------- */

  renderShell() {
    this.innerHTML = `
      <section class="stage" aria-roledescription="băng chuyền" aria-label="Các hành trình, xếp từ Bắc vào Nam" tabindex="0" style="--slide-ms:${SLIDE_MS}ms">
        <div class="stage__floor" aria-hidden="true"></div>
        <div class="stage__head">
          <div>
            <h1 class="sr-only">Chọn hành trình</h1>
            <p class="label" data-region>&nbsp;</p>
            <p class="stage__title" data-title aria-hidden="true">&nbsp;</p>
            <p class="stage__sub" data-sub aria-hidden="true">&nbsp;</p>
          </div>
          <div class="segmented" role="group" aria-label="Lọc theo miền">
            <button type="button" data-filter="all" aria-pressed="true">Cả nước</button>
            <button type="button" data-filter="bac" aria-pressed="false">Bắc</button>
            <button type="button" data-filter="trung" aria-pressed="false">Trung</button>
            <button type="button" data-filter="nam" aria-pressed="false">Nam</button>
          </div>
        </div>
        <div class="stage__track" data-track></div>
        <div class="stage__foot">
          <div>
            <div class="progress" data-progress aria-hidden="true"></div>
            <p class="stage__counter num" data-counter></p>
          </div>
          <div class="stage__controls">
            <button class="icon-btn" type="button" data-prev aria-label="Xem tour trước" aria-keyshortcuts="ArrowLeft" data-tip="Xem tour trước (←)" data-tip-pos="top">${icon('chevron-left')}</button>
            <button class="icon-btn" type="button" data-toggle aria-label="Tạm dừng tự chạy" data-tip="Tạm dừng tự chạy" data-tip-pos="top end">${icon('pause')}</button>
            <button class="icon-btn" type="button" data-next aria-label="Xem tour tiếp theo" aria-keyshortcuts="ArrowRight" data-tip="Xem tour tiếp theo (→)" data-tip-pos="top end">${icon('chevron-right')}</button>
          </div>
        </div>
        <p class="sr-only" data-live aria-live="polite"></p>
      </section>
      <aside class="panel" aria-label="Thông tin tour đang chọn">
        <button class="panel__handle" type="button" data-handle aria-expanded="false">Xem lịch trình và giá</button>
        <div class="panel__body" data-body></div>
      </aside>`;
    const $ = (sel) => this.querySelector(sel);
    this.$stage = $('.stage');
    this.$track = $('[data-track]');
    this.$progress = $('[data-progress]');
    this.$panel = $('.panel');
    this.$body = $('[data-body]');
    this.$title = $('[data-title]');
    this.$sub = $('[data-sub]');
    this.$region = $('[data-region]');
    this.$counter = $('[data-counter]');
    this.$live = $('[data-live]');
    this.$toggle = $('[data-toggle]');
  }

  /* ---------- Lọc theo miền, dựng các thẻ ---------- */

  applyFilter(startId = null, animate = false) {
    this.list = this.filter === 'all' ? this.all : this.all.filter((t) => t.vung === this.filter);
    this.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === this.filter)));
    this.$track.innerHTML = this.list
      .map((t, i) => {
        const src = escapeHtml(tourImage(t, 0, 'sm'));
        return `
        <div class="stage__card" data-i="${i}">
          <button type="button" tabindex="-1" aria-label="Xem chi tiết tour ${escapeHtml(t.diemDen)}, ${durationText(t)}">
            <img src="${src}" alt="" draggable="false" decoding="async">
          </button>
          <div class="stage__reflect" aria-hidden="true"><img src="${src}" alt="" draggable="false" decoding="async"></div>
        </div>`;
      })
      .join('');
    this.cards = [...this.$track.children];
    this.$progress.innerHTML = this.list.map(() => '<span></span>').join('');
    this.segments = [...this.$progress.children];
    const start = startId ? this.list.findIndex((t) => t.id === startId) : 0;
    this.index = Math.max(0, start);
    // Lần vẽ đầu không chạy hiệu ứng, để thẻ không bay từ góc màn hình vào
    this.$stage.classList.add('no-anim');
    this.layout();
    void this.$track.offsetWidth;
    this.$stage.classList.remove('no-anim');
    this.update(animate);
    if (animate) this.replay(this.$track, 'is-swap'); // đổi miền: hàng ảnh hiện dần
  }

  /* ---------- Đặt vị trí từng thẻ theo khoảng cách tới thẻ đầu hàng ---------- */

  layout() {
    const n = this.list.length;
    if (!n) return;
    const w = this.cards[0].offsetWidth || 240;
    const h = this.cards[0].offsetHeight || (w * 4) / 3;
    const visible = phone.matches ? 3 : 4; // số thẻ thấy được phía sau
    this.cards.forEach((card, i) => {
      let k = (i - this.index + n) % n; // 0 là thẻ đầu, 1 là thẻ ngay sau...
      if (k === n - 1 && n > 2) k = -1; // thẻ vừa đi qua: trượt sang trái và mờ đi
      let x, y, s, opacity, blur;
      if (k === -1) {
        x = -w * 0.9; y = 0; s = 0.94; opacity = 0; blur = 6;
      } else {
        const d = Math.min(k, visible + 1);
        s = SCALE ** d;
        x = (w * 0.62 * (1 - SCALE ** d)) / (1 - SCALE); // mỗi thẻ lùi sau thì khoảng cách ngắn lại
        y = -h * 0.035 * d; // càng xa càng cao hơn một chút, tạo cảm giác phối cảnh
        opacity = k > visible ? 0 : 1 - d * 0.16;
        blur = d * 1.6;
      }
      card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.filter = blur ? `blur(${blur.toFixed(1)}px)` : 'none';
      card.style.zIndex = String(k === -1 ? 60 : 50 - k);
      card.classList.toggle('is-active', k === 0);
      card.classList.toggle('is-gone', k === -1 || k > visible);
      card.setAttribute('aria-hidden', String(k !== 0));
      card.querySelector('button').tabIndex = k === 0 ? 0 : -1;
    });
  }

  /* ---------- Cập nhật chữ, panel, thanh tiến trình ---------- */

  update(animate = true) {
    const t = this.list[this.index];
    if (!t) return;
    const n = this.list.length;
    this.$region.textContent = t.khuVuc || regionName(t.vung);
    this.$title.textContent = t.diemDen;
    this.$sub.textContent = `${durationText(t)}, từ ${formatVND(t.gia)}`;
    this.$counter.textContent = `${pad(this.index + 1)} / ${pad(n)}`;
    this.$body.innerHTML = this.panelHtml(t);
    if (animate) [this.$title, this.$sub, this.$body].forEach((el) => this.replay(el, 'is-in'));
    // Thanh tiến trình: đoạn đã qua tô đầy, đoạn hiện tại chạy trong 5 giây
    this.segments.forEach((seg, i) => {
      seg.classList.toggle('is-done', i < this.index);
      seg.classList.remove('is-active');
    });
    void this.$progress.offsetWidth;
    this.segments[this.index].classList.add('is-active');
  }

  replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  panelHtml(t) {
    const id = encodeURIComponent(t.id);
    return `
      <div>
        <p class="label">${escapeHtml(t.khuVuc || regionName(t.vung))}</p>
        <h2 class="panel__title">${escapeHtml(t.ten)}</h2>
      </div>
      <dl class="panel__facts">
        <div><dt class="label">Thời gian</dt><dd>${durationText(t)}</dd></div>
        <div><dt class="label">Mùa đẹp</dt><dd>${monthsText(t.muaDep)}</dd></div>
        <div><dt class="label">Điểm đến</dt><dd class="place">${escapeHtml(t.diemDen)}, ${escapeHtml(t.tinh)}</dd></div>
        <div><dt class="label">Giá tour</dt><dd class="num price">${formatVND(t.gia)}</dd></div>
      </dl>
      <div>
        <p class="label">Lịch trình rút gọn</p>
        <ol class="mini-route">
          ${(t.lichTrinh || []).map((d) => `<li><strong>Ngày ${d.ngay}.</strong> ${escapeHtml(d.tieuDe)}</li>`).join('')}
        </ol>
      </div>
      <div class="combo">
        <p><strong>Đặt kèm khách sạn + xe</strong> <span class="offer">Giảm 10%</span></p>
        <div class="combo__line"><span>Tour</span><span class="num">${formatVND(t.gia)}</span></div>
        <div class="combo__line"><span>Khách sạn ${t.soDem} đêm</span><span class="num">${formatVND(t.giaKhachSan)}</span></div>
        <div class="combo__line"><span>Xe đưa đón</span><span class="num">${formatVND(t.giaXe)}</span></div>
        <div class="combo__line"><span>Giảm 10%</span><span class="num save">−${formatVND(comboSaving(t))}</span></div>
        <div class="combo__line combo__total"><span>Combo / người lớn</span><span class="num">${formatVND(comboPrice(t))}</span></div>
      </div>
      <div class="panel__actions">
        <a class="btn btn--block" href="tour.html?id=${id}#dat-tour">${icon('ticket')}Đặt tour này</a>
        <a class="btn btn--ghost btn--block" href="tour.html?id=${id}">Xem chi tiết tour</a>
      </div>
      <p class="demo-note">${icon('info')}<span>Giá tham khảo cho mỗi người lớn, có thể thay đổi vào dịp lễ, Tết.</span></p>`;
  }

  /* ---------- Chuyển tour ---------- */

  goTo(i, { user = false } = {}) {
    const n = this.list.length;
    if (!n) return;
    this.pendingAdvance = false;
    this.index = (i + n) % n;
    this.layout();
    this.update(true);
    if (user) {
      const t = this.list[this.index];
      this.$live.textContent = `${t.ten}. Tour ${this.index + 1} trên ${n}.`;
    }
  }

  go(step, user = true) {
    this.goTo(this.index + step, { user });
  }

  /* ---------- Tạm dừng và tự chạy ---------- */

  hold(reason, on) {
    if (on) this.holds.add(reason);
    else this.holds.delete(reason);
    this.$stage.classList.toggle('is-paused', this.holds.size > 0);
    // Đoạn tiến trình chạy hết đúng lúc đang tạm dừng: tiếp tục thì sang tour kế tiếp ngay
    if (!this.holds.size && this.pendingAdvance) {
      this.pendingAdvance = false;
      this.go(1, false);
    }
    // Khi đang tự chạy thì không đọc to từng lần đổi tour, tránh làm phiền người dùng trình đọc màn hình
    this.$live.setAttribute('aria-live', this.holds.size > 0 || this.static ? 'polite' : 'off');
  }

  setStatic(on) {
    this.static = on;
    this.$stage.classList.toggle('is-static', on);
    this.$toggle.hidden = on;
    this.hold('static', on);
  }

  setUserPause(on) {
    this.hold('user', on);
    this.$toggle.setAttribute('aria-label', on ? 'Tiếp tục tự chạy' : 'Tạm dừng tự chạy');
    this.$toggle.dataset.tip = on ? 'Tiếp tục tự chạy' : 'Tạm dừng tự chạy';
    this.$toggle.querySelector('use').setAttribute('href', `icons/sprite.svg#i-${on ? 'play' : 'pause'}`);
  }

  /* ---------- Sự kiện ---------- */

  bindEvents() {
    this.querySelector('[data-prev]').addEventListener('click', () => this.go(-1));
    this.querySelector('[data-next]').addEventListener('click', () => this.go(1));
    this.$toggle.addEventListener('click', () => this.setUserPause(!this.holds.has('user')));

    this.querySelectorAll('[data-filter]').forEach((btn) =>
      btn.addEventListener('click', () => {
        if (this.filter === btn.dataset.filter) return;
        this.filter = btn.dataset.filter;
        this.applyFilter(null, true);
        this.$live.textContent = `${btn.textContent}: ${this.list.length} tour.`;
      }),
    );

    // Hết 5 giây của đoạn tiến trình hiện tại thì sang tour kế tiếp
    this.$progress.addEventListener('animationend', (e) => {
      if (this.static || e.animationName !== 'fill' || !e.target.classList.contains('is-active')) return;
      if (this.holds.size) this.pendingAdvance = true;
      else this.go(1, false);
    });

    // Bấm thẻ: thẻ đầu hàng thì mở chi tiết, thẻ phía sau thì đưa lên đầu
    this.$track.addEventListener('click', (e) => {
      const card = e.target.closest('.stage__card');
      if (!card || this.suppressClick) return;
      const i = Number(card.dataset.i);
      if (i === this.index) location.href = `tour.html?id=${encodeURIComponent(this.list[i].id)}`;
      else this.goTo(i, { user: true });
    });

    // Phím mũi tên (trừ khi đang gõ trong ô nhập hoặc đang mở hộp thoại)
    document.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.closest?.('input, select, textarea, dialog')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.go(-1); }
    });

    // Kéo chuột hoặc vuốt
    this.$stage.addEventListener('pointerdown', (e) => this.onDown(e));
    this.$stage.addEventListener('pointermove', (e) => this.onMove(e));
    this.$stage.addEventListener('pointerup', (e) => this.onUp(e));
    this.$stage.addEventListener('pointercancel', (e) => this.onUp(e, true));

    // Tạm dừng khi: rê chuột trên panel, dùng bàn phím trong khung, tab bị ẩn, mở tấm trượt trên điện thoại
    this.$panel.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.hold('hover', true); });
    this.$panel.addEventListener('pointerleave', () => this.hold('hover', false));
    this.addEventListener('focusin', (e) => this.hold('focus', e.target.matches(':focus-visible')));
    this.addEventListener('focusout', (e) => { if (!this.contains(e.relatedTarget)) this.hold('focus', false); });
    document.addEventListener('visibilitychange', () => this.hold('hidden', document.hidden));

    const handle = this.querySelector('[data-handle]');
    handle.addEventListener('click', () => {
      const open = !this.$panel.classList.contains('is-open');
      this.$panel.classList.toggle('is-open', open);
      handle.setAttribute('aria-expanded', String(open));
      handle.textContent = open ? 'Thu gọn' : 'Xem lịch trình và giá';
      this.hold('sheet', open);
    });

    reduceMotion.addEventListener('change', () => this.setStatic(reduceMotion.matches));
    new ResizeObserver(() => this.layout()).observe(this.$stage);
  }

  onDown(e) {
    if (e.button !== 0 || e.target.closest('.segmented, .stage__controls')) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, active: false };
  }

  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active && Math.abs(d.dx) > 8 && Math.abs(d.dx) > Math.abs(dy)) {
      d.active = true;
      this.$stage.setPointerCapture(e.pointerId);
      this.$stage.classList.add('is-dragging');
      this.hold('drag', true);
    }
    if (d.active) this.$track.style.transform = `translateX(${(d.dx * 0.4).toFixed(1)}px)`;
  }

  onUp(e, cancelled = false) {
    const d = this.drag;
    this.drag = null;
    if (!d || !d.active) return;
    this.$stage.classList.remove('is-dragging');
    this.$track.style.transform = '';
    this.hold('drag', false);
    // Chặn cú "click" sinh ra ngay sau khi thả chuột, để kéo không bị hiểu là bấm thẻ
    this.suppressClick = true;
    setTimeout(() => { this.suppressClick = false; }, 0);
    if (cancelled) return;
    if (d.dx <= -SWIPE_PX) this.go(1);
    else if (d.dx >= SWIPE_PX) this.go(-1);
  }
}

customElements.define('journey-stage', JourneyStage);
