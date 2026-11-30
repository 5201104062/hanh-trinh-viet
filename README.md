# Hành Trình Việt

Web đặt tour du lịch Việt Nam. Đồ án môn **Thiết kế Web (COMP1802)**, đề 9 "Website đặt tour du lịch", lớp 52.01.CNTT.C, Trường Đại học Sư phạm Thành phố Hồ Chí Minh. Giảng viên hướng dẫn: thầy Lương Trần Hy Hiến.

- Xem web: https://5201104062.github.io/hanh-trinh-viet/
- Mã nguồn: https://github.com/5201104062/hanh-trinh-viet

> Đề 9 là web đặt tour giả lập: web chưa nhận thanh toán trực tuyến. Tài khoản do Firebase Authentication quản lý; đơn đặt tour và góp ý lưu trên Cloud Firestore, nên đăng nhập máy nào cũng thấy đơn của mình. Tour yêu thích và tour do quản trị thêm, sửa vẫn lưu trên trình duyệt (localStorage). Giao diện và nội dung làm như một web đặt tour thật: giá tham khảo, lịch trình từng ngày, phương tiện, chỗ ở và bản đồ cho từng tour.

## Thành viên

| Thành viên | MSSV | 5 tour phụ trách | Phần mở rộng |
|---|---|---|---|
| Đỗ Khánh Nguyên | 52.01.104.062 | Miền Trung (`data/tours/nguyen.json`) | Trang Chọn hành trình, Web Component `<journey-stage>` |
| Phạm Thị Thanh Hà | 52.01.104.025 | Đồng bằng Bắc Bộ (`data/tours/ha.json`) | Tìm kiếm khi đang gõ, lọc, sắp xếp |
| Vỏ Hoàng Vĩnh | 52.01.104.111 | Miền núi phía Bắc (`data/tours/hoang.json`) | Trang quản trị: thêm, sửa, xóa tour, nén ảnh |
| Bùi Văn Tuyển | 52.01.104.108 | Nam Bộ (`data/tours/tuyen.json`) | Đặt tour: combo giảm 10%, mã xác nhận, trang Tour đã đặt |
| Trần Phương Nhật Phi | 52.01.104.077 | Tây Nguyên và Nam Trung Bộ (`data/tours/phi.json`) | Gợi ý tour theo nhu cầu, tour yêu thích |

## Tính năng

**Theo yêu cầu của môn học**

- Trang chủ, danh sách tour (25 tour, mỗi bạn 5 tour), chi tiết tour, giới thiệu, liên hệ.
- Đăng ký, đăng nhập (có ghi nhớ), đăng xuất, sửa thông tin cá nhân (họ tên, số điện thoại, ngày sinh, địa chỉ), đổi mật khẩu, quên mật khẩu (nhận link đặt lại qua email), góp ý. Tài khoản là tài khoản thật trên Firebase Authentication.
- Đặt tour xong, khách nhận email xác nhận có mã đơn, tour, ngày khởi hành, số khách và tổng tiền (gửi qua EmailJS). Đơn lưu trên Cloud Firestore: đăng nhập máy nào cũng xem, hủy được; quản trị xem được mọi đơn và mọi góp ý.
- Trang chủ có ảnh nền tràn màn hình và thanh tìm kiếm nổi: tìm theo điểm đến, miền, số ngày, ngân sách.
- Thẻ tour dạng lưới 3 cột: ảnh vuông chiếm khoảng 2/3 chiều cao thẻ, góc ảnh ghi điểm đến; dưới ảnh có tên tour, hộp phương tiện và chỗ ở, mùa đẹp (tô màu khi đang vào mùa) và giá từ.
- Chi tiết tour có nơi khởi hành, phương tiện, chỗ ở và bản đồ OpenStreetMap quanh điểm đến.
- Trạng thái đang tải (thẻ xám giữ chỗ), báo lỗi kèm nút "Tải lại trang" và "Sao chép chi tiết lỗi", vòng xoay trên nút khi thao tác lâu hơn 0,1 giây, thông báo thành công hoặc lỗi kèm cách khắc phục; form đặt tour và góp ý tự lưu bản nháp.
- Trải nghiệm đã rà theo bộ VectorLab UI/UX Skills: form báo lỗi khi rời ô, chữ trên nút bắt đầu bằng động từ, ô nhập luôn có nhãn hiện rõ, nút chỉ có biểu tượng có chú thích, vùng bấm tối thiểu 44 × 44px, chuyển động 0,1 đến 0,3 giây và tắt khi máy bật giảm chuyển động.
- Responsive từ 360px đến 1440px; hiệu ứng động; tương tác người dùng.
- Thông tin tour lưu được bằng localStorage (thêm, sửa, xóa ở trang quản trị).

**Phần mở rộng**

1. **Chọn hành trình** (`journey.html`): các tour xếp thành hàng ảnh lùi dần về phía sau, chiều sâu làm hoàn toàn bằng CSS. Kéo chuột, vuốt, nút mũi tên hoặc phím ← → để đổi tour; tự chạy mỗi 5 giây, có nút tạm dừng; panel bên phải hiện lịch trình rút gọn và giá combo tính từ dữ liệu.
2. **Tìm kiếm, lọc, sắp xếp** (`products.html`): tìm khi đang gõ, không cần gõ dấu ("ha long" vẫn ra "Hạ Long"), phím `/` để tới ô tìm; lọc theo miền, loại hình, khoảng giá, số ngày trong nút "Lọc tour", lựa chọn đang bật hiện thành chip; sắp xếp; phân trang. Bộ lọc được ghi lên địa chỉ trang.
3. **Trang quản trị** (`admin.html`): thống kê, thêm, sửa, xóa tour, tải ảnh lên và nén sang WebP bằng canvas, xem đơn đặt và góp ý. Thêm, sửa tour ở trang form riêng (`admin.html?tour=moi`, `admin.html?tour=<mã tour>`): ô bắt buộc có dấu *, thanh Lưu / Hủy luôn hiện, tự lưu nháp, bấm Hủy khi đã nhập thì hỏi lại.
4. **Đặt tour** (`tour.html`, `bookings.html`): kiểm tra dữ liệu khi đang nhập, tính tiền theo số khách (trẻ em 70%), combo khách sạn và xe giảm 10%, bước xem lại toàn bộ thông tin trước khi xác nhận đặt, mã xác nhận ngẫu nhiên, hủy đơn.
5. **Gợi ý tour** (`suggest.html`): chấm điểm từng tour theo số ngày, ngân sách, sở thích, tháng đi; hiện 3 tour hợp nhất kèm lý do. Lưu tour yêu thích theo từng tài khoản.

## Cách chạy trên máy

Web đọc dữ liệu tour bằng `fetch()`, nên **không mở được bằng cách nhấp đúp file HTML**. Chọn một trong hai cách:

- **VS Code + Live Server:** mở thư mục dự án, nhấp phải `index.html`, chọn **Open with Live Server**.
- **Python:** mở terminal tại thư mục dự án, chạy `python -m http.server 8000`, rồi vào http://localhost:8000.

## Tài khoản dùng thử

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Khách | demo@hanhtrinhviet.example | Demo@123 |
| Quản trị | admin@hanhtrinhviet.example | Admin@123 |

Hai tài khoản này là tài khoản dùng chung, ai cũng biết mật khẩu, nên không đổi được mật khẩu; họ tên sửa ở trang Tài khoản chỉ lưu trên máy đang dùng. Muốn thử đổi mật khẩu hay quên mật khẩu, hãy đăng ký tài khoản riêng bằng email thật. Email của hai tài khoản này là địa chỉ mẫu (`.example`) nên đặt tour sẽ không có email xác nhận; muốn nhận email thì sửa ô Email trong form đặt tour thành email thật.

## Tài khoản, dữ liệu và email

- **Firebase Authentication** (dự án `hanh-trinh-viet`) lưu tài khoản và kiểm tra mật khẩu. Mật khẩu không nằm trong trình duyệt. Đăng ký ở máy này thì đăng nhập được ở máy khác.
  - Đổi mật khẩu: Firebase bắt nhập lại mật khẩu hiện tại trước khi đổi.
  - Quên mật khẩu (`login.html?quen=1`): Firebase gửi email có link đặt mật khẩu mới, đặt xong quay về trang Đăng nhập.
  - Họ tên lưu theo tài khoản Firebase. Số điện thoại, ngày sinh, địa chỉ lưu trên trình duyệt (`htv_profiles`).
  - Tài khoản có email nằm trong `ADMIN_EMAILS` được vào trang Quản trị.
- **Cloud Firestore** (cơ sở dữ liệu của Firebase) lưu đơn đặt tour (nhóm `bookings`, mỗi đơn có tên là mã đơn, kèm `uid` của chủ đơn) và góp ý (nhóm `feedback`). Luật bảo mật ở mục dưới: khách chỉ đọc, hủy đơn của mình; chỉ quản trị đọc mọi đơn, đọc và xóa góp ý; khách chưa đăng nhập vẫn gửi được góp ý. Mất mạng thì trang báo lỗi kèm nút Thử lại, đơn không bị ghi trùng.
- **EmailJS** gửi email xác nhận đặt tour cho khách, không cần máy chủ riêng (gói miễn phí 200 email/tháng). Gửi không được thì đơn vẫn lưu và hộp "Đặt tour thành công" báo lý do. Địa chỉ mẫu (tên miền `.example`, `.test`, `example.com`...) thì không gửi, vì không có hộp thư thật và chỉ tốn lượt gửi.
- Mã kết nối nằm trong `js/cloud-config.js`. Đây là mã công khai của ứng dụng web, được phép nằm trong code. **Không bao giờ** dán Private Key của EmailJS vào đây.
- Để `FIREBASE = null` thì web quay về chế độ cũ: tài khoản lưu trong localStorage, mật khẩu băm SHA-256 kèm chuỗi muối ngẫu nhiên. Để `EMAILJS = null` thì không gửi email. Để `FIRESTORE = false` thì đơn đặt tour và góp ý lưu trong localStorage.
- Thêm địa chỉ web mới (ví dụ khi đổi tên repo) vào Firebase Console → Authentication → Settings → **Authorized domains**, nếu không thì chức năng Quên mật khẩu sẽ báo lỗi.

### Luật bảo mật Cloud Firestore

Dán ở Firebase Console → Firestore → tab **Rules** → **Publish**. Đổi email quản trị thì sửa cả `ADMIN_EMAILS` trong `js/cloud-config.js` lẫn dòng `isAdmin` dưới đây.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isAdmin() { return signedIn() && request.auth.token.email in ['admin@hanhtrinhviet.example']; }

    // Đơn đặt tour: khách chỉ xem và hủy đơn của mình, quản trị xem tất cả
    match /bookings/{code} {
      allow read: if isAdmin() || (signedIn() && resource.data.uid == request.auth.uid);
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid
                    && request.resource.data.code == code
                    && request.resource.data.tongTien is number;
      allow update: if signedIn() && resource.data.uid == request.auth.uid
                    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['emailDaGui']);
      allow delete: if isAdmin() || (signedIn() && resource.data.uid == request.auth.uid);
    }

    // Góp ý: ai cũng gửi được, chỉ quản trị đọc và xóa
    match /feedback/{id} {
      allow create: if request.resource.data.keys().hasOnly(['name', 'email', 'type', 'rating', 'message', 'createdAt'])
                    && request.resource.data.name is string && request.resource.data.name.size() <= 100
                    && request.resource.data.email is string && request.resource.data.email.size() <= 120
                    && request.resource.data.rating is int
                    && request.resource.data.rating >= 1 && request.resource.data.rating <= 5
                    && request.resource.data.message is string && request.resource.data.message.size() <= 500;
      allow read, delete: if isAdmin();
    }
  }
}
```

## Cấu trúc thư mục

```text
hanh-trinh-viet/
├── index.html          Trang chủ
├── products.html       Danh sách tour: tìm kiếm, lọc, sắp xếp
├── tour.html           Chi tiết tour, bản đồ, form đặt tour (tour.html?id=...)
├── journey.html        Chọn hành trình
├── bookings.html       Tour đã đặt
├── suggest.html        Gợi ý tour
├── about.html          Giới thiệu nhóm, nguồn ảnh
├── contact.html        Liên hệ và góp ý
├── login.html          Đăng nhập
├── register.html       Đăng ký
├── account.html        Tài khoản: thông tin cá nhân, đổi mật khẩu, tour yêu thích
├── admin.html          Quản trị
├── css/
│   ├── style.css       Biến thiết kế, bố cục, giao diện chung
│   └── responsive.css  Máy tính bảng và điện thoại
├── js/
│   ├── main.js         Phần dùng chung: header, menu, thông báo, thẻ tour, báo lỗi tải
│   ├── data.js         Đọc 5 file tour, gộp với localStorage, định dạng giá và ngày
│   ├── auth.js         Đăng ký, đăng nhập, quên mật khẩu, thông tin cá nhân, đổi mật khẩu, góp ý, trạng thái nút đang xử lý
│   ├── cloud.js        Kết nối Firebase Authentication và EmailJS, đổi lỗi của Firebase thành câu tiếng Việt
│   ├── cloud-config.js Mã kết nối Firebase, EmailJS, bật Firestore và danh sách email quản trị
│   ├── store.js        Lưu và đọc đơn đặt tour, góp ý (Cloud Firestore hoặc localStorage)
│   ├── products.js     Trang chủ, danh sách tour, chi tiết tour (phương tiện, chỗ ở, bản đồ)
│   ├── journey-stage.js  Web Component <journey-stage>
│   ├── booking.js      Đặt tour, combo, bước xem lại, mã xác nhận, email xác nhận, tour đã đặt
│   ├── suggest.js      Gợi ý tour, tour yêu thích
│   └── admin.js        Thêm, sửa, xóa tour, nén ảnh, thống kê
├── data/tours/         Mỗi thành viên một file 5 tour
├── images/             Ảnh WebP đã nén (images/tours/<mã tour>-1.webp ...)
├── fonts/              Phông Montserrat và Be Vietnam Pro (lưu sẵn, không phụ thuộc mạng)
└── icons/              Bộ biểu tượng sprite.svg, favicon
```

## Dữ liệu tour

Mỗi tour là một đối tượng trong file JSON của thành viên phụ trách:

| Trường | Ý nghĩa |
|---|---|
| `id` | Mã tour, ví dụ `hue-3n2d` |
| `ten` | Tên tour |
| `vung` | `bac`, `trung` hoặc `nam` |
| `khuVuc` | Khu vực, ví dụ "Miền núi phía Bắc" |
| `diemDen`, `tinh` | Điểm đến; tỉnh, thành theo địa giới mới sau sáp nhập năm 2025 |
| `viDo`, `kinhDo` | Vĩ độ, kinh độ: xếp tour từ Bắc vào Nam và đặt ghim trên bản đồ |
| `zoom` | Mức phóng bản đồ (10 là cả đảo hay vùng núi, 14 là khu phố) |
| `soNgay`, `soDem` | Số ngày, số đêm |
| `gia` | Giá tham khảo cho 1 người lớn (VND) |
| `giaKhachSan`, `giaXe` | Dùng để tính giá combo |
| `khoiHanh` | Nơi khởi hành, ví dụ "Hà Nội" |
| `phuongTien`, `khachSan` | Phương tiện di chuyển và chỗ ở của tour |
| `moTa`, `noiBat` | Mô tả ngắn, các điểm nổi bật |
| `lichTrinh` | Các ngày, mỗi ngày có `ngay`, `tieuDe`, `hoatDong` |
| `loaiHinh` | `bien`, `nui`, `van-hoa`, `am-thuc`, `kham-pha` |
| `muaDep` | Các tháng nên đi |
| `anh` | Đường dẫn ảnh, ví dụ `images/tours/hue-3n2d-1.webp` (kèm bản nhỏ `-1-sm.webp`) |
| `nguonAnh` | Nguồn từng ảnh: `tacGia`, `giayPhep`, `link`, `moTa` (dùng làm chữ thay thế `alt`) |
| `nguoiDang` | Thành viên phụ trách tour |

**Giá combo** = (giá tour + khách sạn + xe) × 90%, làm tròn tới nghìn đồng. **Trẻ em** tính 70% giá người lớn.

### Mỗi bạn tự đưa 5 tour của mình lên

1. Mở repo trên GitHub bằng tài khoản của mình (đã được mời vào repo).
2. Sửa **đúng file của mình** trong `data/tours/`, ví dụ `data/tours/ha.json`. Không sửa file của bạn khác.
3. Nếu thay ảnh: đặt ảnh WebP vào `images/tours/`, cập nhật `anh` và `nguonAnh` cho đúng.
4. Commit với lời nhắn rõ ràng, ví dụ `Thêm 5 tour Đồng bằng Bắc Bộ`. Lịch sử commit sẽ cho thấy phần đóng góp của từng người.

## Dữ liệu lưu trong localStorage

| Khóa | Nội dung |
|---|---|
| `htv_users` | Chỉ dùng khi chưa có mã Firebase: tài khoản (họ tên, email, số điện thoại, ngày sinh, địa chỉ, muối, mã băm mật khẩu, vai trò) |
| `htv_session` | Phiên đăng nhập (localStorage khi ghi nhớ, sessionStorage khi không). Với Firebase chỉ là bản tóm tắt (mã người dùng, email, họ tên), không có mật khẩu |
| `htv_profiles` | Số điện thoại, ngày sinh, địa chỉ của tài khoản Firebase trên máy này |
| `htv_bookings` | Chỉ dùng khi chưa bật Firestore: đơn đặt tour |
| `htv_favorites` | Tour yêu thích của từng tài khoản |
| `htv_feedback` | Chỉ dùng khi chưa bật Firestore: góp ý |
| `htv_tours_custom` | Tour thêm mới hoặc đã sửa ở trang quản trị |
| `htv_tours_hidden` | Mã các tour gốc đã xóa |
| `htv_suggest_last` | Lựa chọn gần nhất ở trang Gợi ý tour |
| `htv_draft_<tên form>` | Bản nháp form đang nhập dở (đặt tour, góp ý, thêm, sửa tour); gửi xong thì xóa |
| `htv_flash` | Thông báo chờ hiện ở trang kế tiếp (sessionStorage), ví dụ "Đã thêm tour" sau khi lưu |

Mọi lần đọc, ghi localStorage đều bọc trong `try...catch`. Khi bộ nhớ đầy (khoảng 5 MB), web báo lỗi thay vì dừng chạy.

## Đưa web lên GitHub Pages

1. Repo để **Public**.
2. **Settings → Collaborators → Add people**: mời 4 bạn còn lại.
3. **Settings → Pages**: ở mục Branch chọn `main`, thư mục `/ (root)`, bấm **Save**.
4. Xem tiến trình ở tab **Actions**; khi xong, web chạy tại `https://<tên-tài-khoản>.github.io/hanh-trinh-viet/`.

Mọi đường dẫn trong web đều là đường dẫn tương đối, nên web chạy đúng dưới địa chỉ `/hanh-trinh-viet/`.

## Nguồn tài nguyên

- **Ảnh:** Wikimedia Commons, giấy phép Creative Commons hoặc phạm vi công cộng. Ảnh đã được thu nhỏ, cắt khung và nén sang WebP. Tên tác giả, giấy phép và đường dẫn từng ảnh có trong `data/tours/*.json` và hiện ở trang Giới thiệu.
- **Biểu tượng:** [Lucide](https://lucide.dev), giấy phép ISC.
- **Phông chữ:** [Montserrat](https://github.com/JulietaUla/Montserrat) cho tiêu đề và [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) cho nội dung, cùng giấy phép SIL Open Font License 1.1.
- **Tài khoản, email:** [Firebase Authentication](https://firebase.google.com/docs/auth) (thư viện tải từ máy chủ của Google), [EmailJS](https://www.emailjs.com).
- **Bản đồ:** Google Maps nhúng ở trang Liên hệ; OpenStreetMap nhúng ở trang chi tiết tour (dữ liệu © những người đóng góp OpenStreetMap, giấy phép ODbL).

Web không dùng logo, tên hay hình ảnh của thương hiệu có thật.
