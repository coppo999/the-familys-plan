// Collegamento fra i telefoni. Dentro Claude usa la stanza dell'artifact; fuori usa due server MQTT pubblici e gratuiti.
// Net.open(codice, mioId, ricevi) -> {send(a,dati), up(), close()} oppure null
window.Net = (() => {
  const BROKERS = window.PF_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s); });
  let k = 0;
  const wrap = (me, raw, got) => {
    const parts = {};
    return {
      send(to, d) { const t = JSON.stringify(d), n = Math.ceil(t.length / 1100), id = me + '.' + (++k) + '.' + Date.now() % 1e6; for (let i = 0; i < n; i++) raw(to, { id, i, n, s: t.slice(i * 1100, (i + 1) * 1100) }); },
      hear(m) {
        if (!m || typeof m.s !== 'string' || !(m.n > 0 && m.n < 200) || !(m.i >= 0 && m.i < m.n)) return;
        const key = String(m.id), p = parts[key] || (parts[key] = { a: [], c: 0, t: Date.now() }); if (p.done || p.a[m.i] !== undefined) return;
        p.a[m.i] = m.s; if (++p.c === m.n) { p.done = 1; let d; try { d = JSON.parse(p.a.join('')); } catch { return; } p.a = []; got(d); }
        for (const q in parts) if (Date.now() - parts[q].t > 30000) delete parts[q];
      }
    };
  };
  async function open(code, me, got) {
    if (window.claude && window.claude.use) {
      const room = await window.claude.use('room'); if (!room) return null;
      let r; try { r = await room.join('pf-' + code.toLowerCase()); } catch { return null; }
      const w = wrap(me, (to, m) => r.emit('gioco', { to, m }).catch(() => {}), got);
      r.on('gioco', e => { if (!e.sameTab && e.data && e.data.to === me) w.hear(e.data.m); }, () => {});
      return { send: w.send, up: () => r.connected(), close: () => r.leave().catch(() => {}) };
    }
    if (!window.mqtt) try { await script('mqtt.min.js'); } catch { return null; }
    const pre = 'pianofamiglia-7k2/' + code + '/';
    const cs = BROKERS.map(u => { const c = window.mqtt.connect(u, { clientId: 'pf' + Math.random().toString(36).slice(2, 12), reconnectPeriod: 2500, connectTimeout: 9000, clean: true, keepalive: 20 }); c.on('error', () => {}); c.on('connect', () => c.subscribe(pre + me)); return c; });
    const w = wrap(me, (to, m) => cs.forEach(c => c.connected && c.publish(pre + to, JSON.stringify(m))), got);
    cs.forEach(c => c.on('message', (_, b) => { try { w.hear(JSON.parse(b.toString())); } catch { } }));
    return { send: w.send, up: () => cs.some(c => c.connected), close: () => cs.forEach(c => c.end(true)) };
  }
  return { open };
})();
