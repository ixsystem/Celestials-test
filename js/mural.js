(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const fim = (p) => Number(p.ts || 0) + Number(p.dur || 12) * 3600000;
  const norm = (t) => (typeof t === 'string' ? t.normalize('NFC') : '');

  let parar = null, posts = [], marca = '', publicandoPost = false, emojis = {}, pararEmojis = null, sorteando = false;
  const comentandoEm = new Set(), replyState = {};
  const eu = () => (firebase.apps?.length ? firebase.auth().currentUser?.uid || null : null);
  const col = () => firebase.firestore().collection('posts');
  const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id) || null;
  const EMOJIS = [...'🌙⭐🔥🌊🌵🌹🍒🍓🍋🍉🍇🍑🥝🍕🍩🍪🧁🍫🍬🍜🍣🥐☕🧋🔮🗝🕯💎🎲🎭🎧🎸🎹📷📚🧸🎈🎀👑💍🪐☄🌈❄⚡🌋🗻🌅🌌🏰⛺🚀⚓🧭⌛💌🪞🧪'];
  const REACTION_EMOJIS = EMOJIS.slice(0, 32);
  const rosto = (id) => (EMOJIS.includes(emojis[id]) ? emojis[id] : '❔');
  const emojiDoTeclado = (text) => {
    const clean = norm(text).replace(/[\s\u200d\uFE0F]/g, '');
    return clean.match(/\p{Extended_Pictographic}/gu)?.slice(0, 3).join('') || '';
  };

  const matches = (id) => {
    const sw = window.CEL?.data?.swipes || {}, me = alter(id);
    if (!me) return [];
    return (window.CEL?.data?.alters || []).filter((a) =>
      a.id !== id && (sw[id]?.[a.id] === 'like' || sw[id]?.[a.id] === 'super') &&
      (sw[a.id]?.[id] === 'like' || sw[a.id]?.[id] === 'super') &&
      (typeof window.ehMenor !== 'function' || window.ehMenor(a) === window.ehMenor(me))
    );
  };

  function cuidarEmojis() {
    const cel = window.CEL;
    if (!eu() || !cel?.data || !cel?.state) return;
    const ref = firebase.firestore().doc('mural/emojis');
    if (!pararEmojis) pararEmojis = ref.onSnapshot((d) => { emojis = d.data()?.de || {}; marca = ''; }, () => { pararEmojis = null; });
    if (sorteando || !(cel.data.alters || []).some((a) => a.system === cel.state.loggedSystem && !EMOJIS.includes(emojis[a.id]))) return;
    sorteando = true;
    firebase.firestore().runTransaction(async (t) => {
      const atual = (await t.get(ref)).data()?.de || {}, de = {};
      (cel.data.alters || []).forEach((a) => { if (EMOJIS.includes(atual[a.id])) de[a.id] = atual[a.id]; });
      (cel.data.alters || []).filter((a) => a.system === cel.state.loggedSystem && !de[a.id]).forEach((a) => {
        const usados = new Set(Object.values(de)), livres = EMOJIS.filter((e) => !usados.has(e));
        if (livres.length) de[a.id] = livres[(Math.random() * livres.length) | 0];
      });
      t.set(ref, { de });
    }).catch(() => {}).finally(() => setTimeout(() => { sorteando = false; }, 3000));
  }

  function obterThread(p, ids) {
    const lista = [];
    if (Array.isArray(p.commentsThread)) p.commentsThread.forEach((c) => { if (c && ids.includes(c.alterId) && alter(c.alterId)) lista.push(c); });
    Object.entries(p.comments || {}).forEach(([id, val]) => {
      if (!ids.includes(id) || !alter(id)) return;
      [].concat(val || []).forEach((txt, idx) => {
        if (txt) lista.push({ id: `legacy_${id}_${idx}`, alterId: id, text: String(txt), replyTo: null, ts: Number(p.ts || 0) + idx + 1, legacy: true });
      });
    });
    return lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function errMsg(err, fb) {
    const c = err?.code || '';
    if (c === 'permission-denied') return `${fb} (sem permissão no Firestore).`;
    if (c === 'unavailable' || c === 'network-request-failed') return `${fb} (sem conexão).`;
    return c ? `${fb} (${c}).` : fb;
  }

  async function alternarReacao(postId, alterId, emoji) {
    const uid = eu();
    if (!uid || !postId || !alterId || !emoji) throw new Error('Sessão inválida.');
    const ref = col().doc(postId);
    await firebase.firestore().runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists) throw new Error('Post não encontrado.');
      const atual = Array.isArray(snap.data()?.reactions) ? snap.data().reactions : [];
      const seen = new Set();
      const limpo = atual.filter((r) => {
        const key = `${r?.alterId || ''}:${r?.emoji || ''}`;
        if (!r?.alterId || !r?.emoji || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const index = limpo.findIndex((r) => r.alterId === alterId && r.emoji === emoji);
      if (index >= 0) limpo.splice(index, 1);
      else limpo.push({ id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, alterId, ownerUid: uid, emoji, ts: Date.now() });
      t.update(ref, { reactions: limpo });
    });
  }

  function desenhar() {
    const feed = $('feed'), meu = window.CEL?.state?.frontingId, eumesmo = alter(meu);
    if (!feed || !eumesmo) return;
    const uid = eu(), agora = Date.now();
    const ids = (window.CEL?.data?.alters || []).filter((a) => typeof window.ehMenor !== 'function' || window.ehMenor(a) === window.ehMenor(eumesmo)).map((a) => a.id);
    const lista = posts.filter((p) => fim(p) > agora && ids.includes(p.alter) && alter(p.alter)).sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

    const rascunho = {}, activeEl = document.activeElement;
    const focoId = activeEl?.matches?.('.post input[type="text"]') ? activeEl.closest('.post')?.dataset.id : null;
    const sStart = focoId ? activeEl.selectionStart : null, sEnd = focoId ? activeEl.selectionEnd : null;
    feed.querySelectorAll('.post').forEach((el) => { const inp = el.querySelector('input[type="text"]'); if (inp && el.dataset.id) rascunho[el.dataset.id] = inp.value; });

    feed.innerHTML = lista.map((p) => {
      const likes = Array.isArray(p.likes) ? p.likes : [], reactions = Array.isArray(p.reactions) ? p.reactions : [];
      const thread = obterThread(p, ids), rep = replyState[p.id];
      const reactionCounts = {};
      reactions.forEach((r) => { if (r?.emoji) reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1; });
      const reactionHtml = REACTION_EMOJIS.map((emoji) => {
        const ativa = reactions.some((r) => r?.alterId === meu && r?.emoji === emoji);
        return `<button type="button" class="btn btn-sm ${ativa ? 'btn-primary' : ''}" data-acao="reaction" data-emoji="${esc(emoji)}" aria-label="Reagir com ${esc(emoji)}">${esc(emoji)} ${reactionCounts[emoji] || 0}</button>`;
      }).join('');
      const restMs = Math.max(0, fim(p) - agora);
      const threadHtml = thread.map((c) => {
        const em = rosto(c.alterId), tEm = c.replyTo ? rosto(c.replyTo) : null;
        const prefix = tEm ? `↳ <b>${esc(em)}</b> → <b>${esc(tEm)}</b>` : `↳ <b>${esc(em)}</b>`;
        const canDel = c.alterId === meu || (uid && c.ownerUid === uid);
        return `<div class="item-last" style="white-space:normal;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:4px 6px;border-left:2px solid var(--green-sage);background:rgba(0,0,0,0.12);"><div style="flex:1;min-width:0;word-break:break-word;">${prefix} ${esc(c.text)}</div><div style="display:flex;gap:4px;flex-shrink:0;"><button type="button" class="btn btn-sm" data-acao="responder" data-alvo="${esc(c.alterId)}">↳</button>${canDel ? `<button type="button" class="btn btn-sm" data-acao="descomentar" data-cid="${esc(c.id)}" data-legacy="${c.legacy ? '1' : '0'}">X</button>` : ''}</div></div>`;
      }).join('');
      const repBadge = rep ? `<div class="field-hint" style="display:flex;align-items:center;gap:6px;">Respondendo a <b>${esc(rosto(rep.replyToAlterId))}</b><button type="button" class="btn btn-sm" data-acao="cancelar-resp">X</button></div>` : '';
      return `<article class="post" data-id="${esc(p.id)}" data-fim="${fim(p)}"><div class="item-meta"><span style="font-size:22px">${esc(rosto(p.alter))}</span>${p.alter === meu ? '(você) ' : ''}• ${new Date(Number(p.ts || 0)).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>${p.text ? `<p style="white-space:pre-wrap;word-break:break-word;">${esc(p.text)}</p>` : ''}${p.img ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(p.img)}" alt="Foto do post" style="width:100%;max-height:360px;object-fit:contain" />` : ''}<div class="field-hint">some em ${Math.floor(restMs / 3600000)}h ${Math.floor(restMs / 60000) % 60}min</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-sm ${likes.includes(meu) ? 'btn-primary' : ''}" data-acao="like" aria-label="Curtir com coração">♥ CORAÇÃO ${likes.length}</button>${uid && p.ownerUid === uid ? '<button type="button" class="btn btn-danger btn-sm" data-acao="apagar">APAGAR</button>' : ''}</div><div class="chip-row" style="margin-top:6px">${reactionHtml}</div><div style="display:flex;gap:6px;margin-top:6px"><input type="text" class="reaction-input" maxlength="8" inputmode="text" placeholder="Outro emoji..." aria-label="Escolher emoji pelo teclado" /><button type="button" class="btn btn-sm" data-acao="reaction-custom">REAGIR</button></div><div style="display:flex;flex-direction:column;gap:5px;">${threadHtml}</div>${repBadge}<div style="display:flex;gap:6px"><input type="text" maxlength="200" placeholder="${rep ? 'Responder...' : 'Comentar'}" /><button type="button" class="btn btn-sm" data-acao="comentar" ${comentandoEm.has(p.id) ? 'disabled' : ''}>↳</button></div></article>`;
    }).join('') || '<div class="empty-box">Nada por aqui ainda.</div>';

    feed.querySelectorAll('.post').forEach((el) => {
      const inp = el.querySelector('input[type="text"]');
      if (!inp) return;
      if (Object.prototype.hasOwnProperty.call(rascunho, el.dataset.id)) inp.value = rascunho[el.dataset.id];
      if (el.dataset.id === focoId) {
        inp.focus();
        if (typeof sStart === 'number' && typeof sEnd === 'number') { try { inp.setSelectionRange(sStart, sEnd); } catch {} }
      }
    });

    window.CEL_CONTADORES?.setComentariosCount?.(lista.reduce((acc, p) => acc + obterThread(p, ids).length, 0));
    window.CEL_CONTADORES?.refresh?.();
  }

  async function enviarComentario(card, p, meu) {
    const uid = eu();
    if (!uid) return alert('Faça login para comentar.');
    if (comentandoEm.has(p.id)) return;
    const input = card.querySelector('input[type="text"]'), texto = norm(input?.value || '').trim();
    if (!texto) return;
    const novo = { id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, alterId: meu, ownerUid: uid, text: texto, replyTo: replyState[p.id]?.replyToAlterId || null, ts: Date.now() };
    comentandoEm.add(p.id);
    const btn = card.querySelector('[data-acao="comentar"]');
    if (btn) btn.disabled = true;
    try {
      if (window.CEL_CLOUD?.addPostComment) await window.CEL_CLOUD.addPostComment(p.id, novo);
      else await col().doc(p.id).update({ autor: meu, commentsThread: firebase.firestore.FieldValue.arrayUnion(novo) });
      delete replyState[p.id];
      if (input) input.value = '';
      window.registrar?.((w) => { w.comentou[p.alter] = (w.comentou[p.alter] || 0) + 1; });
      window.som?.('curtir');
      marca = '';
      desenhar();
    } catch (err) {
      alert(errMsg(err, 'Não foi possível comentar'));
    } finally {
      comentandoEm.delete(p.id);
      if (btn) btn.disabled = false;
    }
  }

  $('feed')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]'), card = b?.closest('.post'), p = posts.find((x) => x.id === card?.dataset.id), meu = window.CEL?.state?.frontingId;
    if (!b || !p || !meu) return;
    const acao = b.dataset.acao;
    if (acao === 'responder') { replyState[p.id] = { replyToAlterId: b.dataset.alvo }; marca = ''; desenhar(); $('feed')?.querySelector(`.post[data-id="${CSS.escape(p.id)}"] input[type="text"]`)?.focus(); return; }
    if (acao === 'cancelar-resp') { delete replyState[p.id]; marca = ''; desenhar(); return; }
    if (acao === 'comentar') return enviarComentario(card, p, meu);
    if (acao === 'reaction' || acao === 'reaction-custom') {
      const emoji = acao === 'reaction' ? b.dataset.emoji : emojiDoTeclado(card.querySelector('.reaction-input')?.value || '');
      if (!emoji) return alert('Escolha um emoji.');
      try {
        await alternarReacao(p.id, meu, emoji);
        window.som?.('curtir');
        marca = '';
        desenhar();
      } catch (err) {
        alert(errMsg(err, 'Não foi possível reagir'));
      }
      return;
    }
    if (acao === 'descomentar') {
      try {
        if (b.dataset.legacy === '1') await col().doc(p.id).update({ autor: meu, ['comments.' + meu]: firebase.firestore.FieldValue.delete() });
        else await col().doc(p.id).update({ autor: meu, commentsThread: (p.commentsThread || []).filter((c) => c.id !== b.dataset.cid) });
      } catch (err) { alert(errMsg(err, 'Não foi possível apagar o comentário')); }
      return;
    }
    if (acao === 'apagar') {
      if (!confirm('Apagar este post?')) return;
      try { await col().doc(p.id).delete(); } catch (err) { alert(errMsg(err, 'Não foi possível apagar o post')); }
      return;
    }
    if (acao === 'like' && eu()) {
      const F = firebase.firestore.FieldValue, likes = Array.isArray(p.likes) ? p.likes : [], ja = likes.includes(meu);
      try {
        await col().doc(p.id).update({ likes: ja ? F.arrayRemove(meu) : F.arrayUnion(meu) });
        window.registrar?.((w) => { w.curtiu[p.alter] = ja ? 0 : 1; });
        window.som?.('curtir');
      } catch (err) {
        alert(errMsg(err, 'Não foi possível atualizar o coração'));
      }
    }
  });

  $('feed')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || !e.target?.matches?.('.post input[type="text"]')) return;
    e.preventDefault();
    const card = e.target.closest('.post'), p = posts.find((x) => x.id === card?.dataset.id), meu = window.CEL?.state?.frontingId;
    if (card && p && meu) enviarComentario(card, p, meu);
  });

  $('postForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (publicandoPost) return;
    const text = norm($('postText')?.value || '').trim(), meu = window.CEL?.state?.frontingId, uid = eu();
    const img = ($('postFoto')?.value || '').trim(), dur = Math.min(24, Math.max(1, Number($('postDur')?.value) || 12));
    if ((!text && !img) || !meu || !uid) return;
    if (img && !/^https?:\/\//i.test(img)) return alert('O link da foto precisa começar com http.');
    publicandoPost = true;
    const btn = $('postForm')?.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    const ts = Date.now();
    try {
      await col().doc(`${1e13 - ts}_${meu}`).set({ alter: meu, ownerUid: uid, text, ts, dur, img, likes: [], commentsThread: [] });
      window.registrar?.((w) => { w.posts++; });
      if ($('postText')) $('postText').value = '';
      if ($('postFoto')) $('postFoto').value = '';
      window.som?.('novo');
      window.CEL_CONTADORES?.refresh?.();
    } catch (err) {
      alert(errMsg(err, 'Não foi possível publicar'));
    } finally {
      publicandoPost = false;
      if (btn) btn.disabled = false;
    }
  });

  setInterval(() => {
    const uid = eu();
    if (!uid || $('tab-mural')?.classList.contains('hidden')) return;
    if (!parar) {
      parar = col().limit(50).onSnapshot((q) => {
        const agora = Date.now();
        q.docs.filter((d) => fim(d.data()) <= agora && d.data()?.ownerUid === uid).forEach((d) => d.ref.delete().catch(() => {}));
        posts = q.docs.map((d) => ({ id: d.id, ...d.data() }));
        marca = '';
      }, () => { parar = null; });
    }
    const meu = window.CEL?.state?.frontingId;
    cuidarEmojis();
    const nova = JSON.stringify([meu, emojis, Math.floor(Date.now() / 60000), posts.map((p) => [p.id, p.ts, p.dur, p.likes?.length || 0, p.reactions?.length || 0, p.commentsThread?.length || 0]), matches(meu).map((a) => a.id), replyState]);
    if (nova === marca) return;
    marca = nova;
    desenhar();
  }, 1200);

  $('frontingSelect')?.addEventListener('change', () => { marca = ''; desenhar(); });
  window.CEL_MURAL = { emojiDe: (id) => rosto(id), refresh: () => { marca = ''; desenhar(); } };
})();
