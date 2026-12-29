# FineAI Desktop

Ứng dụng Windows của FineAI. Cửa sổ chính mở đúng FineAI đang chạy tại `https://fineai.vn`, nên hội thoại, tài liệu, trí nhớ và nhắc việc dùng chung một tài khoản và một kho dữ liệu với Web và Mobile. Nhân vật trên màn hình là lối mở nhanh.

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

- Thông báo đẩy của web không chạy trong Electron. Nhắc việc vẫn tới qua Telegram, email hoặc điện thoại.
- Kết nối plugin Google (Lịch, Docs) làm một lần trên web; kết nối theo tài khoản nên Desktop dùng được luôn.
- Bản cài chưa ký số, Windows SmartScreen sẽ cảnh báo.
- Ai đã bật "Khởi động cùng Windows" ở bản 0.2 thì tắt trong bản cũ trước khi nâng cấp, rồi bật lại ở bản mới.

## Cấu trúc

- `main.js`: nhân vật, khay hệ thống, cài đặt.
- `fineai-window.cjs`: cửa sổ FineAI, đăng nhập, mất mạng.
- `policy.cjs`: địa chỉ và quyền được phép.
- `browser-login.cjs`: nhận vé đăng nhập từ trình duyệt.

## Phát triển

Cần Node.js 22.12 trở lên. `npm ci`, `npm start`, `npm test` (quy tắc), `npm run test:app` (mở ứng dụng thật, không đăng nhập), `npm run dist` (bản cài). GitHub Actions dựng bản cài Windows khi đẩy lên `feature/v0.4-unified`.

Các nhánh `feature/v0.3-*` là thử nghiệm máy chủ Staging riêng, đã được thay bằng cách trên.
