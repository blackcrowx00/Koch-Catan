import test from 'node:test';
import { playAll } from './sim-play.js';

test('computer-only games 1 to 250 all finish, with no round limit', () => playAll(1, 250));
