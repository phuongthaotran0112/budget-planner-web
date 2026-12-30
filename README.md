# PWA Quỹ Gia Đình

Ứng dụng web local cài được, tối ưu cho giao diện iPhone và chạy được ngay trên Windows. Mỗi cài đặt trình duyệt giữ một sổ riêng trên thiết bị.

## Chạy

Từ thư mục gốc dự án:

```powershell
powershell -ExecutionPolicy Bypass -File ".\web-prototype\start-pwa.ps1"
```

Mở <http://localhost:4173> trong Edge/Chrome. Script chỉ dùng PowerShell/.NET có sẵn trên Windows và cần giữ cửa sổ terminal mở. PWA và service worker cần HTTP(S), không nên mở trực tiếp bằng đường dẫn file.

## Giả lập iPhone

1. Nhấn `F12`.
2. Bật Device Toolbar bằng `Ctrl+Shift+M`.
3. Chọn iPhone 12/13/14 hoặc kích thước 390×844.
4. Tải lại trang.

Đây là mô phỏng responsive browser, không phải iOS Simulator và không kiểm chứng hành vi Safari riêng.

## Cài như ứng dụng

- Windows: trên Edge/Chrome, dùng biểu tượng cài trên thanh địa chỉ hoặc menu **Apps / Install this site as an app**.
- iPhone Safari: mở URL do máy chủ cung cấp, chọn **Chia sẻ → Thêm vào MH chính**. URL phải truy cập được từ iPhone qua HTTPS; `localhost` trên Windows không truy cập được trực tiếp từ iPhone.

Sau lần tải đầu thành công, app shell được cache để mở offline. Dữ liệu thật do người dùng nhập nằm trong `localStorage` của trình duyệt. Nó không đồng bộ giữa thiết bị và có thể mất nếu xóa dữ liệu trình duyệt, vì vậy nên dùng **Cài đặt → Xuất bản sao lưu** định kỳ.

## Dùng dữ liệu thật

1. Lần mở đầu tạo một sổ trống.
2. Vào **Cài đặt** để đổi tên quỹ, thành viên, nguồn tiền và số dư ban đầu.
3. Ghi khoản đóng góp từ **Tổng quan** và khoản chi từ **Khoản chi**.
4. Tạo và theo dõi mục tiêu trong **Mục tiêu**.
5. Xuất JSON để sao lưu; nhập lại để khôi phục trên trình duyệt hoặc thiết bị khác.

Ứng dụng không liên kết tài khoản ngân hàng, không tự nhập giao dịch, không chuyển tiền, không đăng nhập và không cung cấp đồng bộ đa thiết bị.

## Luồng test chính

1. Mở **Kế hoạch**.
2. Để trống một mức góp và nhập `0` cho thành viên còn lại; xác nhận hai trạng thái khác nhau ở Tổng quan.
3. Đổi tỷ lệ sao cho tổng khác 100%; nút lưu phải bị vô hiệu hóa và báo lỗi.
4. Trả tổng về 100%, lưu và tải lại trang.
5. Sang tháng kế tiếp; xác nhận kế hoạch được sao chép nhưng chưa được lưu.
6. Mở **Khoản chi**, thêm một khoản vượt nguồn và kiểm tra cảnh báo số dư âm.
7. Tắt mạng trong DevTools rồi tải lại; app shell phải vẫn mở.
8. Mở **Cài đặt → Khôi phục dữ liệu mẫu** để trở lại trạng thái mẫu.

## Kiểm thử core bằng Node (tùy chọn)

```powershell
cd .\web-prototype
node --test .\web-tests.test.js
```

Nếu máy chưa có Node, vẫn test UI trực tiếp theo luồng bên trên. Core đã được kiểm tra tự động trong browser cho lập kế hoạch, validation 100%, sao chép tháng, `null`/`0`, cảnh báo số dư và lưu khoản chi.

Phiên bản local này không có đăng nhập, đồng bộ nhiều thành viên hoặc bảo vệ dữ liệu bằng xác thực. Không dùng bản sao local duy nhất làm nơi lưu trữ duy nhất cho dữ liệu tài chính quan trọng.
