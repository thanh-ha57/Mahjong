const R = Rules, K_MAY = 'mc2-may', K_NHAP = 'mc2-nhap', $ = document.getElementById('app'), toastEl = document.getElementById('toast');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Tiền lưu bằng đồng, hiện và nhập bằng nghìn đồng
const num = n => (Math.abs(n) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
const toDong = s => Math.round(parseFloat(String(s).trim().replace(',', '.')) * 1000);
const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(n);
const tone = n => n > 0 ? 'win' : n < 0 ? 'lose' : '';

// Riêng của từng máy: đang mở cuộc nào, ở màn hình nào, đang nhập dở gì
let page = 'game', cur = null, stage = 'play', game = null;
let draft = null, editing = null; // editing: mã ván đang sửa, null là ván mới
let asking = null, toastTimer, lastHtml;
let setup = { n: 4, names: ['', '', '', ''], toi: '6', hoa: '3', them: '3', error: '' };

const load = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Store đã báo khi không lưu được */ } };
const when = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
function toast(msg, undo, ms = undo ? 7000 : 2500) {
  clearTimeout(toastTimer);
  toastEl.innerHTML = `<span>${esc(msg)}</span>`;
  if (undo) {
    const b = document.createElement('button');
    b.className = 'plain'; b.textContent = 'Hoàn tác';
    b.onclick = () => { toastEl.className = ''; undo(); render(); };
    toastEl.append(b);
  }
  toastEl.className = 'on';
  toastTimer = setTimeout(() => { toastEl.className = ''; }, ms);
}

const describe = h => `${h.hoa} hoa${h.he > 1 ? `, nhân ${h.he}` : ''}`;

function viewSetup() {
  const back = Store.group || Store.list().length;
  return `${back ? nav() : ''}<div class="setup"><h1>${back ? 'Cuộc chơi mới' : 'Tính tiền Mạt chược'}</h1>
  <div class="count" role="group" aria-label="Số người chơi">${[3, 4].map(n => `<button class="pick" data-a="count" data-v="${n}" aria-pressed="${setup.n === n}">${n} người</button>`).join('')}</div>
  ${setup.names.slice(0, setup.n).map((v, i) => `<label>Người chơi ${i + 1}<input data-name="${i}" maxlength="16" autocomplete="off" value="${esc(v)}"></label>`).join('')}
  <h2>Mức tiền (nghìn đồng)</h2>
  ${[['toi', 'Tiền tới', 'Mỗi nhà trả người tới'], ['hoa', 'Mỗi hoa', 'Mỗi nhà trả thêm cho từng hoa'], ['them', 'Đánh ra hoặc tự bốc', 'Người đánh ra trả thêm. Tự bốc thì mỗi nhà trả thêm']].map(([k, label, hint]) => `<label class="row rate"><span>${label}<small>${hint}</small></span><input data-rate="${k}" inputmode="decimal" value="${esc(setup[k])}"></label>`).join('')}
  ${setup.error ? `<p class="error" role="alert">${esc(setup.error)}</p>` : ''}
  <button class="main" data-a="start">Bắt đầu chơi</button></div>${back ? '' : viewGroup() + viewTheme()}`;
}

function syncText() {
  const n = Store.waiting();
  return {
    rieng: 'Chỉ lưu trên máy này',
    noi: 'Đang nối với nhóm…',
    xong: n ? 'Đang lưu lên nhóm…' : 'Đã lưu chung với nhóm',
    mat: n ? `Mất mạng, còn ${n} thay đổi chờ gửi` : 'Mất mạng, đang hiện điểm đã lưu',
    khoa: 'Kho chung chưa mở, điểm tạm giữ trên máy này',
  }[Store.status];
}
const nav = () => `<div class="nav"><button class="plain" data-a="home">Các cuộc chơi</button><span class="note">${syncText()}</span></div>`;

function viewGroup() {
  if (!Store.group) return `<h2>Dùng chung với nhóm</h2>
  <p class="note">Điểm đang chỉ lưu trên máy này. Tạo nhóm để mọi người cùng xem và nhập trên một bảng điểm. Chỉ một người tạo, rồi gửi link cho cả nhóm.</p>
  <button class="second wide" data-a="group">Tạo nhóm dùng chung</button>`;
  const n = Store.unsent();
  return `<h2>Nhóm dùng chung</h2>
  <p class="note">Ai có link đều xem, nhập, sửa và xóa được. Chỉ gửi cho người trong nhóm.</p>
  <button class="second wide" data-a="share">Gửi link nhóm</button>
  ${n ? `<p class="note hint">Máy này có ${n} cuộc chơi riêng chưa đưa lên nhóm.</p><button class="plain" data-a="sendown" style="padding-left:0">Đưa lên nhóm</button>` : ''}`;
}

function viewTheme() {
  const own = !Theme.COLORS[Theme.color];
  return `<h2>Giao diện máy này</h2>
  <div class="picks modes">${[['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']].map(([k, s]) => `<button class="pick" data-a="mode" data-v="${k}" aria-pressed="${Theme.mode === k}">${s}</button>`).join('')}</div>
  <div class="colors">${Object.entries(Theme.COLORS).map(([k, [s, c]]) => `<button class="color" data-a="color" data-v="${k}" aria-pressed="${Theme.color === k}"><i style="background:${c}"></i>${s}</button>`).join('')}
  <label class="color" data-on="${own}"><input type="color" value="${own ? Theme.hex() : '#1f4f8a'}"${own ? '' : ' class="mix"'}>Tự chọn</label></div>`;
}

function viewHome() {
  const games = Store.list();
  const items = games.map(g => {
    const t = R.totals(g.hands, g.names.length, g.rate), id = esc(g.id);
    return `<li><div class="hand-top"><span>${g.hands.length} ván</span><span>${when(g.savedAt)}</span></div>
    <p class="note">${g.names.map((s, j) => `${esc(s)} ${sign(t[j])}`).join(', ')}</p>
    <button class="plain" data-a="open" data-v="${id}">Mở</button><button class="plain" data-a="drop" data-v="${id}">${asking === g.id ? `Chạm lần nữa để xóa${Store.group ? ' cho cả nhóm' : ''}` : 'Xóa'}</button></li>`;
  }).join('');
  return `<h1>Các cuộc chơi</h1><p class="note">Đơn vị: nghìn đồng. ${syncText()}</p>${saveWarning()}
  ${Store.status === 'khoa' ? '<p class="error" role="alert">Kho chung từ chối kết nối. Kiểm tra phần Rules trong Firebase rồi tải lại trang.</p>' : ''}
  <button class="main wide" data-a="setup">Cuộc chơi mới</button>
  ${items ? `<ul class="list">${items}</ul>` : `<p class="note hint">${Store.status === 'noi' ? 'Đang lấy điểm của nhóm…' : 'Nhóm chưa có cuộc chơi nào.'}</p>`}
  ${viewGroup()}${viewTheme()}`;
}

const saveWarning = () => Store.failed ? '<p class="error" role="alert">Trình duyệt này không lưu được điểm. Đừng đóng trang; hãy chép kết quả trước.</p>' : '';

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
  const title = editing !== null ? `Sửa ván ${at(editing) + 1}` : `Ván ${hands.length + 1}`;
  const other = hands.length
    ? '<button class="plain" data-a="finish" style="padding-left:0">Kết thúc, xem tổng</button>'
    : '<button class="plain" data-a="change" style="padding-left:0">Đổi người chơi</button>';
  return `${draft ? '' : nav()}<h1>${title}</h1><p class="note">Đơn vị: nghìn đồng${hands.length || draft ? '' : `. ${rate.toi === undefined ? '' : `Tiền tới ${num(rate.toi)}, `}mỗi hoa ${num(rate.hoa)}`}</p>${saveWarning()}
  <div class="felt ${n === 3 ? 'three' : ''}">${names.map(seat).join('')}<div class="mid">${mid}</div></div>
  ${ready ? viewForm(res) : draft ? '' : `<div class="end">${other}</div>`}`;
}

const at = key => game.hands.findIndex(h => h.key === key);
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
  return `${nav()}<h1>Kết quả ván ${k}</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <p class="told">${esc(names[h.winner])} tới, ${h.loser === null ? 'tự bốc' : `${esc(names[h.loser])} đánh ra`}<span class="note">${describe(h)}</span>${cungOf(h).length ? `<span class="note">${cungOf(h).map(i => esc(names[i])).join(' và ')} tới cùng, không ăn không mất</span>` : ''}</p>
  <table><thead><tr><th scope="col">Người chơi</th><th scope="col">Ván ${k}</th><th scope="col">Cộng dồn</th></tr></thead>
  <tbody>${names.map((s, i) => `<tr><th scope="row">${esc(s)}</th>${cell(last[i])}${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${names.length} người</th>${cell(sum(last))}${cell(sum(total))}</tr></tfoot></table>
  <button class="plain" data-a="edit" data-v="${esc(h.key)}" style="padding-left:0;margin-top:8px">Sửa ván ${k}</button>
  <div class="bar"><div class="acts"><button class="second" data-a="finish">Kết thúc</button><button class="main" data-a="next">Ván tiếp</button></div></div>`;
}

// Kết thúc: tổng của tất cả các ván
function viewFinal() {
  const { names, hands, rate } = game, n = names.length, total = R.totals(hands, n, rate);
  const order = names.map((_, i) => i).sort((a, b) => total[b] - total[a]);
  return `${nav()}<h1>Tổng kết ${hands.length} ván</h1><p class="note">Đơn vị: nghìn đồng</p>${saveWarning()}
  <table class="big"><thead><tr><th scope="col">Người chơi</th><th scope="col">Tổng điểm</th></tr></thead>
  <tbody>${order.map(i => `<tr><th scope="row">${esc(names[i])}</th>${cell(total[i])}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng ${n} người</th>${cell(sum(total))}</tr></tfoot></table>
  <button class="plain" data-a="copy" style="padding-left:0">Chép kết quả</button>
  <h2>Điểm từng ván</h2><p class="note">Chạm vào số ván để sửa hoặc xóa.</p>
  <table class="grid"><thead><tr><th scope="col">Ván</th>${names.map(s => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead>
  <tbody>${hands.map((h, i) => `<tr><th scope="row"><button class="plain" data-a="edit" data-v="${esc(h.key)}" aria-label="Sửa ván ${i + 1}">${i + 1}</button></th>${R.score(h, n, rate).delta.map(cell).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Tổng</th>${total.map(cell).join('')}</tr></tfoot></table>
  <div class="bar"><div class="acts"><button class="second" data-a="next">Chơi tiếp ván ${hands.length + 1}</button><button class="main" data-a="setup">Cuộc chơi mới</button></div></div>`;
}

function render() {
  game = cur && Store.get(cur);
  if (!game || (editing !== null && at(editing) < 0)) { draft = null; editing = null; }
  store(K_MAY, { cur, stage });
  store(K_NHAP, draft ? { cur, draft, editing } : null); // khóa máy giữa chừng vẫn nhập tiếp được
  const some = Store.group || Store.list().length;
  const view = page === 'setup' || !some ? viewSetup : page === 'home' || !game ? viewHome
    : draft || !game.hands.length ? viewTable : { result: viewResult, final: viewFinal }[stage] || viewTable;
  const html = view();
  if (html === lastHtml) return;
  lastHtml = $.innerHTML = html;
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
    setup.error = ''; cur = Store.create({ names, rate }); stage = 'play'; page = 'game'; scrollTo(0, 0);
    navigator.storage?.persist?.(); // xin trình duyệt đừng tự dọn điểm
  },
  seat(v) {
    v = +v;
    if (!draft) { draft = { winner: v, hoa: 0, he: 1, base: game.hands.length }; scrollTo(0, 0); }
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
    const { base, key: _, ...hand } = draft, n = game.hands.length, isNew = editing === null;
    if (isNew && n !== base) { // người khác vừa lưu ván trong lúc máy này đang nhập
      draft.base = n;
      toast(`Có người vừa lưu ván trong lúc bạn nhập. Nếu đây là ván khác, bấm Tính ván lần nữa.`, null, 7000);
      return;
    }
    const k = isNew ? n : at(editing);
    Store.saveHand(cur, isNew ? Store.newKey(n && game.hands[n - 1].key) : editing, hand);
    if (isNew) stage = 'result';
    draft = null; editing = null; scrollTo(0, 0);
    if (!isNew && !Store.failed) toast(`Đã lưu ván ${k + 1}`);
  },
  edit(key) { editing = key; draft = { ...game.hands[at(key)] }; scrollTo(0, 0); },
  del() {
    const id = cur, key = editing, k = at(key), hand = game.hands[k];
    Store.saveHand(id, key, null);
    draft = null; editing = null; scrollTo(0, 0);
    toast(`Đã xóa ván ${k + 1}`, () => Store.saveHand(id, key, hand));
  },
  next() { stage = 'play'; scrollTo(0, 0); },
  finish() { stage = 'final'; scrollTo(0, 0); },
  async copy() {
    const t = R.totals(game.hands, game.names.length, game.rate);
    const text = [`Mạt chược, ${game.hands.length} ván (đơn vị: nghìn đồng)`, ...game.names.map((s, i) => `${s}: ${sign(t[i])}`)].join('\n');
    toast(await copyText(text) ? 'Đã chép kết quả' : 'Trình duyệt không cho chép. Hãy chụp màn hình.');
  },
  setup() {
    const g = game || Store.list()[0];
    if (g) setup = { n: g.names.length, names: [...g.names, '', ''].slice(0, 4), toi: num(g.rate.toi ?? 6000), hoa: num(g.rate.hoa), them: num(g.rate.them), error: '' };
    page = 'setup'; scrollTo(0, 0);
  },
  change() { const id = cur; act.setup(); cur = null; Store.remove(id); },
  home() { page = 'home'; asking = null; scrollTo(0, 0); },
  open(id) { cur = id; stage = 'final'; page = 'game'; draft = null; editing = null; scrollTo(0, 0); },
  drop(id) {
    if (asking !== id) { asking = id; return; }
    asking = null;
    toast('Đã xóa cuộc chơi', Store.remove(id));
  },
  mode(mode) { Theme.set({ mode }); },
  color(color) { Theme.set({ color }); },
  group() { Store.createGroup(); page = 'home'; scrollTo(0, 0); },
  sendown() { Store.sendOwn(); },
  async share() {
    const url = Store.link();
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ title: 'Tính tiền Mạt chược', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    toast(await copyText(url) ? 'Đã chép link nhóm. Dán vào nhóm chat để gửi.' : `Hãy chép link này: ${url}`, null, 7000);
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
  if (e.target.type === 'color') { Theme.set({ color: e.target.value }); return; }
  const { name, rate } = e.target.dataset;
  if (name !== undefined) setup.names[name] = e.target.value;
  if (rate) setup[rate] = e.target.value;
});

$.addEventListener('change', e => { if (e.target.type === 'color') { e.target.blur(); render(); } });

// Điểm mới từ người khác. Đang gõ tên thì không vẽ lại, tránh mất chữ.
Store.onChange = () => { if (!$.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') render(); };
Store.onRefused = () => toast('Không lưu được: cuộc chơi này đã bị xóa khỏi nhóm.', null, 7000);

const migrated = Store.start(), may = load(K_MAY) || {}, nhap = load(K_NHAP);
cur = migrated ? migrated.id : may.cur || null;
stage = (migrated ? migrated.stage : may.stage) || 'play';
if (nhap && nhap.cur === cur) ({ draft, editing } = nhap);
render();
