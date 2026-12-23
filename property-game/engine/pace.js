// How long the screen needs to show a move, so computer players and pop-ups can wait for the piece to arrive.
import { PACE } from '../config.js';

export const stepTime = steps => (steps ? Math.min(PACE.step, PACE.walk / steps) : 0);
export const moveTime = events => {
  const walks = events.filter(e => e.type === 'moved' && e.steps);
  return walks.length ? (events.some(e => e.type === 'rolled') ? PACE.dice : 0) + walks.reduce((n, e) => n + stepTime(e.steps) * e.steps, 0) : 0;
};
