import WebSocket from 'ws';

/** Test WebSocket client. next(type) resolves with the next message of that type. */
export function wsClient(url) {
  const ws = new WebSocket(url);
  const queue = [];
  const waiters = [];
  let n = 0;
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    const i = waiters.findIndex((w) => w.type === msg.type);
    if (i >= 0) waiters.splice(i, 1)[0].resolve(msg); else queue.push(msg);
  });
  const opened = new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
  return {
    ws,
    opened,
    send(type, fields = {}) {
      ws.send(JSON.stringify({ type, ...fields, clientActionId: `t${++n}`, expectedVersion: 0 }));
    },
    next(type, ms = 2000) {
      const i = queue.findIndex((m) => m.type === type);
      if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]);
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`timeout waiting for ${type}`)), ms);
        waiters.push({ type, resolve: (m) => { clearTimeout(t); resolve(m); } });
      });
    },
    /** Wait for a state message that satisfies pred. */
    async until(pred, ms = 2000) {
      const end = Date.now() + ms;
      for (;;) {
        const m = await this.next('state', Math.max(1, end - Date.now()));
        if (pred(m.state)) return m.state;
      }
    },
    close() { ws.close(); },
  };
}
