// Chạy: node rules.test.js
const assert = require('assert'), R = require('./rules.js');
const rate = { toi: 6000, hoa: 3000, them: 3000 };
const d = (h, n = 4) => R.score({ winner: 0, loser: null, ...h }, n, rate).delta;
const eq = (a, b) => assert.deepStrictEqual(a, b);
// Ví dụ đã thống nhất: 0 hoa thắng 21, 1 hoa thắng 30, 2 hoa thắng 39
eq(d({ loser: 1 }), [21000, -9000, -6000, -6000]);
eq(d({ hoa: 1, loser: 1 }), [30000, -12000, -9000, -9000]);
eq(d({ hoa: 2, loser: 1 }), [39000, -15000, -12000, -12000]);
eq(d({}), [27000, -9000, -9000, -9000]);
// Hệ số nhân cả tiền tới và hoa, tiền cộng thêm không nhân
eq(d({ hoa: 1, toandoi: true, loser: 1 }), [57000, -21000, -18000, -18000]);
eq(d({ thaptam: true }, 3), [66000, -33000, -33000]);
// Cuộc chơi cũ giữ cách tính cũ
eq(R.score({ winner: 0, loser: 1 }, 4, { hoa: 3000, them: 3000 }).delta, [12000, -6000, -3000, -3000]);
// Từng loại bộ
for (const [k, v] of [['hoa', 1], ['chu3', 1], ['chu4', 2], ['chu4up', 3], ['so4', 1], ['so4up', 2]]) eq(R.countHoa({ [k]: 1 }), v);
// Hệ số
eq([{}, { toandoi: 1 }, { cungchat: 1 }, { toandoi: 1, cungchat: 1 }, { thaptam: 1 }].map(R.factor), [1, 2, 2, 4, 5]);
// Chốt tiền: ngẫu nhiên, luôn hết nợ và không quá n-1 lần chuyển
for (let i = 0; i < 5000; i++) {
  const n = 3 + i % 2, r = m => Math.floor(Math.random() * m);
  const hands = Array.from({ length: 1 + r(20) }, () => { const w = r(n), l = r(n); return { winner: w, loser: l === w ? null : l, hoa: r(6), chu4: r(2), toandoi: r(2) }; });
  const t = R.totals(hands, n, rate); assert.equal(t.reduce((a, b) => a + b), 0);
  const p = R.settle(t); assert(p.length < n);
  p.forEach(x => { t[x.from] += x.amount; t[x.to] -= x.amount; }); assert(t.every(x => x === 0));
}
console.log('Tất cả đều đúng');
