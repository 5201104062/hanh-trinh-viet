/* =========================================================================
   data.js: dữ liệu tour và localStorage
   - Đọc 5 file JSON trong data/tours/ (mỗi thành viên một file 5 tour).
   - Gộp với tour do trang quản trị thêm, sửa hoặc ẩn (lưu trong localStorage).
   - Các hàm định dạng giá, ngày, tháng dùng chung cho mọi trang.
   File này không đụng tới giao diện (DOM), nên module nào cũng dùng được.
   ========================================================================= */

/** Tên các khóa lưu trong localStorage, gom một chỗ để dễ tra cứu. */
export const KEYS = {
  customTours: 'htv_tours_custom', // tour thêm mới hoặc đã sửa ở trang quản trị
  hiddenTours: 'htv_tours_hidden', // mã các tour gốc đã bị xóa
  users: 'htv_users',
  session: 'htv_session',
  bookings: 'htv_bookings',
  favorites: 'htv_favorites',
  feedback: 'htv_feedback',
  suggestLast: 'htv_suggest_last',
  flash: 'htv_flash', // thông báo chờ hiện ở trang kế tiếp (sessionStorage)
  profiles: 'htv_profiles', // số điện thoại, ngày sinh, địa chỉ khi dùng tài khoản Firebase
};

/** 5 thành viên, mỗi người phụ trách một file tour và một phần mở rộng. */
export const MEMBERS = [
  { id: 'nguyen', ten: 'Đỗ Khánh Nguyên', tenNgan: 'Khánh Nguyên', mssv: '52.01.104.062', khuVuc: 'Miền Trung', moRong: 'Trang Chọn hành trình, viết bằng Web Component' },
  { id: 'ha', ten: 'Phạm Thị Thanh Hà', tenNgan: 'Thanh Hà', mssv: '52.01.104.025', khuVuc: 'Đồng bằng Bắc Bộ', moRong: 'Tìm kiếm khi đang gõ, lọc và sắp xếp tour' },
  { id: 'hoang', ten: 'Vỏ Hoàng Vĩnh', tenNgan: 'Hoàng Vĩnh', mssv: '52.01.104.111', khuVuc: 'Miền núi phía Bắc', moRong: 'Trang quản trị: thêm, sửa, xóa tour, nén ảnh' },
  { id: 'tuyen', ten: 'Bùi Văn Tuyển', tenNgan: 'Bùi Tuyển', mssv: '52.01.104.108', khuVuc: 'Nam Bộ', moRong: 'Đặt tour, combo giảm 10% và mã xác nhận' },
  { id: 'phi', ten: 'Trần Phương Nhật Phi', tenNgan: 'Nhật Phi', mssv: '52.01.104.077', khuVuc: 'Tây Nguyên và Nam Trung Bộ', moRong: 'Gợi ý tour theo nhu cầu, tour yêu thích' },
];

export const REGIONS = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' };

export const TYPES = {
  bien: { ten: 'Biển', icon: 'waves' },
  nui: { ten: 'Núi', icon: 'mountain' },
  'van-hoa': { ten: 'Văn hóa', icon: 'landmark' },
  'am-thuc': { ten: 'Ẩm thực', icon: 'utensils' },
  'kham-pha': { ten: 'Khám phá', icon: 'compass' },
};

export const CHILD_RATE = 0.7; // trẻ em tính 70% giá
export const COMBO_DISCOUNT = 0.1; // combo khách sạn + xe giảm 10%
export const PLACEHOLDER_IMG = 'images/placeholder.webp';

/* ---------- localStorage: mọi lần đọc, ghi đều bọc try...catch ---------- */

function area(session) {
  return session ? window.sessionStorage : window.localStorage;
}

export const storage = {
  /** Đọc và chuyển JSON thành dữ liệu. Lỗi hoặc chưa có thì trả về giá trị mặc định. */
  get(key, fallback, { session = false } = {}) {
    try {
      const raw = area(session).getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  /** Ghi dữ liệu. Trả về { ok: true } hoặc { ok: false, quota } để nơi gọi báo lỗi cho người dùng. */
  set(key, value, { session = false } = {}) {
    try {
      area(session).setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (error) {
      const quota = error?.name === 'QuotaExceededError' || error?.code === 22 || error?.code === 1014;
      return { ok: false, quota, error };
    }
  },
  remove(key, { session = false } = {}) {
    try {
      area(session).removeItem(key);
    } catch {
      /* trình duyệt chặn bộ nhớ thì bỏ qua */
    }
  },
};

/**
 * Câu báo lỗi khi không lưu được vào bộ nhớ trình duyệt: việc gì chưa xong, vì sao, và cách khắc phục.
 * action là việc đang làm, ví dụ "lưu đơn".
 */
export function storageErrorText(action, result) {
  return result?.quota
    ? `Chưa ${action} vì bộ nhớ của trình duyệt đã đầy. Xóa bớt tour có ảnh tải lên ở trang Quản trị rồi thử lại.`
    : `Chưa ${action} vì trình duyệt đang chặn lưu dữ liệu. Mở trang bằng tab thường (không ẩn danh) hoặc cho phép trang lưu dữ liệu, rồi thử lại.`;
}

/* ---------- Đọc dữ liệu tour ---------- */

let toursPromise = null;

/** Lấy danh sách tour (đọc một lần rồi dùng lại). Gọi { fresh: true } sau khi quản trị sửa dữ liệu. */
export function getTours({ fresh = false } = {}) {
  if (fresh || !toursPromise) toursPromise = loadTours();
  return toursPromise;
}

async function loadTours() {
  const results = await Promise.allSettled(
    MEMBERS.map(async (m) => {
      const res = await fetch(`data/tours/${m.id}.json`);
      if (!res.ok) throw new Error(`data/tours/${m.id}.json: HTTP ${res.status}`);
      return res.json();
    }),
  );
  results
    .filter((r) => r.status === 'rejected')
    .forEach((r) => console.warn('Không đọc được file tour:', r.reason));
  const base = results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value);
  if (!base.length) throw new Error('NO_DATA');

  // Gộp: tour gốc trước, tour trong localStorage (cùng mã) ghi đè lên, tour bị ẩn thì bỏ ra.
  const byId = new Map(base.map((t) => [t.id, { ...t, nguon: 'goc' }]));
  const custom = storage.get(KEYS.customTours, []);
  for (const t of Array.isArray(custom) ? custom : []) {
    if (t && t.id) byId.set(t.id, { ...t, nguon: byId.has(t.id) ? 'da-sua' : 'moi' });
  }
  const hidden = new Set(storage.get(KEYS.hiddenTours, []));
  return [...byId.values()].filter((t) => !hidden.has(t.id)).sort(northToSouth);
}

/** Sắp xếp từ Bắc vào Nam theo vĩ độ (viDo). Tour chưa có vĩ độ xếp cuối. */
export function northToSouth(a, b) {
  return (b.viDo ?? -90) - (a.viDo ?? -90);
}

export function findTour(tours, id) {
  return tours.find((t) => t.id === id) || null;
}

/** Điểm đến kèm tỉnh, thành. Hai tên trùng nhau, như TP. Hồ Chí Minh, thì chỉ ghi một lần. */
export function placeText(t) {
  return t.tinh && t.tinh !== t.diemDen ? `${t.diemDen}, ${t.tinh}` : t.diemDen;
}

/* ---------- Giá ---------- */

const numberVN = new Intl.NumberFormat('vi-VN');

export function formatVND(n) {
  return `${numberVN.format(Math.round(Number(n) || 0))} đ`;
}

/** Làm tròn tới nghìn đồng, để giá hiển thị gọn. */
export function roundK(n) {
  return Math.round(n / 1000) * 1000;
}

/** Giá combo cho 1 người lớn: (tour + khách sạn + xe) giảm 10%. Tính từ dữ liệu, không ghi cứng. */
export function comboPrice(t) {
  return roundK((t.gia + t.giaKhachSan + t.giaXe) * (1 - COMBO_DISCOUNT));
}

export function comboSaving(t) {
  return t.gia + t.giaKhachSan + t.giaXe - comboPrice(t);
}

/** Đơn giá theo lựa chọn combo: trả về giá người lớn và giá trẻ em. */
export function unitPrices(t, combo) {
  const adult = combo ? comboPrice(t) : t.gia;
  return { adult, child: roundK(adult * CHILD_RATE) };
}

/* ---------- Chữ và ngày tháng ---------- */

export function durationText(t) {
  return `${t.soNgay} ngày ${t.soDem} đêm`;
}

export function regionName(vung) {
  return REGIONS[vung] || 'Việt Nam';
}

/** Tên miền đặt giữa câu: "miền Bắc" (chữ "miền" viết thường, tên riêng viết hoa). */
export function regionInline(vung) {
  return REGIONS[vung] ? `miền ${REGIONS[vung].split(' ')[1]}` : 'Việt Nam';
}

/** [1,2,3,4] thành "Tháng 1–4"; [9,10,11,12,1] thành "Tháng 9–1". */
export function monthsText(months = []) {
  const list = [...new Set(months.map(Number))].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
  if (!list.length) return 'Chưa có';
  if (list.length === 12) return 'Quanh năm';
  const runs = [];
  for (const m of list) {
    const last = runs[runs.length - 1];
    if (last && m === last[1] + 1) last[1] = m;
    else runs.push([m, m]);
  }
  if (runs.length > 1 && runs[0][0] === 1 && runs[runs.length - 1][1] === 12) {
    const first = runs.shift();
    runs[runs.length - 1][1] = first[1];
  }
  return `Tháng ${runs.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ')}`;
}

/** "2026-12-05" thành "05/12/2026" (không đổi múi giờ). */
export function formatDay(isoDay) {
  const [y, m, d] = String(isoDay).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
}

export function formatDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Ngày hôm nay dạng "YYYY-MM-DD" theo giờ máy người dùng. */
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Bỏ dấu tiếng Việt để tìm kiếm: "Hạ Long" và "ha long" coi như nhau. */
export function plain(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/* ---------- Ảnh ---------- */

/** Ảnh thứ i của tour. size 'sm' lấy bản nhỏ (dùng cho thẻ), nếu ảnh có bản nhỏ. */
export function tourImage(t, i = 0, size = 'lg') {
  const src = t.anh?.[i] || t.anh?.[0] || PLACEHOLDER_IMG;
  if (size === 'sm' && /^images\/tours\/.+\.webp$/.test(src)) return src.replace(/\.webp$/, '-sm.webp');
  return src;
}

export function imageAlt(t, i = 0) {
  return t.nguonAnh?.[i]?.moTa || `Phong cảnh ${t.diemDen}`;
}
