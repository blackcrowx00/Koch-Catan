// Original watercolor-style paintings: soft layered washes with wobbly edges.
export const defs = `<svg width="0" height="0" style="position:absolute"><filter id="lv-wc" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter><linearGradient id="lv-light" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2b1d10" stop-opacity=".32"/></linearGradient><filter id="lv-grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2"/><feColorMatrix values="0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .15 0 0 0 .5 0"/></filter><filter id="lv-real"><feDropShadow dx=".8" dy="1.2" stdDeviation=".8" flood-opacity=".5"/></filter><filter id="lv-poster" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="1.7"/><feComponentTransfer><feFuncR type="discrete" tableValues=".13 .55 .86 .97"/><feFuncG type="discrete" tableValues=".16 .42 .66 .93"/><feFuncB type="discrete" tableValues=".24 .36 .55 .82"/></feComponentTransfer></filter></svg>`;
const f = (d, c, o = .75) => `<path d="${d}" fill="${c}" fill-opacity="${o}" stroke="${c}" stroke-opacity=".5" stroke-width=".6"/>`;
const l = (d, c = '#4a3b30', w = 1.2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity=".8"/>`;
const r = (x, y, w, h, c, o) => f(`M${x} ${y}h${w}v${h}h-${w}z`, c, o);
const dot = (x, y, s, c, o = .8) => f(`M${x - s} ${y}a${s} ${s} 0 1 0 ${2 * s} 0a${s} ${s} 0 1 0 -${2 * s} 0`, c, o);
const sky = (c = '#9cc7de') => r(0, 0, 60, 30, c, .55) + r(0, 0, 60, 13, c, .35);
const land = (c = '#9aae6a', y = 32) => f(`M0 ${y}q16-6 32 0t28-2v${50 - y}H0z`, c);
const lake = (y = 29, c = '#3f86a8') => r(0, y, 60, 48 - y, c, .65) + l(`M8 ${y + 6}h14M30 ${y + 11}h18M12 ${y + 15}h9`, '#fff');
const pine = (x, y, s = 1) => f(`M${x} ${y - 14 * s}l${5 * s} ${14 * s}h-${10 * s}z`, '#2f5d43', .85);
const pines = () => pine(6, 40) + pine(13, 42, .8) + pine(53, 41, 1.1);
const ridge = (d, c = '#6f7f99') => f(d, c, .7);
const snow = d => f(d, '#ffffff', .9);
const massive = () => ridge('M0 32L12 15l8 6 9-9 9 8 7-5 15 17z') + snow('M25 16l4-4 5 5-5-1zM9 19l3-4 4 3z');
const elbert = () => ridge('M2 33Q22 4 31 8t27 25z', '#7a6f91') + snow('M22 14q7-9 14-1l-5-1-3 4-2-3z');
const house = (x, y, w, h, wall, roof) => r(x, y, w, h, wall, .85) + f(`M${x - 3} ${y}L${x + w / 2} ${y - 9}L${x + w + 3} ${y}z`, roof, .9) + r(x + w / 2 - 3, y + h - 8, 6, 8, '#4a3b30') + r(x + 3, y + 3, 4, 4, '#f6d77a') + r(x + w - 7, y + 3, 4, 4, '#f6d77a');
const block = (x, y, w, h, wall, trim = '#e8d3a2') => { let s = r(x, y, w, h, wall, .9) + r(x - 1, y - 3, w + 2, 3, trim); for (let j = y + 3; j < y + h - 9; j += 8) for (let i = x + 3; i < x + w - 4; i += 8) s += r(i, j, 4, 5, '#35506b'); return s + r(x + w / 2 - 3, y + h - 7, 6, 7, '#4a3b30'); };
const street = front => sky() + massive() + land('#c2a878', 36) + front;
const shop = (wall, awn, sign) => street(block(14, 16, 32, 26, wall) + f('M12 33l4-6h28l4 6z', awn, .95) + sign);
const room = (c, x) => r(0, 0, 60, 48, c, .6) + r(0, 34, 60, 14, '#8a5a3b', .7) + x;
const S = {
  Start: () => sky('#f4c98b') + dot(30, 20, 8, '#f0a32f') + massive() + land() + l('M30 47q-8-8 2-14', '#fff8e7', 4),
  'Dollar Store': () => shop('#d8b25a', '#3f7d4e', dot(30, 21, 4, '#3f7d4e') + l('M30 17v8m2-6q-5-1-2 2t-2 2', '#fff')),
  'Ace Hardware': () => shop('#e6ded0', '#b23b32', l('M25 23l9-7M31 14l6 5', '#4a3b30', 2.5)),
  "Earl's": () => shop('#8fa07a', '#5b4a72', dot(30, 21, 3, '#f6d77a')),
  Cemetery: () => sky('#b9b6cf') + massive() + land('#8d9a70') + f('M14 42v-10q5-8 10 0v10zM34 39v-7q4-7 8 0v7z', '#b8b4aa', .95) + pine(52, 39),
  'Parking Lot': () => sky() + massive() + r(0, 32, 60, 16, '#8b8b8f') + l('M10 36v10M30 36v10M50 36v10', '#fff') + f('M14 41v-5l4-1 3-5h10l5 6 4 1v4z', '#b5483c', .95) + dot(19, 42, 3, '#333') + dot(35, 42, 3, '#333'),
  'Twin Lakes': () => sky() + elbert() + land('#8da465', 29) + f('M3 39q12-9 25 0q-13 8-25 0zM30 41q14-10 28 0q-14 8-28 0z', '#3f86a8', .9) + pine(29, 38, .7),
  'Grateful Paws': () => room('#e9c9a0', dot(30, 30, 9, '#7b5236') + dot(17, 22, 4, '#7b5236') + dot(25, 14, 4, '#7b5236') + dot(36, 14, 4, '#7b5236') + dot(44, 22, 4, '#7b5236')),
  'Strike it Rich': () => room('#f3d58a', f('M12 40l7-12 12-5 13 9 5 8z', '#e3a21f', .95) + l('M14 11q17-4 27 15M35 8L17 39', '#5b4a3c', 2)),
  'National Fish Hatchery': () => sky() + massive() + land() + r(6, 35, 48, 9, '#4f93ae', .85) + f('M18 39q9-8 18 0q-9 8-18 0zM35 39l8-5v10z', '#d9785a', .95),
  'County Jail': () => street(block(13, 18, 34, 24, '#a9a39a') + l('M19 22v10M25 22v10M31 22v10M37 22v10', '#333', 1.5)),
  'Elks Club': () => street(block(14, 18, 32, 24, '#a65a3e') + l('M30 16q-9 0-11-10m11 10q9 0 11-10M22 11l-6 0M38 11l6 0', '#6b4a32', 2)),
  'Dog Park': () => sky() + massive() + land('#8fb35f', 30) + f('M20 32h15l4-7 6 2-2 6-5 1v8h-3v-5H25v5h-3v-7z', '#8a5a3b', .95) + pine(8, 37) + l('M2 44h56M8 40v8M50 40v8', '#fff8e7'),
  'Koda Lake': () => sky('#f2b9a0') + massive() + lake(30, '#4d7f9e') + f('M17 39h26q-4 6-13 6t-13-6z', '#b5483c', .95) + pines(),
  "Quincy's": () => room('#8a3f38', dot(30, 33, 14, '#fff3dc') + f('M20 32q4-10 16-6t4 10-20-4z', '#7d3b2b', .95) + l('M10 24v20M50 24v20', '#eee', 2)),
  'HOA Fee': () => sky() + land() + house(8, 27, 18, 14, '#d9c3a0', '#8f3f34') + house(36, 29, 16, 12, '#a9c0c4', '#4a5a78') + dot(30, 38, 6, '#d9a62e') + l('M30 34v8', '#fff'),
  'City on a Hill': () => sky('#f4cfa0') + land('#8fa56b', 30) + f('M14 24h24v11q-2 9-12 9t-12-9z', '#fff8e7', .95) + l('M38 27q10 1 0 9', '#a65a3e', 2) + l('M21 20q-4-5 0-10m9 10q-4-5 0-10', '#fff', 2),
  '10th Mountain Cache': () => sky('#c6d6e2') + massive() + snow('M0 33q20-7 34 0t26-1v16H0z') + r(20, 30, 22, 14, '#6f7a4c', .95) + l('M20 30l22 14M42 30L20 44M8 45L17 14M13 46L22 15', '#5b4a3c', 1.5),
  'High Mountain Pies': () => room('#e9c9a0', dot(30, 28, 17, '#c98a3d') + dot(30, 28, 13, '#f1c65b') + dot(23, 23, 3, '#a93e32') + dot(37, 24, 3, '#a93e32') + dot(31, 35, 3, '#a93e32')),
  'Manhattan Bar': () => room('#4a3552', f('M17 13h26L30 27z', '#d9785a', .95) + l('M30 27v14M22 42h16M36 17l8-9', '#eee', 2)),
  'The Dump': () => sky('#c9c0a8') + massive() + land('#a3906c') + f('M7 44l12-14 9 6 8-10 17 18z', '#77706a', .9) + r(20, 35, 7, 7, '#b5483c') + dot(40, 39, 4, '#3f7d8e') + l('M14 14q4-3 7 0q3-3 7 0'),
  'Tabor Opera House': () => sky() + land('#c2a878', 40) + block(8, 12, 44, 32, '#a4432f'),
  'National Mining Museum': () => sky() + massive() + land('#9aae6a', 36) + block(6, 22, 48, 22, '#9c4a34') + f('M22 19l8-9 8 9z', '#e8d3a2', .95),
  'Rock Shop': () => room('#cdb99a', f('M10 40l6-18 9 5 3 13zM26 40l3-27 9 7 2 20z', '#8e6fb0', .85) + f('M40 40l4-15 9 6-2 9z', '#3f9a9a', .85)),
  'Leadville Railroad': () => sky() + massive() + land('#8da465') + r(14, 27, 22, 12, '#2f5d43', .95) + r(36, 21, 13, 18, '#a93e32', .95) + r(18, 20, 6, 8, '#333') + dot(21, 14, 4, '#eee') + dot(27, 9, 5, '#eee') + dot(20, 40, 4, '#333') + dot(32, 40, 4, '#333') + dot(44, 40, 4, '#333') + l('M0 45h60'),
  'Arkansas River': () => sky() + massive() + land('#9aae6a', 28) + f('M28 29q14 6-4 10T12 48h30q-8-6 8-10t-14-9z', '#3f86a8', .9) + l('M24 44h10', '#fff') + pines(),
  'Mt. Massive Golf Course': () => sky() + massive() + land('#7fae55', 30) + f('M20 41q12-7 26 0q-13 6-26 0z', '#a8d070') + l('M33 41V19') + f('M33 19l11 4-11 4z', '#c0392b', .95) + pine(8, 40),
  "Hank's Hunting Grounds": () => sky('#f2c39a') + elbert() + land('#b09a5c', 34) + f('M22 33h13l2 6h-2l-2-3h-8l-2 6h-2z', '#7b5236', .95) + l('M35 33l4-7m0 0l-4-8m4 8l8-6m-4 3v-7', '#6b4a32', 2) + pines(),
  'The Valley': () => sky() + massive() + f('M0 18q18 22 34 22V48H0z', '#4f7a50') + f('M60 16q-14 24-40 26v6h40z', '#7d9a55') + l('M31 47q-6-6 3-10', '#3f86a8', 3),
  'Mt. Princeton Hot Springs': () => sky() + elbert() + land('#a89a78', 30) + f('M8 40q22-11 44 0q-22 10-44 0z', '#5fb8c4', .9) + l('M20 33q-5-5 0-11m10 10q-5-5 0-12m10 13q-5-5 0-11', '#fff', 2),
  'Caught Speeding': () => sky('#b9c4dd') + land('#77777c', 36) + f('M13 41v-9l7-2 4-7h13l6 8 6 2v8z', '#2f3b55', .95) + r(26, 18, 5, 5, '#d33') + r(31, 18, 5, 5, '#36c') + dot(20, 42, 4, '#222') + dot(42, 42, 4, '#222'),
  'Mineral Belt Trail': () => sky() + massive() + land('#8fa56b', 30) + l('M40 30q-22 6-6 10t-12 8', '#d9c39a', 5) + l('M9 39a5 5 0 1 0 .1 0M23 39a5 5 0 1 0 .1 0M9 39l5-7h6l3 7h-9l-3-9') + pine(52, 40),
  'Mt. Elbert': () => sky('#a9d0e8') + elbert() + land('#7d9a55', 34) + pines(),
  'Mt. Massive': () => sky('#f0c0a8') + massive() + lake(32),
  'Leadville Taxes': () => room('#cfd9c0', r(16, 9, 28, 32, '#fff8e7', .95) + l('M21 17h18M21 23h18M21 29h10') + dot(38, 33, 7, '#d9a62e')),
  'Turquoise Lake': () => sky() + massive() + lake(31, '#1fa9a0') + pines() + f('M30 37V22l9 15z', '#fff', .95),
  'Ski Cooper': () => sky() + massive() + snow('M0 30L22 14l38 28v6H0z') + l('M30 22q-14 8 4 12t-10 12', '#9cc7de', 2) + pine(8, 40) + pine(48, 36) + dot(31, 24, 2.5, '#c0392b'),
  Melanzana: () => room('#bfe0dc', f('M22 11q8-7 16 0l12 12-6 6-4-4v18H20V25l-4 4-6-6z', '#2f8f9d', .95) + l('M23 12q7 11 14 0M24 34h12')),
  'Giddy Betsy': () => sky('#f2b9a0') + massive() + land('#8da465') + house(18, 28, 22, 15, '#b5764c', '#6b3f4a') + pines(),
  'The Cabin': () => sky('#2f4a75') + dot(48, 9, 4, '#fff3c4') + massive() + snow('M0 34q20-6 34 0t26-1v15H0z') + house(16, 27, 28, 16, '#8a5a3b', '#2f5d43') + pine(7, 42) + pine(54, 40),
  Title: () => sky('#f4c98b') + dot(44, 12, 6, '#f0a32f') + elbert() + lake(33) + pines()
};
// Main Street storefront with the business's signature item on its hanging sign (centre 30,17).
const main = (wall, awn, item) => sky('#bcd6d8') + massive() + land('#b89a70', 40) + r(1, 24, 12, 18, '#a9764c', .7) + r(47, 22, 12, 20, '#7d8f78', .7)
  + f('M11 42V12h6V6h26v6h6v30z', wall, .92) + dot(30, 17, 10, '#fff8e7', .97) + item + f('M11 33l3-5h32l3 5z', awn, .95)
  + r(15, 34, 9, 7, '#f6d77a') + r(36, 34, 9, 7, '#f6d77a') + r(26, 33, 8, 9, '#4a3b30') + r(3, 42, 54, 3, '#7a5537', .9);
Object.assign(S, {
  'Dollar Store': () => main('#d8b25a', '#3f7d4e', dot(30, 17, 6, '#3f7d4e') + l('M33 14q-7-2-3 3t-3 4M30 12v10', '#fff')),
  'Ace Hardware': () => main('#e6ded0', '#b23b32', l('M26 23l8-10', '#7a5537', 3) + f('M28 10l5-2 7 7-3 3z', '#5d6b73', .95)),
  "Earl's": () => main('#8fa07a', '#5b4a72', f('M30 9l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z', '#d9a62e', .95)),
  'Grateful Paws': () => main('#d9a06b', '#4a6a8a', dot(30, 20, 4, '#7b5236') + dot(24, 15, 2, '#7b5236') + dot(28, 11, 2, '#7b5236') + dot(33, 11, 2, '#7b5236') + dot(37, 15, 2, '#7b5236')),
  "Quincy's": () => main('#8a3f38', '#2f3f34', f('M23 18q2-10 12-6t2 9-14-3z', '#8d4330', .95) + dot(33, 16, 2, '#f3e9d2')),
  'City on a Hill': () => main('#7f9a8a', '#a65a3e', f('M24 15h11v5q-1 5-5.5 5T24 20z', '#a65a3e', .95) + l('M35 17q5 0 0 5M27 13q-2-2 0-4M32 13q-2-2 0-4')),
  'High Mountain Pies': () => main('#c9794a', '#3f6b4a', f('M21 12q9-6 18 0l-9 14z', '#f1c65b', .97) + dot(27, 14, 2, '#a93e32') + dot(33, 15, 2, '#a93e32') + dot(30, 20, 1.8, '#a93e32')),
  'Manhattan Bar': () => main('#4f3f62', '#8a3f38', f('M23 11h14l-7 8z', '#d9785a', .97) + l('M30 19v6M26 25h8M33 14l4-6')),
  'Elks Club': () => main('#a65a3e', '#2f4a5f', f('M27 18h6l-1 7h-4z', '#8a5a3b', .95) + l('M28 18q-7-1-7-9m2 5l-4-1M32 18q7-1 7-9m-2 5l4-1', '#6b4a32', 1.6)),
  Melanzana: () => main('#cfe3df', '#2f6f78', f('M26 11q4-4 8 0l6 6-3 3-2-2v7H25v-7l-2 2-3-3z', '#2f8f9d', .97)),
  'Rock Shop': () => main('#b9a283', '#6b4a32', f('M23 24l3-9 4 4v5zM29 24l2-15 5 5v10z', '#8e6fb0', .95))
});
Object.assign(S, {
  Melanzana: () => main('#cfe3df', '#2f6f78', f('M31 13q8 3 6 9t-9 5q-7-1-4-6 2-2 4-5t3-3z', '#5b2a6e', .98) + f('M28 14l3-4 2 2 5 1-3 2v3l-3-3-3 2z', '#4f7a3a', .98) + l('M32 11l2-3', '#4f7a3a', 1.6)),
  "Earl's": () => main('#8fa07a', '#5b4a72', [0, -40, 40, -80, 80].map(t => `<g transform="rotate(${t} 30 22)">${f(`M30 22q-3-${t ? 4 : 6} 0-${Math.abs(t) > 40 ? 8 : 13}q3 ${Math.abs(t) > 40 ? 4 : 7} 0 ${Math.abs(t) > 40 ? 8 : 13}z`, '#2f7d32', .98)}</g>`).join('') + l('M30 22v4', '#2f7d32'))
});
Object.assign(S, {
  'Rock Shop': () => main('#b9a283', '#6b4a32', f('M22 17h16l-3 8H25z', '#6f6258', .98) + f('M24 17l3-6 3 6zM29 17l4-9 4 9z', '#8e5fd0', .98) + f('M34 17l2-4 3 4z', '#2fb3b0', .98) + dot(27, 26, 2, '#2b2119') + dot(33, 26, 2, '#2b2119')),
  'Manhattan Bar': () => main('#7a3b32', '#2b2b33', '')
});
// Lettering sits outside the wobble filter so it stays readable.
const SIGNS = { 'Manhattan Bar': '<g font-family="Georgia,serif" font-weight="bold" text-anchor="middle"><path d="M18 7l-3 5M42 7l3 5" stroke="#5b3f2a"/><rect x="11" y="10" width="38" height="19" rx="5" fill="#f3e2bd" stroke="#7a5537" stroke-width="1.6"/><g fill="#8a3f38"><text x="30" y="17" font-size="5">MANHATTAN</text><text x="25" y="25" font-size="7">BAR</text></g><path d="M36 20h8l-4 4zM40 24v3M37 27h6" fill="#d9785a" stroke="#6b4a32" stroke-width=".7"/></g>' };
S["Hank's Hunting Grounds"] = () => sky('#bfe0ee') + massive() + land('#9aae6a', 33) + pines()
  + f('M9 33q0-5 7-5h16q3-6 8-5l6 4-6 3q-2 7-9 6H16q-7 1-7-3z', '#9a4f24', .98) + f('M36 24q-4 2-3 10 5 0 5-9z', '#5e2c14', .98) + dot(41, 26, .8, '#111') + dot(46, 27, 1.2, '#111')
  + l('M13 34l-5 6M18 35l-1 6M28 35l3 6M33 34l6 5M10 31q-6-1-5-8', '#7a3b1a', 2.4)
  + f('M49 40q0-5 5-5t4 4l-3 3z', '#c98a4b', .98) + f('M50 39q-7-1-4-10 6 3 7 7z', '#8a5a2b', .98) + l('M52 36l5 3', '#3b2416') + dot(56, 37, .6, '#111') + l('M3 34h4M2 38h5', '#fff');
const woods = pine(3, 48, 1.3) + pine(9, 49, .7) + pine(57, 48, 1.25) + pine(51, 49, .65);
export const STYLES = ['Watercolor', 'Lifelike', 'Poster'];
export function art(name, style = 'Watercolor') {
  let scene = (S[name] || S.Title)() + woods, filter = 'wc';
  if (style === 'Lifelike') { scene = scene.replace(/fill-opacity="[^"]*"/g, 'fill-opacity="1"'); filter = 'real'; }
  if (style === 'Poster') filter = 'poster';
  const wash = style === 'Poster' ? '' : `<rect width="60" height="48" fill="url(#lv-light)"/><rect width="60" height="48" filter="url(#lv-grain)" opacity="${style === 'Lifelike' ? '.2' : '.35'}"/>`;
  return `<svg viewBox="0 0 60 48" aria-hidden="true"><rect width="60" height="48" fill="#fbf3df"/><g filter="url(#lv-${filter})">${scene}</g>${wash}${SIGNS[name] || ''}</svg>`;
}
// Full-tile pictures for the two card decks.
const ski = turn => `<g transform="rotate(${turn} 50 76)"><path d="M45 134V22q5-18 10 0v112z" fill="${turn > 0 ? '#c0392b' : '#e9b949'}" stroke="#1d1a17" stroke-width="2"/><path d="M45 72h10v18H45z" fill="#222"/></g>`;
export const cardArt = deck => `<svg class="full" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${deck === 'Strike it Rich'
  ? '<path d="M44 40l12-2 12 96-12 2z" fill="#8a5a3b" stroke="#1d1a17" stroke-width="2"/><path d="M3 66Q18 24 48 26t49 34Q68 42 50 44T3 66z" fill="#aab4bb" stroke="#1d1a17" stroke-width="3"/><path d="M12 122l9-12 8 4-4 11zM74 112l10-6 9 11-12 8z" fill="#f4c13d" stroke="#1d1a17"/>'
  : ski(28) + ski(-28)}</svg>`;
