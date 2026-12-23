// Kho điểm dùng chung (Firebase Realtime Database). Địa chỉ này không phải mật khẩu:
// chỉ ai có mã nhóm trong link mới đọc và ghi được, theo database.rules.json.
const KHO = 'https://mat-chuoc-price-calculator-default-rtdb.asia-southeast1.firebasedatabase.app';

// Bản đang chạy. Khi đưa bản mới lên, tăng số này, số trong ban.json và ?v= trong index.html.
const BAN = 12;
// Bản thử: điểm và nhóm tách hẳn bản chính. Đưa thành bản chính thì đổi thành false.
const THU = true;
const KHOA = THU ? 'thu-' : 'mc2-'; // tiền tố chỗ lưu trên máy

// Danh sách tên hiện ra khi chọn người chơi
const TEN = ['Ngân', 'Ni', 'Bíu', 'Oanh', 'Nhi', 'Ble', 'Hà'];
