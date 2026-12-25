// Pictures of what is built on a place. They take the place of its usual picture, so everyone can see it from the whole board.
import { RUNS } from '../config.js';

const sky = '<rect width="88" height="70" fill="#fff3c4"/><path d="M0 56h88v14H0z" fill="#3f8f4f"/>';
const tent = '<path d="M44 12 78 60H10z" fill="#f08a24" stroke="#3b2f22" stroke-width="4" stroke-linejoin="round"/><path d="M44 26 57 60H31z" fill="#3b2f22"/>';
const camper = '<rect x="8" y="20" width="66" height="34" rx="9" fill="#fff" stroke="#3b2f22" stroke-width="4"/><path d="M10 38h62v7H10z" fill="#1d7f9c"/><rect x="17" y="26" width="17" height="11" fill="#8fd3ea" stroke="#3b2f22" stroke-width="2"/><rect x="48" y="26" width="14" height="27" fill="#c9302c" stroke="#3b2f22" stroke-width="2"/><path d="M74 51h10" stroke="#3b2f22" stroke-width="4"/><circle cx="32" cy="56" r="8" fill="#3b2f22"/><circle cx="32" cy="56" r="3" fill="#fff"/>';
const cabin = '<rect x="18" y="32" width="52" height="29" fill="#a5672f" stroke="#3b2f22" stroke-width="4"/><path d="M18 42h52M18 51h52" stroke="#3b2f22" stroke-width="2"/><path d="M58 24V8h9v23z" fill="#777" stroke="#3b2f22" stroke-width="3"/><path d="M9 35 44 9l35 26z" fill="#c9302c" stroke="#3b2f22" stroke-width="4" stroke-linejoin="round"/><rect x="37" y="42" width="14" height="19" fill="#ffd95e" stroke="#3b2f22" stroke-width="3"/>';
const lodge = '<rect x="5" y="34" width="78" height="28" fill="#7a4a24" stroke="#3b2f22" stroke-width="4"/><path d="M2 36 23 16l21 20zM44 36l21-20 21 20z" fill="#1f6b38" stroke="#3b2f22" stroke-width="3" stroke-linejoin="round"/><path d="M20 36 44 6l24 30z" fill="#2f9a50" stroke="#3b2f22" stroke-width="4" stroke-linejoin="round"/><path d="M11 42h9v9h-9zM24 42h9v9h-9zM55 42h9v9h-9zM68 42h9v9h-9zM40 20h8v8h-8z" fill="#ffd95e" stroke="#3b2f22" stroke-width="2"/><rect x="38" y="43" width="12" height="19" fill="#c9302c" stroke="#3b2f22" stroke-width="3"/>';
const snow = '<rect width="88" height="70" fill="#dff1fb"/>';
const RUN = [
  '<circle cx="44" cy="35" r="24" fill="#1f8a3d" stroke="#fff" stroke-width="4"/>',
  '<rect x="21" y="12" width="46" height="46" fill="#1b5fc1" stroke="#fff" stroke-width="4"/>',
  '<path d="M44 5 72 35 44 65 16 35z" fill="#111" stroke="#fff" stroke-width="3"/>',
  '<path d="M24 9 44 35 24 61 4 35zM64 9 84 35 64 61 44 35z" fill="#111" stroke="#fff" stroke-width="3"/>',
];

/** name: the place. level: 1 to 4. */
export const buildingArt = (name, level) => `<svg class="built" viewBox="0 0 88 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${RUNS[name] ? snow + RUN[level - 1] : sky + [tent, camper, cabin, lodge][level - 1]}</svg>`;
