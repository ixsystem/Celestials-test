(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const fim = (p) => Number(p.ts || 0) + Number(p.dur || 0.5) * 3600000;
  const norm = (t) => (typeof t === 'string' ? t.normalize('NFC') : '');

  let posts = [], marca = '', publicandoPost = false, emojis = {}, sorteando = false;
  let realtimeSub = null;
  let carregandoPosts = false;
  const comentandoEm = new Set(), replyState = {};

  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id) || null;

  const EMOJIS = [...'🌙⭐🔥🌊🌵🌹🍒🍓🍋🍉🍇🍑🥝🍕🍩🍪🧁🍫🍬🍜🍣🥐☕🧋🔮🗝🕯💎🎲🎭🎧🎸🎹📷📚🧸🎈🎀👑💍🪐☄🌈❄⚡🌋🗻🌅🌌🏰⛺🚀⚓🧭⌛💌🪞🧪🦋🐞🐝🐢🐙🐬🦊🐺🦁🐯🐼🐨🐸🦄🐲🌻🌷🌺🌸🌼🍀🍁🍄🍉🍌🍍🥥🥑🌶🥐🧀🍔🍟🌭🍿🎂🍦🍨🍧🍡🍭🍬🍯🥛🍵🍶🍷🍸🍹🍺🥂🥃🎵🎶🎤🎷🎺🎻🪕🥁🎬🎨🧩♟🎯🎳🎮🕹🛸🛰🌠🌌🌃🌉🏙🏝🏜🏔🏕🏖'];
  for (const [ini, fimCode] of [
    [0x1F300, 0x1F5FF],
    [0x1F600, 0x1F64F],
    [0x1F680, 0x1F6FF],
    [0x1F900, 0x1F9FF],
    [0x1FA70, 0x1FAFF]
  ]) {
    for (let c = ini; c <= fimCode; c++) {
      const ch = String.fromCodePoint(c);
      if (!EMOJIS.includes(ch)) EMOJIS.push(ch);
    }
  }

  // Gera emoji determinístico para cada alter (sem depender de coleção extra no banco)
  function emojiHash(id) {
    if (!id) return '❔';
    if (EMOJIS.includes(emojis[id])) return emojis[id];
    let h = 0;
    const s = String(id);
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    const chosen = EMOJIS[Math.abs(h) % EMOJIS.length] || '⭐';
    emojis[id] = chosen;
    return chosen;
  }

  const rosto = (id) => emojiHash(id);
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

  function mapRowToPost(row) {
    return {
      id: row.id,
      alter: row.alter_id,
      ownerUid: row.owner_uid,
      text: row.text || '',
      img: row.img || '',
      dur: Number(row.dur) || 0.5,
      ts: Number(row.ts) || 0,
      likes: Array.isArray(row.likes) ? row.likes : [],
      reactions: Array.isArray(row.reactions) ? row.reactions : [],
      commentsThread: Array.isArray(row.comments_thread) ? row.comments_thread : []
    };
  }

  async function carregarPosts() {
    const client = sb();
    const uid = eu();
    if (!client || !uid || carregandoPosts) return;
    carregandoPosts = true;
    try {
      const { data: rows, error } = await client
        .from('posts')
        .select('*')
        .order('ts', { ascending: false })
        .limit(50);
      if (error) throw error;

      const agora = Date.now();
      const todos = (rows || []).map(mapRowToPost);
      const expiradosMeus = todos.filter((p) => fim(p) <= agora && p.ownerUid === uid);
      if (expiradosMeus.length) {
        const ids = expiradosMeus.map((p) => p.id);
        client.from('posts').delete().in('id', ids).catch(() => {});
      }

      posts = todos.filter((p) => fim(p) > agora);
      marca = '';
      desenhar();
    } catch (err) {
      console.warn('[MURAL] Falha ao carregar posts:', err?.message || err);
    } finally {
      carregandoPosts = false;
    }
  }

  function iniciarRealtime() {
    const client = sb();
    if (!client || realtimeSub) return;
    realtimeSub = client
      .channel('mural-posts-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
        carregarPosts();
      })
      .subscribe();
  }

  function cuidarEmojis() {
    const cel = window.CEL;
    if (!eu() || !cel?.data || !cel?.state || sorteando) return;
    sorteando = true;
    try {
      (cel.data.alters || []).forEach((a) => {
        if (a?.id) emojiHash(a.id);
      });
    } finally {
      setTimeout(() => { sorteando = false; }, 15000);
    }
  }

  function obterThread(p, ids) {
    const lista = [];
    if (Array.isArray(p.commentsThread)) {
      p.commentsThread.forEach((c) => {
        if (c && ids.includes(c.alterId) && alter(c.alterId)) lista.push(c);
      });
    }
    return lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function errMsg(err, fb) {
    const c = err?.code || '';
    if (c === '42501' || c === 'permission-denied') return `${fb} (sem permissão no Supabase).`;
    if (err?.message) return `${fb} (${err.message}).`;
    return c ? `${fb} (${c}).` : fb;
  }

  async function alternarReacao(postId, alterId, emoji) {
    const client=sb(), uid=eu();
    if(!client||!uid||!postId||!alterId||!emoji) throw new Error('Sessão inválida.');
    const reaction={id:`r_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,alterId,ownerUid:uid,emoji,ts:Date.now()};
    const {data,error}=await client.rpc('cel_toggle_post_reaction',{p_post_id:postId,p_alter_id:alterId,p_emoji:emoji,p_reaction:reaction});
    if(error) throw error;
    const local=posts.find(x=>x.id===postId);
    if(local) local.reactions=Array.isArray(data)?data:[];
  }

  function desenhar() {
    const feed = $('feed'), meu = window.CEL?.state?.frontingId, eumesmo = alter(meu);
    if (!feed || !eumesmo) return;
    const uid = eu(), agora = Date.now();
    const ids = (window.CEL?.data?.alters || [])
      .filter((a) => typeof window.ehMenor !== 'function' || window.ehMenor(a) === window.ehMenor(eumesmo))
      .map((a) => a.id);
    const lista = posts
      .filter((p) => fim(p) > agora && ids.includes(p.alter) && alter(p.alter))
      .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

    const rascunho = {}, activeEl = document.activeElement;
    const focoId = activeEl?.matches?.('.post .comment-input') ? activeEl.closest('.post')?.dataset.id : null;
    const sStart = focoId ? activeEl.selectionStart : null, sEnd = focoId ? activeEl.selectionEnd : null;
    feed.querySelectorAll('.post').forEach((el) => {
      const inp = el.querySelector('.comment-input');
      if (inp && el.dataset.id) rascunho[el.dataset.id] = inp.value;
    });

    feed.innerHTML = lista.map((p) => {
      const likes = Array.isArray(p.likes) ? p.likes : [], reactions = Array.isArray(p.reactions) ? p.reactions : [];
      const thread = obterThread(p, ids), rep = replyState[p.id];
      const reactionCounts = {};
      reactions.forEach((r) => { if (r?.emoji) reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1; });
      const reactionHtml = Object.keys(reactionCounts).map((emoji) => {
        const ativa = reactions.some((r) => r?.alterId === meu && r?.emoji === emoji);
        return `<button type="button" class="btn btn-sm ${ativa ? 'btn-primary' : ''}" data-acao="reaction" data-emoji="${esc(emoji)}" aria-label="Reagir com ${esc(emoji)}">${esc(emoji)} ${reactionCounts[emoji]}</button>`;
      }).join('');
      const restMs = Math.max(0, fim(p) - agora);
      const threadHtml = thread.map((c) => {
        const em = rosto(c.alterId), tEm = c.replyTo ? rosto(c.replyTo) : null;
        const prefix = tEm ? `↳ <b>${esc(em)}</b> → <b>${esc(tEm)}</b>` : `↳ <b>${esc(em)}</b>`;
        const canDel = c.alterId === meu || (uid && c.ownerUid === uid);
        return `<div class="item-last" style="white-space:normal;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:4px 6px;border-left:2px solid var(--green-sage);background:rgba(0,0,0,0.12);"><div style="flex:1;min-width:0;word-break:break-word;">${prefix} ${esc(c.text)}</div><div style="display:flex;gap:4px;flex-shrink:0;"><button type="button" class="btn btn-sm" data-acao="responder" data-alvo="${esc(c.alterId)}">↳</button>${canDel ? `<button type="button" class="btn btn-sm" data-acao="descomentar" data-cid="${esc(c.id)}">X</button>` : ''}</div></div>`;
      }).join('');
      const repBadge = rep ? `<div class="field-hint" style="display:flex;align-items:center;gap:6px;">Respondendo a <b>${esc(rosto(rep.replyToAlterId))}</b><button type="button" class="btn btn-sm" data-acao="cancelar-resp">X</button></div>` : '';
      return `<article class="post" data-id="${esc(p.id)}" data-fim="${fim(p)}"><div class="item-meta"><span style="font-size:22px">${esc(rosto(p.alter))}</span>${p.alter === meu ? '(você) ' : ''}• ${new Date(Number(p.ts || 0)).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>${p.text ? `<p style="white-space:pre-wrap;word-break:break-word;">${esc(p.text)}</p>` : ''}${p.img ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(p.img)}" alt="Foto do post" style="width:100%;max-height:360px;object-fit:contain" />` : ''}<div class="field-hint">some em ${Math.floor(restMs / 3600000)}h ${Math.floor(restMs / 60000) % 60}min</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-sm ${likes.includes(meu) ? 'btn-primary' : ''}" data-acao="like" aria-label="Curtir com coração">♥ CORAÇÃO ${likes.length}</button>${uid && p.ownerUid === uid ? '<button type="button" class="btn btn-danger btn-sm" data-acao="apagar">APAGAR</button>' : ''}</div><div class="chip-row" style="margin-top:6px">${reactionHtml}</div><div style="display:flex;gap:6px;margin-top:6px"><input type="text" class="reaction-input" maxlength="8" inputmode="text" placeholder="Outro emoji..." aria-label="Escolher emoji pelo teclado" /><button type="button" class="btn btn-sm" data-acao="reaction-custom">REAGIR</button></div><div style="display:flex;flex-direction:column;gap:5px;">${threadHtml}</div>${repBadge}<div style="display:flex;gap:6px"><input type="text" class="comment-input" maxlength="200" placeholder="${rep ? 'Responder...' : 'Comentar'}" /><button type="button" class="btn btn-sm" data-acao="comentar" ${comentandoEm.has(p.id) ? 'disabled' : ''}>↳</button></div></article>`;
    }).join('') || '<div class="empty-box">Nada por aqui ainda.</div>';

    feed.querySelectorAll('.post').forEach((el) => {
      const inp = el.querySelector('.comment-input');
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
    const client = sb();
    const uid = eu();
    if (!uid || !client) return alert('Faça login para comentar.');
    if (comentandoEm.has(p.id)) return;
    const input = card.querySelector('.comment-input'), texto = norm(input?.value || '').trim();
    if (!texto) return;
    const novo = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      alterId: meu,
      ownerUid: uid,
      text: texto,
      replyTo: replyState[p.id]?.replyToAlterId || null,
      ts: Date.now()
    };
    comentandoEm.add(p.id);
    const btn = card.querySelector('[data-acao="comentar"]');
    if (btn) btn.disabled = true;
    try {
      const result = await window.CEL_CLOUD.addPostComment(p.id, novo);
      p.commentsThread = Array.isArray(result?.thread) ? result.thread : [...(p.commentsThread || []), result?.entry || novo];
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
    const client = sb();
    if (!b || !p || !meu || !client) return;
    const acao = b.dataset.acao;
    if (acao === 'responder') {
      replyState[p.id] = { replyToAlterId: b.dataset.alvo };
      marca = '';
      desenhar();
      $('feed')?.querySelector(`.post[data-id="${CSS.escape(p.id)}"] .comment-input`)?.focus();
      return;
    }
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
        const { data, error } = await client.rpc('cel_remove_post_comment', { p_post_id: p.id, p_comment_id: b.dataset.cid });
        if (error) throw error;
        p.commentsThread = Array.isArray(data) ? data : [];
        marca = '';
        desenhar();
      } catch (err) {
        alert(errMsg(err, 'Não foi possível apagar o comentário'));
      }
      return;
    }
    if (acao === 'apagar') {
      if (!confirm('Apagar este post?')) return;
      try {
        const { error } = await client.from('posts').delete().eq('id', p.id);
        if (error) throw error;
        posts = posts.filter((x) => x.id !== p.id);
        marca = '';
        desenhar();
      } catch (err) {
        alert(errMsg(err, 'Não foi possível apagar o post'));
      }
      return;
    }
    if (acao === 'like' && eu()) {
      const ja = (p.likes || []).includes(meu);
      try {
        const { data: novosLikes, error } = await client.rpc('cel_toggle_post_like', { p_post_id: p.id, p_alter_id: meu });
        if (error) throw error;
        p.likes = Array.isArray(novosLikes) ? novosLikes : [];
        window.registrar?.((w) => { w.curtiu[p.alter] = ja ? 0 : 1; });
        window.som?.('curtir');
        marca = '';
        desenhar();
      } catch (err) {
        alert(errMsg(err, 'Não foi possível atualizar o coração'));
      }
    }
  });

  $('feed')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || !e.target?.matches?.('.post .comment-input')) return;
    e.preventDefault();
    const card = e.target.closest('.post'), p = posts.find((x) => x.id === card?.dataset.id), meu = window.CEL?.state?.frontingId;
    if (card && p && meu) enviarComentario(card, p, meu);
  });

  $('postForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const client = sb();
    if (publicandoPost || !client) return;
    const text = norm($('postText')?.value || '').trim(), meu = window.CEL?.state?.frontingId, uid = eu();
    const img = ($('postFoto')?.value || '').trim(), dur = 0.5;
    if ((!text && !img) || !meu || !uid) return;
    if (img && !/^https?:\/\//i.test(img)) return alert('O link da foto precisa começar com http.');
    publicandoPost = true;
    const btn = $('postForm')?.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'PUBLICANDO...'; }
    const ts = Date.now();
    const id = `${1e13 - ts}_${meu}`;
    try {
      const novoPost = {
        id,
        alter_id: meu,
        owner_uid: uid,
        text,
        img,
        dur,
        ts,
        likes: [],
        reactions: [],
        comments_thread: []
      };
      const { error } = await client.from('posts').insert(novoPost);
      if (error) throw error;
      posts.unshift(mapRowToPost(novoPost));
      window.registrar?.((w) => { w.posts++; });
      if ($('postText')) $('postText').value = '';
      if ($('postFoto')) $('postFoto').value = '';
      window.som?.('novo');
      marca = '';
      desenhar();
      window.CEL_CONTADORES?.refresh?.();
    } catch (err) {
      alert(errMsg(err, 'Não foi possível publicar'));
    } finally {
      publicandoPost = false;
      if (btn) { btn.disabled = false; btn.textContent = 'PUBLICAR'; }
    }
  });

  setInterval(() => {
    const uid = eu();
    if (!uid || $('tab-mural')?.classList.contains('hidden')) return;
    if (!realtimeSub) {
      iniciarRealtime();
      carregarPosts();
    }
    const meu = window.CEL?.state?.frontingId;
    cuidarEmojis();
    const nova = JSON.stringify([
      meu,
      Math.floor(Date.now() / 60000),
      posts.map((p) => [p.id, p.ts, p.dur, p.likes?.length || 0, p.reactions?.length || 0, p.commentsThread?.length || 0]),
      matches(meu).map((a) => a.id),
      replyState
    ]);
    if (nova === marca) return;
    marca = nova;
    desenhar();
  }, 4000);

  $('frontingSelect')?.addEventListener('change', () => { marca = ''; desenhar(); });
  window.CEL_MURAL = { emojiDe: (id) => rosto(id), refresh: () => { marca = ''; carregarPosts(); } };
})();
