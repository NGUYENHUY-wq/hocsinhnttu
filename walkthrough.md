# Walkthrough: Thư viện Toàn năng & Kế hoạch Học tập

Tuyệt vời! Hai tính năng mới cốt lõi nhằm nâng cao tinh thần tự học và chia sẻ của cộng đồng đã được tích hợp thành công vào hệ thống.

Dưới đây là chi tiết các tính năng vừa được triển khai:

## 1. Thư viện Toàn năng (Global Library)
- **Giao diện dùng chung**: Một khu vực mới trên thanh điều hướng cho phép bất kỳ ai có tài khoản (Admin, Giáo viên, Sinh viên) đều có thể truy cập.
- **Chia sẻ Tài liệu**: Người dùng có thể nhấn nút "Chia sẻ tài liệu mới" để tải lên file (PDF, Word, Zip...), đặt tiêu đề, mô tả và phân loại danh mục.
- **Gamification**: Để khuyến khích chia sẻ, mỗi lần đóng góp một tài liệu thành công lên thư viện, người dùng sẽ được thưởng ngay **+20 XP**.
- **Quản lý lượt tải**: Hệ thống tự động đếm và hiển thị số lượt tải xuống (Downloads count) cho từng tài liệu.
- **Tìm kiếm & Bộ lọc**: Hỗ trợ tìm kiếm tài liệu theo từ khóa và lọc theo danh mục dễ dàng.

## 2. Kế hoạch Học tập (Kanban Study Plan)
- **Không gian cá nhân**: Mỗi sinh viên có một không gian làm việc riêng rẽ với dữ liệu cá nhân hóa.
- **Bảng Kanban kéo thả**: Giao diện quản lý trực quan được chia làm 3 cột trạng thái:
  - 🔘 **Cần làm (To-do)**
  - ▶️ **Đang học (In Progress)**
  - ✅ **Hoàn thành (Done)**
- **Kéo thả thời gian thực**: Sử dụng chuột để nắm và kéo một công việc từ cột này sang cột khác. Trạng thái sẽ được lưu lại lập tức vào CSDL mà không cần tải lại trang.
- **Theo dõi Deadline**: Hỗ trợ thiết lập ngày đến hạn (Due Date) cho từng mục tiêu, tự động cảnh báo đỏ nếu quá hạn.

## Trải nghiệm Tính năng
Hệ thống đã tự động tạo một số dữ liệu mẫu để bạn trải nghiệm ngay.

1. Truy cập **http://localhost:3000** và đăng nhập bằng tài khoản sinh viên (`student1` / `student123`).
2. Trên thanh menu ngang, bấm vào **Thư viện** để xem các tài liệu mẫu (như "Tài liệu ôn thi" do Giáo viên tải lên). Bấm chia sẻ một tài liệu mới để nhận XP.
3. Chuyển sang thẻ **Kế hoạch học tập**, thử dùng chuột bấm giữ một thẻ công việc bất kỳ (VD: "Đọc sách Clean Code") và **kéo thả** nó sang cột "Đang học".

Bạn thấy giao diện Kanban và Thư viện mới có mượt mà và trực quan không?
