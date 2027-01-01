// The connection to the app on this computer.
export function live(tell) {
  let ws, tries = 0;
  const open = () => {
    ws = new WebSocket(`ws://${location.host}/live`); ws.binaryType = 'arraybuffer';
    ws.onopen = () => { tries = 0; }; ws.onmessage = e => tell(JSON.parse(e.data));
    ws.onclose = () => { tell({ type: 'offline' }); setTimeout(open, Math.min(5000, 500 * ++tries)); };
  };
  open();
  return {
    send: m => ws.readyState === 1 && ws.send(JSON.stringify(m)), pcm: b => ws.readyState === 1 && ws.bufferedAmount < 1e6 && ws.send(b),
    async api(name, body = {}) { let r; try { r = await fetch('/api/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('The app is not running. Start it again in the terminal.'); } const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; },
  };
}
