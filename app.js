const R = Rules, KEY = 'mat-chuoc-v1', KEY_DRAFT = 'mat-chuoc-dang-nhap', KEY_OLD = 'mat-chuoc-ban-cu', $ = document.getElementById('app'), toastEl = document.getElementById('toast');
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
let saveFailed = false, toastTimer;
// Cuộc đang chơi dở chuyển sang luật có tiền tới; các cuộc đã cất giữ nguyên
if (game && game.rate.toi === undefined && !game.reopened) { game.rate.toi = 6000; store(KEY, game); }
let setup = { n: 4, names: ['', '', '', ''], toi: '6', hoa: '3', them: '3', error: '' };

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
  <h2>Mức tiền (nghìn đồng)</h2>
  ${[['toi', 'Tiền tới', 'Mỗi nhà trả người tới'], ['hoa', 'Mỗi hoa', 'Mỗi nhà trả thêm cho từng hoa'], ['them', 'Đánh ra hoặc tự bốc', 'Người đánh ra trả thêm. Tự bốc thì mỗi nhà trả thêm']].map(([k, label, hint]) => `<label class="row rate"><span>${label}<small>${hint}</small></span><input data-rate="${k}" inputmode="decimal" value="${esc(setup[k])}"></label>`).join('')}
  ${setup.error ? `<p class="error" role="alert">${esc(setup.error)}</p>` : ''}
  <button class="main" data-a="start">Bắt đầu chơi</button></div>${viewOld()}`;
}

function viewOld() {
  if (!old.length) return '';
  return `<h2>Các cuộc chơi trước</h2><ul class="list">${old.map((g, i) => {
    const t = R.totals(g.hands, g.names.length, g.rate);
    return `<li><div class="hand-top"><span>${g.hands.length} ván</span><span>${when(g.savedAt)}</span></div>
    <p class="note">${g.names.map((s, j) => `${esc(s)} ${sign(t[j])}`).join(', ')}</p>
    <button class="plain" data-a="resume" data-v="${i}">Mở lại</button><button class="plain" data-a="drop" data-v="${i}">Xóa</button></li>`;
  }).reverse().join('')}</ul><p class="note">Đơn vị: nghìn đồng</p>`;
}

const saveWarning = () => saveFailed ? '<p class="error" role="alert">Trình duyệt này không lưu được điểm. Đừng đóng trang; hãy chép kết quả trước.</p>' : '';

function viewTable() {
  const { names, hands, rate } = game, n = names.length;
  const total = R.totals(hands, n, rate);
  const ready = draft && draft.loser !== undefined;
  const res = ready && R.score(draft, n, rate);
  const seat = (name, i) => {
    const w = draft && draft.winner === i, l = ready && draft.loser === i, v = ready ? res.delta[i] : total[i];
    return `<button class="seat p${i} ${w ? 'w' : l ? 'l' : ''}" data-a="seat" data-v="${i}"><b>${esc(name)}</b><span class="sum ${tone(v)}">${sign(v)}</span>${w || l ? `<span class="tag">${w ? 'tới' : 'đánh ra'}</span>` : ''}</button>`;
  };
  const mid = !draft ? 'Ai tới?<br>Chạm vào tên'
    : !ready ? 'Ai đánh ra? <button data-a="self">Tự bốc</button>'
    : `${draft.loser === null ? 'Tự bốc' : 'Tiền ván này'} <button class="again" data-a="cancel">Chọn lại</button>`;
  const title = editing !== null ? `Sửa ván ${editing + 1}` : `Ván ${hands.length + 1}`;
  const other = hands.length
    ? '<button class="plain" data-a="finish" style="padding-left:0">Kết thúc, xem tổng</button>'
    : '<button class="plain" data-a="newgame" style="padding-left:0">Đổi người chơi</button>';
  return `<h1>${title}</h1><p class="note">Đơn vị: nghìn đồng${hands.length || draft ? '' : `. ${rate.toi === undefined ? '' : `Tiền tới ${num(rate.toi)}, `}mỗi hoa ${num(rate.hoa)}`}</p>${saveWarning()}
  <div class="felt ${n === 3 ? 'three' : ''}">${names.map(seat).join('')}<div class="mid">${mid}</div></div>
  ${ready ? viewForm(res) : draft ? '' : `<div class="end">${other}</div>`}`;
}

function formula({ hoa, he }) {
  const { toi, hoa: gia } = game.rate, tienHoa = `${hoa} hoa × ${num(gia)}`;
  const s = toi === undefined ? (hoa ? tienHoa : `Tới 0 hoa: ${num(gia)}`) : `Tới ${num(toi)}${hoa ? ` + ${tienHoa}` : ''}`;
  return he === 1 ? s : `${toi !== undefined && hoa ? `(${s})` : s} × ${he}`;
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
  return `<h2>Kiểu tới</h2><div class="picks">${pick('toandoi', 'Toàn đôi', 2)}${pick('cungchat', 'Cùng chất', 2)}${pick('thaptam', 'Thập tam', 5)}</div>
  <h2>Hoa và bộ</h2>${ROWS.map(row).join('')}
  <div class="bar"><div><p>${formula(res)} = <strong>${num(res.base)}</strong> mỗi nhà<br>${draft.loser === null ? `Tự bốc: mỗi nhà thêm ${num(game.rate.them)}` : `${esc(game.names[draft.loser])} đánh ra: thêm ${num(game.rate.them)}`}</p>
  <div class="acts"><button class="plain" data-a="cancel">Hủy</button>${editing !== null ? '<button class="plain" data-a="del">Xóa ván</button>' : ''}<button class="main" data-a="save">${editing !== null ? 'Lưu ván' : 'Tính ván'}</button></div></div></div>`;
}

const sum = a => a.reduce((x, y) => x + y, 0);
const cell = v => `<td class="${tone(v)}">${sign(v)}</td>`;

// Sau mỗi ván: tiền ván vừa tính, rồi chọn chơi tiếp hay kết thúc
function viewResult() {
  const { names, hands, rate } = game, k = hands.length, h = hands[k - 1];
  const last = R.score(h, names.length, rate).delta, total = R.totals(hands, names.length, rate);
  return `<h1>Kết quả ván ${k}</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <p class="told">${esc(names[h.winner])} tới, ${h.loser === null ? 'tự bốc' : `${esc(names[h.loser])} đánh ra`}<span class="note">${describe(h)}</span></p>
  <table><thead><tr><th scope="col">Người chơi</th><th scope="col">Ván ${k}</th><th scope="col">Cộng dồn</th></tr></thead>
  <tbody>${names.map((s, i) => `<tr><th scope="row">${esc(s)}</th>${cell(last[i])}${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${names.length} người</th>${cell(sum(last))}${cell(sum(total))}</tr></tfoot></table>
  <button class="plain" data-a="edit" data-v="${k - 1}" style="padding-left:0;margin-top:8px">Sửa ván ${k}</button>
  <div class="bar"><div class="acts"><button class="second" data-a="finish">Kết thúc</button><button class="main" data-a="next">Ván tiếp</button></div></div>`;
}

// Kết thúc: tổng của tất cả các ván
function viewFinal() {
  const { names, hands, rate } = game, n = names.length, total = R.totals(hands, n, rate), pays = R.settle(total);
  const order = names.map((_, i) => i).sort((a, b) => total[b] - total[a]);
  return `<h1>Tổng kết ${hands.length} ván</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <table class="big"><thead><tr><th scope="col">Người chơi</th><th scope="col">Tổng điểm</th></tr></thead>
  <tbody>${order.map(i => `<tr><th scope="row">${esc(names[i])}</th>${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${n} người</th>${cell(sum(total))}</tr></tfoot></table>
  <h2>Ai trả ai</h2>
  ${pays.length ? `<ul class="list">${pays.map(p => `<li class="pay"><span>${esc(names[p.from])} trả ${esc(names[p.to])}</span><strong>${num(p.amount)}</strong></li>`).join('')}</ul>` : '<p class="note">Đang hòa, không ai phải trả ai.</p>'}
  <button class="plain" data-a="copy" style="padding-left:0">Chép kết quả</button>
  <h2>Điểm từng ván</h2><p class="note">Chạm vào số ván để sửa hoặc xóa.</p>
  <table class="grid"><thead><tr><th scope="col">Ván</th>${names.map(s => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead>
  <tbody>${hands.map((h, i) => `<tr><th scope="row"><button class="plain" data-a="edit" data-v="${i}" aria-label="Sửa ván ${i + 1}">${i + 1}</button></th>${R.score(h, n, rate).delta.map(cell).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng</th>${total.map(cell).join('')}</tr></tfoot></table>
  <div class="bar"><div class="acts"><button class="second" data-a="next">Chơi tiếp ván ${hands.length + 1}</button><button class="main" data-a="newgame">Cuộc chơi mới</button></div></div>`;
}

function render() {
  store(KEY_DRAFT, draft ? { draft, editing } : null); // khóa máy giữa chừng vẫn nhập tiếp được
  const view = !game ? viewSetup : draft || !game.hands.length ? viewTable : { result: viewResult, final: viewFinal }[game.stage] || viewTable;
  $.innerHTML = view();
  $.className = $.querySelector('.bar') ? 'entering' : '';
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
    const rate = { toi: toDong(setup.toi), hoa: toDong(setup.hoa), them: toDong(setup.them) };
    if (new Set(names.map(s => s.toLowerCase())).size < names.length) { setup.error = 'Có hai người trùng tên. Hãy đổi một tên.'; return; }
    if (!Object.values(rate).every(v => v >= 0)) { setup.error = 'Nhập đủ ba mức tiền, ghi 0 nếu không có.'; return; }
    if (Math.max(...Object.values(rate)) >= 1e6) { setup.error = 'Đơn vị là nghìn đồng: nhập 3 nếu là 3.000 đồng.'; return; }
    setup.error = ''; game = { names, rate, hands: [], stage: 'play' }; save(); scrollTo(0, 0);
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
    if (i === null) { game.hands.push(draft); game.stage = 'result'; } else game.hands[i] = draft;
    draft = null; editing = null; save(); scrollTo(0, 0);
    if (i !== null && !saveFailed) toast(`Đã lưu ván ${i + 1}`);
  },
  edit(i) { editing = +i; draft = { ...game.hands[i] }; scrollTo(0, 0); },
  del() {
    const at = editing, g = game, [h] = g.hands.splice(at, 1);
    draft = null; editing = null; save(); scrollTo(0, 0);
    toast(`Đã xóa ván ${at + 1}`, () => { if (game !== g) return; draft = null; editing = null; g.hands.splice(at, 0, h); save(); render(); });
  },
  next() { game.stage = 'play'; save(); scrollTo(0, 0); },
  finish() { game.stage = 'final'; save(); scrollTo(0, 0); },
  async copy() {
    const t = R.totals(game.hands, game.names.length, game.rate);
    const text = [`Mạt chược, ${game.hands.length} ván (đơn vị: nghìn đồng)`, ...game.names.map((s, i) => `${s}: ${sign(t[i])}`), '', 'Ai trả ai:', ...R.settle(t).map(p => `${game.names[p.from]} trả ${game.names[p.to]} ${num(p.amount)}`)].join('\n');
    toast(await copyText(text) ? 'Đã chép kết quả' : 'Trình duyệt không cho chép. Hãy chụp màn hình.');
  },
  newgame() {
    if (game.hands.length) old.push(game);
    setup = { n: game.names.length, names: [...game.names, '', '', '', ''].slice(0, 4), toi: num(game.rate.toi ?? 6000), hoa: num(game.rate.hoa), them: num(game.rate.them), error: '' };
    game = null; save(); scrollTo(0, 0);
  },
  resume(i) { [game] = old.splice(+i, 1); game.stage = 'final'; game.reopened = true; save(); scrollTo(0, 0); },
  drop(i) {
    const [g] = old.splice(+i, 1); save();
    toast('Đã xóa cuộc chơi', () => { old.splice(+i, 0, g); save(); render(); });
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
