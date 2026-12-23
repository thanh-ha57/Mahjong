// Luật tính tiền của nhóm. Mọi con số về luật nằm trong file này.
(function (root) {
  // Một ván: { winner, loser, hoa: tổng số hoa, he: hệ số nhân 1, 2, 4 hoặc 5,
  // cung: những người tới cùng ván, không ăn và không mất tiền (có thể không có) }
  const HE_SO = [2, 4, 5];

  // Ván nhập ở bản trước (từng bộ, từng kiểu tới): gộp về số hoa và hệ số, tiền không đổi
  function upgrade(h) {
    if (!h || h.he) return h;
    const cu = { hoa: 1, chu3: 1, chu4: 2, chu4up: 3, so4: 1, so4up: 2 };
    const hoa = Object.keys(cu).reduce((s, k) => s + (h[k] || 0) * cu[k], 0);
    const he = h.thaptam ? 5 : (h.toandoi ? 2 : 1) * (h.cungchat ? 2 : 1);
    return { winner: h.winner, loser: h.loser, hoa, he };
  }

  // Mỗi cuộc chơi ghi số luật lúc bắt đầu (rate.luat) và giữ luật đó đến hết.
  // Đổi cách tính: thêm số mới vào đây rồi tăng LUAT, đừng sửa số cũ.
  const LUAT = 1;
  const TIEN_BAI = {
    // Mỗi nhà trả (tiền tới + tiền hoa) × hệ số. Cuộc chơi rất cũ không có tiền tới: 0 hoa tính như 1 hoa.
    1: ({ hoa, he }, rate) => (rate.toi === undefined ? (hoa || 1) * rate.hoa : rate.toi + hoa * rate.hoa) * he,
  };

  // h.loser = null nghĩa là tự bốc. Trả về tiền từng người, tổng luôn bằng 0.
  function score(h, n, rate) {
    const { hoa, he } = h, base = TIEN_BAI[rate.luat || 1](h, rate);
    const delta = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (i === h.winner || (h.cung || []).includes(i)) continue;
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

  // Tên viết khác nhau chút ít vẫn là một người: "Hà", "hà ", "HÀ"
  const same = s => String(s).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

  // Cộng theo người qua nhiều cuộc chơi (danh sách mới nhất trước)
  function people(games) {
    const out = new Map();
    for (const g of games) {
      const t = totals(g.hands, g.names.length, g.rate);
      g.names.forEach((name, i) => {
        const k = same(name);
        if (!out.has(k)) out.set(k, { name: name.trim(), tong: 0, van: 0, toi: 0, danhra: 0 });
        const p = out.get(k);
        p.tong += t[i]; p.van += g.hands.length;
        for (const h of g.hands) {
          if (h.winner === i || (h.cung || []).includes(i)) p.toi++;
          if (h.loser === i) p.danhra++;
        }
      });
    }
    return [...out.values()].sort((a, b) => b.tong - a.tong);
  }

  const api = { HE_SO, LUAT, upgrade, same, people, score, totals };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
