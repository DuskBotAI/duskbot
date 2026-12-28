// a reader that never finishes, for the test that a stuck one is stopped
import { parentPort } from 'node:worker_threads';
parentPort.on('message', () => { for (;;); });
