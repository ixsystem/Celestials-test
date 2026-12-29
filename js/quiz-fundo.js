(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;
  const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id) || null;
  const frente = () => window.CEL?.state?.frontingId || null;
  const ehMenorSafe = (a) => (typeof window.ehMenor === 'function' ? window.ehMenor(a) : Number(a?.age) < 18);

  const matches = () => {
    const data = window.CEL?.data, id = frente(), me = id ? alter(id) : null, sw = data?.swipes || {};
    if (!Array.isArray(data?.alters) || !id || !me) return [];
    return data.alters.filter((a) =>
      a && a.id !== id && a.status !== 'draft' &&
      (sw[id]?.[a.id] === 'like' || sw[id]?.[a.id] === 'super') &&
      (sw[a.id]?.[id] === 'like' || sw[a.id]?.[id] === 'super') &&
      ehMenorSafe(a) === ehMenorSafe(me)
    );
  };

  const BANCO = {
    leve: ['Sua opinião mais impopular sobre comida?', 'Qual seria a trilha sonora do filme da sua vida?', 'Seu talento mais inútil?', 'Num apocalipse zumbi, qual seria sua função?', 'A coisa mais aleatória em que gastou dinheiro ou tempo?', 'Vampiro, lobisomem, sereia ou zumbi?', 'Que animal mandaria melhor como seu assistente?', 'Seu lanche de madrugada?', 'Que palavra você acha engraçada?', 'Se tivesse um bordão, qual seria?', 'Qual poder inútil você escolheria?', 'Que jogo você sempre quer ganhar?', 'Doce ou salgado, sem meio-termo?', 'Que música você canta errado?', 'Qual seria o nome da sua taverna?', 'Seu pior hábito fofo?', 'Que filme você reveria sem reclamar?', 'Praia, montanha ou quarto escuro?', 'O que levaria para uma ilha deserta?', 'Qual emoji te define hoje?', 'Que classe de RPG você seria?', 'Qual seria seu nome artístico?', 'Em qual universo fictício você moraria por uma semana?', 'Que objeto aleatório você salvaria de um incêndio?', 'Qual personagem fictício seria seu amigo?', 'Que comida você defenderia numa discussão?', 'Que trabalho teria se dinheiro não existisse?', 'Você tem alguma superstição?', 'Se um fantasma te assombrasse, qual seria o motivo?', 'Que nome daria a uma banda?', 'Qual aplicativo você não consegue abandonar?', 'Que animal combina com sua personalidade?', 'Que habilidade aprenderia instantaneamente?', 'Qual item de RPG seria perfeito para você?', 'Como tentaria sobreviver a uma casa mal-assombrada?'],
    profunda: ['Que coisa pequena melhora seu humor na hora?', 'O que é inegociável numa amizade ou relação?', 'Que experiência mudou seu jeito de ver o mundo?', 'Com quem você jantaria, vivo ou histórico, e o que perguntaria?', 'O que família significa pra você?', 'Quando você se sente em casa?', 'O que gostaria que entendessem sobre você?', 'Do que você tem orgulho?', 'Como prefere receber apoio?', 'Que medo você já superou?', 'Que lembrança você guarda com carinho?', 'O que te faz confiar em alguém?', 'O que você quer aprender?', 'Que conselho daria a si no passado?', 'O que é um dia bom pra você?', 'Que qualidade você mais admira?', 'O que te recarrega?', 'Que assunto você falaria por horas?', 'O que te deixa em paz?', 'Que sonho você ainda não contou?', 'Como você sabe que gosta de alguém?', 'Em que momentos você se sente realmente compreendido?', 'Se pudesse mudar uma coisa no mundo, o que seria?', 'Pelo que gostaria de ser lembrado?', 'O que liberdade significa para você?', 'Qual valor você não abre mão?', 'O que costuma esconder quando está triste?', 'Que decisão difícil ensinou algo importante?', 'Como é uma relação em que você se sente confortável?', 'De que forma costuma demonstrar carinho?', 'Você acredita que as pessoas mudam de verdade?', 'O que significa crescer para você?', 'Que parte de si está aprendendo a aceitar?', 'Que experiência gostaria de viver ao menos uma vez?', 'Como seria seu lugar ideal para se sentir seguro?'],
    picante: ['Qual seu ponto fraco que te faz perder a postura?', 'O lugar mais inusitado onde já esteve com alguém?', 'O que te atrai nos primeiros cinco minutos?', 'O final perfeito para um primeiro encontro?', 'Prefere tomar a iniciativa ou que tomem o controle?', 'Que elogio te desmonta?', 'Beijo lento ou beijo urgente?', 'Que roupa em alguém te distrai?', 'Qual provocação funciona com você?', 'Onde o toque te arrepia?', 'Que música daria o clima?', 'Flerte direto ou joguinho?', 'O que na voz de alguém te pega?', 'Qual seu jeito de mostrar que quer atenção?', 'Encontro em casa ou fora?', 'O que te deixa sem graça na hora?', 'Qual foi a cantada que funcionou?', 'Mordida: sim ou não?', 'Ciúme de brincadeira te diverte?', 'O que você faria com uma noite livre a dois?', 'Que apelido te derrete?']
  };
  const NOMES = { leve: 'Leves', profunda: 'Profundas', picante: 'Flerte e picantes' };
  const FUNDO_KEY = 'celestials_crt_fundo';

  const removerQuizRapido = () => {
    $('quizCardBox')?.remove();
    $('sec-quiz')?.querySelectorAll('#quizCardBox, [data-qopt], #quizRestartBtn').forEach((el) => el.closest('.pin-box')?.remove());
  };

  let rafId = null, resizeBound = false;
  const lerFundo = () => { try { return localStorage.getItem(FUNDO_KEY) || 'estrelas'; } catch { return 'estrelas'; } };
  const pararFundo = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } };

    function iniciarFundo(modo) {
    pararFundo();
    const canvas = $('crt-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if ((document.documentElement.dataset.skin || 'crt') !== 'crt') { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    if (!resizeBound) { resizeBound = true; window.addEventListener('resize', resize, { passive: true }); }
    if (modo === 'nenhum') return ctx.clearRect(0, 0, canvas.width, canvas.height);

    const KAOMOJIS = ['(=^･ω･^=)', '(=①ω①=)', '(^・x・^)', '(=^-ω-^=)', '(=^･^=)', 'ฅ^•ﻌ•^ฅ', '(=｀ω´=)'];
    const CORACOES = ['♥', '♡', '★', '☆', '✧', '✦', '⋆', '˚'];
    const CODIGOS = '01アイウエオカキクケコサシスセソ<>/{}[]#$%*+=⛧';

    const cols = Math.max(12, Math.floor(canvas.width / 18));
    const drops = Array.from({ length: cols }, () => Math.random() * 40);
    const stars = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28 }));
    const gatos = Array.from({ length: 14 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: 0.25 + Math.random() * 0.45,
      fase: Math.random() * Math.PI * 2,
      txt: KAOMOJIS[Math.floor(Math.random() * KAOMOJIS.length)]
    }));
    const simbolos = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: 0.35 + Math.random() * 0.65,
      fase: Math.random() * Math.PI * 2,
      size: 12 + Math.floor(Math.random() * 10),
      txt: CORACOES[Math.floor(Math.random() * CORACOES.length)]
    }));

    const tick = (t) => {
      if ((document.documentElement.dataset.skin || 'crt') !== 'crt') return pararFundo();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cor = getComputedStyle(document.documentElement).getPropertyValue('--green-main').trim() || '#93ba94';
      ctx.fillStyle = cor; ctx.strokeStyle = cor;
      if (modo === 'chuva') {
        ctx.globalAlpha = 0.28; ctx.font = '13px Space Mono, monospace';
        for (let i = 0; i < cols; i++) {
          const ch = CODIGOS[(i * 7 + Math.floor(t * 0.015 + drops[i])) % CODIGOS.length];
          ctx.fillText(ch, i * 18, drops[i] * 16);
          drops[i] += 0.35; if (drops[i] * 16 > canvas.height) drops[i] = 0;
        }
      } else if (modo === 'kaomoji') {
        ctx.font = '14px Space Mono, monospace';
        gatos.forEach((g) => {
          g.y -= g.vy;
          if (g.y < -24) { g.y = canvas.height + 24; g.x = Math.random() * canvas.width; g.txt = KAOMOJIS[Math.floor(Math.random() * KAOMOJIS.length)]; }
          ctx.globalAlpha = 0.24 + 0.14 * Math.sin(t * 0.002 + g.fase);
          ctx.fillText(g.txt, g.x + Math.sin(t * 0.001 + g.fase) * 12, g.y);
        });
      } else if (modo === 'coracoes') {
        simbolos.forEach((s) => {
          s.y -= s.vy;
          if (s.y < -24) { s.y = canvas.height + 24; s.x = Math.random() * canvas.width; s.txt = CORACOES[Math.floor(Math.random() * CORACOES.length)]; }
          ctx.font = `${s.size}px Space Mono, monospace`;
          ctx.globalAlpha = 0.22 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.003 + s.fase));
          ctx.fillText(s.txt, s.x + Math.sin(t * 0.0015 + s.fase) * 10, s.y);
        });
      } else if (modo === 'estrelas') {
        stars.forEach((s) => { ctx.globalAlpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.002 + s.p)); ctx.fillRect(s.x * canvas.width, s.y * canvas.height, 2, 2); });
      } else if (modo === 'grade') {
        ctx.globalAlpha = 0.16;
        for (let x = 0; x < canvas.width; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
        for (let y = 0; y < canvas.height; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
  $('fundoSel')?.addEventListener('change', (e) => {
    try { localStorage.setItem(FUNDO_KEY, e.target.value); } catch {}
    iniciarFundo(e.target.value);
  });

  let secao = 'posts', jogos = null, parar = [], marca = '', escolhidos = [], uidAtivo = null;
  const abertos = new Set(), respostas = {}, pedidas = {};
  const DIA = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function desenharJogos() {
    const box = $('sec-jogo');
    if (!box) return;
    const ativoEl = document.activeElement;
    if (ativoEl && box.contains(ativoEl) && ativoEl.matches('[data-r]')) return;
    const meu = frente(), me = meu ? alter(meu) : null;
    if (!meu || !me) { box.innerHTML = '<div class="empty-box">Selecione um alter na frente.</div>'; return; }
    const m = matches(), lista = (jogos || []).filter((j) => Array.isArray(j.alters) && j.alters.includes(meu) && (j.ts || 0) > Date.now() - 48 * 3600000).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    let html = (jogos || []).some((j) => j.id === `${meu}_${DIA()}`)
      ? '<div class="empty-box">Este alter já criou o jogo de hoje.</div>'
      : `<div class="pin-box"><div class="field-label">CHAMAR MATCHES (ATÉ 4)</div><div class="chip-row">${m.map((a) => `<button type="button" class="chip ${escolhidos.includes(a.id) ? 'active' : ''}" data-quem="${esc(a.id)}">${esc(a.name)}</button>`).join('') || '<span class="field-hint">Nenhum match ainda.</span>'}</div><select id="jogoCat">${Object.keys(NOMES).filter((c) => c !== 'picante' || !ehMenorSafe(me)).map((c) => `<option value="${c}">${NOMES[c]}</option>`).join('')}</select><button type="button" class="btn btn-primary btn-sm" data-jogo="criar">SORTEAR 5 PERGUNTAS</button></div>`;
    const rascunho = {};
    box.querySelectorAll('[data-r]').forEach((i) => { rascunho[`${i.closest('.post')?.dataset.id || ''}_${i.dataset.r}`] = i.value; });
    lista.forEach((j) => {
      const respIds = Array.isArray(j.responderam) ? j.responderam : [], pronto = respIds.length === j.alters.length, respondi = respIds.includes(meu);
      if (!pronto) abertos.add(j.id); else if (abertos.delete(j.id)) window.som?.('match');
      if (pronto && eu()) j.alters.forEach((id) => {
        const k = `${j.id}/${id}`;
        if (pedidas[k]) return;
        pedidas[k] = true;
        sb().from('cel_game_answers').select('answers').eq('game_id', j.id).eq('alter_id', id).maybeSingle().then(({ data, error }) => { if (error) throw error; respostas[k] = Array.isArray(data?.answers) ? data.answers : []; marca = ''; if (secao === 'jogo') desenharJogos(); }).catch(() => { delete pedidas[k]; });
      });
      html += `<div class="post" data-id="${esc(j.id)}"><div class="item-meta">${esc(NOMES[j.categoria] || j.categoria)} • ${j.alters.map((id) => esc(alter(id)?.name || '?') + (respIds.includes(id) ? ' ✓' : ' …')).join(' • ')}</div>` +
        (j.perguntas || []).map((p, i) => `<p><b>${esc(p)}</b></p>` + (pronto ? j.alters.map((id) => `<div>↳ ${esc(alter(id)?.name || '?')}: ${esc(respostas[`${j.id}/${id}`]?.[i] ?? '...')}</div>`).join('') : respondi ? '' : `<input type="text" maxlength="200" data-r="${i}" placeholder="Sua resposta..." />`)).join('') +
        (pronto ? '' : respondi ? '<div class="item-last">As respostas aparecem quando todos responderem.</div>' : '<button type="button" class="btn btn-primary btn-sm" data-jogo="responder">ENVIAR RESPOSTAS</button>') + '</div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-r]').forEach((i) => { const s = rascunho[`${i.closest('.post')?.dataset.id || ''}_${i.dataset.r}`]; if (typeof s === 'string') i.value = s; });
  }

  $('sec-jogo')?.addEventListener('click', async (e) => {
    const b = e.target.closest('button'), meu = frente(), uid = eu();
    if (!b || !meu || !uid) return;
    window.som?.(b.dataset.jogo === 'responder' ? 'curtir' : 'aba');
    if (b.dataset.quem) {
      const id = b.dataset.quem;
      escolhidos = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id].slice(0, 4);
      marca = '';
      desenharJogos();
    } else if (b.dataset.jogo === 'criar') {
      const conv = matches().filter((a) => escolhidos.includes(a.id));
      if (!conv.length) return alert('Escolha pelo menos um match.');
      const cat = $('jogoCat')?.value || 'leve', pool = [...(BANCO[cat] || BANCO.leve)];
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      try {
        const game = { id: `${meu}_${DIA()}`, host: meu, alters: [meu, ...conv.map((a) => a.id)], uids: [...new Set([uid, ...conv.map((a) => a.ownerUid).filter(x => window.CEL_CLOUD?.isUuid?.(x))])], categoria: cat, perguntas: pool.slice(0, 5), responderam: [], ts: Date.now() };
        const { error } = await sb().from('cel_games').insert({ id: game.id, host_alter: game.host, alters: game.alters, uids: game.uids, category: game.categoria, questions: game.perguntas, answered_by: game.responderam, ts: game.ts, owner_uid: uid }, { onConflict: 'id' });
        if (error) throw error;
        escolhidos = []; marca = ''; window.som?.('novo');
      } catch { alert('Não foi possível criar o jogo.'); }
    } else if (b.dataset.jogo === 'responder') {
      const card = b.closest('.post'), id = card?.dataset.id;
      if (!id) return;
      const textos = [...card.querySelectorAll('[data-r]')].map((i) => i.value.trim());
      if (textos.some((t) => !t)) return alert('Responda as 5.');
      try {
        const { error: answerError } = await sb().from('cel_game_answers').upsert({ game_id: id, alter_id: meu, owner_uid: uid, answers: textos, ts: Date.now() }, { onConflict: 'game_id,alter_id' });
        if (answerError) throw answerError;
        const { data: gameRow, error: gameError } = await sb().from('cel_games').select('answered_by').eq('id', id).single();
        if (gameError) throw gameError;
        const { error: updateError } = await sb().from('cel_games').update({ answered_by: [...new Set([...(gameRow.answered_by || []), meu])] }).eq('id', id);
        if (updateError) throw updateError;
      } catch { alert('Não foi possível enviar.'); }
    }
  });

  function renderizarSecaoAtiva() {
    removerQuizRapido();
    const nova = JSON.stringify([secao, frente(), jogos, escolhidos, matches().map((a) => a.id)]);
    if (nova === marca) return;
    marca = nova;
    if (secao === 'jogo') desenharJogos();
  }

  function pararListenersPombal() {
    parar.forEach((fn) => { try { fn(); } catch {} });
    parar = []; jogos = null; marca = '';
  }

  async function carregarJogos() {
    const client = sb(), uid = eu();
    if (!client || !uid) return;
    const { data: rows, error } = await client.from('cel_games').select('*').contains('uids', [uid]).order('ts', { ascending: false }).limit(50);
    if (error) { console.warn('[JOGOS] Falha ao carregar:', error.message); return; }
    jogos = (rows || []).map(r => ({ id:r.id, host:r.host_alter, alters:r.alters || [], uids:r.uids || [], categoria:r.category, perguntas:r.questions || [], responderam:r.answered_by || [], ts:Number(r.ts) || 0 }));
    marca = '';
    if (secao === 'jogo') desenharJogos();
  }

  function iniciarListenersPombal() {
    const uid = eu();
    if (!uid) { if (uidAtivo !== null) { uidAtivo = null; pararListenersPombal(); } return; }
    if (uidAtivo !== uid) { uidAtivo = uid; pararListenersPombal(); }
    if (parar.length) return;
    const channel = sb().channel(`cel-games-${uid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'cel_games' }, carregarJogos).subscribe();
    parar.push(() => sb().removeChannel(channel));
    carregarJogos();
  }

  const mostrar = (q) => {
    secao = q;
    ['posts', 'jogo', 'arcade', 'ranking'].forEach((s) => $('sec-' + s)?.classList.toggle('hidden', s !== q));
    $('sec-quiz')?.classList.toggle('hidden', q !== 'jogo');
    $('sec-semana')?.classList.toggle('hidden', q !== 'ranking');
    document.querySelectorAll('[data-sec]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.sec === q));
    marca = '';
    renderizarSecaoAtiva();
  };

  document.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { window.som?.('aba'); mostrar(b.dataset.sec); }));

  window.CEL_QUIZ = {
    iniciarFundo, pararFundo, lerFundo, pararListenersPombal,
    renderQuiz: () => {
      removerQuizRapido();
      iniciarListenersPombal();
      if (secao === 'jogo') desenharJogos();
      if (secao === 'ranking') window.CEL_RANKINGS?.refresh?.();
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    removerQuizRapido();
    if ($('fundoSel')) $('fundoSel').value = lerFundo();
    iniciarFundo(lerFundo());
  });

  setInterval(() => {
    const skin = document.documentElement.dataset.skin || 'crt';
    if (skin === 'crt' && !rafId) iniciarFundo(lerFundo());
    else if (skin !== 'crt' && rafId) pararFundo();
    if (!eu()) { if (uidAtivo !== null) { uidAtivo = null; pararListenersPombal(); } return; }
    if ($('tab-mural')?.classList.contains('hidden')) return;
    removerQuizRapido();
    iniciarListenersPombal();
    renderizarSecaoAtiva();
  }, 1800);
})();
