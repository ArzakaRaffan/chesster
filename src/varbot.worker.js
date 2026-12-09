// Runs the variant bot off the main thread so the board keeps animating while it thinks.
import { bestMove } from './varbot.js';

self.onmessage = (e) => self.postMessage({ id: e.data.id, uci: bestMove(e.data) });
