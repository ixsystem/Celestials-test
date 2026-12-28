(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const SUPER_WEIGHT = 3;
  const NOMES_JOGOS = { tetris: 'Tetris', minado: 'Campo Minado', damas: 'Damas' };
  const EMOJIS_FALLBACK = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];

  const semanaAtual = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString('sv-SE');
  };

  let unsubPlacar = null, unsubFama = null, unsubEmojis = null;
  let placares = [], famaDocs = [], cacheEmojis = {}, ultimoUid = null, ultimaAssinatura = '';

  function normalizarEmoji(v) {
    if (typeof v !== 'string') return '';
    const m = v.normalize('NFC').replace(/\uFFFD/g, '').trim().match(/\p{Extended_Pictographic}/gu);
    return m ? m[0] : '';
  }

  function emojiAnonimo(id) {
    const ext = normalizarEmoji(window.CEL_MURAL?.emojiDe?.(id) || '');
    if (ext && ext !== '❔') return ext;
    const cached = normalizarEmoji(cacheEmojis[id] || '');
    if (cached && cached !== '❔') return cached;
    let h = 0;
    for (const c of String(id || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return EMOJIS_FALLBACK[h % EMOJIS_FALLBACK.length];
  }

  function garantirBox(id, host) {
    let box = $(id);
    if (box || !host) return box;
    box = document.createElement('div');
    box.id = id;
    box.className = 'pin-box';
    host.appendChild(box);
    return box;
  }

  function calcularFamaDoc(f) {
    if (f?.de && typeof f.de === 'object') {
      const vals = Object.values(f.de);
      const likes = vals.filter((v) => v === 'likes' || v === 'like').length;
      const supers = vals.filter((v) => v === 'supers' || v === 'super').length;
      return { likes, supers, pts: likes + supers * SUPER_WEIGHT };
    }
    const likes = Math.max(0, Number(f?.likes || 0));
    const supers = Math.max(0, Number(f?.supers || f?.superLikes || 0));
    return { likes, supers, pts: likes + supers * SUPER_WEIGHT };
  }

  function obterTopFama() {
    const mapa = new Map(), sw = window.CEL?.data?.swipes, alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
    if (sw && typeof sw === 'object') {
      alters.filter((a) => a && a.status !== 'draft').forEach((a) => {
        let likes = 0, supers = 0;
        Object.entries(sw).forEach(([f, t]) => {
          if (f === a.id || !t) return;
          if (t[a.id] === 'like') likes++;
          else if (t[a.id] === 'super') supers++;
        });
        const pts = likes + supers * SUPER_WEIGHT;
        if (pts > 0) mapa.set(a.id, { id: a.id, likes, supers, pts });
      });
    }
    famaDocs.forEach((doc) => {
      const calc = calcularFamaDoc(doc);
      if (calc.pts <= 0) return;
      const atual = mapa.get(doc.id);
      const likes = atual ? Math.max(atual.likes, calc.likes) : calc.likes;
      const supers = atual ? Math.max(atual.supers, calc.supers) : calc.supers;
      mapa.set(doc.id, { id: doc.id, likes, supers, pts: likes + supers * SUPER_WEIGHT });
    });
    return [...mapa.values()].sort((a, b) => b.pts - a.pts || b.supers - a.supers || b.likes - a.likes).slice(0, 5);
  }

  function desenhar(forcar) {
    const box = garantirBox('rankingBox', $('sec-ranking') || $('sec-semana'));
    const awardBox = garantirBox('awardSemanalBox', $('sec-semana'));
    const sem = semanaAtual(), alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
    const nomeAlter = (id) => alters.find((a) => a.id === id)?.name || 'Anônimo';

    const topJogos = placares.filter((p) => p.semana === sem).map((p) => {
      const vit = p.vitorias && typeof p.vitorias === 'object' ? p.vitorias : {};
      const total = Object.values(vit).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
      const detalhe = Object.entries(vit).filter(([, n]) => Number(n || 0) > 0).map(([j, n]) => `${NOMES_JOGOS[j] || j}: ${Number(n)}`).join(' • ');
      return { id: p.id, total, detalhe };
    }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5);

    const topFama = obterTopFama();
    const sig = JSON.stringify({
      sem,
      topJogos,
      topFama,
      nomes: alters.map((a) => [a.id, a.name || '']),
      e: Object.keys(cacheEmojis).length
    });
    if (!forcar && sig === ultimaAssinatura) return;
    ultimaAssinatura = sig;

    const htmlJogos = topJogos.length
      ? topJogos.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.total} vit. ${x.detalhe ? `(${esc(x.detalhe)})` : ''}</div>`).join('')
      : '<div class="field-hint">Sem vitórias registradas nesta semana ainda.</div>';
    const htmlFama = topFama.length
      ? topFama.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — <b>${x.pts} pts</b> (♥ ${x.likes} • ★ ${x.supers} • 1★=3♥)</div>`).join('')
      : '<div class="field-hint">Sem pontuações de fama ainda.</div>';

    if (box) box.innerHTML = `<div class="field-label">🏆 RANKING DA SEMANA (ARCADE)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div><div class="field-label" style="margin-top:8px;">♥ RANKING DE LIKES (1★ = 3♥)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>`;
    if (awardBox) {
      const lf = topFama[0], la = topJogos[0];
      awardBox.innerHTML = `<div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div><div class="item-meta">Destaque anônimo: ${lf ? `<span class="ranking-emoji">${esc(emojiAnonimo(lf.id))}</span> <b>${lf.pts} pts</b> (♥ ${lf.likes} • ★ ${lf.supers})` : '<b>Sem dados</b>'}</div><div class="item-meta">Campeão arcade: ${la ? `<b>${esc(nomeAlter(la.id))}</b> (${la.total} vit.)` : '<b>Sem dados</b>'}</div>`;
    }
  }

  function pararListeners() {
    [unsubPlacar, unsubFama, unsubEmojis].forEach((fn) => { try { fn?.(); } catch {} });
    unsubPlacar = unsubFama = unsubEmojis = null;
    placares = []; famaDocs = []; cacheEmojis = {}; ultimaAssinatura = '';
  }

  function iniciar() {
    const uid = eu();
    if (!uid) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if (ultimoUid !== uid) { ultimoUid = uid; pararListeners(); }
    if (!unsubEmojis) unsubEmojis = db().doc('mural/emojis').onSnapshot((d) => { cacheEmojis = d.data()?.de || {}; desenhar(); }, () => { unsubEmojis = null; });
    if (!unsubPlacar) unsubPlacar = db().collection('placar').onSnapshot((s) => { placares = s.docs.map((d) => ({ id: d.id, ...d.data() })); desenhar(); }, () => { unsubPlacar = null; });
    if (!unsubFama) unsubFama = db().collection('fama').onSnapshot((s) => { famaDocs = s.docs.map((d) => ({ id: d.id, ...d.data() })); desenhar(); }, () => { unsubFama = null; });
  }

  window.CEL_RANKINGS = { start: iniciar, refresh: () => desenhar(true), stop: pararListeners };
  setInterval(() => {
    if (!eu()) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if ($('tab-mural')?.classList.contains('hidden')) return;
    iniciar();
    desenhar();
  }, 2500);
})();
