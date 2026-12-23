const R = Rules, KEY = 'mat-chuoc-v1', KEY_DRAFT = 'mat-chuoc-dang-nhap', KEY_OLD = 'mat-chuoc-ban-cu', $ = document.getElementById('app'), toastEl = document.getElementById('toast');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Tiền lưu bằng đồng, hiện và nhập bằng nghìn đồng
const num = n => (Math.abs(n) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
const toDong = s => Math.round(parseFloat(String(s).trim().replace(',', '.')) * 1000);
const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(n);
const tone = n => n > 0 ? 'win' : n < 0 ? 'lose' : '';

let game = load(KEY), old = load(KEY_OLD) || [], { draft = null, editing = null } = (game && load(KEY_DRAFT)) || {};
draft = R.upgrade(draft);
for (const g of [game, ...old]) if (g) g.hands = g.hands.map(R.upgrade);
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

const describe = h => `${h.hoa} hoa${h.he > 1 ? `, nhân ${h.he}` : ''}`;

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
    const w = draft && draft.winner === i, l = ready && draft.loser === i, c = ready && cungOf(draft).includes(i), v = ready ? res.delta[i] : total[i];
    return `<button class="seat p${i} ${w ? 'w' : l ? 'l' : c ? 'c' : ''}" data-a="seat" data-v="${i}"><b>${esc(name)}</b><span class="sum ${tone(v)}">${sign(v)}</span>${w || l || c ? `<span class="tag">${w ? 'tới' : l ? 'đánh ra' : 'tới cùng'}</span>` : ''}</button>`;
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

const cungOf = h => h.cung || [];

function formula({ hoa, he }) {
  const { toi, hoa: gia } = game.rate, tienHoa = `${hoa} hoa × ${num(gia)}`;
  const s = toi === undefined ? (hoa ? tienHoa : `Tới 0 hoa: ${num(gia)}`) : `Tới ${num(toi)}${hoa ? ` + ${tienHoa}` : ''}`;
  return he === 1 ? s : `${toi !== undefined && hoa ? `(${s})` : s} × ${he}`;
}

function viewForm(res) {
  const others = draft.loser === null ? [] : game.names.map((_, i) => i).filter(i => i !== draft.winner && i !== draft.loser);
  const together = others.length ? `<h2>Có ai tới cùng không?</h2><div class="picks names">${others.map(i => `<button class="pick" data-a="cung" data-v="${i}" aria-pressed="${cungOf(draft).includes(i)}">${esc(game.names[i])}</button>`).join('')}</div>
  <p class="note hint">Người tới cùng không ăn và không mất tiền. ${esc(game.names[draft.winner])} ăn tiền những người còn lại.</p>` : '';
  return `${together}<h2>Kiểu tới</h2><div class="picks">${R.HE_SO.map(x => `<button class="pick" data-a="times" data-v="${x}" aria-pressed="${draft.he === x}">x${x}</button>`).join('')}</div>
  <p class="note hint">Bài thường thì không chọn. Chạm lần nữa để bỏ chọn.</p>
  <div class="row flowers"><h2 id="sohoa">Số hoa</h2><div class="step"><button data-a="dec" aria-label="Bớt 1 hoa" ${draft.hoa ? '' : 'disabled'}>−</button><output aria-labelledby="sohoa">${draft.hoa}</output><button data-a="inc" aria-label="Thêm 1 hoa">+</button></div></div>
  <div class="nums">${Array.from({ length: 10 }, (_, i) => `<button class="pick" data-a="hoa" data-v="${i}" aria-label="${i} hoa" aria-pressed="${draft.hoa === i}">${i}</button>`).join('')}</div>
  <div class="bar"><div><p>${formula(res)} = <strong>${num(res.base)}</strong> mỗi nhà${cungOf(draft).length ? ' không tới' : ''}<br>${draft.loser === null ? `Tự bốc: mỗi nhà thêm ${num(game.rate.them)}` : `${esc(game.names[draft.loser])} đánh ra: thêm ${num(game.rate.them)}`}</p>
  <div class="acts"><button class="plain" data-a="cancel">Hủy</button>${editing !== null ? '<button class="plain" data-a="del">Xóa ván</button>' : ''}<button class="main" data-a="save">${editing !== null ? 'Lưu ván' : 'Tính ván'}</button></div></div></div>`;
}

const sum = a => a.reduce((x, y) => x + y, 0);
const cell = v => `<td class="${tone(v)}">${sign(v)}</td>`;

// Sau mỗi ván: tiền ván vừa tính, rồi chọn chơi tiếp hay kết thúc
function viewResult() {
  const { names, hands, rate } = game, k = hands.length, h = hands[k - 1];
  const last = R.score(h, names.length, rate).delta, total = R.totals(hands, names.length, rate);
  return `<h1>Kết quả ván ${k}</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <p class="told">${esc(names[h.winner])} tới, ${h.loser === null ? 'tự bốc' : `${esc(names[h.loser])} đánh ra`}<span class="note">${describe(h)}</span>${cungOf(h).length ? `<span class="note">${cungOf(h).map(i => esc(names[i])).join(' và ')} tới cùng, không ăn không mất</span>` : ''}</p>
  <table><thead><tr><th scope="col">Người chơi</th><th scope="col">Ván ${k}</th><th scope="col">Cộng dồn</th></tr></thead>
  <tbody>${names.map((s, i) => `<tr><th scope="row">${esc(s)}</th>${cell(last[i])}${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${names.length} người</th>${cell(sum(last))}${cell(sum(total))}</tr></tfoot></table>
  <button class="plain" data-a="edit" data-v="${k - 1}" style="padding-left:0;margin-top:8px">Sửa ván ${k}</button>
  <div class="bar"><div class="acts"><button class="second" data-a="finish">Kết thúc</button><button class="main" data-a="next">Ván tiếp</button></div></div>`;
}

// Kết thúc: tổng của tất cả các ván
function viewFinal() {
  const { names, hands, rate } = game, n = names.length, total = R.totals(hands, n, rate);
  const order = names.map((_, i) => i).sort((a, b) => total[b] - total[a]);
  return `<h1>Tổng kết ${hands.length} ván</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <table class="big"><thead><tr><th scope="col">Người chơi</th><th scope="col">Tổng điểm</th></tr></thead>
  <tbody>${order.map(i => `<tr><th scope="row">${esc(names[i])}</th>${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${n} người</th>${cell(sum(total))}</tr></tfoot></table>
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
    if (!draft) { draft = { winner: v, hoa: 0, he: 1 }; scrollTo(0, 0); }
    else if (draft.winner === v) { if (draft.loser === undefined) act.cancel(); }
    else { draft.loser = v; draft.cung = cungOf(draft).filter(i => i !== v); }
  },
  self() { draft.loser = null; },
  // Khi sửa ván cũ, "Chọn lại" và "Hủy" đều bỏ thay đổi, ván cũ giữ nguyên
  cancel() { draft = null; editing = null; },
  cung(v) { const c = cungOf(draft); draft.cung = c.includes(+v) ? c.filter(i => i !== +v) : [...c, +v]; },
  inc() { draft.hoa++; },
  dec() { if (draft.hoa) draft.hoa--; },
  hoa(v) { draft.hoa = +v; },
  times(v) { draft.he = draft.he === +v ? 1 : +v; },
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
    const text = [`Mạt chược, ${game.hands.length} ván (đơn vị: nghìn đồng)`, ...game.names.map((s, i) => `${s}: ${sign(t[i])}`)].join('\n');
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
  for (const g of [game, ...old]) if (g) g.hands = g.hands.map(R.upgrade);
  if (!game || editing !== null) { draft = null; editing = null; }
  render();
});
render();
