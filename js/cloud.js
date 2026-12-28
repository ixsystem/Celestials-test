(function () {
  'use strict';

  const UIDS = {
    'xlkhQYLvqWUzG8HfSD1G5Hk3blC2': 'IX / Nihility',
    'NXdS8hK9ATMaZu2nefYjjxS5i4J2': 'Corvideus',
    'cLJvvhSfqlMFXSe5euKV2XYwaeB2': 'Le Ciel'
  };
  const PRIV = ['peaceCoffin', 'position', 'vanillaBdsm', 'bdsmRole', 'aftercare', 'bdsmOutro', 'dinamicaTexto', 'fetiches'];
  const ADEPTOS_VALIDOS = ['Roleplay', 'Dark kinks', 'Weird kinks'];
  const VALIDADE = 5 * 24 * 3600 * 1000;
  const STORAGE_EMAIL_KEY = 'celestials_last_email';

  const menor = (a) => !!a && Number(a.age) < 18;
  window.ehMenor = menor;
  const norm = (v) => (typeof v === 'string' ? v.normalize('NFC') : '');
  const chatKey = (a, b) => [String(a || ''), String(b || '')].sort().join('__');

  function limpar(a) {
    if (!menor(a)) return a;
    const ok = (a.interests || []).filter((i) => i === 'Amizade' || i === 'Família');
    const c = { ...a, interests: ok.length ? ok : ['Amizade'], monoType: '', openType: '', aboRole: '', aboOutro: '', aboHeat: '', aboHomo: '', privatePublic: false };
    PRIV.forEach((k) => delete c[k]);
    return c;
  }

  const estavel = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x));

  let db, uid, data, avisar, erro, subs = [], fila = Promise.resolve();
  let alters = {}, privados = {}, swipes = {}, chats = {}, msgs = {}, subPriv = {}, subMsg = {};
  const grantsSincronizados = {};
  const inflightLocks = new Map();

  function runIdempotent(lockKey, fn) {
    if (inflightLocks.has(lockKey)) return inflightLocks.get(lockKey);
    const p = Promise.resolve().then(fn).finally(() => inflightLocks.delete(lockKey));
    inflightLocks.set(lockKey, p);
    return p;
  }

  function sincronizarAcessosPrivados() {
    if (!uid || !db) return;
    const meus = Object.values(alters).filter((a) => a.ownerUid === uid && !menor(a));
    Object.values(alters).filter((a) => a.ownerUid !== uid && !menor(a)).forEach((alvo) => {
      const corr = meus.find((m) => {
        const a1 = swipes[`${m.id}__${alvo.id}`]?.acao;
        const a2 = swipes[`${alvo.id}__${m.id}`]?.acao;
        return (a1 === 'like' || a1 === 'super') && (a2 === 'like' || a2 === 'super');
      });
      if (!corr || grantsSincronizados[alvo.id] === corr.id) return;
      grantsSincronizados[alvo.id] = corr.id;
      db.doc(`alters/${alvo.id}/privateAccess/${uid}`).set({ viewerUid: uid, viewerAlterId: corr.id }, { merge: true }).catch(() => { delete grantsSincronizados[alvo.id]; });
    });
  }

  setInterval(() => {
    let mudou = false;
    Object.keys(msgs).forEach((k) => {
      const vivas = msgs[k].filter((m) => m.ts >= Date.now() - VALIDADE);
      if (vivas.length !== msgs[k].length) { msgs[k] = vivas; mudou = true; }
    });
    if (mudou) montar();
  }, 60000);

  function montar() {
    if (!data) return;
    data.alters = Object.values(alters).map((a) => ({ ...a, ...(privados[a.id] || {}) }));
    data.swipes = {};
    Object.values(swipes).forEach((s) => {
      if (s?.de && s?.para) (data.swipes[s.de] = data.swipes[s.de] || {})[s.para] = s.acao;
    });
    data.chats = {};
    Object.keys(msgs).forEach((k) => { data.chats[k] = [...msgs[k]]; });
    sincronizarAcessosPrivados();
    avisar?.();
  }

  function ouvirPrivado(a) {
    if (!a?.id || !db || !uid) return;
    const pode = !menor(a) && (a.ownerUid === uid || a.privatePublic);
    if (pode && !subPriv[a.id]) {
      subPriv[a.id] = db.doc(`alters/${a.id}/private/data`).onSnapshot((d) => {
        if (d.exists) privados[a.id] = d.data(); else delete privados[a.id];
        montar();
      }, () => { delete subPriv[a.id]; });
    } else if (!pode && subPriv[a.id]) {
      subPriv[a.id](); delete subPriv[a.id]; delete privados[a.id];
    }
  }

  function limparListeners() {
    subs.forEach((fn) => { try { fn(); } catch {} });
    subs = [];
    Object.values(subPriv).forEach((fn) => { try { fn(); } catch {} });
    subPriv = {};
    Object.values(subMsg).forEach((fn) => { try { fn(); } catch {} });
    subMsg = {};
  }

  function ouvir() {
    limparListeners();
    if (!db || !uid) return;
    subs.push(db.collection('alters').onSnapshot((q) => {
      alters = {};
      q.forEach((d) => { const docData = { id: d.id, ...d.data() }; alters[d.id] = docData; ouvirPrivado(docData); });
      montar();
    }, erro));
    ['fromUid', 'toUid'].forEach((campo) => {
      subs.push(db.collection('swipes').where(campo, '==', uid).onSnapshot((q) => {
        q.docChanges().forEach((c) => {
          if (c.type === 'removed') delete swipes[c.doc.id]; else swipes[c.doc.id] = c.doc.data();
        });
        montar();
      }, erro));
    });
    subs.push(db.collection('chats').where('uids', 'array-contains', uid).onSnapshot((q) => {
      q.forEach((d) => {
        chats[d.id] = d.data();
        if (subMsg[d.id]) return;
        subMsg[d.id] = d.ref.collection('messages').orderBy('ts').onSnapshot((m) => {
          m.docs.filter((x) => x.data().ts < Date.now() - VALIDADE).forEach((x) => x.ref.delete().catch(() => {}));
          msgs[d.id] = m.docs.map((x) => x.data()).filter((x) => x.ts >= Date.now() - VALIDADE);
          montar();
        }, erro);
      });
    }, erro));
  }

  async function gravar(snap) {
    const sys = UIDS[uid];
    if (!sys) return;
    const meus = (snap.alters || []).filter((a) => a.system === sys);
    let falha = null;
    const vistos = new Set();

    for (const orig of meus) {
      if (!orig?.id || vistos.has(orig.id)) continue;
      vistos.add(orig.id);
      try {
        const a = limpar(orig);
        const pub = {
          ...a,
          name: norm(a.name), bio: norm(a.bio), appearance: norm(a.appearance),
          boundaries: norm(a.boundaries), comfort: norm(a.comfort), petPeeve: norm(a.petPeeve),
          humor: norm(a.humor || ''), recado: norm(a.recado || ''),
          status: a.status === 'draft' ? 'draft' : 'published',
          ownerUid: alters[a.id]?.ownerUid || uid, age: Number(a.age) || 0
        };
        const priv = {};
        PRIV.forEach((k) => { if (k in pub) { priv[k] = pub[k]; delete pub[k]; } });
        await runIdempotent(`alter:${a.id}`, async () => {
          if (estavel(pub) !== estavel(alters[a.id])) {
            await db.doc(`alters/${a.id}`).set(pub, { merge: true });
            alters[a.id] = { ...(alters[a.id] || {}), ...pub };
          }
          const ref = db.doc(`alters/${a.id}/private/data`);
          if (menor(a)) {
            await ref.delete().catch(() => {});
            await db.doc(`alters/${a.id}/private/postMatch`).delete().catch(() => {});
            delete privados[a.id];
          } else if (Object.keys(priv).length && estavel(priv) !== estavel(privados[a.id])) {
            await ref.set(priv, { merge: true });
            privados[a.id] = priv;
          }
        });
      } catch (e) { falha = e; }
    }

    for (const id of Object.keys(alters)) {
      const item = alters[id];
      if (!item || item.ownerUid !== uid || item.system !== sys || meus.some((a) => a.id === id)) continue;
      try {
        await db.doc(`alters/${id}/private/data`).delete().catch(() => {});
        await db.doc(`alters/${id}/private/postMatch`).delete().catch(() => {});
        const grants = await db.collection(`alters/${id}/privateAccess`).get().catch(() => null);
        if (grants) await Promise.all(grants.docs.map((g) => g.ref.delete().catch(() => {})));
        await db.doc(`alters/${id}`).delete();
        delete alters[id];
      } catch (e) { falha = e; }
    }

    const tentar = async (p) => { try { await p(); return true; } catch (e) { falha = e; return false; } };

    for (const [de, alvos] of Object.entries(snap.swipes || {})) {
      if (alters[de]?.ownerUid !== uid) continue;
      for (const [para, acao] of Object.entries(alvos || {})) {
        if (!['like', 'super', 'pass'].includes(acao)) continue;
        const id = `${de}__${para}`;
        if (!alters[para] || swipes[id]?.acao === acao) continue;
        const payload = { de, para, acao, fromUid: uid, toUid: alters[para].ownerUid, updatedAt: Date.now() };
        if (await tentar(() => db.doc(`swipes/${id}`).set(payload))) swipes[id] = payload;
      }
    }

    const meusPerfis = meus.map((a) => ({ ...a, ownerUid: uid, age: Number(a.age) }));
    for (const alvo of Object.values(alters)) {
      if (!alvo || alvo.ownerUid === uid || menor(alvo)) continue;
      const corr = meusPerfis.find((m) => {
        if (menor(m)) return false;
        const a1 = snap.swipes?.[m.id]?.[alvo.id], a2 = snap.swipes?.[alvo.id]?.[m.id];
        return (a1 === 'like' || a1 === 'super') && (a2 === 'like' || a2 === 'super');
      });
      if (corr) {
        await tentar(() => db.doc(`alters/${alvo.id}/privateAccess/${uid}`).set({ viewerUid: uid, viewerAlterId: corr.id }, { merge: true }));
      }
    }

    for (const [k, lista] of Object.entries(snap.chats || {})) {
      const [alterA, alterB] = k.split('__'), A = alters[alterA], B = alters[alterB];
      if (!A || !B) continue;
      const novas = (lista || []).filter((m) => m.ts >= Date.now() - VALIDADE && alters[m.senderId]?.ownerUid === uid && !(msgs[k] || []).some((x) => x.ts === m.ts && x.senderId === m.senderId));
      if (!novas.length) continue;
      const ref = db.doc(`chats/${k}`);
      if (!chats[k]) await ref.set({ alterA, alterB, uids: [A.ownerUid, B.ownerUid] }, { merge: true }).catch(() => {});
      for (const m of novas) {
        const doc = ref.collection('messages').doc(`${m.ts}_${m.senderId}`);
        try { await doc.set({ senderId: m.senderId, text: norm(m.text), ts: m.ts }); }
        catch (e) { if (!(await doc.get().then((d) => d.exists).catch(() => false))) falha = e; }
      }
    }
    if (falha) throw falha;
  }

  async function undoMatch(alterA, alterB) {
    if (!uid || !db || !alterA || !alterB) return;
    const a = String(alterA), b = String(alterB), k = chatKey(a, b);
    await runIdempotent(`undo:${k}`, async () => {
      const batch = db.batch();
      batch.delete(db.doc(`swipes/${a}__${b}`));
      batch.delete(db.doc(`swipes/${b}__${a}`));
      batch.delete(db.doc(`chats/${k}`));
      batch.delete(db.doc(`alters/${a}/privateAccess/${uid}`));
      batch.delete(db.doc(`alters/${b}/privateAccess/${uid}`));
      const st = await db.collection(`chats/${k}/status`).get().catch(() => null);
      st?.docs.forEach((d) => batch.delete(d.ref));
      const ms = await db.collection(`chats/${k}/messages`).get().catch(() => null);
      ms?.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      delete swipes[`${a}__${b}`]; delete swipes[`${b}__${a}`];
      delete chats[k]; delete msgs[k];
      delete grantsSincronizados[a]; delete grantsSincronizados[b];
      if (subMsg[k]) { subMsg[k](); delete subMsg[k]; }
      montar();
    });
  }

  async function saveIntentions(alterA, alterB, intents) {
    if (!uid || !db || !alterA || !alterB) return [];
    const k = chatKey(alterA, alterB), [id1, id2] = k.split('__');
    const clean = [...new Set((Array.isArray(intents) ? intents : []).map((x) => norm(x).trim()).filter(Boolean))];
    const uids = [...new Set([alters[id1]?.ownerUid, alters[id2]?.ownerUid, uid].filter(Boolean))];
    const ref = db.doc(`chats/${k}`);
    await runIdempotent(`intent:${k}:${alterA}`, async () => {
      await ref.set({ alterA: id1, alterB: id2, uids, intents: clean, intentsByAlter: { [alterA]: clean }, updatedAt: Date.now() }, { merge: true });
    });
    const snap = await ref.get();
    const map = snap.data()?.intentsByAlter || {};
    const mine = Array.isArray(map[alterA]) ? map[alterA] : clean;
    const peer = Array.isArray(map[alterB]) ? map[alterB] : [];
    const incompatible = mine.length > 0 && peer.length > 0 && !mine.some((x) => peer.includes(x));
    if (incompatible) await undoMatch(alterA, alterB);
    return { intents: clean, incompatible };
  }

  async function updatePresenceStatus(alterA, alterB, patch) {
    if (!uid || !db || !alterA || !alterB) return;
    const k = chatKey(alterA, alterB), [id1, id2] = k.split('__');
    const uids = [...new Set([alters[id1]?.ownerUid, alters[id2]?.ownerUid, uid].filter(Boolean))];
    await db.doc(`chats/${k}`).set({ alterA: id1, alterB: id2, uids }, { merge: true }).catch(() => {});
    const p = { updatedAt: Date.now() };
    if (patch && 'humor' in patch) p.humor = norm(patch.humor).slice(0, 60);
    if (patch && 'recado' in patch) p.recado = norm(patch.recado).slice(0, 60);
    if (patch && 'digitando' in patch) p.digitando = Number(patch.digitando) || 0;
    if (patch && 'lido' in patch) p.lido = Number(patch.lido) || 0;
    await db.doc(`chats/${k}/status/${uid}`).set(p, { merge: true });
  }

  async function addPostComment(postId, commentObj) {
    if (!uid || !db || !postId || !commentObj) throw new Error('Sessão inválida.');
    const text = norm(commentObj.text || '').trim().slice(0, 240);
    if (!text) throw new Error('Comentário vazio.');
    const entry = {
      id: String(commentObj.id || `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      alterId: String(commentObj.alterId || ''), ownerUid: uid, text,
      replyTo: commentObj.replyTo ? String(commentObj.replyTo) : null,
      ts: Number(commentObj.ts) || Date.now()
    };
    await db.doc(`posts/${postId}`).update({ autor: entry.alterId, commentsThread: firebase.firestore.FieldValue.arrayUnion(entry) });
    return entry;
  }

  window.Nuvem = {
    async limparChat(k) {
      for (const sub of ['messages', 'audios']) {
        const q = await db.collection(`chats/${k}/${sub}`).get();
        await Promise.all(q.docs.map((d) => d.ref.delete()));
      }
    },
    iniciar(config, dados, aoMudar, aoErrar) {
      if (!firebase.apps.length) firebase.initializeApp(config);
      db = firebase.firestore(); data = dados;
      let espera = null;
      avisar = () => { clearTimeout(espera); espera = setTimeout(aoMudar, 150); };
      erro = (e) => { console.warn(e); aoErrar?.(e); };
    },
    async entrar(email, senha) {
      const P = firebase.auth.Auth.Persistence, lembrar = document.getElementById('lembrar')?.checked;
      await firebase.auth().setPersistence(lembrar ? P.LOCAL : P.NONE);
      const cleanEmail = norm(email).trim().toLowerCase();
      try { lembrar && cleanEmail ? localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail) : localStorage.removeItem(STORAGE_EMAIL_KEY); } catch {}
      const r = await firebase.auth().signInWithEmailAndPassword(cleanEmail, senha);
      uid = r.user.uid;
      if (!UIDS[uid]) throw new Error('Usuário sem sistema');
      ouvir();
      return UIDS[uid];
    },
    retomar(aoEntrar) {
      let parar = null;
      parar = firebase.auth().onAuthStateChanged?.((u) => {
        if (parar) { try { parar(); } catch {} parar = null; }
        if (u && UIDS[u.uid] && !uid) { uid = u.uid; ouvir(); aoEntrar(UIDS[u.uid]); }
      });
    },
    pendente: () => fila.then(() => db.waitForPendingWrites()),
    async getPrivateData(id) {
      if (!uid || !id || !alters[id] || menor(alters[id])) return null;
      const snap = await db.doc(`alters/${id}/private/postMatch`).get();
      return snap.exists ? snap.data() : null;
    },
    async salvarDadosPosMatch(id, dados) {
      if (!uid || !id) throw new Error('Sessão inválida.');
      const perfil = alters[id];
      if (!perfil || perfil.ownerUid !== uid) throw new Error('Você não é dono deste perfil.');
      const ref = db.doc(`alters/${id}/private/postMatch`);
      if (menor(perfil)) { await ref.delete().catch(() => {}); return; }
      const p = {
        avisos: norm(dados?.avisos || '').trim().slice(0, 1200),
        adeptos: Array.isArray(dados?.adeptos) ? dados.adeptos.filter((v) => ADEPTOS_VALIDOS.includes(v)).slice(0, 3) : [],
        adeptoOutro: norm(dados?.adeptoOutro || '').trim().slice(0, 120),
        privatePhoto: /^https?:\/\//i.test(String(dados?.privatePhoto || '')) ? String(dados.privatePhoto).slice(0, 1500) : '',
        safewordOn: dados?.safewordOn === true,
        safeword: dados?.safewordOn === true ? norm(dados?.safeword || '').trim().slice(0, 120) : '',
        limites: norm(dados?.limites || '').trim().slice(0, 600),
        updatedAt: Date.now()
      };
      if (!p.avisos && !p.adeptos.length && !p.adeptoOutro && !p.privatePhoto && !p.safewordOn && !p.limites) await ref.delete().catch(() => {});
      else await ref.set(p);
    },
    salvar(dados) {
      const snap = JSON.parse(JSON.stringify(dados));
      const op = fila.catch(() => {}).then(() => gravar(snap));
      fila = op.catch((e) => erro?.(e));
      return op;
    }
  };

  window.CEL_CLOUD = {
    getSavedEmail: () => { try { return localStorage.getItem(STORAGE_EMAIL_KEY) || ''; } catch { return ''; } },
    undoMatch, saveIntentions, updatePresenceStatus, addPostComment
  };
})();
