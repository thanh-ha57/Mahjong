# Tính tiền Mạt chược

Trang ghi điểm và chia tiền Mạt chược cho bàn 3 hoặc 4 người.

- `rules.js`: luật tính tiền của nhóm. Đổi luật thì sửa ở đây.
- `rules.test.js`: kiểm tra luật, chạy bằng `node rules.test.js`.
- `app.js`, `style.css`, `index.html`: giao diện.

- `store.js`: nơi lưu điểm, trên máy hoặc trên kho chung của nhóm.
- `theme.js`: chế độ sáng, tối và màu bàn, lưu riêng từng máy.
- `config.js`: địa chỉ kho chung (Firebase Realtime Database), danh sách tên người chơi (`TEN`) và số bản (`BAN`).
- `ban.json`: số bản mới nhất, để trang tự báo có bản mới.
- `database.rules.json`: quy tắc bảo mật, dán vào tab Rules của Realtime Database.
- `vendor/firebase.js`: thư viện Firebase (app và database) đã đóng gói.

Tiền hiện và nhập theo đơn vị nghìn đồng, trong code lưu bằng đồng.

Chưa tạo nhóm thì điểm chỉ nằm trên máy. Tạo nhóm thì ai có link nhóm đều xem, nhập, sửa và xóa được, nên không đăng link nhóm lên đây.

`thu/` là bản thử, chạy ở `/Mahjong/thu/`. Điểm và nhóm tách hẳn bản chính (xem `THU` trong `thu/config.js`).
