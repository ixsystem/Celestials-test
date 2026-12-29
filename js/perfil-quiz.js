(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
    const ADEPTOS_VALIDOS = [
    'Roleplay', 'Dark kinks', 'Weird kinks',
    'Bondage / Shibari', 'Dominação e submissão (D/s)', 'Sadismo e masoquismo',
    'Impact play', 'Humilhação', 'Elogios', 'Edging / Negação de orgasmo',
    'Pet play', 'Daddy/Mommy kink', 'Inversão de papéis',
    'Privação sensorial', 'Temperature play', 'Dirty talk', 'Claustrofilia',
    'Exibicionismo', 'Voyeurismo', 'Mirror play', 'Cuckolding / Hotwifing / Candaulismo',
    'Fetiche por pés', 'Roupas e materiais', 'Body worship', 'Estigmatofilia',
    'Lactofilia', 'Mecanofilia', 'CNC', 'NC', 'ageplay', 'DDLG'
  ];
  
  const INTERESSES_MENORES = ['Amizade', 'Família'];
  const INTERESSES_COMPLETOS = ['Amizade', 'Família', 'Relação platônica', 'QPR', 'Alterous', 'Namoro', 'Algo casual', 'Sexual'];

  function iniciarConversacao() {
    const form = $('alterForm'), modal = $('alterFormModal');
    if (!form || !modal || !$('formSubtabs')) return;

    const menor = () => $('fAge')?.value !== '' && +$('fAge')?.value < 18;
    const P = [
      ['fName', 'Oi! Qual é o seu nome?'],
      ['fAge', 'Quantos anos você tem?'],
      ['fNiver', 'Quando é seu aniversário?', 1],
      ['fGender', 'Qual o seu gênero?'],
      ['fPronouns', 'Quais pronomes você usa?', 1],
      ['fSexTipo', 'E a sua sexualidade?'],
      ['fAltura', 'Qual a sua altura?', 1],
      ['fEspTipo', 'Você é humano ou não humano?', 1],
      ['fLinguas', 'Que línguas você fala ou está aprendendo?', 1],
      ['fGostos', 'Do que você gosta?', 1],
      ['fGostoOutro', 'Tem mais algum gosto que não estava na lista?', 1],
      ['fXeno', 'Você tem xenogêneros?', 1],
      ['fBio', 'Fale um pouco sobre você.', 1],
      ['fAppearance', 'Como você é fisicamente?', 1],
      ['fPhotoUrl1', 'Quer colocar o link da primeira foto?', 1],
      ['fPhotoUrl2', 'E o link da segunda foto?', 1],
      ['fGalleryInput', 'Ou enviar fotos direto da galeria?', 1],
      ['fSystemRole', 'Qual a sua função no sistema?', 1],
      ['fSymptomHolder', 'Você é symptom holder de algo?', 1],
      ['fHasFamily', 'Faz parte de alguma família?'],
      ['fFamilyNames', 'Qual família?'],
      ['fFavColor', 'Qual a sua cor favorita?'],
      ['fPet', 'Cachorro, gato, passarinho, plantas ou outros?'],
      ['fSong', 'Que música te define?', 1],
      ['fSongUrl', 'Quer linkar ela do Spotify?', 1],
      ['fComfort', 'O que te regula em crises?', 1],
      ['fPetPeeve', 'O que você não suporta em pessoas ou no mundo?', 1],
      ['fBoundaries', () => (menor() ? 'Quais são os seus limites físicos e emocionais?' : 'Quais são os seus limites físicos, emocionais e sexuais?'), 1],
      ['fCommPref', 'Como prefere conversar?'],
      ['fLoveLang', 'Qual a sua linguagem de afeto?'],
      ['fHasInsys', 'Você tem relações internas?'],
      ['fInsysDesc', 'Conta como são.', 1],
      ['fInterestChips', 'O que você está procurando?'],
      ['fMonoChips', 'Mono ou não mono?', 1, 1],
      ['fOpenChips', 'Que formatos você prefere?', 1, 1],
      ['fAboRoleChips', 'Alfa, beta, ômega ou outro?', 0, 1],
      ['fAboHeatChips', 'Você tem cio?', 0, 1],
      ['fAboHomo', 'Aceita relação entre mesmo role?', 1, 1],
      ['fPeaceCoffinChips', '🕊️⚰️', 1, 1],
      ['fPositionChips', 'Top, bottom ou flex?', 1, 1],
      ['fVanillaChips', 'Vanilla ou BDSM?', 1, 1],
      ['fBdsmRoleChips', 'Dom, sub, switch, nenhum ou outro?', 1, 1],
      ['fDinTexto', 'Quais dinâmicas de relacionamento você prefere?', 1, 1],
      ['fFetiches', 'Tem algum fetiche que queira contar?', 1, 1],
      ['fAfterSim', 'Precisa de aftercare?', 1, 1],
      ['fPrivatePublic', 'Quer mostrar a parte +18 para os outros?', 0, 1],
      ['fPrivAvisos', 'Tem algum aviso importante para depois do match?', 1, 1],
      ['fPrivAdeptos', 'De quais dinâmicas privadas você é adepto?', 1, 1],
      ['fPrivatePhoto', 'Quer adicionar uma foto privada (URL)?', 1, 1],
      ['fPrivSafewordOn', 'Deseja combinar uma palavra de segurança?', 1, 1],
      ['fPrivLimites', 'AFAB, AMAB ou outro?', 1, 1]

    ];

    const grupo = (id) => $(id)?.closest('.field-group') || $(id)?.closest('.toggle-box');
    const vale = (i) => !!$(P[i][0]) && !(P[i][3] && menor()) && !!grupo(P[i][0]) && !grupo(P[i][0]).classList.contains('hidden');

    let ativo = false, n = 0, timer = null, debounceAviso = null, submissaoEmAndamento = false;
    const barra = $('quizBarra') || document.createElement('div');
    barra.id = 'quizBarra';
    barra.className = 'hidden';
    if (!barra.parentElement) $('formSubtabs').before(barra);

    const avisoQuiz = $('quizAviso') || document.createElement('div');
    avisoQuiz.id = 'quizAviso';
    avisoQuiz.className = 'form-error hidden';
    if (!avisoQuiz.parentElement) barra.after(avisoQuiz);

    const setAviso = (msg) => {
      clearTimeout(debounceAviso);
      if (!msg) { avisoQuiz.textContent = ''; avisoQuiz.classList.add('hidden'); return; }
      debounceAviso = setTimeout(() => { avisoQuiz.textContent = msg; avisoQuiz.classList.remove('hidden'); }, 60);
    };

    const nav = document.createElement('div');
    nav.className = 'modal-footer hidden';
    nav.innerHTML = '<button type="button" class="btn btn-sm" data-q="voltar">←</button><button type="button" class="btn btn-sm" data-q="nao">NÃO SEI / PULAR</button><button type="button" class="btn btn-primary" data-q="ok" style="flex:1">PRÓXIMA</button>';
    form.after(nav);
    const rodape = $('submitAlterFormBtn')?.parentElement;

    function garantirChipsPrivados() {
      const box = $('fPrivAdeptos');
      if (!box) return;
      if (!box.querySelector('.chip')) {
        box.innerHTML = ADEPTOS_VALIDOS.map((op) => `<button type="button" class="chip" data-adepto="${op}" aria-pressed="false">${op}</button>`).join('');
      }
      box.querySelectorAll('.chip').forEach((chip) => {
        const val = (chip.dataset.adepto || chip.dataset.val || chip.textContent || '').trim();
        if (val && !chip.dataset.adepto) chip.dataset.adepto = val;
        if (!chip.hasAttribute('aria-pressed')) chip.setAttribute('aria-pressed', chip.classList.contains('active') ? 'true' : 'false');
      });
      if ($('fPrivSafewordOn') && $('fPrivSafeword')) $('fPrivSafeword').classList.toggle('hidden', $('fPrivSafewordOn').value !== 'sim');
    }

    function limparCamposPrivadosNoForm() {
      ['fPrivAvisos', 'fPrivAdeptoOutro', 'fPrivatePhoto', 'fPrivSafeword', 'fPrivLimites'].forEach((id) => {
        if ($(id)) $(id).value = '';
      });
      if ($('fPrivSafewordOn')) $('fPrivSafewordOn').value = 'nao';
      form.querySelectorAll('#fPrivAdeptos .chip').forEach((chip) => {
        chip.classList.remove('active');
        chip.setAttribute('aria-pressed', 'false');
      });
      $('fPrivSafeword')?.classList.add('hidden');
    }

    async function carregarDadosPrivadosNoForm(id) {
      limparCamposPrivadosNoForm();
      try {
        const dados = await window.Nuvem?.getPrivateData?.(id);
        if (!dados) return;
        if ($('fPrivAvisos')) $('fPrivAvisos').value = dados.avisos || '';
        if ($('fPrivAdeptoOutro')) $('fPrivAdeptoOutro').value = dados.adeptoOutro || '';
        if ($('fPrivatePhoto')) $('fPrivatePhoto').value = dados.privatePhoto || '';
        if ($('fPrivSafewordOn')) $('fPrivSafewordOn').value = dados.safewordOn ? 'sim' : 'nao';
        if ($('fPrivSafeword')) {
          $('fPrivSafeword').value = dados.safeword || '';
          $('fPrivSafeword').classList.toggle('hidden', !dados.safewordOn);
        }
        if ($('fPrivLimites')) $('fPrivLimites').value = dados.limites || '';
        const adeptos = new Set(Array.isArray(dados.adeptos) ? dados.adeptos : []);
        form.querySelectorAll('#fPrivAdeptos .chip').forEach((chip) => {
          const ativo = adeptos.has(chip.dataset.adepto || chip.dataset.val || chip.textContent.trim());
          chip.classList.toggle('active', ativo);
          chip.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        });
      } catch (err) {
        setAviso('Não foi possível carregar os dados privados.');
        console.warn('[CELESTIALS] Falha ao carregar dados privados:', err);
      }
    }

    function sincronizarRestricaoIdade() {
      const isMenor = menor();
      form.querySelectorAll('#fInterestChips .chip').forEach((c) => {
        const ok = !isMenor || INTERESSES_MENORES.includes((c.dataset.val || c.textContent || '').trim());
        c.classList.toggle('quiz-oculto', !ok);
        c.disabled = !ok;
        if (!ok && c.classList.contains('active')) { c.classList.remove('active'); c.setAttribute('aria-pressed', 'false'); }
      });
      $('privSectionBox')?.classList.toggle('hidden', isMenor);
    }

    window.CEL_PERFIL = Object.assign({}, window.CEL_PERFIL, {
      INTERESSES_ARO: INTERESSES_COMPLETOS,
      ADEPTOS_OPCOES: ADEPTOS_VALIDOS,
      garantirCamposPrivadosNoForm: garantirChipsPrivados,
      limparCamposPrivadosNoForm,
      carregarDadosPrivadosNoForm,
      lerDadosPrivadosDoForm: () => {
        garantirChipsPrivados();
        const swOn = $('fPrivSafewordOn')?.value === 'sim';
        return {
          avisos: ($('fPrivAvisos')?.value || '').trim(),
          adeptos: [...form.querySelectorAll('#fPrivAdeptos .chip.active')].map((c) => (c.dataset.adepto || c.dataset.val || c.textContent || '').trim()).filter((v) => ADEPTOS_VALIDOS.includes(v)),
          adeptoOutro: ($('fPrivAdeptoOutro')?.value || '').trim(),
          privatePhoto: ($('fPrivatePhoto')?.value || '').trim(),
          safewordOn: swOn,
          safeword: swOn ? ($('fPrivSafeword')?.value || '').trim() : '',
          limites: ($('fPrivLimites')?.value || '').trim()
        };
      }
    });

    function mostrar() {
      garantirChipsPrivados();
      sincronizarRestricaoIdade();
      const [id, texto, pode] = P[n], g = grupo(id);
      if (!g) return ir(1);
      setAviso('');
      form.querySelectorAll('.field-group, .toggle-box, .form-section-box, .form-section-title').forEach((e) => e.classList.add('quiz-oculto'));
      const pane = g.closest('.form-pane');
      form.querySelectorAll('.form-pane').forEach((p) => p.classList.toggle('hidden', p !== pane));
      g.classList.remove('quiz-oculto');
      g.closest('.form-section-box')?.classList.remove('quiz-oculto');
      if (id === 'fPrivAdeptos') $('fPrivAdeptoOutro')?.closest('.field-group')?.classList.remove('quiz-oculto');
      const letras = [...String(typeof texto === 'function' ? texto() : texto || '')];
      clearInterval(timer);
      barra.textContent = '> ';
      let k = 0;
      timer = setInterval(() => { if (k >= letras.length) { clearInterval(timer); timer = null; return; } barra.textContent += letras[k++]; }, 22);
      nav.querySelector('[data-q="nao"]').classList.toggle('hidden', !pode);
      nav.querySelector('[data-q="ok"]').textContent = P.some((_, i) => i > n && vale(i)) ? 'PRÓXIMA' : 'CRIAR PERFIL';
    }

    function ir(passo) {
      let i = n + passo;
      while (i >= 0 && i < P.length && !vale(i)) i += passo;
      if (i < 0) return;
      if (i >= P.length) {
        if (submissaoEmAndamento || window.CEL?.state?.savingAlter) return;
        submissaoEmAndamento = true;
        const btn = $('submitAlterFormBtn');
        if (btn) { btn.click(); }

        setTimeout(() => { submissaoEmAndamento = false; if (btn && !window.CEL?.state?.savingAlter) btn.disabled = false; }, 1200);
        return;
      }
      n = i;
      window.som?.('aba');
      mostrar();
    }

    form.addEventListener('click', (e) => {
      const chip = e.target.closest('#fPrivAdeptos .chip');
      if (!chip) return;
      e.preventDefault();
      chip.setAttribute('aria-pressed', chip.classList.toggle('active') ? 'true' : 'false');
      window.som?.('aba');
    });

    form.addEventListener('change', (e) => {
      if (e.target?.id === 'fPrivSafewordOn') $('fPrivSafeword')?.classList.toggle('hidden', e.target.value !== 'sim');
      if (e.target?.id === 'fAge') sincronizarRestricaoIdade();
    });

    nav.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]')?.dataset.q;
      if (!q) return;
      const id = P[n][0];
      if (q === 'voltar') return ir(-1);
      if (q === 'nao') {
        const el = $(id);
        if (el && 'value' in el && !['fPet', 'fXeno', 'fAfterSim', 'fPrivSafewordOn'].includes(id)) el.value = '';
        return ir(1);
      }
      if (id === 'fName' && !$(id).value.trim()) return setAviso('Digite um nome para continuar.');
      if (id === 'fAge') {
        const raw = $(id).value.trim(), idade = Number(raw);
        if (raw === '' || !Number.isInteger(idade) || idade < 0) return setAviso('Digite uma idade válida.');
        sincronizarRestricaoIdade();
      }
      if (id === 'fGender' && !$(id).value.trim()) return setAviso('Escolha um gênero para continuar.');
      if (id === 'fSexTipo' && (!$(id).value.trim() || ($(id).value.trim() === 'Outro' && !($('fSexuality')?.value || '').trim()))) return setAviso('Escolha ou preencha a sexualidade.');
      if (id === 'fInterestChips' && !$(id).querySelector('.chip.active')) $(id).querySelector('.chip[data-val="Amizade"]')?.click();
      ir(1);
    });

    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('keydown', (e) => {
      if (ativo && e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); nav.querySelector('[data-q="ok"]').click(); }
    });

    function ligar(sim) {
      ativo = sim;
      barra.classList.toggle('hidden', !sim);
      nav.classList.toggle('hidden', !sim);
      $('formSubtabs').classList.toggle('quiz-oculto', sim);
      rodape?.classList.toggle('quiz-oculto', sim);
      if (!sim) {
        setAviso('');
        submissaoEmAndamento = false;
        clearInterval(timer);
        timer = null;
        form.querySelectorAll('.quiz-oculto').forEach((e) => e.classList.remove('quiz-oculto'));
      }
    }

    $('openCreateAlterBtn')?.addEventListener('click', () => setTimeout(() => { garantirChipsPrivados(); ligar(true); n = 0; mostrar(); }, 0));
    new MutationObserver(() => { if (modal.classList.contains('hidden') && ativo) ligar(false); }).observe(modal, { attributes: true });
  }

  document.addEventListener('DOMContentLoaded', iniciarConversacao);
})();
