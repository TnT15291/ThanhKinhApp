// Thay google.script.* khi xem thử trên máy (kiem-thu/xem-thu.js). Không đưa lên Apps Script.
(function () {
  const EMAIL = window.__EMAIL, TRE = window.__TRE;
  function run(ok, no) {
    return new Proxy({}, {
      get(_, k) {
        if (k === 'withSuccessHandler') return f => run(f, no);
        if (k === 'withFailureHandler') return f => run(ok, f);
        return (...args) => setTimeout(() => fetch('/api', { method: 'POST', body: JSON.stringify({ fn: k, args, email: EMAIL }) })
          .then(r => r.json()).then(j => { if (j.loi) { if (no) no(new Error(j.loi)); } else if (ok) ok(j.kq); })
          .catch(e => { if (no) no(e); }), TRE);
      }
    });
  }
  const thamSo = () => { const o = Object.fromEntries(new URLSearchParams(location.search)); delete o.email; delete o.tre; return o; };
  const dat = (q, thay) => {
    const u = new URL(location.href); u.search = '';
    Object.keys(q || {}).forEach(k => u.searchParams.set(k, q[k]));
    if (EMAIL) u.searchParams.set('email', EMAIL);
    if (TRE !== 250) u.searchParams.set('tre', TRE);
    history[thay ? 'replaceState' : 'pushState'](null, '', u);
  };
  window.google = { script: {
    get run() { return run(null, null); },
    history: {
      push: (s, q) => dat(q, false), replace: (s, q) => dat(q, true),
      setChangeHandler: fn => addEventListener('popstate', () => fn({ state: null, location: { parameter: thamSo() } }))
    },
    url: { getLocation: cb => cb({ parameter: thamSo() }) }
  } };
})();
