
(function () {
  'use strict';

  const CAMPOS = ['postFoto', 'fPhoto1', 'fPhoto2', 'fPrivatePhoto'];
  const ehUrlHttp = (url) => /^https?:\/\/.+/i.test(String(url || '').trim());

  function mostrarAviso(input, msg) {
    let aviso = input.parentElement?.querySelector('.foto-aviso');
    if (!msg) { aviso?.remove(); return; }
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.className = 'field-hint foto-aviso';
      aviso.style.color = 'var(--green-bright)';
      input.insertAdjacentElement('afterend', aviso);
    }
    aviso.textContent = msg;
  }

  function testarImagem(input) {
    const url = input.value.trim();
    if (!url) return mostrarAviso(input, '');
    if (!ehUrlHttp(url)) return mostrarAviso(input, '⚠ O link precisa começar com http:// ou https://');
    mostrarAviso(input, 'Testando link da imagem...');
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => mostrarAviso(input, '✓ Imagem válida.');
    img.onerror = () => mostrarAviso(input, '⚠ Não foi possível carregar esta imagem (link quebrado ou bloqueado).');
    img.src = url;
  }

  document.addEventListener('change', (e) => {
    if (e.target && CAMPOS.includes(e.target.id)) testarImagem(e.target);
  });

  window.CEL_FOTOS = { ehUrlHttp, testarImagem };
})();
