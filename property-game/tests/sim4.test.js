import test from 'node:test';
import { playAll } from './sim-play.js';

test('computer-only games 751 to 1000 all finish, with no round limit', () => playAll(751, 1000));
