/* =========================================================================
   store.js: nơi lưu đơn đặt tour và góp ý
   - Có Firebase và FIRESTORE = true trong cloud-config.js: lưu trên Cloud Firestore.
     Đăng nhập máy nào cũng thấy đơn của mình; quản trị thấy mọi đơn, mọi góp ý.
     Ai được đọc, ghi gì do luật bảo mật của Firestore quyết định (xem README).
   - Không: lưu trong localStorage của trình duyệt như trước.
   Mọi hàm đều là async để hai chế độ dùng chung một cách gọi.
   ========================================================================= */
import { KEYS, storage, storageErrorText } from './data.js';
import { cloudOn, cloudUser, firestore, withTimeout, dbError } from './cloud.js';
import * as config from './cloud-config.js';

export const dbOn = cloudOn && config.FIRESTORE === true;

const byNewest = (key) => (a, b) => String(b[key] || '').localeCompare(String(a[key] || ''));

function localList(key) {
  const list = storage.get(key, []);
  return Array.isArray(list) ? list : [];
}

/** Firestore không nhận giá trị undefined: bỏ các trường trống trước khi ghi. */
const clean = (obj) => JSON.parse(JSON.stringify(obj));

/** Mã xác nhận dạng HTV-7K2M9Q, bỏ các ký tự dễ nhầm như 0/O, 1/I. */
export function newCode(existing = []) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    code = `HTV-${[...bytes].map((b) => chars[b % chars.length]).join('')}`;
  } while (existing.some((b) => b.code === code));
  return code;
}

/** Kết nối Firestore và đợi Firebase đọc xong phiên đăng nhập (để máy chủ biết ai đang hỏi). */
async function connect() {
  const fs = await firestore();
  const me = await cloudUser();
  return { fs, me };
}

/** Lỗi khi đọc: ném Error có câu tiếng Việt để trang hiện hộp báo lỗi. */
function readError(err, action) {
  return Object.assign(new Error(dbError(err, action).message), { code: err?.code });
}

/* ---------- Đơn đặt tour ---------- */

/** Đơn của người đang đăng nhập, mới nhất trước. */
export async function myBookings(user) {
  if (!dbOn) return localList(KEYS.bookings).filter((b) => b.taiKhoan === user.email).sort(byNewest('ngayDat'));
  try {
    const { fs, me } = await connect();
    if (!me) throw Object.assign(new Error('signed out'), { code: 'unauthenticated' });
    const snap = await withTimeout(fs.getDocs(fs.query(fs.collection(fs.db, 'bookings'), fs.where('uid', '==', me.uid))));
    return snap.docs.map((d) => d.data()).sort(byNewest('ngayDat'));
  } catch (err) {
    throw readError(err, 'tải đơn đặt tour');
  }
}

/** Mọi đơn (trang Quản trị), mới nhất trước. */
export async function allBookings() {
  if (!dbOn) return localList(KEYS.bookings).sort(byNewest('ngayDat'));
  try {
    const { fs } = await connect();
    const snap = await withTimeout(fs.getDocs(fs.collection(fs.db, 'bookings')));
    return snap.docs.map((d) => d.data()).sort(byNewest('ngayDat'));
  } catch (err) {
    throw readError(err, 'tải đơn đặt tour');
  }
}

/** Lưu đơn mới (chưa có mã). Trả về { ok, booking } hoặc { ok: false, message }. */
export async function addBooking(data) {
  if (!dbOn) {
    const list = localList(KEYS.bookings);
    const booking = { code: newCode(list), ...data };
    const saved = storage.set(KEYS.bookings, [booking, ...list]);
    return saved.ok ? { ok: true, booking } : { ok: false, message: storageErrorText('lưu đơn', saved) };
  }
  try {
    const { fs, me } = await connect();
    if (!me) return { ok: false, message: 'Phiên đăng nhập đã hết nên chưa gửi được đơn. Đăng nhập lại rồi đặt tour.' };
    // Mã đơn là tên bản ghi. Trùng mã với đơn của người khác thì máy chủ từ chối: tạo mã khác, thử lại.
    for (let attempt = 1; ; attempt += 1) {
      const booking = clean({ code: newCode(), ...data, uid: me.uid });
      try {
        await withTimeout(fs.setDoc(fs.doc(fs.db, 'bookings', booking.code), booking));
        return { ok: true, booking };
      } catch (err) {
        if (err?.code !== 'permission-denied' || attempt === 3) throw err;
      }
    }
  } catch (err) {
    const result = dbError(err, 'gửi đơn');
    if (err?.code === 'timeout') {
      result.message = 'Máy chủ dữ liệu phản hồi quá lâu. Kiểm tra mạng, mở mục Tour đã đặt xem đơn đã lưu chưa rồi hãy đặt lại, tránh đặt trùng.';
    }
    return result;
  }
}

/** Hủy (xóa) đơn. */
export async function removeBooking(code) {
  if (!dbOn) {
    const saved = storage.set(KEYS.bookings, localList(KEYS.bookings).filter((b) => b.code !== code));
    return saved.ok ? { ok: true } : { ok: false, message: storageErrorText('hủy đơn', saved) };
  }
  try {
    const { fs } = await connect();
    await withTimeout(fs.deleteDoc(fs.doc(fs.db, 'bookings', code)));
    return { ok: true };
  } catch (err) {
    return dbError(err, 'hủy đơn');
  }
}

/** Ghi lại đã gửi được email xác nhận hay chưa. Lỗi thì bỏ qua: đơn vẫn đúng. */
export async function markEmailed(code, sent) {
  if (!dbOn) {
    const list = localList(KEYS.bookings);
    const b = list.find((x) => x.code === code);
    if (b) {
      b.emailDaGui = sent;
      storage.set(KEYS.bookings, list);
    }
    return;
  }
  try {
    const { fs } = await connect();
    await withTimeout(fs.updateDoc(fs.doc(fs.db, 'bookings', code), { emailDaGui: sent }));
  } catch {
    /* chỉ là ghi chú, không cần báo khách */
  }
}

/* ---------- Góp ý ---------- */

/** Gửi góp ý { name, email, type, rating, message, createdAt }. Khách chưa đăng nhập cũng gửi được. */
export async function addFeedback(entry) {
  if (!dbOn) {
    const saved = storage.set(KEYS.feedback, [{ id: `gy-${Date.now()}`, ...entry }, ...localList(KEYS.feedback)]);
    return saved.ok ? { ok: true } : { ok: false, message: storageErrorText('gửi góp ý', saved) };
  }
  try {
    const { fs } = await connect();
    await withTimeout(fs.addDoc(fs.collection(fs.db, 'feedback'), clean(entry)));
    return { ok: true };
  } catch (err) {
    return dbError(err, 'gửi góp ý');
  }
}

/** Mọi góp ý (trang Quản trị), mới nhất trước. */
export async function allFeedback() {
  if (!dbOn) return localList(KEYS.feedback).sort(byNewest('createdAt'));
  try {
    const { fs } = await connect();
    const snap = await withTimeout(fs.getDocs(fs.collection(fs.db, 'feedback')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest('createdAt'));
  } catch (err) {
    throw readError(err, 'tải góp ý');
  }
}

/** Xóa một góp ý. */
export async function removeFeedback(id) {
  if (!dbOn) {
    const saved = storage.set(KEYS.feedback, localList(KEYS.feedback).filter((x) => x.id !== id));
    return saved.ok ? { ok: true } : { ok: false, message: storageErrorText('xóa góp ý', saved) };
  }
  try {
    const { fs } = await connect();
    await withTimeout(fs.deleteDoc(fs.doc(fs.db, 'feedback', id)));
    return { ok: true };
  } catch (err) {
    return dbError(err, 'xóa góp ý');
  }
}
