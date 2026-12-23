// Chạy: node rules.test.js
const assert = require('assert'), R = require('./rules.js');
const rate = { hoa: 3000, them: 3000 };
const d = (h, n = 4) => R.score({ winner: 0, loser: null, ...h }, n, rate).delta;
const eq = (a, b) => assert.deepStrictEqual(a, b);
// Ví dụ đã thống nhất: toàn đôi, 2 quân hoa, 2 bộ 3 chữ
eq(d({ hoa: 2, chu3: 2, toandoi: true, loser: 1 }), [75000, -27000, -24000, -24000]);
eq(d({ hoa: 2, chu3: 2, toandoi: true }), [81000, -27000, -27000, -27000]);
// Từng loại bộ
for (const [k, v] of [['hoa', 1], ['chu3', 1], ['chu4', 2], ['chu4up', 3], ['so4', 1], ['so4up', 2]]) eq(R.countHoa({ [k]: 1 }), v);
// Tới 0 hoa
eq(d({ loser: 2 }), [12000, -3000, -6000, -3000]);
eq(d({ cungchat: true, loser: 1 }, 3), [15000, -9000, -6000]);
eq(d({ thaptam: true, loser: 1 }), [48000, -18000, -15000, -15000]);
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
