/**
 * CELESTIALS — Diagnóstico rápido Supabase
 */
(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  function coletarStatus(){
    const user=window.CEL_CLOUD?.uid?.()?{id:window.CEL_CLOUD.uid()}:null;
    return {supabase:window.SUPA?'CARREGADO':'NÃO CARREGADO',auth:user?`Logado (${user.id.slice(0,8)})`:'Deslogado',skin:document.documentElement.dataset.skin||'crt',alters:window.CEL?.data?.alters?.length||0,fronting:window.CEL?.state?.frontingId||'nenhum',som:(()=>{try{return localStorage.getItem('celestials_som')==='1'?'LIGADO':'DESLIGADO';}catch{return 'indisponível';}})()};
  }
  async function testarPermissoes(){
    const client=window.SUPA, uid=window.CEL_CLOUD?.uid?.();
    if(!client) return [{nome:'Supabase',ok:false,detalhe:'SDK não carregado.'}];
    if(!uid) return [{nome:'Auth',ok:false,detalhe:'Usuário deslogado.'}];
    const tests=[
      ['Perfis públicos',()=>client.from('alters').select('id').limit(1)],
      ['Swipes',()=>client.from('swipes').select('de,para,acao').limit(1)],
      ['Posts',()=>client.from('posts').select('id').limit(1)],
      ['Mensagens',()=>client.from('chat_messages').select('id').limit(1)],
      ['Intenções',()=>client.from('chat_intents').select('alter_id').limit(1)],
      ['Status',()=>client.from('chat_status').select('alter_id').limit(1)],
      ['Jogos',()=>client.from('cel_games').select('id').limit(1)],
      ['Placar',()=>client.from('cel_game_scores').select('id').limit(1)],
      ['Partidas arcade',()=>client.from('cel_arcade_matches').select('id').limit(1)],
      ['Limites',()=>client.from('limites').select('owner_uid').eq('owner_uid',uid).maybeSingle()]
    ];
    const results=await Promise.all(tests.map(async([nome,fn])=>{try{const {error}=await fn();if(error)throw error;return{nome,ok:true,detalhe:'Leitura permitida.'};}catch(e){return{nome,ok:false,detalhe:`${e.code||'erro'}: ${e.message||'Falha na leitura.'}`};}}));
    return results;
  }
  async function mostrarModal(){
    const s=coletarStatus(),back=document.createElement('div');back.className='modal-backdrop';
    back.innerHTML=`<div class="modal-panel" style="max-width:360px;"><div class="modal-header"><div><h3 class="modal-title">DIAGNÓSTICO</h3><p class="modal-sub">Status atual do terminal</p></div><button type="button" class="btn btn-sm" data-close>X</button></div><div class="modal-body" style="font-size:12px;"><div><b>Supabase:</b> ${esc(s.supabase)}</div><div><b>Auth:</b> ${esc(s.auth)}</div><div><b>Skin ativa:</b> ${esc(s.skin.toUpperCase())}</div><div><b>Perfis carregados:</b> ${s.alters}</div><div><b>Alter na frente:</b> ${esc(s.fronting)}</div><div><b>Som:</b> ${esc(s.som)}</div><hr/><div data-permissions>Testando permissões...</div></div></div>`;
    back.querySelector('[data-close]').onclick=()=>back.remove();document.body.appendChild(back);
    const results=await testarPermissoes(),out=back.querySelector('[data-permissions]');
    if(out)out.innerHTML=results.map(r=>`<div>${r.ok?'✓':'✕'} <b>${esc(r.nome)}:</b> ${esc(r.detalhe)}</div>`).join('');
    if($('testeSaida'))$('testeSaida').textContent=results.map(r=>`${r.ok?'OK':'ERRO'} ${r.nome}: ${r.detalhe}`).join('\n');
  }
  document.getElementById('btnTeste')?.addEventListener('click',mostrarModal);
  window.CEL_DIAG={coletarStatus,testarPermissoes,mostrarModal};
})();
