(function () {
  'use strict';

  const GENDERS = ['Homem', 'Mulher', 'Não Binário'];
  const INTERESTS = ['Amizade', 'Família', 'Namoro', 'Algo casual', 'Ficante fixo', 'Só sexo', 'Qualquer um'];
  const MONO_OPTS = ['Mono', 'N-mono'];
  const OPEN_OPTS = ['Fechadas', 'Abertas', 'Flexível', 'Marmita', 'Couple x Couple'];
  const ABO_ROLES = ['Alfa', 'Beta', 'Ômega', 'Outros'];
  const ABO_HEATS = ['Sim', 'Sim, tomo inibidores', 'Sim, tomo bloqueadores', 'Não'];
  const PEACE_COFFIN_MULTI = ['🍕', '🐾', '💀', 'Estou aberto'];
  const PEACE_COFFIN_EXCLUSIVE = ['❌'];
  const POSITION_OPTS = ['Top', 'Bottom', 'Flex'];
  const VANILLA_OPTS = ['Vanilla', 'BDSM'];
  const BDSM_ROLE_OPTS = ['Dom', 'Sub', 'Switch', 'Nenhum', 'Outros'];
  const GOSTOS = [
    'Jogos de tabuleiro', 'Videogames', 'Filmes', 'Séries', 'Música', 'Redes sociais',
    'Atualidades', 'Livros', 'Animes', 'Arte', 'Religiosidade', 'Bruxaria', 'RPG',
    'Mitologia', 'Astrologia', 'Terror', 'Cosplay', 'Escrita', 'Fotografia', 'Dança',
    'Artesanato', 'Moda', 'Culinária', 'Animais', 'Natureza', 'Esportes', 'Tecnologia',
    'Ciência', 'História', 'Viagens'
  ];
  const LOADER_ICONS = ['🪽', '🕯️', '<(￣︶￣)>', '⛧'];
  const SUPER_LIMIT = 5;

  const $ = (id) => document.getElementById(id);
  const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const chatKey = (a, b) => [a, b].sort().join('__');

  const data = { pins: {}, alters: [], swipes: {}, chats: {} };
  const Storage = { save: (d) => Nuvem.salvar(d) };
  const state = {
    loggedSystem: null, frontingId: null, activeTab: 'discover', activeMuralSec: 'posts',
    photoIdx: 0, activeInfoId: null, activeInfoTab: 'sobre', activeFormTab: 'sobre',
    activeChatPeerId: null, lastMatchedPeerId: null, savingAlter: false, libraryPage: 1,
    filters: { minAge: 0, maxAge: 100, gender: 'Todos', interest: 'Todos' },
    draftFilters: { minAge: 0, maxAge: 100, gender: 'Todos', interest: 'Todos' },
    form: {
      photos: [], monoType: '', openType: '', interests: ['Amizade'],
      aboRole: 'Beta', aboHeat: 'Não', peaceCoffin: [],
      position: 'Flex', vanillaBdsm: 'Vanilla', bdsmRole: 'Nenhum'
    }
  };

  window.CEL = { state, data };

  let superes = {};
  let extra = { sex: 'Todas', gosto: 'Todos' };
  let rasc = { ...extra };
  let semente = Math.random() * 2 ** 32 | 0;
  let deckGeracao = 0;
  let linguas = [];
  let gostos = [];

  const getMyAlters = () => data.alters.filter((a) => a.system === state.loggedSystem);
  const getAlter = (id) => data.alters.find((a) => a.id === id) || null;
  const reembaralharDeck = () => { semente = Math.random() * 2 ** 32 | 0; deckGeracao += 1; state.photoIdx = 0; };

  function compressImageFile(file, maxSize = 360, quality = 0.58) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Imagem inválida'));
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > h && w > maxSize) { h = Math.round((h * maxSize) / w); w = maxSize; }
          else if (h >= w && h > maxSize) { w = Math.round((w * maxSize) / h); h = maxSize; }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const UI = {
    _t: null,
    toast(msg) {
      const el = $('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._t);
      this._t = setTimeout(() => el.classList.add('hidden'), 2600);
    },
    withLoader(msg, task, delay = 300) {
      $('loadingIcon').textContent = LOADER_ICONS[Math.floor(Math.random() * LOADER_ICONS.length)];
      $('loadingText').textContent = msg;
      $('loadingOverlay').classList.remove('hidden');
      setTimeout(() => { try { task(); } finally { $('loadingOverlay').classList.add('hidden'); } }, delay);
    },
    renderChips(containerId, options, selectedValue, onSelect, isMulti = false) {
      const box = $(containerId);
      if (!box) return;
      box.innerHTML = options.map((opt) => {
        const active = isMulti ? Array.isArray(selectedValue) && selectedValue.includes(opt) : selectedValue === opt;
        return `<button type="button" class="chip ${active ? 'active' : ''}" data-val="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`;
      }).join('');
      box.querySelectorAll('.chip').forEach((btn) => btn.addEventListener('click', () => onSelect(btn.dataset.val)));
    }
  };

  $('btnAbaInfo')?.addEventListener('click', () => $('abaAjuda')?.classList.toggle('hidden'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => window.som?.('aba')));
  $('openCreateAlterBtn')?.addEventListener('click', () => window.som?.('novo'));
  $('btnPass')?.addEventListener('click', () => window.som?.('passar'));
  ['btnLike', 'btnSuper'].forEach((i) => $(i)?.addEventListener('click', () => window.som?.('curtir')));
  if ($('matchModal')) {
    new MutationObserver(() => { if (!$('matchModal').classList.contains('hidden')) window.som?.('match'); }).observe($('matchModal'), { attributes: true });
  }

  function abrir(sys) {
    state.loggedSystem = sys;
      const uid = window.CEL_CLOUD?.uid?.();
    if (uid && window.SUPA) window.SUPA.from('limites').select('por_perfil').eq('owner_uid', uid).maybeSingle().then(({ data }) => { superes = data?.por_perfil || {}; }).catch(() => {});
    if ($('syncStatusText')) $('syncStatusText').textContent = 'SUPABASE';
    $('loginError')?.classList.add('hidden');
    $('loginScreen')?.classList.add('hidden');
    $('appShell')?.classList.remove('hidden');
    if ($('loggedSystemBadge')) $('loggedSystemBadge').textContent = 'SYS: ' + sys.toUpperCase();
    if ($('librarySystemName')) $('librarySystemName').textContent = sys;
    if ($('loginPinInput')) $('loginPinInput').value = '';
    switchTab('discover');
  }

  function initAuth() {
    Nuvem.retomar(abrir);
    $('loginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        abrir(await Nuvem.entrar($('loginEmail').value.trim(), $('loginPinInput').value));
      } catch {
        if ($('loginError')) { $('loginError').textContent = 'E-mail ou senha incorretos.'; $('loginError').classList.remove('hidden'); }
      }
    });
    $('logoutBtn')?.addEventListener('click', async () => {
      UI.toast('SALVANDO ANTES DE SAIR...');
      const ok = await Promise.race([Nuvem.pendente().then(() => true), new Promise((r) => setTimeout(() => r(false), 8000))]);
      if (ok || confirm('Ainda há dados não salvos. Sair mesmo assim?')) {
        await Nuvem.sair?.();
        location.reload();
      }
    });
    $('frontingSelect')?.addEventListener('change', (e) => { state.frontingId = e.target.value; reembaralharDeck(); renderAll(); });
    document.querySelectorAll('.nav-btn').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  }

  const TEMAS = {
    oliva: ['Verde oliva', '#a3ad6f', '#c5ce96'], neon: ['Verde neon', '#45f76a', '#52ff73'],
    claro: ['Verde claro', '#93ba94', '#b5d6b2'], amarelo: ['Amarelo', '#e3d58a', '#f3e8ac'],
    azul: ['Azul claro', '#8fc3e3', '#b6dcf3'], lilas: ['Lilás', '#b9a3e3', '#d4c4f2'],
    vermelho: ['Vermelho claro', '#ee8b86', '#f7aca8'], rosa: ['Rosa claro', '#eba6c4', '#f6c5da'],
    laranja: ['Laranja', '#eda66b', '#f7c49a'], turquesa: ['Turquesa', '#76cfc4', '#a6e6de'],
    prata: ['Prata', '#c3c8d1', '#e2e5ea'], magenta: ['Magenta', '#d67fd0', '#eaaae5']
  };
  const temaKey = () => 'celestials_tema_' + (state.loggedSystem || 'ultimo');
  const lerTema = () => { try { return localStorage.getItem(temaKey()) || 'oliva'; } catch { return 'oliva'; } };
  function aplicarTema(id) {
    const [, main, bright] = TEMAS[id] || TEMAS.oliva;
    const mix = (p, base = '#000') => `color-mix(in srgb, ${main} ${p}%, ${base})`;
    const vars = {
      '--green-main': main, '--green-bright': bright, '--green-dim': mix(85), '--green-sage': mix(55),
      '--green-border': mix(28), '--rgb': [1, 3, 5].map((i) => parseInt(main.slice(i, i + 2), 16)).join(', '),
      '--green-glow': 'rgba(var(--rgb), 0.18)', '--text-main': mix(18, '#e8e8e8'), '--text-muted': mix(40, '#888'),
      '--bg-void': '#000', '--bg-panel': mix(3, '#050505'), '--bg-panel-alt': mix(6, '#090909'), '--bg-input': '#000'
    };
    Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  }
  function renderThemes() {
    const box = $('themeList');
    if (!box) return;
    box.innerHTML = Object.entries(TEMAS).map(([id, t]) => `<button type="button" class="btn btn-sm ${lerTema() === id ? 'btn-primary' : ''}" data-tema="${id}"><span style="color:${t[1]};font-size:17px;line-height:1">♥</span>${t[0]}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        try { localStorage.setItem(temaKey(), b.dataset.tema); localStorage.setItem('celestials_tema_ultimo', b.dataset.tema); } catch {}
        aplicarTema(b.dataset.tema);
        renderThemes();
      };
    });
  }
  window.aplicarTema = aplicarTema;
  window.lerTema = lerTema;
  aplicarTema(lerTema());

  const niver = (a) => {
    const d = new Date(), hoje = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return a && String(a.niver || '').slice(5) === hoje ? ' 🎂' : '';
  };
  const cor = (a) => (/^#[0-9a-f]{6}$/i.test(a?.favColor || '') ? a.favColor : 'var(--green-main)');
  const moldura = (a) => `border:3px solid ${cor(a)};box-shadow:0 0 8px ${cor(a)}`;

  function switchTab(tab) {
    state.activeTab = tab;
    const ABAS = {
      discover: ['DESCOBRIR', 'Conheça perfis de outros sistemas e escolha passar ou curtir.'],
      matches: ['MATCHES', 'Quem curtiu e foi curtido por quem está na frente. Aqui ficam os chats, que duram 5 dias.'],
      mural: ['POMBAL', 'Posts anônimos: cada um é um emoji secreto. Somem em até 12 horas. Quiz e jogos são entre matches.'],
      library: ['BIBLIOTECA', 'Os perfis do seu sistema: crie, edite ou apague.'],
      settings: ['AJUSTES', 'Cores, som, backup e conta.']
    };
    const titulo = $('abaTitulo');
    if (titulo && ABAS[tab]) {
      titulo.textContent = ABAS[tab][0];
      const svg = document.querySelector(`.nav-btn[data-tab="${tab}"] svg`);
      if (svg) titulo.insertAdjacentHTML('afterbegin', svg.outerHTML + ' ');
    }
    if ($('abaAjuda')) { $('abaAjuda').textContent = ABAS[tab]?.[1] || ''; $('abaAjuda').classList.add('hidden'); }
    const area = document.querySelector('.main-content');
    if (area) { area.classList.remove('glitch'); void area.offsetWidth; area.classList.add('glitch'); }
    if (tab === 'settings') {
      if ($('contaEmail')) $('contaEmail').textContent = window.CEL_CLOUD?.getSavedEmail?.() || '';
      renderThemes();
      window.renderSkinUI?.();
    }
    ['discover', 'matches', 'mural', 'library', 'settings'].forEach((t) => $(`tab-${t}`)?.classList.toggle('hidden', t !== tab));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'mural') switchMuralSec(state.activeMuralSec);
    renderAll();
  }

  function switchMuralSec(sec) {
    state.activeMuralSec = sec || 'posts';
    document.querySelectorAll('#tab-mural [data-sec]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.sec === state.activeMuralSec));
    ['posts', 'quiz', 'jogo', 'arcade', 'semana', 'ranking'].forEach((s) => $(`sec-${s}`)?.classList.toggle('hidden', s !== state.activeMuralSec));
  }

  function renderAll() {
    renderFrontingSelect();
    renderDiscover();
    renderMatches();
    renderLibrary();
    updateMatchesBadge();
    window.CEL_CONTADORES?.refresh?.();
  }

  function renderFrontingSelect() {
    const sel = $('frontingSelect');
    if (!sel) return;
    const mine = getMyAlters();
    if (!mine.length) { sel.innerHTML = '<option value="">SEM ALTERS</option>'; return; }
    if (!mine.some((a) => a.id === state.frontingId)) state.frontingId = mine[0].id;
    sel.innerHTML = mine.map((a) => `<option value="${escapeHtml(a.id)}" ${a.id === state.frontingId ? 'selected' : ''}>${escapeHtml(a.name)} (${escapeHtml(a.age)})</option>`).join('');
    const cur = getAlter(state.frontingId);
    if ($('matchesOwnerName')) $('matchesOwnerName').textContent = cur ? cur.name : '';
  }

  function getDeckQueue() {
    if (!state.loggedSystem || !state.frontingId) return [];
    const me = getAlter(state.frontingId);
    if (!me) return [];
    const mySwipes = data.swipes[state.frontingId] || {};
    const chaveDeck = `${state.frontingId}:${deckGeracao}:`;
    const sorte = (id) => {
      let h = semente;
      for (const c of chaveDeck + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      return h >>> 0;
    };
    return data.alters.filter((a) => {
      if (a.status === 'draft' || window.ehMenor?.(a) !== window.ehMenor?.(me)) return false;
      if (a.system === state.loggedSystem || mySwipes[a.id]) return false;
      const age = Number(a.age) || 0;
      if (age < state.filters.minAge || (state.filters.maxAge < 100 && age > state.filters.maxAge)) return false;
      if (state.filters.gender !== 'Todos' && a.gender !== state.filters.gender) return false;
      if (state.filters.interest !== 'Todos' && !(a.interests || []).includes(state.filters.interest)) return false;
      const sx = a.sexuality || '', grupo = ['Multi', 'Homossexual', 'Hetero'].includes(sx) ? sx : sx ? 'Outro' : '';
      if (extra.sex !== 'Todas' && grupo !== extra.sex) return false;
      if (extra.gosto !== 'Todos' && !(a.gostos || []).includes(extra.gosto)) return false;
      return true;
    }).sort((x, y) => sorte(x.id) - sorte(y.id));
  }

  function renderDiscover() {
    const c = $('deckContainer');
    if (!c) return;
    const q = getDeckQueue();
    if (!q.length) { c.innerHTML = '<div class="empty-box"><div style="font-size:24px;color:var(--green-bright);">⛧</div><div>NENHUM DOSSIÊ DISPONÍVEL</div></div>'; return; }
    const a = q[0], photos = (a.photos || []).filter(Boolean).slice(0, 2), total = Math.max(photos.length, 1);
    if (state.photoIdx >= total) state.photoIdx = 0;
    const bars = Array.from({ length: total }).map((_, i) => `<div class="photo-bar ${i === state.photoIdx ? 'active' : ''}"></div>`).join('');
    const media = photos.length
      ? `<img referrerpolicy="no-referrer" src="${escapeHtml(photos[state.photoIdx])}" alt="${escapeHtml(a.name)}" />`
      : `<div class="no-photo-dossier"><div class="dossier-avatar">${escapeHtml(a.name.charAt(0).toUpperCase())}</div><div class="dossier-tag">[ NO_PHOTO // DOSSIER ]</div><div class="dossier-snippet">${escapeHtml(a.appearance || a.bio || '')}</div></div>`;
    c.innerHTML = `<article class="deck-card crt-reveal"><div class="deck-photo-area"><div class="photo-bars">${bars}</div><div id="tapPrevPhoto" class="tap-zone left"></div><div id="tapNextPhoto" class="tap-zone right"></div>${media}</div><div class="deck-footer"><div><h2 class="deck-name">${escapeHtml(a.name)} ${escapeHtml(a.age)}${niver(a)}</h2><p class="deck-sys">SYS: ${escapeHtml(a.system)}</p></div><button id="cardVerInfoBtn" type="button" class="btn btn-sm">VER INFO</button></div></article>`;
    $('tapPrevPhoto').onclick = () => { if (photos.length > 1) { state.photoIdx = (state.photoIdx - 1 + photos.length) % photos.length; renderDiscover(); } };
    $('tapNextPhoto').onclick = () => { if (photos.length > 1) { state.photoIdx = (state.photoIdx + 1) % photos.length; renderDiscover(); } };
    $('cardVerInfoBtn').onclick = () => openInfoModal(a.id);
  }

  async function doSwipe(action) {
    const q = getDeckQueue();
    if (!q.length || !state.frontingId) return;
    const target = q[0];
    if (action === 'super') {
      const eu = state.frontingId, max = SUPER_LIMIT + (window.bonusSuper?.(eu) || 0);
      const usados = (superes[eu] || []).filter((t) => t > Date.now() - 48 * 3600000);
      if (usados.length >= max) return UI.toast(`Só ${max} super likes a cada 2 dias.`);
      superes[eu] = [...usados, Date.now()];
      if (window.SUPA && window.CEL_CLOUD?.uid?.()) {
        const { error } = await window.SUPA.from('limites').upsert({ owner_uid: window.CEL_CLOUD.uid(), por_perfil: superes }, { onConflict: 'owner_uid' });
        if (error) { UI.toast('NÃO FOI POSSÍVEL SALVAR O LIMITE.'); return; }
      }
      UI.toast('SUPER LIKE! Restam ' + (max - superes[eu].length));
    }
    if (action !== 'pass') {
      const de = state.frontingId;
      window.registrar?.((w) => { w.dados[target.id] = { t: Date.now(), s: action === 'super' }; });
    }
    if (!data.swipes[state.frontingId]) data.swipes[state.frontingId] = {};
    data.swipes[state.frontingId][target.id] = action === 'pass' ? 'pass' : (action === 'super' ? 'super' : 'like');
      if (window.SUPA) {
        const { error } = await window.SUPA.from('swipes').upsert({
          de: String(state.frontingId), para: String(target.id),
          acao: action === 'pass' ? 'pass' : (action === 'super' ? 'super' : 'like'),
          from_uid: window.CEL_CLOUD.uid(),
          to_uid: window.CEL_CLOUD?.isUuid?.(target.ownerUid) ? target.ownerUid : null
        }, { onConflict: 'de,para' });
        if (error) { UI.toast('NÃO SALVOU: ' + error.message); return; }
      }
    try { await Storage.save(data); } catch (err) { UI.toast('NÃO SALVOU: ' + (err?.message || 'erro')); return; }
    const isMatch = action !== 'pass' && ['like', 'super'].includes(data.swipes[target.id]?.[state.frontingId]);
    state.photoIdx = 0;
    renderAll();
    if (isMatch) {
      const me = getAlter(state.frontingId);
      state.lastMatchedPeerId = target.id;
      if ($('matchModalText')) $('matchModalText').textContent = `${me ? me.name : ''} e ${target.name} (${target.system}) deram match!`;
      $('matchModal')?.classList.remove('hidden');
    }
  }

  function initFilters() {
    const sync = () => {
      let minV = +$('filterMinAge').value, maxV = +$('filterMaxAge').value;
      if (minV > maxV) { maxV = minV; $('filterMaxAge').value = maxV; }
      $('filterAgeLabel').textContent = `${minV} — ${maxV >= 100 ? '100+' : maxV}`;
    };
    const renderChips = () => {
      UI.renderChips('filtroSex', ['Todas', 'Multi', 'Homossexual', 'Hetero', 'Outro'], rasc.sex, (v) => { rasc.sex = v; renderChips(); });
      UI.renderChips('filtroGosto', ['Todos', ...GOSTOS], rasc.gosto, (v) => { rasc.gosto = v; renderChips(); });
      UI.renderChips('filterGenderChips', ['Todos', ...GENDERS], state.draftFilters.gender, (v) => { state.draftFilters.gender = v; renderChips(); });
      UI.renderChips('filterInterestChips', ['Todos', ...INTERESTS], state.draftFilters.interest, (v) => { state.draftFilters.interest = v; renderChips(); });
    };
    if ($('filterMinAge')) $('filterMinAge').oninput = sync;
    if ($('filterMaxAge')) $('filterMaxAge').oninput = sync;
    if ($('openFilterBtn')) $('openFilterBtn').onclick = () => { state.draftFilters = { ...state.filters }; rasc = { ...extra }; $('filterMinAge').value = state.draftFilters.minAge; $('filterMaxAge').value = state.draftFilters.maxAge; sync(); renderChips(); $('filterModal')?.classList.remove('hidden'); };
    if ($('closeFilterModalBtn')) $('closeFilterModalBtn').onclick = () => $('filterModal')?.classList.add('hidden');
    if ($('applyFiltersBtn')) $('applyFiltersBtn').onclick = () => {
      extra = { ...rasc };
      state.filters = { minAge: +$('filterMinAge').value, maxAge: +$('filterMaxAge').value, gender: state.draftFilters.gender, interest: state.draftFilters.interest };
      $('filterActiveDot')?.classList.toggle('hidden', !(state.filters.minAge > 0 || state.filters.maxAge < 100 || state.filters.gender !== 'Todos' || state.filters.interest !== 'Todos' || extra.sex !== 'Todas' || extra.gosto !== 'Todos'));
      $('filterModal')?.classList.add('hidden');
      reembaralharDeck();
      renderDiscover();
    };
    if ($('clearFiltersBtn')) $('clearFiltersBtn').onclick = () => {
      extra = { sex: 'Todas', gosto: 'Todos' };
      state.filters = { minAge: 0, maxAge: 100, gender: 'Todos', interest: 'Todos' };
      $('filterActiveDot')?.classList.add('hidden');
      $('filterModal')?.classList.add('hidden');
      reembaralharDeck();
      renderDiscover();
    };
  }

  const getMatchesForCurrent = () => {
    if (!state.frontingId) return [];
    const my = data.swipes[state.frontingId] || {}, me = getAlter(state.frontingId);
    return data.alters.filter((a) => a.id !== state.frontingId && a.status !== 'draft' && window.ehMenor?.(a) === window.ehMenor?.(me) && my[a.id] === 'like' && data.swipes[a.id]?.[state.frontingId] === 'like');
  };
  const updateMatchesBadge = () => {
    const badge = $('matchesBadge');
    if (!badge) return;
    const n = getMatchesForCurrent().length;
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
  };

  function renderMatches() {
    const list = $('matchesList');
    if (!list) return;
    const matches = getMatchesForCurrent();
    if (!matches.length) { list.innerHTML = '<div class="empty-box">Nenhum match ainda.</div>'; return; }
    list.innerHTML = matches.map((m) => {
      const msgs = data.chats[chatKey(state.frontingId, m.id)] || [];
      const last = msgs.length ? msgs[msgs.length - 1].text : 'Toque em CHAT';
      const thumb = m.photos?.[0] ? `<img referrerpolicy="no-referrer" loading="lazy" decoding="async" src="${escapeHtml(m.photos[0])}" />` : escapeHtml(m.name.charAt(0).toUpperCase());
      return `<div class="item-card"><div class="item-avatar" style="${moldura(m)}">${thumb}</div><div class="item-info"><div class="item-name">${escapeHtml(m.name)}, ${escapeHtml(m.age)}${niver(m)}</div><div class="item-meta">SYS: ${escapeHtml(m.system)}</div><div class="item-last">${escapeHtml(last)}</div></div><div class="item-actions"><button type="button" class="btn btn-primary btn-sm open-chat-btn" data-id="${escapeHtml(m.id)}">CHAT</button><button type="button" class="btn btn-sm open-info-btn" data-id="${escapeHtml(m.id)}">INFO</button></div></div>`;
    }).join('');
    list.querySelectorAll('.open-chat-btn').forEach((b) => (b.onclick = () => openChatModal(b.dataset.id)));
    list.querySelectorAll('.open-info-btn').forEach((b) => (b.onclick = () => openInfoModal(b.dataset.id)));
  }

  function openChatModal(peerId) {
    const peer = getAlter(peerId);
    if (!peer || !state.frontingId) return;
    state.activeChatPeerId = peerId;
    if ($('chatHeaderName')) $('chatHeaderName').textContent = peer.name + niver(peer);
    if ($('chatHeaderSystem')) $('chatHeaderSystem').textContent = 'SYS: ' + peer.system;
    if ($('chatHeaderAvatar')) {
      $('chatHeaderAvatar').style.border = '3px solid ' + cor(peer);
      $('chatHeaderAvatar').innerHTML = peer.photos?.[0] ? `<img referrerpolicy="no-referrer" src="${escapeHtml(peer.photos[0])}" />` : escapeHtml(peer.name.charAt(0).toUpperCase());
    }
    renderChatMessages();
    $('chatModal')?.classList.remove('hidden');
    $('chatMessageInput')?.focus();
  }

  function renderChatMessages() {
    const box = $('chatMessagesContainer');
    if (!box) return;
    const msgs = data.chats[chatKey(state.frontingId, state.activeChatPeerId)] || [];
    if (!msgs.length) { box.innerHTML = '<div class="empty-box" style="margin:auto;">Envie a primeira mensagem!</div>'; return; }
    box.innerHTML = msgs.map((m) => `<div class="chat-bubble ${m.senderId === state.frontingId ? 'me' : 'peer'}"><div>${escapeHtml(m.text)}</div><div class="chat-time">${new Date(m.ts || Date.now()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div></div>`).join('');
    box.scrollTop = box.scrollHeight;
  }

  function initChatAndMatches() {
    if ($('btnPass')) $('btnPass').onclick = () => doSwipe('pass');
    if ($('btnSuper')) $('btnSuper').onclick = () => doSwipe('super');
    if ($('btnLike')) $('btnLike').onclick = () => doSwipe('like');
    if ($('closeMatchModalBtn')) $('closeMatchModalBtn').onclick = () => $('matchModal')?.classList.add('hidden');
    if ($('matchOpenChatBtn')) $('matchOpenChatBtn').onclick = () => { $('matchModal')?.classList.add('hidden'); if (state.lastMatchedPeerId) openChatModal(state.lastMatchedPeerId); };
    if ($('closeChatModalBtn')) $('closeChatModalBtn').onclick = () => { $('chatModal')?.classList.add('hidden'); state.activeChatPeerId = null; };
    if ($('btnLimpar')) {
      $('btnLimpar').onclick = async () => {
        if (!confirm('Apagar todas as mensagens deste chat, para os dois lados?')) return;
        try { await Nuvem.limparChat(chatKey(state.frontingId, state.activeChatPeerId)); UI.toast('MENSAGENS APAGADAS'); }
        catch { UI.toast('Não foi possível apagar.'); }
      };
    }
    if ($('chatForm')) {
      $('chatForm').onsubmit = async (e) => {
        e.preventDefault();
        const text = $('chatMessageInput').value.trim();
        if (!text || !state.activeChatPeerId || !state.frontingId) return;
        const k = chatKey(state.frontingId, state.activeChatPeerId);
        try {
          await window.CEL_CLOUD.sendMessage(k, state.frontingId, text);
          window.registrar?.((w) => { w.msgs++; w.para[state.activeChatPeerId] = (w.para[state.activeChatPeerId] || 0) + 1; });
          $('chatMessageInput').value = '';
          renderChatMessages();
          renderMatches();
        } catch (err) { console.warn('[SUPA] Mensagem:', err); UI.toast('MSG NÃO SALVOU'); }
      };
    }
  }

  const amor = (v) => ({ 'Afeto físico': 'Toque físico', 'Afeto verbal': 'Palavras de afirmação' }[v] || v);
  const infoBlock = (l, v, raw = false) => {
    if (!v && getAlter(state.activeInfoId)?.system !== state.loggedSystem) return '';
    return `<div class="info-block"><div class="info-key">${escapeHtml(l)}</div><div class="info-val">${raw ? v : escapeHtml(v || 'Não informado')}</div></div>`;
  };

  function openInfoModal(id) {
    const a = getAlter(id);
    if (!a) return;
    state.activeInfoId = id; state.activeInfoTab = 'sobre';
    if ($('infoModalTitle')) $('infoModalTitle').textContent = `${a.name}, ${a.age}${niver(a)}`;
    if ($('infoModalSystem')) $('infoModalSystem').textContent = 'SYS: ' + a.system;
    renderInfoModal();
    $('infoModal')?.classList.remove('hidden');
  }

  function renderInfoModal() {
    const a = getAlter(state.activeInfoId);
    if (!a) return;
    const uid = window.CEL_CLOUD?.uid?.(), isOwner = a.ownerUid === uid || a.system === state.loggedSystem, me = getAlter(state.frontingId);
    const isMatch = !!me && !window.ehMenor?.(me) && !window.ehMenor?.(a) && data.swipes?.[me.id]?.[a.id] === 'like' && data.swipes?.[a.id]?.[me.id] === 'like';
    const canSeePrivate = isOwner || !!a.privatePublic || isMatch;
    const tabs = [{ id: 'sobre', label: '1. SOBRE' }, { id: 'favs', label: '2. FAVS' }, { id: 'relacoes', label: '3. RELAÇÕES' }, { id: 'abo', label: '4. ABO' }];
    if (canSeePrivate && !window.ehMenor?.(a)) tabs.push({ id: 'privado', label: '5. PRIVADO/+18' });
    if (window.ehMenor?.(a)) tabs.splice(3);
    if (!tabs.some((t) => t.id === state.activeInfoTab)) state.activeInfoTab = 'sobre';
    $('infoSubtabs').innerHTML = tabs.map((t) => `<button type="button" class="subtab-btn ${state.activeInfoTab === t.id ? 'active' : ''}" data-it="${t.id}">${t.label}</button>`).join('');
    $('infoSubtabs').querySelectorAll('.subtab-btn').forEach((b) => (b.onclick = () => { state.activeInfoTab = b.dataset.it; renderInfoModal(); }));
    const body = $('infoModalBody');
    if (state.activeInfoTab === 'sobre') {
      const photos = (a.photos || []).filter(Boolean).slice(0, 2);
      body.innerHTML = `<div class="ficha-topo">${photos.length ? `<div class="ficha-fotos">${photos.map((p) => `<img referrerpolicy="no-referrer" src="${escapeHtml(p)}" style="${moldura(a)}" />`).join('')}</div>` : ''}<div class="ficha-dados">${infoBlock('Nome', a.name)}${infoBlock('Idade', a.age)}${infoBlock('Gênero', a.gender)}${infoBlock('Pronomes', a.pronouns)}${infoBlock('Sexualidade', a.sexuality)}</div></div>${infoBlock('Altura', a.altura)}${infoBlock('Espécie', a.especie)}${infoBlock('Línguas', (a.linguas || []).map((l) => l === 'Outros' && a.linguaOutra ? a.linguaOutra : l).join(', '))}${infoBlock('Gostos', [...(a.gostos || []), a.gostoOutro].filter(Boolean).join(', '))}${infoBlock('Bio', a.bio)}${infoBlock('Aparência', a.appearance)}${infoBlock('Xeno', a.xeno === 'Sim' ? a.xenoDesc || 'Sim' : '')}${infoBlock('Aniversário', a.niver ? a.niver.slice(5).split('-').reverse().join('/') : '')}${infoBlock('Role no sistema', a.systemRole)}${infoBlock('Symptom holder', a.symptomHolder)}${infoBlock('Família', a.hasFamily === 'Sim' ? a.familyNames || 'Sim' : '')}`;
    } else if (state.activeInfoTab === 'favs') {
      body.innerHTML = `${infoBlock('Cor', a.favColor ? `<span style="font-size:42px;line-height:1;color:${cor(a)}">★</span>` : '', true)}${infoBlock('Pet', a.pet)}${infoBlock('Música', a.song)}${infoBlock('Me regula em crises', a.comfort)}${infoBlock('Não suporta', a.petPeeve)}${infoBlock('Limites', a.boundaries)}`;
      const sp = String(a.songUrl || '').match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)/);
      if (sp) body.insertAdjacentHTML('afterbegin', `<iframe src="https://open.spotify.com/embed/${sp[1]}/${sp[2]}" width="100%" height="152" style="${moldura(a)};flex-shrink:0;border-radius:12px!important" allow="encrypted-media" loading="lazy" title="Spotify"></iframe>`);
    } else if (state.activeInfoTab === 'relacoes') {
      body.innerHTML = `${infoBlock('Interesses', (a.interests || []).join(', '))}${infoBlock('Mono/N-mono', a.monoType)}${infoBlock('Conversa', a.commPref)}${infoBlock('Afeto', amor(a.loveLang))}${infoBlock('Relações insys', a.hasInsys === 'Sim' ? a.insysDesc || 'Sim' : '')}${infoBlock('Formato', a.monoType === 'N-mono' ? a.openType : '')}`;
    } else if (state.activeInfoTab === 'abo') {
      body.innerHTML = `${infoBlock('Role', a.aboRole === 'Outros' && a.aboOutro ? a.aboOutro : a.aboRole)}${infoBlock('Cio', a.aboHeat)}${infoBlock('Mesmo role', a.aboHomo)}`;
    } else if (state.activeInfoTab === 'privado' && canSeePrivate && !window.ehMenor?.(a)) {
      body.innerHTML = (isOwner || !!a.privatePublic)
        ? `${infoBlock('🕊️⚰️', (a.peaceCoffin || []).join(' '))}${infoBlock('Posição', a.position)}${infoBlock('Estilo', a.vanillaBdsm)}${infoBlock('Papel', a.vanillaBdsm === 'BDSM' ? (a.bdsmRole === 'Outros' ? a.bdsmOutro : a.bdsmRole) : '')}${infoBlock('Dinâmicas', a.dinamicaTexto || (a.dinamicas || []).join(', '))}${infoBlock('Fetiches', a.fetiches)}${infoBlock('Aftercare', a.vanillaBdsm === 'BDSM' ? a.aftercare : '')}`
        : '<div class="field-hint">A seção +18 pública não foi habilitada por este perfil.</div>';
      if (isOwner || isMatch) window.CEL_PERFIL?.renderSecaoPrivadaNoDossie?.(body, a)?.catch(() => {});
    }
  }

  function renderLibrary() {
    const list = $('libraryList'), pag = $('libraryPagination');
    if (!list) return;
    const mine = getMyAlters();
    if (!mine.length) { list.innerHTML = '<div class="empty-box">Nenhum perfil.</div>'; if (pag) pag.innerHTML = ''; return; }
    const pageSize = 5, totalPages = Math.max(1, Math.ceil(mine.length / pageSize));
    if (state.libraryPage > totalPages) state.libraryPage = totalPages;
    const slice = mine.slice((state.libraryPage - 1) * pageSize, state.libraryPage * pageSize);
    list.innerHTML = slice.map((a) => `<div class="item-card"><div class="item-avatar">${a.photos?.[0] ? `<img referrerpolicy="no-referrer" loading="lazy" decoding="async" src="${escapeHtml(a.photos[0])}" />` : escapeHtml(a.name.charAt(0).toUpperCase())}</div><div class="item-info"><div class="item-name">${escapeHtml(a.name)}, ${escapeHtml(a.age)} ${a.status === 'draft' ? '<span class="status-tag">RASCUNHO</span>' : ''}</div><div class="item-meta">${escapeHtml(a.gender)}</div></div><div class="item-actions" style="flex-direction:row;"><button type="button" class="btn btn-sm edit-alter-btn" data-id="${escapeHtml(a.id)}">EDITAR</button><button type="button" class="btn btn-danger btn-sm del-alter-btn" data-id="${escapeHtml(a.id)}">X</button></div></div>`).join('');
    list.querySelectorAll('.edit-alter-btn').forEach((b) => (b.onclick = () => openAlterForm(b.dataset.id)));
    list.querySelectorAll('.del-alter-btn').forEach((b) => (b.onclick = () => deleteAlter(b.dataset.id)));
    if (pag) {
      pag.innerHTML = totalPages > 1 ? Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => `<button type="button" class="chip ${p === state.libraryPage ? 'active' : ''}" data-page="${p}">Parte ${p}</button>`).join('') : '';
      pag.querySelectorAll('[data-page]').forEach((b) => { b.onclick = () => { state.libraryPage = Number(b.dataset.page); renderLibrary(); }; });
    }
  }

  function switchFormTab(tab) {
    const idade = Number($('fAge')?.value || 0), menor = idade > 0 && idade < 18;
    document.querySelector('#formSubtabs [data-ftab="privado"]')?.classList.toggle('hidden', menor);
    if (menor && tab === 'privado') tab = 'sobre';
    state.activeFormTab = tab;
    document.querySelectorAll('#formSubtabs .subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.ftab === tab));
    ['sobre', 'favs', 'relacoes', 'abo', 'privado'].forEach((t) => $('fpane-' + t)?.classList.toggle('hidden', t !== tab));
  }
  $('fAge')?.addEventListener('change', () => { const idade = Number($('fAge').value || 0); switchFormTab(idade > 0 && idade < 18 && state.activeFormTab === 'privado' ? 'sobre' : state.activeFormTab); });

  function renderFormDynamicChips() {
    UI.renderChips('fMonoChips', MONO_OPTS, state.form.monoType, (v) => { state.form.monoType = state.form.monoType === v ? '' : v; renderFormDynamicChips(); });
    const abertos = state.form.openType ? state.form.openType.split(', ') : [];
    UI.renderChips('fOpenChips', OPEN_OPTS, abertos.filter(Boolean), (v) => { state.form.openType = (abertos.includes(v) ? abertos.filter((x) => x !== v) : [...abertos, v]).join(', '); renderFormDynamicChips(); }, true);
    UI.renderChips('fInterestChips', INTERESTS, state.form.interests, (v) => { state.form.interests = state.form.interests.includes(v) ? state.form.interests.filter((x) => x !== v) : [...state.form.interests, v]; renderFormDynamicChips(); }, true);
    $('fAboOutro')?.classList.toggle('hidden', state.form.aboRole !== 'Outros');
    UI.renderChips('fAboRoleChips', ABO_ROLES, state.form.aboRole, (v) => { state.form.aboRole = v; renderFormDynamicChips(); });
    UI.renderChips('fAboHeatChips', ABO_HEATS, state.form.aboHeat, (v) => { state.form.aboHeat = v; renderFormDynamicChips(); });
    UI.renderChips('fPositionChips', POSITION_OPTS, state.form.position, (v) => { state.form.position = v; renderFormDynamicChips(); });
    UI.renderChips('fVanillaChips', VANILLA_OPTS, state.form.vanillaBdsm, (v) => { state.form.vanillaBdsm = v; if (v !== 'BDSM') state.form.bdsmRole = 'Nenhum'; renderFormDynamicChips(); });
    UI.renderChips('fBdsmRoleChips', BDSM_ROLE_OPTS, state.form.bdsmRole, (v) => { state.form.bdsmRole = v; renderFormDynamicChips(); });
    const pcBox = $('fPeaceCoffinChips');
    if (pcBox) {
      const allPc = [...PEACE_COFFIN_MULTI, ...PEACE_COFFIN_EXCLUSIVE], ex = state.form.peaceCoffin.find((x) => PEACE_COFFIN_EXCLUSIVE.includes(x));
      pcBox.innerHTML = allPc.map((opt) => `<button type="button" class="chip ${state.form.peaceCoffin.includes(opt) ? 'active' : ''}" data-pc="${escapeHtml(opt)}" ${ex && opt !== ex ? 'disabled' : ''}>${escapeHtml(opt)}</button>`).join('');
      pcBox.querySelectorAll('.chip').forEach((b) => (b.onclick = () => {
        const val = b.dataset.pc;
        if (PEACE_COFFIN_EXCLUSIVE.includes(val)) state.form.peaceCoffin = state.form.peaceCoffin.includes(val) ? [] : [val];
        else state.form.peaceCoffin = state.form.peaceCoffin.includes(val) ? state.form.peaceCoffin.filter((x) => x !== val) : [...state.form.peaceCoffin.filter((x) => !PEACE_COFFIN_EXCLUSIVE.includes(x)), val];
        renderFormDynamicChips();
      }));
    }
    $('bdsmSubGroup')?.classList.toggle('hidden', state.form.vanillaBdsm !== 'BDSM');
    $('fBdsmOutro')?.classList.toggle('hidden', state.form.bdsmRole !== 'Outros');
    $('fAftercare')?.classList.toggle('hidden', $('fAfterSim')?.value !== 'Sim');
    if ($('fAftercare')?.parentElement) $('fAftercare').parentElement.classList.toggle('hidden', state.form.vanillaBdsm !== 'BDSM');
    if ($('fOpenChips')?.parentElement) $('fOpenChips').parentElement.classList.toggle('hidden', state.form.monoType !== 'N-mono');
  }

  function renderFormPhotosPreview() {
    const box = $('formPhotosPreview');
    if (!box) return;
    box.innerHTML = state.form.photos.map((src, i) => `<div class="photo-preview-item"><img referrerpolicy="no-referrer" src="${escapeHtml(src)}" /><button type="button" class="photo-rm-btn" data-idx="${i}">X</button></div>`).join('');
    box.querySelectorAll('.photo-rm-btn').forEach((b) => (b.onclick = () => { state.form.photos.splice(+b.dataset.idx, 1); renderFormPhotosPreview(); }));
  }

  function condicionais() {
    $('fSexuality')?.classList.toggle('hidden', $('fSexTipo')?.value !== 'Outro');
    $('fXenoDesc')?.classList.toggle('hidden', $('fXeno')?.value !== 'Sim');
    if ($('fFamilyNames')?.parentElement) $('fFamilyNames').parentElement.classList.toggle('hidden', $('fHasFamily')?.value !== 'Sim');
    if ($('fInsysDesc')?.parentElement) $('fInsysDesc').parentElement.classList.toggle('hidden', $('fHasInsys')?.value !== 'Sim');
  }
  ['fSexTipo', 'fXeno', 'fHasFamily', 'fHasInsys'].forEach((i) => $(i)?.addEventListener('change', condicionais));
  $('fAfterSim')?.addEventListener('change', () => $('fAftercare')?.classList.toggle('hidden', $('fAfterSim').value !== 'Sim'));
  const desenharLinguas = () => { UI.renderChips('fLinguas', ['PT-BR', 'Inglês', 'Outros'], linguas, (v) => { linguas = linguas.includes(v) ? linguas.filter((x) => x !== v) : [...linguas, v]; desenharLinguas(); }, true); $('fLinguaOutra')?.classList.toggle('hidden', !linguas.includes('Outros')); };
  const desenharGostos = () => UI.renderChips('fGostos', GOSTOS, gostos, (v) => { gostos = gostos.includes(v) ? gostos.filter((x) => x !== v) : [...gostos, v]; desenharGostos(); }, true);
  $('fEspTipo')?.addEventListener('change', () => $('fEspecie')?.classList.toggle('hidden', $('fEspTipo').value !== 'Não humano'));

  function openAlterForm(editId) {
    $('alterForm')?.reset();
    $('alterFormError')?.classList.add('hidden');
    state.form.photos = [];
    window.CEL_PERFIL?.garantirCamposPrivadosNoForm?.();
    window.CEL_PERFIL?.limparCamposPrivadosNoForm?.();
    if (editId) {
      const a = getAlter(editId);
      if (!a || a.system !== state.loggedSystem) return;
      if ($('alterFormTitle')) $('alterFormTitle').textContent = 'EDITAR PERFIL';
      if ($('editAlterId')) $('editAlterId').value = a.id;
      $('fName').value = a.name || ''; $('fAge').value = a.age ?? 0; $('fGender').value = a.gender || '';
      $('fPronouns').value = a.pronouns || ''; $('fSexuality').value = a.sexuality || ''; $('fSystemRole').value = a.systemRole || '';
      $('fSymptomHolder').value = a.symptomHolder || ''; $('fHasFamily').value = a.hasFamily || 'Não'; $('fFamilyNames').value = a.familyNames || '';
      $('fBio').value = a.bio || ''; $('fAppearance').value = a.appearance || ''; $('fFavColor').value = a.favColor || '#93ba94';
      if ($('fFavColorHex')) $('fFavColorHex').textContent = a.favColor || '#93ba94';
      $('fPet').value = a.pet || 'Gato'; $('fSong').value = a.song || ''; $('fSongUrl').value = a.songUrl || ''; $('fNiver').value = a.niver || '';
      $('fComfort').value = a.comfort || ''; $('fPetPeeve').value = a.petPeeve || ''; $('fCommPref').value = a.commPref || 'Texto';
      $('fLoveLang').value = amor(a.loveLang) || 'Tempo de qualidade'; $('fHasInsys').value = a.hasInsys || 'Não'; $('fInsysDesc').value = a.insysDesc || '';
      $('fBoundaries').value = a.boundaries || ''; $('fPrivatePublic').checked = !!a.privatePublic; $('fAftercare').value = a.aftercare || '';
      state.form.photos = (a.photos || []).filter(Boolean).slice(0, 2);
      $('fPhotoUrl1').value = state.form.photos[0] || ''; $('fPhotoUrl2').value = state.form.photos[1] || '';
      state.form.monoType = a.monoType || ''; state.form.openType = a.openType || '';
      state.form.interests = [...(a.interests || [])]; state.form.aboRole = a.aboRole || 'Beta'; state.form.aboHeat = a.aboHeat || 'Não';
      state.form.peaceCoffin = [...(a.peaceCoffin || [])]; state.form.position = a.position || 'Flex'; state.form.vanillaBdsm = a.vanillaBdsm || 'Vanilla'; state.form.bdsmRole = a.bdsmRole || 'Nenhum';
    } else {
      if ($('alterFormTitle')) $('alterFormTitle').textContent = 'NOVO PERFIL';
      if ($('editAlterId')) $('editAlterId').value = '';
      state.form = { photos: [], monoType: '', openType: '', interests: ['Amizade'], aboRole: 'Beta', aboHeat: 'Não', peaceCoffin: [], position: 'Flex', vanillaBdsm: 'Vanilla', bdsmRole: 'Nenhum' };
    }
    const atual = editId ? getAlter(editId) : null, sx = atual?.sexuality || '';
    const fixa = ['Multi', 'Homossexual', 'Hetero'].includes(sx);
    $('fSexTipo').value = !sx ? '' : fixa ? sx : 'Outro'; $('fSexuality').value = fixa ? '' : sx;
    $('fXeno').value = atual?.xeno || 'Não'; $('fXenoDesc').value = atual?.xenoDesc || '';
    condicionais();
    $('fAltura').value = atual?.altura || '';
    const esp = atual?.especie || '', humano = esp.toLowerCase() === 'humano';
    $('fEspTipo').value = !esp ? '' : humano ? 'Humano' : 'Não humano';
    $('fEspecie').value = humano || esp === 'Não humano' ? '' : esp;
    $('fEspecie')?.classList.toggle('hidden', $('fEspTipo').value !== 'Não humano');
    $('fAboOutro').value = atual?.aboOutro || '';
    if (state.form.aboHeat === 'Sim, mas tomo bloqueadores') state.form.aboHeat = 'Sim, tomo bloqueadores';
    $('fGostoOutro').value = atual?.gostoOutro || ''; $('fAboHomo').value = atual?.aboHomo || ''; $('fBdsmOutro').value = atual?.bdsmOutro || '';
    $('fAfterSim').value = atual?.aftercare ? 'Sim' : 'Não';
    $('fDinTexto').value = atual?.dinamicaTexto || (atual?.dinamicas || []).join(', '); $('fFetiches').value = atual?.fetiches || '';
    state.form.interests = state.form.interests.map((x) => (x === 'Casual / Só sexo' ? 'Algo casual' : x));
    linguas = [...(atual?.linguas || [])]; $('fLinguaOutra').value = atual?.linguaOutra || ''; desenharLinguas();
    gostos = [...(atual?.gostos || [])]; desenharGostos();
    renderFormDynamicChips(); renderFormPhotosPreview(); switchFormTab('sobre'); $('alterFormModal')?.classList.remove('hidden');
    if (editId) window.CEL_PERFIL?.carregarDadosPrivadosNoForm?.(editId);
  }

  async function saveAlterForm(statusOverride) {
    if (state.savingAlter) return;
    state.savingAlter = true;
    const btnPub = $('submitAlterFormBtn'), btnDraft = $('saveDraftAlterBtn');
    if (btnPub) btnPub.disabled = true;
    if (btnDraft) btnDraft.disabled = true;
    try {
      const name = $('fName').value.trim(), ageRaw = $('fAge').value.trim(), gender = $('fGender').value;
      const sexTipo = $('fSexTipo').value, sexualidade = sexTipo === 'Outro' ? $('fSexuality').value.trim() : sexTipo;
      const idade = ageRaw === '' ? NaN : Number(ageRaw), statusFinal = statusOverride === 'draft' ? 'draft' : 'published';
      const faltando = [];
      if (!name) faltando.push('Nome');
      if (statusFinal === 'published') {
        if (!Number.isInteger(idade) || idade < 0) faltando.push('Idade');
        if (!gender) faltando.push('Gênero');
        if (!sexualidade) faltando.push('Sexualidade');
      }
      if (faltando.length) {
        if ($('alterFormError')) { $('alterFormError').textContent = `Falta preencher: ${faltando.join(', ')}.`; $('alterFormError').classList.remove('hidden'); }
        switchFormTab('sobre');
        return;
      }
      state.form.interests = Array.isArray(state.form.interests) && state.form.interests.length ? state.form.interests : ['Amizade'];
      const urls = [$('fPhotoUrl1').value.trim(), $('fPhotoUrl2').value.trim()].filter(Boolean), editId = $('editAlterId').value;
      const idadeSegura = Number.isInteger(idade) && idade >= 0 ? idade : 0;
      const payload = {
        id: editId || ('alt-' + Date.now()), system: state.loggedSystem, status: statusFinal, name, age: idadeSegura, gender: gender || 'Não Binário',
        pronouns: $('fPronouns').value.trim(), sexuality: sexualidade || 'Não informado', altura: $('fAltura').value.trim(),
        especie: $('fEspTipo').value === 'Não humano' ? $('fEspecie').value.trim() || 'Não humano' : $('fEspTipo').value,
        linguas: [...linguas], linguaOutra: linguas.includes('Outros') ? $('fLinguaOutra').value.trim() : '',
        gostos: [...gostos], xeno: $('fXeno').value, xenoDesc: $('fXeno').value === 'Sim' ? $('fXenoDesc').value.trim() : '',
        systemRole: $('fSystemRole').value.trim(), symptomHolder: $('fSymptomHolder').value.trim(),
        hasFamily: $('fHasFamily').value, familyNames: $('fHasFamily').value === 'Sim' ? $('fFamilyNames').value.trim() : '',
        bio: $('fBio').value.trim(), appearance: $('fAppearance').value.trim(), favColor: $('fFavColor').value, pet: $('fPet').value,
        song: $('fSong').value.trim(), songUrl: $('fSongUrl').value.trim(), niver: $('fNiver').value,
        comfort: $('fComfort').value.trim(), petPeeve: $('fPetPeeve').value.trim(),
        commPref: $('fCommPref').value, loveLang: $('fLoveLang').value, hasInsys: $('fHasInsys').value,
        insysDesc: $('fHasInsys').value === 'Sim' ? $('fInsysDesc').value.trim() : '',
        monoType: idadeSegura < 18 ? '' : state.form.monoType,
        openType: idadeSegura >= 18 && state.form.monoType === 'N-mono' ? state.form.openType : '',
        interests: idadeSegura < 18 ? state.form.interests.filter((v) => ['Amizade', 'Família'].includes(v)) : [...state.form.interests],
        boundaries: $('fBoundaries').value.trim(),
        aboRole: idadeSegura < 18 ? '' : state.form.aboRole,
        aboOutro: idadeSegura < 18 ? '' : (state.form.aboRole === 'Outros' ? $('fAboOutro').value.trim() : ''),
        aboHeat: idadeSegura < 18 ? '' : state.form.aboHeat,
        privatePublic: idadeSegura >= 18 && $('fPrivatePublic').checked,
        peaceCoffin: [...state.form.peaceCoffin], position: state.form.position, vanillaBdsm: state.form.vanillaBdsm,
        bdsmRole: state.form.vanillaBdsm === 'BDSM' ? state.form.bdsmRole : 'Nenhum',
        aftercare: state.form.vanillaBdsm === 'BDSM' && $('fAfterSim').value === 'Sim' ? $('fAftercare').value.trim() || 'Sim' : '',
        gostoOutro: $('fGostoOutro').value.trim(), aboHomo: $('fAboHomo').value,
        bdsmOutro: state.form.bdsmRole === 'Outros' ? $('fBdsmOutro').value.trim() : '',
        dinamicaTexto: $('fDinTexto').value.trim(), fetiches: $('fFetiches').value.trim(),
        photos: urls
      };
      if (idadeSegura < 18 && !payload.interests.length) payload.interests = ['Amizade'];
      if (editId) { const i = data.alters.findIndex((a) => a.id === editId); if (i !== -1) data.alters[i] = payload; }
      else { data.alters.push(payload); if (!state.frontingId) state.frontingId = payload.id; }
      try { await Storage.save(data); } catch (err) { UI.toast('NÃO SALVOU: ' + (err?.code || 'erro')); return; }
      try { if (typeof Nuvem.salvarDadosPosMatch === 'function') await Nuvem.salvarDadosPosMatch(payload.id, window.CEL_PERFIL?.lerDadosPrivadosDoForm?.() || {}); }
      catch { UI.toast('PERFIL SALVO (DADOS PRIVADOS PENDENTES)'); }
      $('alterFormModal')?.classList.add('hidden');
      renderAll();
      UI.toast(statusFinal === 'draft' ? 'RASCUNHO SALVO' : 'SALVO');
    } finally {
      state.savingAlter = false;
      if (btnPub) btnPub.disabled = false;
      if (btnDraft) btnDraft.disabled = false;
    }
  }

  function deleteAlter(id) {
    if (getMyAlters().length <= 1) return UI.toast('Mantenha ao menos 1 perfil.');
    if (!confirm('Apagar este perfil?')) return;
    data.alters = data.alters.filter((a) => a.id !== id);
    Storage.save(data);
    renderAll();
    UI.toast('REMOVIDO');
  }

  function initLibraryAndModals() {
    if ($('openCreateAlterBtn')) $('openCreateAlterBtn').onclick = () => openAlterForm(null);
    if ($('closeAlterFormBtn')) $('closeAlterFormBtn').onclick = () => $('alterFormModal')?.classList.add('hidden');
    if ($('cancelAlterFormBtn')) $('cancelAlterFormBtn').onclick = () => $('alterFormModal')?.classList.add('hidden');
    if ($('saveDraftAlterBtn')) $('saveDraftAlterBtn').onclick = () => saveAlterForm('draft');
    if ($('submitAlterFormBtn')) $('submitAlterFormBtn').onclick = () => saveAlterForm('published');
    if ($('closeInfoModalBtn')) $('closeInfoModalBtn').onclick = () => $('infoModal')?.classList.add('hidden');
    document.querySelectorAll('#tab-mural [data-sec]').forEach((b) => b.addEventListener('click', () => { window.som?.('aba'); switchMuralSec(b.dataset.sec); }));
    document.querySelectorAll('#formSubtabs .subtab-btn').forEach((b) => (b.onclick = () => switchFormTab(b.dataset.ftab)));
    if ($('fFavColor')) $('fFavColor').oninput = (e) => { if ($('fFavColorHex')) $('fFavColorHex').textContent = e.target.value; };
    if ($('fGalleryInput')) {
      $('fGalleryInput').onchange = async (e) => {
        for (const file of Array.from(e.target.files || [])) {
          if (state.form.photos.length >= 2) break;
          state.form.photos.push(await compressImageFile(file));
        }
        e.target.value = '';
        renderFormPhotosPreview();
      };
    }
  }

  Nuvem.iniciar(null, data, () => {
    if (!state.loggedSystem) return;
    renderAll();
    if (!$('chatModal')?.classList.contains('hidden')) renderChatMessages();
  }, (e) => UI.toast('NÃO SALVOU: ' + (e?.code || 'erro')));

  async function mudarConta(acao, ok) {
    try {
      const { data: sessionData, error: sessionError } = await window.SUPA.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData?.session?.user;
      if (!user?.email) throw new Error('Sessão inválida.');
      const { error: authError } = await window.SUPA.auth.signInWithPassword({ email: user.email, password: $('senhaAtual').value });
      if (authError) throw authError;
      await acao(user);
      $('senhaAtual').value = '';
      UI.toast(ok);
    } catch (err) { console.warn('[SUPA] Atualização da conta:', err); UI.toast('Falhou. Confira a senha atual e os campos.'); }
  }
  if ($('btnSenha')) $('btnSenha').onclick = () => mudarConta(async () => { const { error } = await window.SUPA.auth.updateUser({ password: $('novaSenha').value }); if (error) throw error; $('novaSenha').value = ''; }, 'SENHA ALTERADA');
  if ($('btnEmail')) $('btnEmail').onclick = () => mudarConta(async () => { const { error } = await window.SUPA.auth.updateUser({ email: $('novoEmail').value.trim() }); if (error) throw error; }, 'CONFIRME PELO LINK NO NOVO E-MAIL');
  if ($('btnAntigo')) {
    $('btnAntigo').onclick = () => {
      const raw = localStorage.getItem('celestials_crt_v2');
      if (!raw) return UI.toast('Nada salvo neste aparelho.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      a.download = 'celestials-dados-antigos.json';
      a.click();
    };
  }

  initAuth();
  initFilters();
  initChatAndMatches();
  initLibraryAndModals();

  const btnExportJson = $('btnExportJson'), btnImportJson = $('btnImportJson'), inputImportJson = $('inputImportJson');
  const setBackupStatus = (msg) => { if ($('backupStatus')) $('backupStatus').textContent = msg; };

  if (btnExportJson && btnImportJson && inputImportJson) {
    btnExportJson.onclick = () => {
      const date = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(new Blob([JSON.stringify({ updatedAt: Date.now(), pins: data.pins || {}, alters: data.alters || [], swipes: data.swipes || {}, chats: data.chats || {} }, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = `celestials-backup-${date}.json`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      setBackupStatus(`Backup exportado (${date}).`); UI.toast('BACKUP EXPORTADO');
    };
    btnImportJson.onclick = () => inputImportJson.click();
    inputImportJson.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file || !confirm('Importar este JSON vai sobrescrever alters, matches, chats e PINs atuais. Continuar?')) { inputImportJson.value = ''; return; }
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || !Array.isArray(parsed.alters)) throw new Error('JSON inválido: falta "alters".');
        data.pins = parsed.pins && typeof parsed.pins === 'object' ? parsed.pins : data.pins;
        const uid = window.CEL_CLOUD?.uid?.();
        if (!uid) throw new Error('Entre na conta antes de importar.');
        data.alters = parsed.alters.filter(a => a && a.id != null).map(a => ({ ...a, id: String(a.id), ownerUid: uid }));
        data.swipes = {};
        Object.entries(parsed.swipes && typeof parsed.swipes === 'object' ? parsed.swipes : {}).forEach(([de, targets]) => {
          if (!targets || typeof targets !== 'object') return;
          data.swipes[String(de)] = {};
          Object.entries(targets).forEach(([para, acao]) => { if (['like','pass','super'].includes(acao)) data.swipes[String(de)][String(para)] = acao; });
        });
        data.chats = parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : {};
        const mine = getMyAlters();
        state.frontingId = mine.length ? mine[0].id : (data.alters[0]?.id || null);
        reembaralharDeck();
        await window.Nuvem.importarLegado(data);
        renderAll();
        setBackupStatus('JSON legado importado e enviado ao Supabase.'); UI.toast('BACKUP IMPORTADO');
      } catch (err) { setBackupStatus(`Erro: ${err.message}`); UI.toast('JSON INVÁLIDO'); }
      finally { inputImportJson.value = ''; }
    };
  }
})();
