/**
 * CELESTIALS — Limpeza e cascata Supabase
 */
(function () {
  'use strict';
  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const CINCO_DIAS_MS = 5 * 24 * 3600 * 1000;

  async function limparPostsExpirados() {
    const client=sb(), uid=eu(); if(!client||!uid) return 0;
    const {data,error}=await client.from('posts').select('id,ts,dur,owner_uid').eq('owner_uid',uid).limit(100);
    if(error) throw error;
    const now=Date.now(), ids=(data||[]).filter(p=>Number(p.ts||0)+Number(p.dur||0.5)*3600000<=now).map(p=>p.id);
    if(!ids.length) return 0;
    const {error:delError}=await client.from('posts').delete().in('id',ids);
    if(delError) throw delError;
    return ids.length;
  }
  async function limparMensagensAntigas(chatId) {
    const client=sb(), uid=eu(); if(!client||!uid||!chatId) return 0;
    const cutoff=Date.now()-CINCO_DIAS_MS;
    const {data,error}=await client.from('chat_messages').select('id').eq('chat_key',chatId).lt('ts',cutoff);
    if(error) throw error;
    const ids=(data||[]).map(x=>x.id); if(!ids.length) return 0;
    const {error:delError}=await client.from('chat_messages').delete().in('id',ids);
    if(delError) throw delError;
    return ids.length;
  }
  async function apagarAlterCascata(alterId) {
    const client=sb(), uid=eu(); if(!client||!uid||!alterId) throw new Error('Sessão inválida.');
    const {data:profile,error}=await client.from('alters').select('id,owner_uid').eq('id',String(alterId)).single();
    if(error) throw error;
    if(profile.owner_uid!==uid) throw new Error('Você não é dono deste perfil.');
    const tasks=[
      client.from('alters_privado').delete().eq('alter_id',String(alterId)),
      client.from('swipes').delete().eq('de',String(alterId)),
      client.from('swipes').delete().eq('para',String(alterId)),
      client.from('posts').delete().eq('alter_id',String(alterId)),
      client.from('cel_game_answers').delete().eq('alter_id',String(alterId)),
      client.from('cel_game_scores').delete().eq('alter_id',String(alterId)),
      client.from('cel_games').delete().contains('alters',[String(alterId)]),
      client.from('alters').delete().eq('id',String(alterId))
    ];
    const results=await Promise.all(tasks), bad=results.find(r=>r.error);
    if(bad) throw bad.error;
    return true;
  }
  window.CEL_LIMPEZA={limparPostsExpirados,limparMensagensAntigas,apagarAlterCascata};
  setTimeout(()=>{if(eu())limparPostsExpirados().catch(e=>console.warn('[LIMPEZA]',e));},8000);
})();
