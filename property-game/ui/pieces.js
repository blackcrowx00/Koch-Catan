const s = body => `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#2b2119" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const p = (d, f = 'none') => `<path d="${d}" fill="${f}"/>`;
const o = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const eye = (x, y) => o(x, y, 2, '#fff') + o(x + .5, y, 1, '#000');
export const pieceArt = {
  'Mine car': s(`<g transform="rotate(-12 16 18)">${p('M9 12l4-7 4 4 4-6 4 9z', '#f4c13d') + p('M5 12h23l-4 12H9z', '#8d6e57') + p('M7 16h19') + o(11, 26, 3.5, '#333') + o(22, 26, 3.5, '#333')}</g>` + p('M1 17h3M1 22h4M27 4l2-2M29 8h2')),
  Ski: s(p('M5 28L24 4q5-2 4 3L9 30z', '#d33a2c') + o(19, 9, 4, '#f3c9a0') + p('M14 8q4-8 10-2z', '#2f6f9f') + p('M19 13l-6 8 8 1-4 7M19 15l8 3M16 15l-8-2') + p('M2 20h5M3 25h4')),
  Chipmunk: s(p('M20 24q13-2 9-18-4-6-9-1 9 6-2 13z', '#b56f30') + p('M24 8q4 6-2 13') + p('M7 26q-4-12 7-13l-2-9 7 6q8 5 3 16z', '#d99a55') + eye(12, 14) + o(8, 19, 2.5, '#fbe6c4') + p('M10 26l-5 4M18 26l5 4M2 15l5 3')),
  'Coffee cup': s(p('M6 13h18v9q-2 8-9 8t-9-8z', '#e9584a') + p('M24 15q9 1-1 11') + eye(11, 19) + eye(19, 19) + p('M11 24q4 4 8 0') + p('M10 10q-4-3 0-8M17 10q4-4 0-8')),
  Book: s(p('M16 8Q9 2 2 7v20q7-4 14 1z', '#fff8e7') + p('M16 8q7-6 14-1v20q-7-4-14 1z', '#fff8e7') + p('M2 27l14 4 14-4', '#2f7d52') + eye(9, 15) + eye(23, 15) + p('M12 21q4 4 8 0')),
  'Fire pit': s(p('M16 1q3 7 8 9 5 8-1 13H9q-6-8 4-15-1 6 3 7 3-7 0-14z', '#f07a22') + p('M16 13q7 6 3 10h-6q-3-5 3-10z', '#ffd84d') + p('M4 30l24-6M28 30L4 24') + o(26, 6, 1.2, '#ffd84d') + o(5, 11, 1.2, '#f07a22')),
  'Railroad car': s(p('M5 10h23v15H5z', '#b23b32') + p('M3 10q13-6 27 0z', '#333') + p('M8 13h5v6H8zM16 13h5v6h-5z', '#bfe6f5') + p('M28 20l3 5h-3z', '#f4c13d') + o(11, 27, 3.5, '#333') + o(23, 27, 3.5, '#333') + o(4, 4, 2, '#eee') + o(10, 2, 1.5, '#eee'))
};
