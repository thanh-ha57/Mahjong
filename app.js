const R = Rules, KEY = 'mat-chuoc-v1', KEY_DRAFT = 'mat-chuoc-dang-nhap', KEY_OLD = 'mat-chuoc-ban-cu', RECENT = 10, $ = document.getElementById('app'), toastEl = document.getElementById('toast');
const ROWS = [
  ['hoa', 'Quân hoa', '1 hoa mỗi quân'],
  ['chu3', 'Bộ 3 chữ', '1 hoa'],
  ['chu4', 'Bộ 4 chữ, ngửa', '2 hoa'],
  ['chu4up', 'Bộ 4 chữ, úp', '3 hoa'],
  ['so4', 'Bộ 4 số, ngửa', '1 hoa'],
  ['so4up', 'Bộ 4 số, úp', '2 hoa'],
];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Tiền lưu bằng đồng, hiện và nhập bằng nghìn đồng
const num = n => (Math.abs(n) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
const toDong = s => Math.round(parseFloat(String(s).trim().replace(',', '.')) * 1000);
const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(n);
const tone = n => n > 0 ? 'win' : n < 0 ? 'lose' : '';

let game = load(KEY), old = load(KEY_OLD) || [], { draft = null, editing = null } = (game && load(KEY_DRAFT)) || {};
let showAll = false, saveFailed = false, toastTimer;
let setup = { n: 4, names: ['', '', '', ''], hoa: '3', them: '3', error: '' };

function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); saveFailed = false; } catch { saveFailed = true; }
}
function save() {
  if (game) game.savedAt = Date.now();
  store(KEY, game); store(KEY_OLD, old);
}
const when = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
function toast(msg, undo) {
  clearTimeout(toastTimer);
  toastEl.innerHTML = `<span>${esc(msg)}</span>`;
  if (undo) {
    const b = document.createElement('button');
    b.className = 'plain'; b.textContent = 'Hoàn tác';
    b.onclick = () => { toastEl.className = ''; undo(); };
    toastEl.append(b);
  }
  toastEl.className = 'on';
  toastTimer = setTimeout(() => { toastEl.className = ''; }, undo ? 7000 : 2500);
}

function describe(h) {
  const parts = ROWS.filter(([k]) => h[k]).map(([k, label]) => `${h[k]} ${label.toLowerCase()}`);
  if (h.thaptam) parts.push('thập tam');
  if (h.toandoi) parts.push('toàn đôi');
  if (h.cungchat) parts.push('cùng chất');
  return parts.join(', ') || 'không có hoa';
}

function viewSetup() {
  return `<div class="setup"><h1>Tính tiền Mạt chược</h1>
  <div class="count" role="group" aria-label="Số người chơi">${[3, 4].map(n => `<button class="pick" data-a="count" data-v="${n}" aria-pressed="${setup.n === n}">${n} người</button>`).join('')}</div>
  ${setup.names.slice(0, setup.n).map((v, i) => `<label>Người chơi ${i + 1}<input data-name="${i}" maxlength="16" autocomplete="off" value="${esc(v)}"></label>`).join('')}
  <div class="two"><label>Giá 1 hoa (nghìn đồng)<input data-rate="hoa" inputmode="decimal" value="${esc(setup.hoa)}"></label>
  <label>Đánh ra, tự bốc thêm (nghìn đồng)<input data-rate="them" inputmode="decimal" value="${esc(setup.them)}"></label></div>
  ${setup.error ? `<p class="error" role="alert">${esc(setup.error)}</p>` : ''}
  <button class="main" data-a="start">Bắt đầu chơi</button></div>${viewOld()}`;
}

function viewOld() {
  if (!old.length) return '';
  return `<h2>Bàn đã chơi</h2><ul class="list">${old.map((g, i) => {
    const t = R.totals(g.hands, g.names.length, g.rate);
    return `<li><div class="hand-top"><span>${g.hands.length} ván</span><span>${when(g.savedAt)}</span></div>
    <p class="note">${g.names.map((s, j) => `${esc(s)} ${sign(t[j])}`).join(', ')}</p>
    <button class="plain" data-a="resume" data-v="${i}">Chơi tiếp</button><button class="plain" data-a="drop" data-v="${i}">Xóa</button></li>`;
  }).reverse().join('')}</ul><p class="note">Đơn vị: nghìn đồng</p>`;
}

function viewTable() {
  const { names, hands, rate } = game, n = names.length;
  const total = R.totals(hands, n, rate);
  const ready = draft && draft.loser !== undefined;
  const res = ready && R.score(draft, n, rate);
  const seat = (name, i) => {
    const w = draft && draft.winner === i, l = ready && draft.loser === i, v = ready ? res.delta[i] : total[i];
    return `<button class="seat p${i} ${w ? 'w' : l ? 'l' : ''}" data-a="seat" data-v="${i}"><b>${esc(name)}</b><span class="sum ${tone(v)}">${sign(v)}</span>${w || l ? `<span class="tag">${w ? 'ù' : 'đánh ra'}</span>` : ''}</button>`;
  };
  const mid = !draft ? 'Ai ù?<br>Chạm vào tên'
    : !ready ? 'Ai đánh ra? <button data-a="self">Tự bốc</button>'
    : `${draft.loser === null ? 'Tự bốc' : 'Tiền ván này'} <button class="again" data-a="cancel">Chọn lại</button>`;
  const title = editing !== null ? `Sửa ván ${editing + 1}` : `Ván ${hands.length + 1}`;
  return `<h1>${title}</h1><p class="note">Đơn vị: nghìn đồng${hands.length ? `. Đã lưu ${hands.length} ván${game.savedAt ? `, lúc ${when(game.savedAt)}` : ''}` : ''}</p>
  ${saveFailed ? '<p class="error" role="alert">Trình duyệt này không lưu được điểm. Đừng đóng trang; hãy chép kết quả trước.</p>' : ''}
  <div class="felt ${n === 3 ? 'three' : ''}">${names.map(seat).join('')}<div class="mid">${mid}</div></div>
  ${ready ? viewForm(res) : draft ? '' : viewSummary(total)}`;
}

function viewForm(res) {
  const full = R.countSets(draft) >= 4;
  const row = ([k, label, hint]) => {
    const isSet = k !== 'hoa', v = draft[k];
    return `<div class="row"><div>${label}<small>${hint}</small></div><div class="step">
    <button data-a="dec" data-v="${k}" aria-label="Bớt ${label}" ${v ? '' : 'disabled'}>−</button><output aria-label="${label}">${v}</output>
    <button data-a="inc" data-v="${k}" aria-label="Thêm ${label}" ${isSet && (full || draft.thaptam) ? 'disabled' : ''}>+</button></div></div>`;
  };
  const pick = (k, label, x) => `<button class="pick" data-a="pick" data-v="${k}" aria-pressed="${!!draft[k]}">${label}<span>nhân ${x}</span></button>`;
  return `<h2>Kiểu ù</h2><div class="picks">${pick('toandoi', 'Toàn đôi', 2)}${pick('cungchat', 'Cùng chất', 2)}${pick('thaptam', 'Thập tam', 5)}</div>
  <h2>Hoa và bộ</h2>${ROWS.map(row).join('')}
  <div class="bar"><div><p>${res.hoa ? `${res.hoa} hoa × ${num(game.rate.hoa)}` : `Ù 0 hoa: ${num(game.rate.hoa)}`}${res.he > 1 ? ` × ${res.he}` : ''} = <strong>${num(res.base)}</strong> mỗi nhà<br>${draft.loser === null ? `Tự bốc: mỗi nhà thêm ${num(game.rate.them)}` : `${esc(game.names[draft.loser])} đánh ra: thêm ${num(game.rate.them)}`}</p>
  <div class="acts"><button class="plain" data-a="cancel">Hủy</button><button class="main" data-a="save">Kết thúc ván</button></div></div></div>`;
}

function viewSummary(total) {
  const { names, hands, rate } = game;
  if (!hands.length) return `<p class="note" style="margin-top:18px">Chưa có ván nào. Giá 1 hoa là ${num(rate.hoa)} nghìn đồng.</p>${viewEnd()}`;
  const pays = R.settle(total);
  const last = R.score(hands[hands.length - 1], names.length, rate).delta;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const cell = v => `<td class="${tone(v)}">${sign(v)}</td>`;
  const from = showAll ? 0 : Math.max(0, hands.length - RECENT);
  return `<h2>Kết quả sau ván ${hands.length}</h2>
  <table><thead><tr><th scope="col">Người chơi</th><th scope="col">Ván ${hands.length}</th><th scope="col">Tổng</th></tr></thead>
  <tbody>${names.map((s, i) => `<tr><th scope="row">${esc(s)}</th>${cell(last[i])}${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${names.length} người</th>${cell(sum(last))}${cell(sum(total))}</tr></tfoot></table>
  <h2>Chốt tiền</h2>
  ${pays.length ? `<ul class="list">${pays.map(p => `<li class="pay"><span>${esc(names[p.from])} trả ${esc(names[p.to])}</span><strong>${num(p.amount)}</strong></li>`).join('')}</ul>` : '<p class="note">Đang hòa, không ai phải trả ai.</p>'}
  <button class="plain" data-a="copy" style="padding-left:0">Chép kết quả</button>
  <h2>Các ván đã chơi</h2><ul class="list">${hands.slice(from).map((h, k) => {
    const i = from + k;
    const s = R.score(h, names.length, rate);
    return `<li><div class="hand-top"><span>Ván ${i + 1}: ${esc(names[h.winner])} ù</span><span class="win">+${num(s.delta[h.winner])}</span></div>
    <p class="note">${h.loser === null ? 'Tự bốc' : `${esc(names[h.loser])} đánh ra`}, ${describe(h)}</p>
    <button class="plain" data-a="edit" data-v="${i}" aria-label="Sửa ván ${i + 1}">Sửa</button><button class="plain" data-a="del" data-v="${i}" aria-label="Xóa ván ${i + 1}">Xóa</button></li>`;
  }).reverse().join('')}</ul>${from ? `<button class="plain" data-a="all" style="padding-left:0">Xem cả ${hands.length} ván</button>` : ''}${viewEnd()}`;
}
const viewEnd = () => `<div class="end"><button class="plain" data-a="end" style="padding-left:0">${game.hands.length ? 'Cất bàn này và mở bàn mới' : 'Đổi người chơi'}</button></div>`;

function render() {
  store(KEY_DRAFT, draft ? { draft, editing } : null); // khóa máy giữa chừng vẫn nhập tiếp được
  $.className = draft && draft.loser !== undefined ? 'entering' : '';
  $.innerHTML = game ? viewTable() : viewSetup();
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* thử cách cũ */ }
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* không chép được */ }
  t.remove(); return ok;
}

const act = {
  count(v) { setup.n = +v; },
  start() {
    const names = setup.names.slice(0, setup.n).map((s, i) => s.trim() || `Người ${i + 1}`);
    const rate = { hoa: toDong(setup.hoa), them: toDong(setup.them) };
    if (new Set(names.map(s => s.toLowerCase())).size < names.length) { setup.error = 'Có hai người trùng tên. Hãy đổi một tên.'; return; }
    if (!(rate.hoa > 0)) { setup.error = 'Nhập giá 1 hoa lớn hơn 0.'; return; }
    if (!(rate.them >= 0)) { setup.error = 'Nhập số tiền cộng thêm, hoặc 0 nếu không có.'; return; }
    if (Math.max(rate.hoa, rate.them) >= 1e6) { setup.error = 'Đơn vị là nghìn đồng: nhập 3 nếu là 3.000 đồng.'; return; }
    setup.error = ''; game = { names, rate, hands: [] }; save(); scrollTo(0, 0);
    navigator.storage?.persist?.(); // xin trình duyệt đừng tự dọn điểm
  },
  seat(v) {
    v = +v;
    if (!draft) { draft = { winner: v, hoa: 0, chu3: 0, chu4: 0, chu4up: 0, so4: 0, so4up: 0 }; scrollTo(0, 0); }
    else if (draft.winner === v) { if (draft.loser === undefined) act.cancel(); }
    else draft.loser = v;
  },
  self() { draft.loser = null; },
  // Khi sửa ván cũ, "Chọn lại" và "Hủy" đều bỏ thay đổi, ván cũ giữ nguyên
  cancel() { draft = null; editing = null; },
  inc(k) { if (k === 'hoa' || (!draft.thaptam && R.countSets(draft) < 4)) draft[k]++; },
  dec(k) { if (draft[k]) draft[k]--; },
  pick(k) {
    draft[k] = !draft[k];
    if (k === 'thaptam' && draft[k]) { draft.toandoi = draft.cungchat = false; R.SETS.forEach(s => { draft[s] = 0; }); }
    else if (draft[k]) draft.thaptam = false;
  },
  save() {
    const i = editing;
    if (i === null) game.hands.push(draft); else game.hands[i] = draft;
    draft = null; editing = null; save(); scrollTo(0, 0);
    if (!saveFailed) toast(`Đã lưu ván ${i === null ? game.hands.length : i + 1}`);
  },
  edit(i) { editing = +i; draft = { ...game.hands[i] }; scrollTo(0, 0); },
  del(i) {
    const at = +i, g = game, [h] = game.hands.splice(at, 1); save();
    toast(`Đã xóa ván ${at + 1}`, () => { if (game !== g) return; draft = null; editing = null; game.hands.splice(at, 0, h); save(); render(); });
  },
  async copy() {
    const t = R.totals(game.hands, game.names.length, game.rate);
    const text = [`Mạt chược, ${game.hands.length} ván (đơn vị: nghìn đồng)`, ...game.names.map((s, i) => `${s}: ${sign(t[i])}`), '', 'Chốt tiền:', ...R.settle(t).map(p => `${game.names[p.from]} trả ${game.names[p.to]} ${num(p.amount)}`)].join('\n');
    toast(await copyText(text) ? 'Đã chép kết quả' : 'Trình duyệt không cho chép. Hãy chụp màn hình.');
  },
  all() { showAll = true; },
  end() {
    if (game.hands.length) old.push(game);
    setup = { n: game.names.length, names: [...game.names, '', '', '', ''].slice(0, 4), hoa: num(game.rate.hoa), them: num(game.rate.them), error: '' };
    game = null; showAll = false; save(); scrollTo(0, 0);
  },
  resume(i) { [game] = old.splice(+i, 1); save(); scrollTo(0, 0); },
  drop(i) {
    const [g] = old.splice(+i, 1); save();
    toast('Đã xóa bàn', () => { old.splice(+i, 0, g); save(); render(); });
  },
};

$.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const { a, v } = b.dataset;
  act[a](v); render();
  const again = $.querySelector(`[data-a="${a}"]${v !== undefined ? `[data-v="${v}"]` : ''}`);
  if (again && !again.disabled) again.focus({ preventScroll: true });
});
$.addEventListener('input', e => {
  const { name, rate } = e.target.dataset;
  if (name !== undefined) setup.names[name] = e.target.value;
  if (rate) setup[rate] = e.target.value;
});
// Mở hai tab cùng lúc: tab kia lưu ván thì tab này lấy điểm mới, tránh ghi đè
addEventListener('storage', e => {
  if (e.key !== KEY && e.key !== KEY_OLD) return;
  game = load(KEY); old = load(KEY_OLD) || [];
  if (!game || editing !== null) { draft = null; editing = null; }
  render();
});
render();
