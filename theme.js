// Giao diện của riêng từng máy. Mọi màu suy ra từ sắc độ của màu bàn, độ sáng cố định,
// nên chọn màu nào chữ cũng đọc được.
const Theme = (() => {
  const KEY = `${KHOA}giao-dien`, dark = matchMedia('(prefers-color-scheme:dark)');
  const COLORS = { la: ['Xanh lá', '#1f6b5c'], tim: ['Tím', '#5b4a8a'], go: ['Nâu gỗ', '#7a4f2b'], than: ['Xám than', '#50565c'] };
  let t = { mode: 'auto', color: 'la' };
  try { t = { ...t, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* dùng mặc định */ }

  const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const gam = v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
  function toLch(hex) {
    const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { c: Math.hypot(A, B), h: Math.atan2(B, A) };
  }
  function toHex(L, c, h) {
    const A = c * Math.cos(h), B = c * Math.sin(h);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(v => gam(v).toString(16).padStart(2, '0')).join('');
  }
  const hex = () => COLORS[t.color] ? COLORS[t.color][1] : /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : COLORS.la[1];
  function apply() {
    const night = t.mode === 'dark' || (t.mode === 'auto' && dark.matches), { c, h } = toLch(hex()), k = Math.min(c, 0.1);
    const x = (L, share) => toHex(L, k * share, h);
    const v = night ? {
      page: x(0.2, .2), tile: x(0.27, .25), line: x(0.38, .25), ink: x(0.94, .1), soft: x(0.76, .2), act: x(0.84, .6),
      felt: x(0.4, .9), deep: x(0.31, .8), on: x(0.48, 1), jade: x(0.58, 1.2), under: x(0.24, .6), toast: x(0.38, .3),
      blue: '#94bdf7', red: '#ff9d96', cung: '#263f63',
    } : {
      page: x(0.935, .13), tile: '#ffffff', line: x(0.85, .22), ink: x(0.28, .5), soft: x(0.49, .4), act: x(0.4, .9),
      felt: x(0.48, 1), deep: x(0.4, .9), on: x(0.4, .9), jade: x(0.63, 1.3), under: x(0.33, .7), toast: x(0.28, .5),
      blue: '#1f56a3', red: '#b9252b', cung: '#d5e2f5',
    };
    const root = document.documentElement;
    for (const n in v) root.style.setProperty('--' + n, v[n]);
    root.style.colorScheme = night ? 'dark' : 'light';
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = v.page;
  }
  function set(change) {
    t = { ...t, ...change };
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* chỉ không nhớ cho lần sau */ }
    apply();
  }
  dark.addEventListener?.('change', apply);
  apply();
  return { COLORS, set, hex, get mode() { return t.mode; }, get color() { return t.color; } };
})();
