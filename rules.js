// Luật tính tiền của nhóm. Mọi con số về luật nằm trong file này.
(function (root) {
  // Một ván: { winner, loser, hoa: tổng số hoa, he: hệ số nhân 1, 2, 4 hoặc 5 }
  const HE_SO = [2, 4, 5];

  // Ván nhập ở bản trước (từng bộ, từng kiểu tới): gộp về số hoa và hệ số, tiền không đổi
  function upgrade(h) {
    if (!h || h.he) return h;
    const cu = { hoa: 1, chu3: 1, chu4: 2, chu4up: 3, so4: 1, so4up: 2 };
    const hoa = Object.keys(cu).reduce((s, k) => s + (h[k] || 0) * cu[k], 0);
    const he = h.thaptam ? 5 : (h.toandoi ? 2 : 1) * (h.cungchat ? 2 : 1);
    return { winner: h.winner, loser: h.loser, hoa, he };
  }

  // h.loser = null nghĩa là tự bốc. Trả về tiền từng người, tổng luôn bằng 0.
  function score(h, n, rate) {
    const { hoa, he } = h;
    // Mỗi nhà trả (tiền tới + tiền hoa) × hệ số; tiền đánh ra / tự bốc cộng sau, không nhân.
    // Cuộc chơi cũ không có rate.toi: giữ cách tính cũ để kết quả đã chốt không đổi.
    const base = (rate.toi === undefined ? (hoa || 1) * rate.hoa : rate.toi + hoa * rate.hoa) * he;
    const delta = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (i === h.winner) continue;
      const pay = base + (h.loser === null || h.loser === i ? rate.them : 0);
      delta[i] -= pay;
      delta[h.winner] += pay;
    }
    return { hoa, he, base, delta };
  }

  function totals(hands, n, rate) {
    const t = Array(n).fill(0);
    hands.forEach(h => score(h, n, rate).delta.forEach((d, i) => { t[i] += d; }));
    return t;
  }

  // Người thua nhiều nhất trả người thắng nhiều nhất, lặp tới khi hết nợ.
  function settle(t) {
    const b = t.slice(), out = [];
    for (;;) {
      const to = b.indexOf(Math.max(...b)), from = b.indexOf(Math.min(...b));
      const amount = Math.min(b[to], -b[from]);
      if (!(amount > 0)) return out;
      b[to] -= amount; b[from] += amount;
      out.push({ from, to, amount });
    }
  }

  const api = { HE_SO, upgrade, score, totals, settle };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
