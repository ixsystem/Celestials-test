(function () {
  'use strict';

  const SUPABASE_URL = 'https://avyfsyijeixnrlfrsinw.supabase.co';
  const SUPABASE_KEY = 'sb_publishable__Yww_cDSeWXLI42LcY0B8Q_OCG0IHn_';
  if (!window.supabase?.createClient) throw new Error('Supabase JS v2 não foi carregado.');
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 10 } }
  });
  window.SUPA = sb;

  const PRIV = ['peaceCoffin', 'position', 'vanillaBdsm', 'bdsmRole', 'aftercare', 'bdsmOutro', 'dinamicaTexto', 'fetiches'];
  const ADEPTOS_VALIDOS = ['Roleplay','Dark kinks','Weird kinks','Bondage / Shibari','Dominação e submissão (D/s)','Sadismo e masoquismo','Impact play','Humilhação','Elogios','Edging / Negação de orgasmo','Pet play','Daddy/Mommy kink','Inversão de papéis','Privação sensorial','Temperature play','Dirty talk','Claustrofilia','Exibicionismo','Voyeurismo','Mirror play','Cuckolding / Hotwifing / Candaulismo','Fetiche por pés','Roupas e materiais','Body worship','Estigmatofilia','Lactofilia','Mecanofilia','CNC','NC','ageplay','DDLG'];
  const VALIDADE = 5 * 24 * 3600 * 1000, STORAGE_EMAIL_KEY = 'celestials_last_email';
  const menor = (a) => !!a && Number(a.age) < 18;
  window.ehMenor = menor;
  const norm = (v) => typeof v === 'string' ? v.normalize('NFC') : '';
  const chatKey = (a,b) => [String(a || ''),String(b || '')].sort().join('__');
  const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
  const systemFromEmail = (email) => {
    const e = String(email || '').toLowerCase();
    if (e.includes('corvideus')) return 'Corvideus';
    if (e.includes('ciel')) return 'Le Ciel';
    return 'IX / Nihility';
  };
  function limpar(a) {
    if (!menor(a)) return a;
    const c = {...a, interests:(a.interests || []).filter(i => i === 'Amizade' || i === 'Família')};
    if (!c.interests.length) c.interests = ['Amizade'];
    c.monoType=''; c.openType=''; c.aboRole=''; c.aboOutro=''; c.aboHeat=''; c.aboHomo=''; c.privatePublic=false;
    PRIV.forEach(k => delete c[k]);
    return c;
  }

  let uid=null, userEmail='', data=null, avisar=null, erro=null, fila=Promise.resolve(), salvando=false;
  let channels=[], alters={}, privados={}, swipes={}, msgs={}, presence={}, intents={};
  const locks=new Map();
  const runIdempotent=(k,fn)=>{ if(locks.has(k)) return locks.get(k); const p=Promise.resolve().then(fn).finally(()=>locks.delete(k)); locks.set(k,p); return p; };
  const report=(e)=>{ console.warn('[SUPA]',e); erro?.(e); };
  function montar() {
    if (!data) return;
    data.alters=Object.values(alters).map(a=>({...a,...(privados[a.id]||{})}));
    data.swipes={};
    Object.values(swipes).forEach(s=>{ if(s?.de && s?.para) (data.swipes[s.de]=data.swipes[s.de]||{})[s.para]=s.acao; });
    data.chats={};
    Object.keys(msgs).forEach(k=>data.chats[k]=[...msgs[k]]);
    avisar?.();
  }
  async function carregarTudo() {
    if(!uid || !data) return;
    const corte=Date.now()-VALIDADE;
    const [ar,sr,mr,ir,pr] = await Promise.all([
      sb.from('alters').select('*'),
      sb.from('swipes').select('*'),
      sb.from('chat_messages').select('*').gte('ts',corte).order('ts',{ascending:true}),
      sb.from('chat_intents').select('*'),
      sb.from('chat_status').select('*')
    ]);
    for(const r of [ar,sr,mr,ir,pr]) if(r.error) throw r.error;
    alters={};
    (ar.data||[]).forEach(r=>{ alters[r.id]={...(r.data||{}),id:r.id,system:r.system,status:r.status||'published',ownerUid:r.owner_uid}; });
    swipes={};
    (sr.data||[]).forEach(s=>{ swipes[`${s.de}__${s.para}`]={de:s.de,para:s.para,acao:s.acao,fromUid:s.from_uid,toUid:s.to_uid}; });
    msgs={};
    (mr.data||[]).forEach(m=>{ (msgs[m.chat_key]=msgs[m.chat_key]||[]).push({id:m.id,senderId:m.sender_id,text:m.text,ts:Number(m.ts)}); });
    intents={}; (ir.data||[]).forEach(r=>{ (intents[r.chat_key]=intents[r.chat_key]||{})[r.alter_id]=r.intents||[]; });
    presence={}; (pr.data||[]).forEach(r=>{ (presence[r.chat_key]=presence[r.chat_key]||{})[r.alter_id]=r.status||{}; });
    montar();
  }
  function iniciarRealtime() {
    if(channels.length) return;
    const c=sb.channel('celestials-core-realtime')
      .on('postgres_changes',{event:'*',schema:'public',table:'alters'},()=>carregarTudo().catch(report))
      .on('postgres_changes',{event:'*',schema:'public',table:'swipes'},()=>carregarTudo().catch(report))
      .on('postgres_changes',{event:'*',schema:'public',table:'chat_messages'},payload=>{
        const m=payload.new;
        if(m?.chat_key && m?.id && payload.eventType!=='DELETE') {
          const list=msgs[m.chat_key]=msgs[m.chat_key]||[];
          if(!list.some(x=>x.id===m.id)) list.push({id:m.id,senderId:m.sender_id,text:m.text,ts:Number(m.ts)});
          list.sort((a,b)=>a.ts-b.ts); montar();
        } else carregarTudo().catch(report);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'chat_intents'},()=>carregarTudo().catch(report))
      .on('postgres_changes',{event:'*',schema:'public',table:'chat_status'},()=>carregarTudo().catch(report))
      .subscribe((status)=>{ if(status==='CHANNEL_ERROR'||status==='TIMED_OUT') console.warn('[SUPA] Realtime:',status); });
    channels.push(c);
  }
  async function gravar(snap) {
    if(!uid) return;
    const sys=systemFromEmail(userEmail);
    salvando=true;
    try {
      const meus=(snap.alters||[]).filter(a=>a?.id && (!a.system || a.system===sys || a.ownerUid===uid));
      const rows=meus.map(orig=>{
        const a=limpar(orig), pub={...a,name:norm(a.name),bio:norm(a.bio),appearance:norm(a.appearance),boundaries:norm(a.boundaries),comfort:norm(a.comfort),petPeeve:norm(a.petPeeve),humor:norm(a.humor||''),recado:norm(a.recado||''),status:a.status==='draft'?'draft':'published',ownerUid:uid,age:Number(a.age)||0};
        return {id:String(pub.id),owner_uid:uid,system:pub.system||sys,status:pub.status,data:pub,updated_at:new Date().toISOString()};
      });
      if(rows.length){ const {error}=await sb.from('alters').upsert(rows,{onConflict:'id'}); if(error) throw error; rows.forEach(r=>alters[r.id]={...r.data,id:r.id,system:r.system,status:r.status,ownerUid:uid}); }
      const meusIds=new Set(Object.values(alters).filter(a=>a.ownerUid===uid).map(a=>a.id));
      const swipeRows=[];
      Object.entries(snap.swipes||{}).forEach(([de,alvos])=>{
        if(!meusIds.has(de)||!alvos||typeof alvos!=='object') return;
        Object.entries(alvos).forEach(([para,acao])=>{
          if(!para||!['like','pass','super'].includes(acao)) return;
          const alvo=alters[para];
          if (!alvo) return;
          swipeRows.push({de:String(de),para:String(para),acao,from_uid:uid,to_uid:isUuid(alvo?.ownerUid)?alvo.ownerUid:null});
        });
      });
      if(swipeRows.length){ const {error}=await sb.from('swipes').upsert(swipeRows,{onConflict:'de,para'}); if(error) throw error; }
    } finally { salvando=false; }
  }
  async function undoMatch(a,b) {
    if(!uid||!a||!b) return;
    const k=chatKey(a,b);
    await runIdempotent(`undo:${k}`,async()=>{
      const results=await Promise.all([
        sb.from('swipes').delete().eq('de',String(a)).eq('para',String(b)),
        sb.from('swipes').delete().eq('de',String(b)).eq('para',String(a)),
        sb.from('chat_messages').delete().eq('chat_key',k),
        sb.from('chat_intents').delete().eq('chat_key',k),
        sb.from('chat_status').delete().eq('chat_key',k)
      ]);
      const bad=results.find(x=>x.error); if(bad) throw bad.error;
      delete swipes[`${a}__${b}`]; delete swipes[`${b}__${a}`]; delete msgs[k]; montar();
    });
  }
  async function saveIntentions(a,b,list) {
    if(!uid||!a||!b) throw new Error('Sessão inválida.');
    const k=chatKey(a,b), clean=[...new Set((Array.isArray(list)?list:[]).map(x=>norm(x).trim()).filter(Boolean))];
    const {error}=await sb.from('chat_intents').upsert({chat_key:k,alter_id:String(a),owner_uid:uid,intents:clean,updated_at:new Date().toISOString()},{onConflict:'chat_key,alter_id'});
    if(error) throw error;
    const {data:rows,error:readError}=await sb.from('chat_intents').select('alter_id,intents').eq('chat_key',k);
    if(readError) throw readError;
    const peer=(rows||[]).find(r=>r.alter_id===String(b))?.intents||[];
    const incompatible=clean.length>0&&peer.length>0&&!clean.some(x=>peer.includes(x));
    if(incompatible) await undoMatch(a,b);
    return {intents:clean,incompatible};
  }
  async function updatePresenceStatus(a,b,patch) {
    if(!uid||!a||!b) return;
    const k=chatKey(a,b), status={...(presence[k]?.[a]||{}),...(patch||{}),updatedAt:Date.now()};
    const {error}=await sb.from('chat_status').upsert({chat_key:k,alter_id:String(a),owner_uid:uid,status,updated_at:new Date().toISOString()},{onConflict:'chat_key,alter_id'});
    if(error) throw error;
    (presence[k]=presence[k]||{})[a]=status;
  }
  async function addPostComment(postId,commentObj) {
    if(!uid||!postId||!commentObj) throw new Error('Sessão inválida.');
    const entry={id:String(commentObj.id||crypto.randomUUID()),alterId:String(commentObj.alterId||''),ownerUid:uid,text:norm(commentObj.text||'').trim().slice(0,240),replyTo:commentObj.replyTo?String(commentObj.replyTo):null,ts:Number(commentObj.ts)||Date.now()};
    if(!entry.text) throw new Error('Comentário vazio.');
    const {data,error}=await sb.rpc('cel_append_post_comment',{p_post_id:String(postId),p_comment:entry});
    if(error) throw error;
    return {entry,thread:data};
  }

  async function sendMessage(chatKeyValue,senderId,textValue) {
    if(!uid) throw new Error('Sessão inválida.');
    const text=norm(textValue).trim().slice(0,2000); if(!text) return;
    const row={chat_key:chatKeyValue,sender_id:String(senderId),owner_uid:uid,text,ts:Date.now()};
    const {data:inserted,error}=await sb.from('chat_messages').insert(row).select('*').single(); if(error) throw error;
    (msgs[chatKeyValue]=msgs[chatKeyValue]||[]).push({id:inserted.id,senderId:inserted.sender_id,text:inserted.text,ts:Number(inserted.ts)}); montar();
  }

  async function restaurarPendencia() {
    if(!uid||!data) return;
    let pending=null;
    try { pending=JSON.parse(localStorage.getItem('celestials_pending_sync_v2')||'null'); } catch {}
    if(!pending||pending.uid!==uid||!pending.data) return;
    const snap=pending.data;
    const byId=new Map((data.alters||[]).map(a=>[String(a.id),a]));
    (snap.alters||[]).forEach(a=>{if(a?.id!=null)byId.set(String(a.id),{...byId.get(String(a.id)),...a,ownerUid:uid});});
    data.alters=[...byId.values()];
    data.swipes=data.swipes||{};
    Object.entries(snap.swipes||{}).forEach(([de,targets])=>{
      data.swipes[de]=data.swipes[de]||{};
      Object.entries(targets||{}).forEach(([para,acao])=>{if(['like','pass','super'].includes(acao))data.swipes[de][para]=acao;});
    });
    data.chats=data.chats||{};
    Object.entries(snap.chats||{}).forEach(([key,list])=>{
      const current=data.chats[key]||[], seen=new Set(current.map(m=>`${m.senderId}|${m.ts}|${m.text}`));
      data.chats[key]=[...current,...(Array.isArray(list)?list:[]).filter(m=>!seen.has(`${m.senderId}|${m.ts}|${m.text}`))].sort((a,b)=>(a.ts||0)-(b.ts||0));
    });
    await gravar(data);
    await importLegacyData({ chats: snap.chats || {} });
    try { localStorage.removeItem('celestials_pending_sync_v2'); } catch {}
    montar();
  }

  async function importLegacyData(snapshot) {
    if(!uid) throw new Error('Sessão inválida.');
    const snap=snapshot||{};
    await gravar(snap);
    const rows=[];
    Object.entries(snap.chats||{}).forEach(([key,list])=>{
      (Array.isArray(list)?list:[]).forEach(m=>{
        const sender=String(m?.senderId||'');
        if(!sender || !alters[sender] || alters[sender].ownerUid!==uid) return;
        const text=norm(m?.text||'').trim().slice(0,2000);
        if(!text) return;
        const ts=Number(m.ts)||Date.now();
        rows.push({id:`legacy_${String(m.id||`${ts}_${sender}`).replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,100)}`,chat_key:String(key),sender_id:sender,owner_uid:uid,text,ts});
      });
    });
    if(rows.length){
      const {error}=await sb.from('chat_messages').upsert(rows,{onConflict:'id',ignoreDuplicates:true});
      if(error) throw error;
    }
    await carregarTudo();
    return {profiles:(snap.alters||[]).length,swipes:Object.values(snap.swipes||{}).reduce((n,x)=>n+Object.keys(x||{}).length,0),messages:rows.length};
  }

  window.Nuvem={
    iniciar(_config,dados,aoMudar,aoErrar){ data=dados; let timer=null; avisar=()=>{clearTimeout(timer);timer=setTimeout(()=>aoMudar?.(),100);}; erro=aoErrar; },
    async entrar(email,senha){
      const clean=norm(email).trim().toLowerCase();
      try { const lembrar=document.getElementById('lembrar')?.checked; if(lembrar&&clean)localStorage.setItem(STORAGE_EMAIL_KEY,clean);else localStorage.removeItem(STORAGE_EMAIL_KEY); } catch {}
      const {data:d,error}=await sb.auth.signInWithPassword({email:clean,password:senha}); if(error) throw error;
      uid=d.user.id; userEmail=d.user.email||clean;
      await carregarTudo(); await restaurarPendencia(); iniciarRealtime(); return systemFromEmail(userEmail);
    },
    async sair(){ await Promise.all(channels.map(c=>sb.removeChannel(c))); channels=[]; const {error}=await sb.auth.signOut(); if(error) throw error; uid=null; userEmail=''; alters={};swipes={};msgs={};montar(); },
    async retomar(onEnter){
      const {data:d,error}=await sb.auth.getSession(); if(error) throw error;
      const user=d.session?.user; if(!user) return;
      uid=user.id; userEmail=user.email||''; await carregarTudo(); await restaurarPendencia(); iniciarRealtime(); onEnter?.(systemFromEmail(userEmail));
      sb.auth.onAuthStateChange((event,session)=>{ if(event==='SIGNED_OUT'){uid=null;userEmail='';} else if(session?.user){uid=session.user.id;userEmail=session.user.email||'';} });
    },
    pendente:()=>fila.then(()=>!salvando),
    async limparChat(k){const {error}=await sb.from('chat_messages').delete().eq('chat_key',k);if(error)throw error;delete msgs[k];montar();},
    async getPrivateData(id){ if(!uid||!id||menor(alters[id])) return null; const {data,error}=await sb.from('alters_privado').select('data').eq('alter_id',String(id)).maybeSingle(); if(error) throw error; return data?.data||null; },
    async salvarDadosPosMatch(id,dados){
      if(!uid||!id) throw new Error('Sessão inválida.'); const perfil=alters[id]; if(!perfil||perfil.ownerUid!==uid) throw new Error('Você não é dono deste perfil.');
      if(menor(perfil)){await sb.from('alters_privado').delete().eq('alter_id',String(id));return;}
      const p={avisos:norm(dados?.avisos||'').trim().slice(0,1200),adeptos:Array.isArray(dados?.adeptos)?dados.adeptos.filter(v=>ADEPTOS_VALIDOS.includes(v)).slice(0,37):[],adeptoOutro:norm(dados?.adeptoOutro||'').trim().slice(0,120),privatePhoto:/^https?:\/\//i.test(String(dados?.privatePhoto||''))?String(dados.privatePhoto).slice(0,1500):'',safewordOn:dados?.safewordOn===true,safeword:dados?.safewordOn===true?norm(dados?.safeword||'').trim().slice(0,120):'',limites:norm(dados?.limites||'').trim().slice(0,600),updatedAt:Date.now()};
      const {error}=await sb.from('alters_privado').upsert({alter_id:String(id),owner_uid:uid,data:p,updated_at:new Date().toISOString()},{onConflict:'alter_id'}); if(error) throw error;
    },
    async importarLegado(dados){return importLegacyData(dados);},
    salvar(dados){const snap=JSON.parse(JSON.stringify(dados));const op=fila.catch(()=>{}).then(()=>gravar(snap));fila=op.catch(report);return op;}
  };
  window.CEL_CLOUD={sb,uid:()=>uid,isUuid,sendMessage,updatePresenceStatus,undoMatch,saveIntentions,addPostComment,get intents(){return intents;},get presence(){return presence;},getSavedEmail:()=>{try{return localStorage.getItem(STORAGE_EMAIL_KEY)||'';}catch{return '';}}};
  window.addEventListener('pagehide',()=>{ if(uid&&data) { try { const snap=JSON.stringify(data); localStorage.setItem('celestials_pending_sync_v2',JSON.stringify({uid,data:JSON.parse(snap),savedAt:Date.now()})); } catch {} } });
  window.addEventListener('online',()=>{ if(uid&&data) Nuvem.salvar(data).catch(report); });
})();
