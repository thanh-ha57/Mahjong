// Nơi giữ điểm. Không có nhóm: chỉ lưu trên máy. Có nhóm: lưu lên kho chung, máy giữ một bản sao
// và danh sách thay đổi chưa gửi, nên mất mạng vẫn ghi được.
const Store = (() => {
  const K_RIENG = `${KHOA}rieng`, K_ID = `${KHOA}nhom`, kNhom = id => `${KHOA}nhom-${id}`;
  const MA = THU ? /^thu[\w-]{22,37}$/ : /^[\w-]{22,40}$/; // bản thử không vào được nhóm thật
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const S = { group: null, status: 'rieng', failed: false, onChange() {}, onRefused() {} };
  let raw = {}, pending = [], fb = null, db = null, seen = false, firstAnswer, answered;

  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); S.failed = false; } catch { S.failed = true; } };
  const persist = () => S.group ? write(kNhom(S.group), { raw, pending }) : write(K_RIENG, raw);

  // Mã ván tăng dần theo thời gian, xếp theo chữ là đúng thứ tự chơi
  const part = t => t.toString(36).padStart(9, '0');
  const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, '0')).join('');
  S.newKey = last => part(Math.max(Date.now(), last ? parseInt(last.slice(0, 9), 36) + 1 : 0)) + rand();

  const packHand = h => ({ winner: h.winner, loser: h.loser === null ? -1 : h.loser, hoa: h.hoa, he: h.he, ...(h.cung && h.cung.length ? { cung: h.cung } : {}) });
  const int = v => Math.trunc(Number(v)) || 0;
  function unpack(id) {
    const g = raw[id];
    if (!g || !g.names || !g.rate) return null;
    const names = Object.values(g.names).map(String), n = names.length;
    if (n < 3 || n > 4) return null;
    const rate = {};
    for (const k of ['toi', 'hoa', 'them', 'luat']) if (g.rate[k] !== undefined) rate[k] = Number(g.rate[k]) || 0;
    const seat = v => v >= 0 && v < n;
    const hands = Object.keys(g.hands || {}).sort().map(key => {
      const h = g.hands[key];
      return { key, winner: int(h.winner), loser: int(h.loser) < 0 ? null : int(h.loser), hoa: int(h.hoa), he: int(h.he) || 1, cung: Object.values(h.cung || {}).map(int).filter(seat) };
    }).filter(h => seat(h.winner) && (h.loser === null || seat(h.loser)));
    return { id, names, rate, createdAt: int(g.createdAt), savedAt: int(g.savedAt || g.createdAt), hands, xong: int(g.rate.xong), xoa: int(g.rate.xoa) };
  }
  const all = () => Object.keys(raw).map(unpack).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt);
  S.get = id => { const g = unpack(id); return g && !g.xoa ? g : null; };
  S.list = () => all().filter(g => !g.xoa);
  S.trash = () => all().filter(g => g.xoa).sort((a, b) => b.xoa - a.xoa);

  function apply(op) {
    if (op.whole !== undefined) { if (op.whole) raw[op.id] = op.whole; else delete raw[op.id]; return; }
    const g = raw[op.id]; if (!g) return;
    for (const [path, v] of Object.entries(op.values)) {
      const [a, b] = path.split('/');
      if (!b) g[a] = v;
      else { g[a] = { ...g[a] }; if (v === null) delete g[a][b]; else g[a][b] = v; }
    }
  }
  function send(op) {
    const at = fb.ref(db, `nhom/${S.group}/cuoc/${op.id}`);
    (op.whole !== undefined ? fb.set(at, op.whole) : fb.update(at, op.values)).then(() => true, () => answered.then(open => {
      if (open) S.onRefused(); // kho mở nhưng không nhận, thường vì cuộc chơi đã bị người khác xóa
      return open;
    })).then(done => {
      if (!done) return; // kho chưa mở: giữ lại, lần sau gửi tiếp
      pending = pending.filter(o => o !== op); persist(); S.onChange();
    });
  }
  function commit(op) {
    op = JSON.parse(JSON.stringify(op)); // bỏ các mục undefined
    apply(JSON.parse(JSON.stringify(op)));
    if (S.group) pending.push(op);
    persist();
    if (db) send(op);
  }

  S.create = ({ names, rate }) => {
    const now = Date.now(), id = S.newKey();
    commit({ id, whole: { names, rate, createdAt: now, savedAt: now } });
    return id;
  };
  S.saveHand = (id, key, hand) => commit({ id, values: { [`hands/${key}`]: hand && packHand(hand), savedAt: Date.now(), ...(raw[id].rate.xong && hand && !raw[id].hands?.[key] ? { 'rate/xong': null } : {}) } });
  // Dấu "đã xong" và "đã xóa" nằm chung chỗ với mức tiền (đều là số), nên không phải đổi quy tắc bảo mật của kho
  const mark = (id, k, on) => commit({ id, values: { [`rate/${k}`]: on ? Date.now() : null } });
  S.finish = (id, on) => mark(id, 'xong', on);
  S.toTrash = (id, on) => mark(id, 'xoa', on);
  S.remove = id => { const old = raw[id]; commit({ id, whole: null }); return () => commit({ id, whole: old }); };
  S.waiting = () => pending.length;

  // Các cuộc chơi riêng trên máy chưa đưa lên nhóm
  const own = () => Object.entries(read(K_RIENG) || {}).filter(([, g]) => !g.sent);
  S.unsent = () => S.group ? own().length : 0;
  S.sendOwn = () => {
    const all = read(K_RIENG) || {};
    for (const [id, g] of own()) { commit({ id, whole: g }); all[id] = { ...g, sent: S.group }; }
    write(K_RIENG, all);
  };

  S.link = () => `${location.origin}${location.pathname}#nhom=${S.group}`;
  S.createGroup = () => {
    persist();
    join((THU ? 'thu' : '') + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''));
    S.sendOwn();
  };

  function join(id) {
    S.group = id; S.status = 'noi';
    write(K_ID, id);
    const c = read(kNhom(id)) || {};
    raw = c.raw || {}; pending = c.pending || [];
    try { history.replaceState(null, '', `${location.pathname}${location.search}#nhom=${id}`); } catch { /* không đổi được địa chỉ */ }
    answered = new Promise(r => { firstAnswer = r; });
    connect();
  }
  const setStatus = s => { if (S.status !== 'khoa' && S.status !== s) { S.status = s; S.onChange(); } };
  function connect() {
    if (window.FB) return start();
    const s = document.createElement('script');
    s.src = 'vendor/firebase.js?v=14';
    s.onload = start;
    s.onerror = () => { s.remove(); setStatus('mat'); addEventListener('online', connect, { once: true }); };
    document.head.append(s);
  }
  function start() {
    fb = window.FB; db = fb.getDatabase(fb.initializeApp({ databaseURL: KHO }));
    pending.slice().forEach(send);
    fb.onValue(fb.ref(db, `nhom/${S.group}/cuoc`), snap => {
      raw = snap.val() || {}; seen = true; firstAnswer(true); persist();
      S.status = 'xong'; S.onChange();
    }, () => { S.status = 'khoa'; firstAnswer(false); S.onChange(); });
    let was = false;
    fb.onValue(fb.ref(db, '.info/connected'), s => {
      if (s.val()) { was = true; if (seen) setStatus('xong'); } else if (was) setStatus('mat');
    });
    setTimeout(() => { if (!was) setStatus('mat'); }, 8000);
  }

  // Chuyển điểm của các bản trước (một lần). Dữ liệu cũ vẫn để nguyên, phòng khi cần.
  function migrate() {
    const now = Date.now(), current = read('mat-chuoc-v1'), old = read('mat-chuoc-ban-cu') || [], out = {};
    if (current && current.rate.toi === undefined && !current.reopened) current.rate.toi = 6000;
    let cur = null;
    [...old, current].forEach((g, i, all) => {
      if (!g || (g !== current && !g.hands.length)) return;
      const t = g.savedAt || now - (all.length - i) * 1000, id = part(t) + rand(), hands = {};
      g.hands.map(Rules.upgrade).forEach((h, k) => { hands[part(t + k) + '000000'] = packHand(h); });
      out[id] = JSON.parse(JSON.stringify({ names: g.names, rate: g.rate, createdAt: t, savedAt: t, hands }));
      if (g === current) cur = { id, stage: g.stage };
    });
    write(K_RIENG, out);
    return cur;
  }

  // Bản thử: lần đầu chép điểm của bản chính trên máy này sang, từ đó hai bên không dính nhau
  function copyMain() {
    const nhom = read('mc2-nhom'), out = { ...(read('mc2-rieng') || {}), ...((nhom && read(`mc2-nhom-${nhom}`)) || {}).raw };
    for (const id in out) { out[id] = { ...out[id] }; delete out[id].sent; }
    write(K_RIENG, out);
    return null;
  }

  S.start = () => {
    const migrated = read(K_RIENG) ? null : THU && read('mc2-rieng') ? copyMain() : migrate();
    raw = read(K_RIENG) || {};
    const inLink = (location.hash.match(/^#nhom=(.+)$/) || [])[1], saved = read(K_ID);
    const id = MA.test(inLink || '') ? inLink : saved;
    if (id) join(id);
    return migrated;
  };
  addEventListener('hashchange', () => { if (location.hash !== `#nhom=${S.group}`) location.reload(); });
  // Hai tab cùng lúc trên một máy, chưa có nhóm: lấy điểm mới của tab kia
  addEventListener('storage', e => { if (!S.group && e.key === K_RIENG) { raw = read(K_RIENG) || {}; S.onChange(); } });
  return S;
})();
