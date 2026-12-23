import test from 'node:test';
import { playAll } from './sim-play.js';

test('computer-only games 251 to 500 all finish, with no round limit', () => playAll(251, 500));
