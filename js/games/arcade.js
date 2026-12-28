/**
 * CELESTIALS — Módulo Arcade (Tetris, Campo Minado e Damas)
 * Fase 1: Remoção de Paciência, multiplayer em tempo real (Firestore Transactions),
 * limpeza segura de listeners/timers e adaptação visual às 4 skins (CRT, Aero, Darksynth, Bitwave).
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const raiz = $('sec-arcade');
  if (!raiz) return;

  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const col = () => firebase.firestore().collection('partidas');
  const D = () => window.CEL.data;
  const frente = () => window.CEL.state.frontingId;
  const alter = (id) => D().alters.find((a) => a.id === id) || null;
  const matches = () => {
    const id = frente();
    const sw = D().swipes;
    const me = alter(id);
    if (!me) return [];
    return D().alters.filter(
      (a) =>
        a.id !== id &&
        sw[id]?.[a.id] === 'like' &&
        sw[a.id]?.[id] === 'like' &&
        window.ehMenor(a) === window.ehMenor(me)
    );
  };

  const rnd = (n) => Math.floor(Math.random() * n);
  const hoje = () => new Date().toLocaleDateString('sv-SE');
  const semana = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString('sv-SE');
  };

  const AJUDA = {
    tetris:
      'Complete linhas inteiras. ← → movem, ↻ gira, ⤓ derruba. Em dupla, cada linha feita manda lixo ao outro; perde quem encher primeiro.',
    minado:
      'Abra todas as casas sem mina. O número indica minas em volta. Alterne entre abrir e marcar bandeira. Em dupla, o tabuleiro é compartilhado em tempo real.',
    damas:
      '● começa. Peças andam na diagonal e capturam pulando (também para trás). Captura é obrigatória. Na última fileira vira dama.'
  };

  let jogo = '';
  let par = '';
  let partida = null;
  let unsubPartida = null;
  let limparTimer = () => {};
  let localState = null;
  let nLocal = 0;
  let resultadoMostrado = '';
  let atualizarTela = () => {};

  const idPartida = () => `${jogo}_${[frente(), par].sort().join('__')}`;
  const meuIdx = () => (partida ? partida.alters.indexOf(frente()) : -1);

  // Lê as cores ativas da skin atual para desenhar o canvas do Tetris com contraste
  function getSkinColors() {
    const cs = getComputedStyle(document.documentElement);
    const skin = document.documentElement.dataset.skin || 'crt';
    const primary = cs.getPropertyValue('--green-main').trim() || '#93ba94';
    const bright = cs.getPropertyValue('--green-bright').trim() || '#b5d6b2';
    const bg =
      skin === 'aero'
        ? 'rgba(255, 255, 255, 0.72)'
        : skin === 'darksynth'
        ? '#0D061A'
        : skin === 'bitwave'
        ? '#06081A'
        : '#030603';
    const grid =
      skin === 'aero'
        ? 'rgba(11, 95, 165, 0.14)'
        : skin === 'darksynth'
        ? 'rgba(254, 110, 240, 0.16)'
        : skin === 'bitwave'
        ? 'rgba(9, 251, 255, 0.16)'
        : 'rgba(147, 186, 148, 0.12)';
    const block =
      skin === 'aero'
        ? cs.getPropertyValue('--aero-deep').trim() || '#0b5fa5'
        : skin === 'darksynth'
        ? '#F10393'
        : skin === 'bitwave'
        ? '#09FBFF'
        : primary;
    const garbage =
      skin === 'aero' ? '#64748b' : skin === 'darksynth' ? '#8B0535' : skin === 'bitwave' ? '#D403E1' : '#566b59';

    return { bg, grid, block, garbage, bright };
  }

  function placarTx(fn) {
    const id = frente();
    if (!id || !eu()) return Promise.resolve(true);
    const ref = firebase.firestore().doc(`placar/${id}`);
    return firebase
      .firestore()
      .runTransaction(async (t) => {
        const snap = await t.get(ref);
        const p = snap.data() || {};
        if (p.semana !== semana()) {
          p.semana = semana();
          p.vitorias = {};
        }
        if (p.dia !== hoje()) {
          p.dia = hoje();
          p.usos = {};
        }
        p.vistos = p.vistos || {};
        p.venceu = p.venceu || {};
        const ok = fn(p);
        t.set(ref, p);
        return ok;
      })
      .catch((err) => {
        console.warn('placar:', err);
        return true;
      });
  }

  const registrarUso = (j, n) =>
    placarTx((p) => {
      if (p.vistos[j] === n) return true;
      if ((p.usos[j] || 0) >= 3) return false;
      p.usos[j] = (p.usos[j] || 0) + 1;
      p.vistos[j] = n;
      return true;
    });

  function mostrarResultado(venceu, n) {
    const chave = `${jogo}_${n}`;
    if (resultadoMostrado === chave) return;
    resultadoMostrado = chave;
    const jogoAtual = jogo;

    if (venceu) {
      window.som?.('match');
      placarTx((p) => {
        if (p.venceu[jogoAtual] !== n) {
          p.venceu[jogoAtual] = n;
          p.vitorias[jogoAtual] = (p.vitorias[jogoAtual] || 0) + 1;
        }
      });
      return;
    }

    window.som?.('derrota');
    const overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.innerHTML = `
      <div class="loading-box">
        <div class="loading-symbol">☠</div>
        <div class="section-title">SINAL PERDIDO</div>
        <p style="margin:8px 0 14px;font-size:12px;">Respira. Seu terminal ainda está aceso.</p>
        <button type="button" class="btn btn-primary">CONTINUAR</button>
      </div>`;
    overlay.querySelector('button').onclick = () => overlay.remove();
    document.body.appendChild(overlay);
  }

  const SEM_PARTIDAS = '<div class="empty-box">Este alter já usou as 3 partidas de hoje neste jogo.</div>';

  function sair() {
    limparTimer();
    limparTimer = () => {};
    if (unsubPartida) {
      unsubPartida();
      unsubPartida = null;
    }
    partida = null;
    atualizarTela = () => {};
  }

  function menu() {
    sair();
    jogo = '';
    par = '';
    raiz.innerHTML = [
      ['tetris', '▦ Tetris (1 ou 2)'],
      ['minado', '✹ Campo minado (1 ou 2)'],
      ['damas', '♥● Damas (2)']
    ]
      .map(([id, label]) => `<button type="button" class="btn" data-j="${id}">${label}</button>`)
      .join('');
  }

  const topoHtml = () => `
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button type="button" class="btn btn-sm" data-j="menu">← JOGOS</button>
      <button type="button" class="btn btn-sm" data-ajuda>ⓘ COMO JOGAR</button>
    </div>
    <div class="empty-box hidden" style="margin-top:6px;">${AJUDA[jogo] || ''}</div>`;

  function sala() {
    sair();
    const listaMatches = matches();
    raiz.innerHTML = `
      ${topoHtml()}
      <select id="parSel">
        ${jogo === 'damas' ? '<option value="">Escolha um match...</option>' : '<option value="">Jogar só</option>'}
        ${listaMatches.map((a) => `<option value="${a.id}" ${a.id === par ? 'selected' : ''}></option>`).join('')}
      </select>
      <button type="button" class="btn btn-primary btn-sm" id="novaPartida">NOVA PARTIDA</button>
      <div id="mesa"></div>`;

    listaMatches.forEach((a, i) => {
      $('parSel').options[i + 1].textContent = `Com ${a.name}`;
    });

    $('parSel').onchange = (e) => {
      par = e.target.value;
      sala();
    };
    $('novaPartida').onclick = novaPartida;

    if (!par) return;
    if (!eu()) {
      $('mesa').innerHTML = '<div class="empty-box">Faça login para jogar em dupla.</div>';
      return;
    }

    unsubPartida = col()
      .where('uids', 'array-contains', eu())
      .onSnapshot(
        (snap) => {
          const doc = snap.docs.find((x) => x.id === idPartida());
          const antesN = partida?.n;
          partida = doc ? doc.data() : null;
          if (!partida) {
            $('mesa').innerHTML = '<div class="empty-box">Toque em NOVA PARTIDA para convidar.</div>';
            return;
          }
          if (antesN !== partida.n) iniciar();
          else atualizarTela();
        },
        (err) => console.warn('Erro listener partida:', err)
      );
  }

  function estadoInicial() {
    if (jogo === 'damas') {
      return {
        t: Array.from({ length: 64 }, (_, i) =>
          ((i >> 3) + i) % 2 === 0 ? '.' : i < 24 ? 'o' : i >= 40 ? 'x' : '.'
        ).join(''),
        vez: 'x',
        preso: -1
      };
    }
    if (jogo === 'minado') {
      return { minas: [], abertas: [], marcas: [], fim: '' };
    }
    return {};
  }

  function novaPartida() {
    if (!par) {
      if (jogo !== 'damas') {
        nLocal = Date.now();
        iniciar();
      }
      return;
    }
    if (partida && !confirm('Começar de novo? A partida atual será substituída.')) return;
    const alvo = alter(par);
    if (!alvo) return;
    const uids = [...new Set([eu(), alvo.ownerUid].filter(Boolean))];
    col()
      .doc(idPartida())
      .set({
        alters: [frente(), par],
        uids,
        n: Date.now(),
        estado: estadoInicial()
      })
      .catch((err) => {
        console.warn(err);
        alert('Não foi possível criar a partida.');
      });
  }

  async function iniciar() {
    limparTimer();
    limparTimer = () => {};
    const jAtual = jogo;
    const pAtual = par;
    const nAtual = par ? partida?.n : nLocal;
    const mesa = $('mesa');
    if (mesa) mesa.innerHTML = '<div class="empty-box">Abrindo partida...</div>';

    const ok = await registrarUso(jAtual, nAtual);
    if (jAtual !== jogo || pAtual !== par || !$('mesa')) return;

    if (!ok) {
      atualizarTela = () => {};
      $('mesa').innerHTML = SEM_PARTIDAS;
      return;
    }

    if (jogo === 'tetris') {
      iniciarTetris();
      return;
    }
    localState = par ? null : estadoInicial();
    atualizarTela = jogo === 'damas' ? renderDamas : renderMinado;
    atualizarTela();
  }

  const getEstado = () => (par ? partida?.estado : localState);

  function mutarEstado(fn) {
    if (!par) {
      fn(localState);
      atualizarTela();
      return;
    }
    const ref = col().doc(idPartida());
    firebase
      .firestore()
      .runTransaction(async (t) => {
        const snap = await t.get(ref);
        if (!snap.exists) return;
        const est = JSON.parse(JSON.stringify(snap.data().estado || estadoInicial()));
        fn(est);
        t.update(ref, { estado: est });
      })
      .catch((err) => console.warn('Erro transação jogo:', err));
  }

  // ===== CAMPO MINADO (1 ou 2 jogadores) =====
  let modoBandeira = false;
  const vizinhos = (i) =>
    [-1, 0, 1]
      .flatMap((a) => [-1, 0, 1].map((b) => [(i >> 3) + a, (i & 7) + b]))
      .filter(([l, c]) => l >= 0 && l < 8 && c >= 0 && c < 8)
      .map(([l, c]) => l * 8 + c);

  function renderMinado() {
    const e = getEstado();
    const mesa = $('mesa');
    if (!e || !mesa) return;

    const abertas = e.abertas || [];
    const minas = e.minas || [];
    const marcas = e.marcas || [];

    mesa.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <button type="button" class="btn btn-sm" id="bandeira">${modoBandeira ? '⚑ MARCANDO' : '⛏ ABRINDO'}</button>
        <span class="item-meta">${e.fim || `${abertas.length}/54`}</span>
      </div>
      <div class="tab8">
        ${Array.from({ length: 64 }, (_, i) => {
          const aberta = abertas.includes(i);
          const mina = minas.includes(i);
          const n = vizinhos(i).filter((v) => minas.includes(v)).length;
          return `<button type="button" data-c="${i}" class="${aberta ? 'aberta' : ''}">${
            e.fim && mina ? '✹' : aberta ? n || '' : marcas.includes(i) ? '⚑' : ''
          }</button>`;
        }).join('')}
      </div>`;

    if (e.fim) mostrarResultado(e.fim === 'VITÓRIA!', par ? partida.n : nLocal);

    $('bandeira').onclick = () => {
      modoBandeira = !modoBandeira;
      renderMinado();
    };

    mesa.querySelectorAll('[data-c]').forEach((btn) => {
      btn.onclick = () =>
        mutarEstado((s) => {
          s.minas = s.minas || [];
          s.abertas = s.abertas || [];
          s.marcas = s.marcas || [];
          const i = +btn.dataset.c;
          if (s.fim || s.abertas.includes(i)) return;
          if (modoBandeira) {
            s.marcas = s.marcas.includes(i) ? s.marcas.filter((x) => x !== i) : [...s.marcas, i];
            return;
          }
          if (s.marcas.includes(i)) return;
          while (s.minas.length < 10) {
            const m = rnd(64);
            if (!vizinhos(i).includes(m) && !s.minas.includes(m)) s.minas.push(m);
          }
          if (s.minas.includes(i)) {
            s.fim = 'BOOM!';
            return;
          }
          const fila = [i];
          while (fila.length) {
            const c = fila.pop();
            if (s.abertas.includes(c)) continue;
            s.abertas.push(c);
            if (!vizinhos(c).some((v) => s.minas.includes(v))) fila.push(...vizinhos(c));
          }
          window.som?.('curtir');
          if (s.abertas.length >= 54) s.fim = 'VITÓRIA!';
        });
    });
  }

  // ===== DAMAS (2 jogadores) =====
  let selDama = -1;
  function lancesDama(t, i) {
    const p = t[i];
    const lado = p.toLowerCase();
    const dama = p !== lado;
    const dir = lado === 'x' ? -1 : 1;
    const saida = [];
    for (const [dl, dc] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1]
    ]) {
      let l = (i >> 3) + dl;
      let c = (i & 7) + dc;
      let comida = -1;
      while (l >= 0 && l < 8 && c >= 0 && c < 8) {
        const j = l * 8 + c;
        if (t[j] === '.') {
          if (comida >= 0) saida.push({ para: j, comida });
          else if (dama || dl === dir) saida.push({ para: j, comida: -1 });
          if (!dama) break;
        } else {
          if (comida >= 0 || t[j].toLowerCase() === lado) break;
          comida = j;
        }
        l += dl;
        c += dc;
      }
    }
    return saida;
  }

  function validosDama(s, i) {
    if (!s.t || s.t[i].toLowerCase() !== s.vez || (s.preso >= 0 && s.preso !== i)) return [];
    const temCaptura = [...s.t].some(
      (p, k) => p.toLowerCase() === s.vez && lancesDama(s.t, k).some((m) => m.comida >= 0)
    );
    return lancesDama(s.t, i).filter((m) => !temCaptura || m.comida >= 0);
  }

  function renderDamas() {
    const s = getEstado();
    const mesa = $('mesa');
    if (!s || !s.t || !mesa) return;
    const meu = meuIdx() === 0 ? 'x' : 'o';
    const vivo = [...s.t].some((p, k) => p.toLowerCase() === s.vez && lancesDama(s.t, k).length);
    const destinos = selDama >= 0 ? validosDama(s, selDama).map((m) => m.para) : [];

    mesa.innerHTML = `
      <div class="item-meta">
        Você: ${meu === 'x' ? '●' : '♥'} • ${
          !vivo ? (s.vez === meu ? 'VOCÊ PERDEU' : 'VOCÊ VENCEU!') : s.vez === meu ? 'SUA VEZ' : 'VEZ DO MATCH'
        }
      </div>
      <div class="tab8">
        ${[...s.t]
          .map(
            (p, i) =>
              `<button type="button" data-c="${i}" class="${((i >> 3) + i) % 2 ? '' : 'aberta'} ${
                i === selDama || destinos.includes(i) ? 'sel' : ''
              }">${p === '.' ? '' : p.toLowerCase() === 'x' ? '●' : '♥'}${
                p !== '.' && p !== p.toLowerCase() ? '<sup>♛</sup>' : ''
              }</button>`
          )
          .join('')}
      </div>`;

    if (!vivo) mostrarResultado(s.vez !== meu, partida.n);

    mesa.querySelectorAll('[data-c]').forEach((btn) => {
      btn.onclick = () => {
        const i = +btn.dataset.c;
        if (s.vez !== meu) return;
        if (!destinos.includes(i)) {
          selDama = validosDama(s, i).length ? i : -1;
          renderDamas();
          return;
        }
        const de = selDama;
        selDama = -1;
        window.som?.('curtir');
        mutarEstado((e) => {
          const m = validosDama(e, de).find((x) => x.para === i);
          if (!m) return;
          const t = [...e.t];
          t[i] = t[de];
          t[de] = '.';
          if (m.comida >= 0) t[m.comida] = '.';
          e.t = t.join('');
          if (m.comida >= 0 && lancesDama(e.t, i).some((x) => x.comida >= 0)) {
            e.preso = i;
            return;
          }
          if ((t[i] === 'x' && i < 8) || (t[i] === 'o' && i >= 56)) {
            t[i] = t[i].toUpperCase();
            e.t = t.join('');
          }
          e.preso = -1;
          e.vez = e.vez === 'x' ? 'o' : 'x';
        });
      };
    });
  }

  // ===== TETRIS (1 ou 2 jogadores) =====
  function iniciarTetris() {
    const mesa = $('mesa');
    if (!mesa) return;
    const L = 10;
    const A = 18;
    const PECAS = [
      ['1111'],
      ['11', '11'],
      ['010', '111'],
      ['100', '111'],
      ['001', '111'],
      ['110', '011'],
      ['011', '110']
    ];

    mesa.innerHTML = `
      <div id="tInfo" class="item-meta"></div>
      <div style="display:flex;gap:10px;justify-content:center;align-items:flex-start;margin-top:6px;">
        <canvas id="tMeu" width="180" height="324" style="border:2px solid var(--green-main);display:block;border-radius:4px;"></canvas>
        <canvas id="tOutro" width="70" height="126" class="${par ? '' : 'hidden'}" style="border:1px solid var(--green-sage);display:block;border-radius:4px;"></canvas>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;">
        ${[
          ['e', '←'],
          ['g', '↻'],
          ['d', '→'],
          ['q', '⤓']
        ]
          .map(([k, label]) => `<button type="button" class="btn" data-t="${k}">${label}</button>`)
          .join('')}
      </div>`;

    const grade = Array.from({ length: A }, () => Array(L).fill(0));
    const idJogo = par ? partida.n : nLocal;
    let p;
    let x = 3;
    let y = 0;
    let linhas = 0;
    let enviado = 0;
    let recebido = 0;
    let fim = false;
    let ganhou = false;

    const bate = (f, px, py) =>
      f.some((r, i) =>
        r.some((v, j) => v && (px + j < 0 || px + j >= L || py + i >= A || grade[py + i][px + j]))
      );

    const desenharCanvas = (id, g, lado) => {
      const cv = $(id);
      const ctx = cv?.getContext('2d');
      if (!ctx) return;
      const colors = getSkinColors();
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, L * lado, A * lado);
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      for (let r = 0; r < A; r++) {
        for (let c = 0; c < L; c++) {
          ctx.strokeRect(c * lado, r * lado, lado, lado);
          if (g[r][c] === 1) {
            ctx.fillStyle = colors.block;
            ctx.fillRect(c * lado + 1, r * lado + 1, lado - 2, lado - 2);
          } else if (g[r][c] === 2) {
            ctx.fillStyle = colors.garbage;
            ctx.fillRect(c * lado + 1, r * lado + 1, lado - 2, lado - 2);
          }
        }
      }
    };

    const render = () => {
      const g = grade.map((r) => [...r]);
      if (!fim && p) {
        p.forEach((r, i) =>
          r.forEach((v, j) => {
            if (v && g[y + i]) g[y + i][x + j] = 1;
          })
        );
      }
      desenharCanvas('tMeu', g, 18);
      const info = $('tInfo');
      if (info) {
        info.textContent =
          `Linhas: ${linhas}` + (ganhou ? ' • VOCÊ VENCEU!' : fim ? ' • FIM DE JOGO' : '');
      }
    };

    const enviarEstado = () => {
      if (!par || !partida) return;
      const idx = meuIdx();
      if (idx < 0) return;
      col()
        .doc(idPartida())
        .update({
          [`estado.p${idx}`]: {
            n: partida.n,
            g: grade.map((r) => r.map((v) => (v ? 1 : 0)).join('')),
            lixo: enviado,
            fim
          }
        })
        .catch(() => {});
    };

    const novaPeca = () => {
      p = PECAS[rnd(PECAS.length)].map((r) => [...r].map(Number));
      x = 3;
      y = 0;
      if (bate(p, x, y)) {
        fim = true;
        mostrarResultado(false, idJogo);
      }
    };

    const fixar = () => {
      p.forEach((r, i) =>
        r.forEach((v, j) => {
          if (v && grade[y + i]) grade[y + i][x + j] = 1;
        })
      );
      let feitas = 0;
      for (let i = A - 1; i >= 0; i--) {
        if (grade[i].every(Boolean)) {
          grade.splice(i, 1);
          grade.unshift(Array(L).fill(0));
          feitas++;
          i++;
        }
      }
      if (feitas) {
        linhas += feitas;
        enviado += feitas;
        window.som?.('curtir');
      }
      novaPeca();
      enviarEstado();
    };

    const mover = (k) => {
      if (fim) return;
      if (k === 'e' && !bate(p, x - 1, y)) x--;
      if (k === 'd' && !bate(p, x + 1, y)) x++;
      if (k === 'g') {
        const girada = p[0].map((_, j) => p.map((r) => r[j]).reverse());
        if (!bate(girada, x, y)) p = girada;
      }
      if (k === 'q') {
        while (!bate(p, x, y + 1)) y++;
        fixar();
      }
      if (k === 'b') {
        if (!bate(p, x, y + 1)) y++;
        else fixar();
      }
      render();
    };

    atualizarTela = () => {
      if (!par || !partida) return;
      const o = partida.estado?.[`p${1 - meuIdx()}`];
      if (!o || o.n !== partida.n) return;
      if (Array.isArray(o.g)) {
        desenharCanvas(
          'tOutro',
          o.g.map((r) => [...r].map(Number)),
          7
        );
      }
      while (recebido < (o.lixo || 0) && !fim) {
        recebido++;
        const buraco = rnd(L);
        grade.shift();
        grade.push(Array.from({ length: L }, (_, j) => (j === buraco ? 0 : 2)));
        while (y > 0 && bate(p, x, y)) y--;
      }
      if (o.fim && !fim) {
        fim = true;
        ganhou = true;
        mostrarResultado(true, idJogo);
      }
      render();
    };

    mesa.querySelectorAll('[data-t]').forEach((b) => {
      b.onclick = () => mover(b.dataset.t);
    });

    novaPeca();
    render();
    atualizarTela();

    const timer = setInterval(() => {
      if (!document.hidden && !raiz.classList.contains('hidden') && !$('tab-mural').classList.contains('hidden')) {
        mover('b');
      }
    }, 600);
    limparTimer = () => clearInterval(timer);
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-j]');
    if (b) {
      window.som?.('aba');
      if (b.dataset.j === 'menu') {
        menu();
        return;
      }
      jogo = b.dataset.j;
      par = '';
      sala();
      return;
    }
    const ajuda = e.target.closest('[data-ajuda]');
    if (ajuda) {
      ajuda.parentElement.nextElementSibling?.classList.toggle('hidden');
    }
  });

  // Atualiza placar semanal nos cards de Matches
  const NOMES_JOGOS = { tetris: 'Tetris', minado: 'Minado', damas: 'Damas' };
  const placares = {};
  const ouvindoPlacar = {};
  setInterval(() => {
    if (!eu() || $('tab-matches')?.classList.contains('hidden')) return;
    $('matchesList')
      ?.querySelectorAll('.open-chat-btn')
      .forEach((b) => {
        const id = b.dataset.id;
        if (!ouvindoPlacar[id]) {
          ouvindoPlacar[id] = firebase
            .firestore()
            .doc(`placar/${id}`)
            .onSnapshot(
              (d) => {
                placares[id] = d.data();
              },
              () => {
                delete ouvindoPlacar[id];
              }
            );
        }
        const p = placares[id];
        const info = b.closest('.item-card')?.querySelector('.item-info');
        if (!info) return;
        const texto =
          p?.semana === semana()
            ? Object.entries(p.vitorias || {})
                .map(([j, v]) => `${NOMES_JOGOS[j] || j} ${v}`)
                .join(' • ')
            : '';
        let linha = info.querySelector('.placar');
        if (!texto) {
          linha?.remove();
          return;
        }
        if (!linha) {
          linha = document.createElement('div');
          linha.className = 'item-meta placar';
          info.appendChild(linha);
        }
        linha.textContent = `🏆 Semana: ${texto}`;
      });
  }, 1500);

  menu();
  document.querySelectorAll('[data-sec]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.sec === 'arcade') menu();
      else sair();
    });
  });
  $('frontingSelect')?.addEventListener('change', menu);
})();
