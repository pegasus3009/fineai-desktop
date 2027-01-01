# FineAI Desktop

Ứng dụng Windows của FineAI. Cửa sổ chính mở đúng FineAI đang chạy tại `https://fineai.vn`, nên hội thoại, tài liệu, trí nhớ và nhắc việc dùng chung một tài khoản và một kho dữ liệu với Web và Mobile. Nhân vật trên màn hình là lối mở nhanh, hiện số việc hôm nay và báo khi một việc đến giờ.

| Nền tảng | Cách chạy | Dữ liệu |
| --- | --- | --- |
| Web | `fineai.vn` | FineAI |
| Android | TWA mở `fineai.vn/fine` (repo `fine-ai`, thư mục `android`) | FineAI |
| Windows | Repo này, mở `fineai.vn/fine` | FineAI |

Sửa web là cả ba cùng đổi. Chỉ dựng lại bản cài khi sửa phần vỏ: nhân vật, khay hệ thống, đăng nhập.

## Đăng nhập

- **Google**: Google không cho đăng nhập trong cửa sổ nhúng, nên ứng dụng mở trình duyệt mặc định tại `fineai.vn/fine/desktop`. Bấm Tiếp tục, trình duyệt trả một vé dùng một lần, đã mã hóa, về `127.0.0.1`.
- **Email và mật khẩu**: đăng nhập ngay trong cửa sổ.
- Link xác minh và link đăng nhập trong email mở ở trình duyệt; sau đó chọn "Đăng nhập bằng trình duyệt" ở khay hệ thống.

Phiên đăng nhập nằm trong hồ sơ riêng của ứng dụng (`persist:fineai`), như một trình duyệt. Repo và bản cài không chứa khóa nào.

## Giới hạn hiện tại

- Nhắc việc bằng thông báo Windows chỉ có khi ứng dụng đang chạy (kể cả chạy ẩn ở khay hệ thống) và đã đăng nhập; tắt ứng dụng thì nhắc việc tới qua Telegram, email hoặc điện thoại. Chưa theo giờ yên lặng đặt trên web.
- Kết nối plugin Google (Lịch, Docs): Google chặn cửa sổ nhúng, nên ứng dụng mời mở Kho plugin bằng trình duyệt; kết nối theo tài khoản nên Desktop dùng được luôn. TikTok kết nối ngay trong cửa sổ ứng dụng.
- Chụp màn hình đính kèm chụp cả màn hình đang chứa cửa sổ FineAI, chưa chọn được từng cửa sổ.
- Nhân vật chưa đổi hình theo Robot, Phụ kiện và cấp độ trên web.
- Bản cài chưa ký số, Windows SmartScreen sẽ cảnh báo.
- Ai đã bật "Khởi động cùng Windows" ở bản 0.2 thì tắt trong bản cũ trước khi nâng cấp, rồi bật lại ở bản mới.

## Cấu trúc

- `main.js`: nhân vật, khay hệ thống, cài đặt.
- `fineai-window.cjs`: cửa sổ FineAI, đăng nhập, mất mạng, cửa sổ kết nối, chụp màn hình.
- `app-preload.js`: cầu nối `fineDesktop`; trang chỉ gửi số việc hôm nay, số quá hạn và tên việc đến giờ (`public/fine-app/desktop-link.mjs` ở repo `fine-ai`).
- `policy.cjs`: địa chỉ và quyền được phép.
- `browser-login.cjs`: nhận vé đăng nhập từ trình duyệt.

## Phát triển

Cần Node.js 22.12 trở lên. `npm ci`, `npm start`, `npm test` (quy tắc), `npm run test:app` (mở ứng dụng thật, không đăng nhập), `npm run dist` (bản cài). GitHub Actions dựng bản cài Windows khi đẩy lên `feature/v0.4-unified` hoặc `feature/v0.5-robot-link`.

Các nhánh `feature/v0.3-*` là thử nghiệm máy chủ Staging riêng, đã được thay bằng cách trên.
