// Chạy: node rules.test.js
const assert = require('assert'), R = require('./rules.js');
const rate = { toi: 6000, hoa: 3000, them: 3000 };
const d = (h, n = 4) => R.score({ winner: 0, loser: null, hoa: 0, he: 1, ...h }, n, rate).delta;
const eq = (a, b) => assert.deepStrictEqual(a, b);
// Ví dụ đã thống nhất: 0 hoa thắng 21, 1 hoa thắng 30, 2 hoa thắng 39
eq(d({ loser: 1 }), [21000, -9000, -6000, -6000]);
eq(d({ hoa: 1, loser: 1 }), [30000, -12000, -9000, -9000]);
eq(d({ hoa: 2, loser: 1 }), [39000, -15000, -12000, -12000]);
eq(d({}), [27000, -9000, -9000, -9000]);
// Hệ số nhân cả tiền tới và hoa, tiền cộng thêm không nhân
eq(d({ hoa: 1, he: 2, loser: 1 }), [57000, -21000, -18000, -18000]);
eq(d({ hoa: 2, he: 4 }), [153000, -51000, -51000, -51000]);
eq(d({ he: 5 }, 3), [66000, -33000, -33000]);
// Nhiều người tới: người được chọn ăn tiền những người không tới, người tới cùng bằng 0
eq(d({ hoa: 2, loser: 1, cung: [2] }), [27000, -15000, 0, -12000]);
eq(d({ hoa: 2, loser: 1, cung: [2, 3] }), [15000, -15000, 0, 0]);
eq(d({ he: 2, loser: 1, cung: [2] }, 3), [15000, -15000, 0]);
// Cuộc chơi cũ giữ cách tính cũ
eq(R.score({ winner: 0, loser: 1, hoa: 0, he: 1 }, 4, { hoa: 3000, them: 3000 }).delta, [12000, -6000, -3000, -3000]);
// Ván nhập ở bản trước gộp đúng số hoa và hệ số
eq(R.upgrade({ winner: 1, loser: null, hoa: 1, chu3: 1, chu4: 1, chu4up: 0, so4: 1, so4up: 1, toandoi: true, cungchat: true }), { winner: 1, loser: null, hoa: 7, he: 4 });
eq(R.upgrade({ winner: 0, loser: 2, hoa: 0, thaptam: true }), { winner: 0, loser: 2, hoa: 0, he: 5 });
// Thống kê theo người, gộp tên viết khác hoa thường
const g1 = { names: ['Hà', 'Lâm', 'Ngân'], rate, hands: [{ winner: 0, loser: 1, hoa: 0, he: 1, cung: [2] }] };
const g2 = { names: ['lâm', 'hà ', 'Ni'], rate, hands: [{ winner: 0, loser: null, hoa: 0, he: 1 }] };
eq(R.people([g1, g2]).map(p => [p.name, p.tong, p.van, p.toi, p.danhra]), [['Lâm', 9000, 2, 1, 1], ['Hà', 0, 2, 1, 0], ['Ngân', 0, 1, 1, 0], ['Ni', -9000, 1, 0, 0]]);
// Nhiều ván ngẫu nhiên: tổng luôn bằng 0
for (let i = 0; i < 5000; i++) {
  const n = 3 + i % 2, r = m => Math.floor(Math.random() * m);
  const hands = Array.from({ length: 1 + r(20) }, () => { const w = r(n), l = r(n); return { winner: w, loser: l === w ? null : l, cung: l === w ? [] : [...Array(n).keys()].filter(i => i !== w && i !== l && r(4) === 0), hoa: r(12), he: [1, 2, 4, 5][r(4)] }; });
  const t = R.totals(hands, n, rate); assert.equal(t.reduce((a, b) => a + b), 0);
}
console.log('Tất cả đều đúng');
