(function () {
  'use strict';

  const SUPER_LIMIT = 5;
  const $ = (id) => document.getElementById(id);
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL?.data;
  const S = () => window.CEL?.state;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const ehLike = (v) => v === 'like' || v === 'super';

  let unsubPosts = null, unsubJogos = null, unsubPartidas = null, unsubFama = null;
  let totalPostsAtivos = 0, totalSuperlikesGlobal = 0, totalPartidas = 0;
  let totalComentariosExternos = null, ultimoUid = null, ultimaAssinatura = '';

  function pararListeners() {
    [unsubPosts, unsubJogos, unsubPartidas, unsubFama].forEach((fn) => { try { fn?.(); } catch {} });
    unsubPosts = unsubJogos = unsubPartidas = unsubFama = null;
    totalPostsAtivos = totalSuperlikesGlobal = totalPartidas = 0;
    totalComentariosExternos = null;
    ultimaAssinatura = '';
  }

  function calcularMatches(frontId) {
    const data = D(), sw = data?.swipes || {}, alters = data?.alters || [];
    const me = alters.find((a) => a.id === frontId);
    if (!me) return 0;
    return alters.filter((a) =>
      a.id !== frontId && a.status !== 'draft' &&
      ehLike(sw[frontId]?.[a.id]) && ehLike(sw[a.id]?.[frontId]) &&
      (typeof window.ehMenor !== 'function' || window.ehMenor(a) === window.ehMenor(me))
    ).length;
  }

  const calcularLikesDados = (id) => Object.values(D()?.swipes?.[id] || {}).filter((v) => v === 'like').length;
  const calcularSuperUsados = (id) => Object.values(D()?.swipes?.[id] || {}).filter((v) => v === 'super').length;
  const calcularSuperRestantes = (id) => Math.max(0, SUPER_LIMIT - calcularSuperUsados(id));

  function calcularComentarios() {
    if (typeof totalComentariosExternos === 'number') return Math.max(0, num(totalComentariosExternos));
    const posts = D()?.posts;
    if (!Array.isArray(posts)) return 0;
    return posts.reduce((acc, p) => {
      if (Array.isArray(p?.commentsThread)) return acc + p.commentsThread.length;
      const c = p?.comments ?? p?.comentarios;
      if (Array.isArray(c)) return acc + c.length;
      if (c && typeof c === 'object') return acc + Object.values(c).reduce((s, v) => s + (Array.isArray(v) ? v.length : v ? 1 : 0), 0);
      return acc + num(p?.commentsCount ?? p?.comentariosCount);
    }, 0);
  }

  function renderContadores() {
    const box = $('contadores'), state = S();
    if (!box || !state?.frontingId) return;
    const ativo = document.activeElement;
    if (ativo && box.contains(ativo) && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA')) return;

    const frontId = state.frontingId;
    const m = calcularMatches(frontId), l = calcularLikesDados(frontId), sr = calcularSuperRestantes(frontId);
    const c = calcularComentarios();
    const r = (D()?.alters || []).filter((a) => a.system === state.loggedSystem && a.status === 'draft').length;

    const sig = `${frontId}|${totalPostsAtivos}|${m}|${l}|${sr}|${totalSuperlikesGlobal}|${totalPartidas}|${c}|${r}`;
    if (sig === ultimaAssinatura) return;
    ultimaAssinatura = sig;

    const partes = [
      `<span>POSTS: <b>${num(totalPostsAtivos)}</b></span>`,
      `<span>MATCHES: <b>${num(m)}</b></span>`,
      `<span>LIKES: <b>${num(l)}</b></span>`,
      `<span>SUPER REST.: <b>${num(sr)}/${SUPER_LIMIT}</b></span>`,
      `<span>PARTIDAS: <b>${num(totalPartidas)}</b></span>`,
      `<span>COMENTÁRIOS: <b>${num(c)}</b></span>`
    ];
    if (r > 0) partes.push(`<span>RASCUNHOS: <b>${num(r)}</b></span>`);
    box.innerHTML = partes.join(' • ');
  }

  function iniciarListeners() {
    const uid = eu();
    if (!uid) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if (ultimoUid !== uid) { ultimoUid = uid; pararListeners(); }

    if (!unsubPosts) {
      unsubPosts = db().collection('posts').limit(100).onSnapshot((snap) => {
        const agora = Date.now();
        totalPostsAtivos = snap.docs.filter((d) => { const p = d.data() || {}; return num(p.ts) + (num(p.dur) || 12) * 3600000 > agora; }).length;
        renderContadores();
      }, () => { unsubPosts = null; });
    }
    if (!unsubFama) {
      unsubFama = db().collection('fama').limit(200).onSnapshot((snap) => {
        let soma = 0;
        snap.forEach((doc) => {
          const d = doc.data() || {};
          soma += d.de && typeof d.de === 'object' ? Object.values(d.de).filter((v) => v === 'supers').length : num(d.supers ?? d.superLikes);
        });
        totalSuperlikesGlobal = soma;
        renderContadores();
      }, () => { unsubFama = null; });
    }
    if (!unsubPartidas) {
      unsubPartidas = db().collection('partidas').where('uids', 'array-contains', uid).limit(100).onSnapshot(
        (snap) => { totalPartidas = snap.size; renderContadores(); },
        () => { unsubPartidas = null; }
      );
    }
    if (!unsubJogos) {
      unsubJogos = db().collection('jogos').where('uids', 'array-contains', uid).limit(100).onSnapshot(
        (snap) => { if (!unsubPartidas) { totalPartidas = snap.size; renderContadores(); } },
        () => { unsubJogos = null; }
      );
    }
  }

  window.CEL_CONTADORES = {
    refresh: renderContadores,
    start: iniciarListeners,
    stop: pararListeners,
    setComentariosCount: (t) => { totalComentariosExternos = Math.max(0, num(t)); renderContadores(); },
    getAlterMetrics: (id) => {
      const sw = D()?.swipes || {};
      let likes = 0, supers = 0;
      Object.entries(sw).forEach(([f, t]) => { if (f !== id && t) { if (t[id] === 'like') likes++; if (t[id] === 'super') supers++; } });
      return { matches: calcularMatches(id), likesGiven: calcularLikesDados(id), superUsed: calcularSuperUsados(id), superLeft: calcularSuperRestantes(id), ranking: { likes, supers, score: likes + supers * 3 } };
    }
  };

  $('frontingSelect')?.addEventListener('change', () => { ultimaAssinatura = ''; renderContadores(); });
  setInterval(() => {
    if (!eu()) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    iniciarListeners();
    renderContadores();
  }, 2500);
})();
