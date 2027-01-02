# FineAI Desktop

Ứng dụng Windows của FineAI. Cửa sổ chính mở đúng FineAI đang chạy tại `https://fineai.vn`, nên hội thoại, tài liệu, trí nhớ và nhắc việc dùng chung một tài khoản và một kho dữ liệu với Web và Mobile. Nhân vật trên màn hình là cổng giao tiếp nhanh: bấm vào (hoặc Ctrl+Shift+Space) để hỏi FINE, gửi tệp, ảnh, ảnh chụp màn hình hay đoạn vừa chép, xem, thêm và đánh xong việc, ghi chú; bấm đúp để mở cửa sổ chính. Nhân vật hiện đúng Robot đang dùng trên web, số việc hôm nay và báo khi một việc đến giờ.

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

- Làm việc với thư mục chỉ có trong ô Hỏi nhanh, mỗi lần một thư mục. Chưa sửa trực tiếp tệp Excel hay PowerPoint, chưa tìm theo nội dung trong Word, Excel, PDF. Tệp dài đọc từng phần, tối đa 8 vòng công cụ mỗi câu hỏi.
- Ô Hỏi nhanh cần cửa sổ FineAI đang ở trang chính và đã đăng nhập; gửi kèm tệp và các bước cần xác nhận làm trong cửa sổ chính.
- Nhắc việc bằng thông báo Windows chỉ có khi ứng dụng đang chạy (kể cả chạy ẩn ở khay hệ thống) và đã đăng nhập; tắt ứng dụng thì nhắc việc tới qua Telegram, email hoặc điện thoại. Chưa theo giờ yên lặng đặt trên web.
- Kết nối plugin Google (Lịch, Docs): Google chặn cửa sổ nhúng, nên ứng dụng mời mở Kho plugin bằng trình duyệt; kết nối theo tài khoản nên Desktop dùng được luôn. TikTok kết nối ngay trong cửa sổ ứng dụng.
- Chụp màn hình đính kèm chụp cả màn hình đang chứa cửa sổ FineAI, chưa chọn được từng cửa sổ.
- Nhân vật "Fine Robot" lấy hình Robot đang dùng trên web (kiểu, cấp độ, mô tả, Avatar Chibi) sau khi đăng nhập; là ảnh tĩnh, chưa có cử động 3D. Ngoài ra có 12 mẫu robot vẽ sẵn có cử động, và ô mô tả tiếng Việt để tạo robot riêng (tối đa 24). Mô tả được hiểu ngay trên máy theo danh sách từ khóa, không gọi AI và không tốn Token; robot tự tạo lưu trên máy này, chưa đồng bộ sang máy khác.
- Nhập giọng nói: nút micro và chuột phải trong ô nhập bật gõ giọng nói của Windows (Win+H). Cần mạng, micro và ngôn ngữ nhập mà Windows hỗ trợ; FineAI không nhận âm thanh.
- Bản cài chưa ký số, Windows SmartScreen sẽ cảnh báo.
- Ai đã bật "Khởi động cùng Windows" ở bản 0.2 thì tắt trong bản cũ trước khi nâng cấp, rồi bật lại ở bản mới.

## Cấu trúc

- `main.js`: nhân vật, khay hệ thống, cài đặt.
- `capture.*`: chụp một vùng màn hình để hỏi. `quick-window.cjs`: tệp gửi kèm, nội dung vừa chép, hội thoại gần đây. Clipboard chỉ được xem khi ô Hỏi nhanh mở, không tự gửi, và bỏ qua nội dung được trình quản lý mật khẩu đánh dấu.
- `folder.cjs`, `docx.cjs`: thư mục người dùng mở cho FINE trong ô Hỏi nhanh (liệt kê, tìm, đọc, lưu docx/txt/md/csv/json). Chỉ trong đúng thư mục đó, hỏi trước mỗi lần lưu, giữ bản cũ khi trùng tên, không xóa và không chạy tệp. Quyền giữ tới khi đóng thư mục hoặc tắt ứng dụng. `app-preload.js` đặt móc quanh `claude.use('sample')` của trang để `page-quick.js` thêm 4 công cụ `pc_*` vào đúng lượt hỏi từ ô Hỏi nhanh; trang không tự gọi được, ứng dụng lấy từng yêu cầu rồi kiểm tra.
- `robot-art.js`, `robot-art.css`: bộ vẽ robot, các mẫu, phần hiểu mô tả, cử động. `robots.*`: màn hình chọn và tạo robot.
- `fineai-window.cjs`: cửa sổ FineAI, đăng nhập, mất mạng, cửa sổ kết nối, chụp màn hình.
- `app-preload.js`: cầu nối `fineDesktop`; trang chỉ gửi số việc hôm nay, số quá hạn và tên việc đến giờ (`public/fine-app/desktop-link.mjs` ở repo `fine-ai`).
- `quick-window.cjs`, `quick.*`, `markdown.js`: ô Hỏi nhanh. `page-quick.js` chạy trong trang FINE, gõ vào đúng ô chat và lưu qua đúng kho của trang (`fineDocumentHost`, `fineChatHost`, `#cin`, `#csend`, `#newChat`, `[data-toggle]`), nên Token, hội thoại và dữ liệu giống hệt web; `quick-data.cjs` kiểm tra dữ liệu hai chiều. Đổi các tên trên ở repo `fine-ai` thì chạy lại `npm run test:quick`.
- `shell.*`: thanh ứng dụng phía trên trang; `theme.css`: màu chung.
- `policy.cjs`: địa chỉ và quyền được phép.
- `browser-login.cjs`: nhận vé đăng nhập từ trình duyệt.

## Phát triển

Cần Node.js 22.12 trở lên. `npm ci`, `npm start`, `npm test` (quy tắc), `npm run test:app` (mở ứng dụng thật, không đăng nhập), `npm run test:quick` (ô Hỏi nhanh trên trang thật với tài khoản và AI giả), `npm run test:folder` (thư mục trên máy), `npm run dist` (bản cài). GitHub Actions dựng bản cài Windows khi đẩy lên `feature/v0.4-unified` `feature/v0.5-robot-link` `feature/v0.7-quick-chat`, `feature/v0.8-robots`, `feature/v0.9-desktop-agent` hoặc `feature/v0.10-folders`.

Các nhánh `feature/v0.3-*` là thử nghiệm máy chủ Staging riêng, đã được thay bằng cách trên.

## Bản Microsoft Store (MSIX)

Bản gọn dùng chung mã nguồn, bật bằng `store.cjs`: giữ trò chuyện, lịch tuần, sổ tay, tài liệu, robot và Hỏi nhanh; bước nhập khóa AI chỉ hiện khi hỏi AI mà chưa có khóa. Bộ cài thường không đổi.

1. Trong Partner Center, giữ tên ứng dụng rồi mở **Product identity**. Chép đúng từng chữ ba giá trị vào `store.json`: `identityName` (Package/Identity/Name), `publisher` (Package/Identity/Publisher), `publisherDisplayName`. `displayName` phải là tên đã giữ.
2. Đẩy lên một nhánh `feature/store-*`. Quy trình **FineAI cho Microsoft Store (MSIX)** chạy kiểm thử, đóng gói, cài và chạy thử trên Windows, rồi để gói trong mục Artifacts. Nhánh này không phát hành gì cho trang tải về.
3. Gói `.msix` chưa ký là đúng: Microsoft ký sau khi duyệt. Mỗi lần nộp bản mới, tăng `version` trong `store.json`.

Chạy thử: `npm run test:store`. Dựng lại ảnh giới thiệu với dữ liệu mẫu: `SMOKE_OUT=store-listing npx electron test/store-listing.cjs`.

Không đưa mật khẩu tài khoản dùng thử vào kho mã này; chỉ nhập trong Partner Center.
