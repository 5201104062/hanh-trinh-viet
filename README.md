# Hành Trình Việt

Web đặt tour du lịch Việt Nam (giả lập). Đồ án môn **Thiết kế Web (COMP1802)**, đề 9 "Website đặt tour du lịch", lớp 52.01.CNTT.C, Trường Đại học Sư phạm Thành phố Hồ Chí Minh. Giảng viên hướng dẫn: thầy Lương Trần Hy Hiến.

- Xem web: https://5201104062.github.io/hanh-trinh-viet/
- Mã nguồn: https://github.com/5201104062/hanh-trinh-viet

> Đây là dự án demo, không thu tiền thật. Giá và lịch trình là dữ liệu giả lập để học tập.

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
- Đăng ký, đăng nhập (có ghi nhớ), đăng xuất, đổi mật khẩu, góp ý.
- Responsive từ 360px đến 1440px; hiệu ứng động; tương tác người dùng.
- Thông tin tour lưu được bằng localStorage (thêm, sửa, xóa ở trang quản trị).

**Phần mở rộng**

1. **Chọn hành trình** (`journey.html`): các tour xếp thành hàng ảnh lùi dần về phía sau, chiều sâu làm hoàn toàn bằng CSS. Kéo chuột, vuốt, nút mũi tên hoặc phím ← → để đổi tour; tự chạy mỗi 5 giây, có nút tạm dừng; panel bên phải hiện lịch trình rút gọn và giá combo tính từ dữ liệu.
2. **Tìm kiếm, lọc, sắp xếp** (`products.html`): tìm khi đang gõ, không cần gõ dấu ("ha long" vẫn ra "Hạ Long"); lọc theo miền, loại hình, khoảng giá, số ngày; sắp xếp; phân trang. Bộ lọc được ghi lên địa chỉ trang.
3. **Trang quản trị** (`admin.html`): thống kê, thêm, sửa, xóa tour, tải ảnh lên và nén sang WebP bằng canvas, xem đơn đặt và góp ý.
4. **Đặt tour** (`tour.html`, `bookings.html`): kiểm tra dữ liệu khi đang nhập, tính tiền theo số khách (trẻ em 70%), combo khách sạn và xe giảm 10%, mã xác nhận ngẫu nhiên, hủy đơn.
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

Tài khoản mới đăng ký được lưu trong localStorage của trình duyệt. Mật khẩu được băm SHA-256 kèm chuỗi muối ngẫu nhiên trước khi lưu. Đây chỉ là bản giả lập: web thật phải lưu tài khoản trên máy chủ.

## Cấu trúc thư mục

```text
hanh-trinh-viet/
├── index.html          Trang chủ
├── products.html       Danh sách tour: tìm kiếm, lọc, sắp xếp
├── tour.html           Chi tiết tour và form đặt tour (tour.html?id=...)
├── journey.html        Chọn hành trình
├── bookings.html       Tour đã đặt
├── suggest.html        Gợi ý tour
├── about.html          Giới thiệu nhóm, nguồn ảnh
├── contact.html        Liên hệ và góp ý
├── login.html          Đăng nhập
├── register.html       Đăng ký
├── account.html        Tài khoản, đổi mật khẩu, tour yêu thích
├── admin.html          Quản trị
├── css/
│   ├── style.css       Biến thiết kế, bố cục, giao diện chung
│   └── responsive.css  Máy tính bảng và điện thoại
├── js/
│   ├── main.js         Phần dùng chung: header, menu, thông báo, thẻ tour
│   ├── data.js         Đọc 5 file tour, gộp với localStorage, định dạng giá và ngày
│   ├── auth.js         Đăng ký, đăng nhập, đổi mật khẩu, góp ý
│   ├── products.js     Trang chủ, danh sách tour, chi tiết tour
│   ├── journey-stage.js  Web Component <journey-stage>
│   ├── booking.js      Đặt tour, combo, mã xác nhận, tour đã đặt
│   ├── suggest.js      Gợi ý tour, tour yêu thích
│   └── admin.js        Thêm, sửa, xóa tour, nén ảnh, thống kê
├── data/tours/         Mỗi thành viên một file 5 tour
├── images/             Ảnh WebP đã nén (images/tours/<mã tour>-1.webp ...)
├── fonts/              Phông Be Vietnam Pro (lưu sẵn, không phụ thuộc mạng)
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
| `viDo` | Vĩ độ, dùng để xếp tour từ Bắc vào Nam |
| `soNgay`, `soDem` | Số ngày, số đêm |
| `gia` | Giá tham khảo cho 1 người lớn (VND) |
| `giaKhachSan`, `giaXe` | Dùng để tính giá combo |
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
| `htv_users` | Tài khoản (họ tên, email, muối, mã băm mật khẩu, vai trò) |
| `htv_session` | Phiên đăng nhập (localStorage khi ghi nhớ, sessionStorage khi không) |
| `htv_bookings` | Đơn đặt tour |
| `htv_favorites` | Tour yêu thích của từng tài khoản |
| `htv_feedback` | Góp ý |
| `htv_tours_custom` | Tour thêm mới hoặc đã sửa ở trang quản trị |
| `htv_tours_hidden` | Mã các tour gốc đã xóa |
| `htv_suggest_last` | Lựa chọn gần nhất ở trang Gợi ý tour |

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
- **Phông chữ:** [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro), giấy phép SIL Open Font License 1.1.
- **Bản đồ:** Google Maps nhúng ở trang Liên hệ.

Web không dùng logo, tên hay hình ảnh của thương hiệu có thật.
