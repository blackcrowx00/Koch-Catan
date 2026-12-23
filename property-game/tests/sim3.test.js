import test from 'node:test';
import { playAll } from './sim-play.js';

test('computer-only games 501 to 750 all finish, with no round limit', () => playAll(501, 750));
