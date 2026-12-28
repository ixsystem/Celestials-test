/**
 * CELESTIALS — Diagnóstico Rápido
 * Exibe um resumo técnico (Firebase, Auth, Skin ativa, localStorage)
 * para facilitar testes no celular ou PC sem precisar abrir o DevTools.
 */
(function () {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  function coletarStatus() {
    const fbOk = typeof firebase !== 'undefined' && firebase.apps?.length > 0;
    const user = fbOk ? firebase.auth().currentUser : null;
    const skin = document.documentElement.dataset.skin || 'crt';
    const alters = window.CEL?.data?.alters?.length || 0;
    const fronting = window.CEL?.state?.frontingId || 'nenhum';

    return {
      firebase: fbOk ? 'OK' : 'NÃO CARREGADO',
      auth: user ? `Logado (${user.email || user.uid.slice(0, 6)})` : 'Deslogado',
      skin,
      alters,
      fronting,
      som: (() => {
        try {
          return localStorage.getItem('celestials_som') === '1' ? 'LIGADO' : 'DESLIGADO';
        } catch (_) {
          return 'indisponível';
        }

        async function testarPermissoes() {
          if (typeof firebase === 'undefined' || !firebase.apps?.length) {
            return [{ nome: 'Firebase', ok: false, detalhe: 'Não carregado.' }];
          }
          const user = firebase.auth().currentUser;
          if (!user) return [{ nome: 'Auth', ok: false, detalhe: 'Usuário deslogado.' }];
          const db = firebase.firestore(), uid = user.uid, front = window.CEL?.state?.frontingId;
          const testes = [
            ['Perfis públicos', () => db.collection('alters').limit(1).get()],
            ['Posts', () => db.collection('posts').limit(1).get()],
            ['Swipes enviados', () => db.collection('swipes').where('fromUid', '==', uid).limit(1).get()],
            ['Swipes recebidos', () => db.collection('swipes').where('toUid', '==', uid).limit(1).get()],
            ['Chats', () => db.collection('chats').where('uids', 'array-contains', uid).limit(1).get()],
            ['Fama', () => db.collection('fama').limit(1).get()],
            ['Placar', () => db.collection('placar').limit(1).get()],
            ['Jogos', () => db.collection('jogos').where('uids', 'array-contains', uid).limit(1).get()],
            ['Partidas', () => db.collection('partidas').where('uids', 'array-contains', uid).limit(1).get()],
            ['Limites', () => db.doc(`limites/${uid}`).get()]
          ];
          if (front) testes.push(['Dados privados do perfil', () => db.doc(`alters/${front}/private/postMatch`).get()]);
          const resultados = await Promise.allSettled(testes.map(([, fn]) => fn()));
          return testes.map(([nome], i) => {
            const r = resultados[i];
            return r.status === 'fulfilled'
              ? { nome, ok: true, detalhe: 'Leitura permitida.' }
              : { nome, ok: false, detalhe: `${r.reason?.code || 'erro'}: ${r.reason?.message || 'Falha na leitura.'}` };
          });
        }
      })()
    };
  }

  async function mostrarModal() {
    const s = coletarStatus();
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `
      <div class="modal-panel" style="max-width:360px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">DIAGNÓSTICO</h3>
            <p class="modal-sub">Status atual do terminal</p>
          </div>
          <button type="button" class="btn btn-sm" data-close>X</button>
        </div>
        <div class="modal-body" style="font-size:12px;">
          <div><b>Firebase:</b> ${esc(s.firebase)}</div>
          <div><b>Auth:</b> ${esc(s.auth)}</div>
          <div><b>Skin ativa:</b> ${esc(s.skin.toUpperCase())}</div>
          <div><b>Perfis carregados:</b> ${s.alters}</div>
          <div><b>Alter na frente:</b> ${esc(s.fronting)}</div>
          <div><b>Som:</b> ${esc(s.som)}</div>
          <hr />
          <div data-permissions>Testando permissões...</div>
        </div>
      </div>`;
    back.querySelector('[data-close]').onclick = () => back.remove();
    document.body.appendChild(back);
    const saida = back.querySelector('[data-permissions]');
    const resultados = await testarPermissoes();
    if (saida) {
      saida.innerHTML = resultados.map((r) => `<div>${r.ok ? '✓' : '✕'} <b>${esc(r.nome)}:</b> ${esc(r.detalhe)}</div>`).join('');
    }
    const pre = $('testeSaida');
    if (pre) pre.textContent = resultados.map((r) => `${r.ok ? 'OK' : 'ERRO'} ${r.nome}: ${r.detalhe}`).join('\n');
  }

  document.getElementById('btnTeste')?.addEventListener('click', mostrarModal);
  window.CEL_DIAG = { coletarStatus, testarPermissoes, mostrarModal };
})();
