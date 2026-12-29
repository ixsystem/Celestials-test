  (function () {
    const SKIN_KEY = 'celestials_skin';
    const AERO_PAL_KEY = 'celestials_aero_pal';
    const AERO_BUB_KEY = 'celestials_aero_bubbles';

    const AERO_PALETAS = {
      aqua: {
        nome: 'Aqua Classic',
        sky: '#74e4ff', deep: '#0b5fa5', lime: '#7be03e', grass: '#2f8f29',
        bg: 'radial-gradient(1200px 600px at 15% -10%, rgba(255,255,255,0.92) 0%, transparent 55%), radial-gradient(900px 500px at 85% 18%, rgba(116,228,255,0.68) 0%, transparent 60%), linear-gradient(180deg, #b8f2ff 0%, #58cbff 42%, #b9f5a8 76%, #2f8f29 100%)'
      },
      emerald: {
        nome: 'Meadow Lime',
        sky: '#9ff5c4', deep: '#17754b', lime: '#a8f23d', grass: '#2b7a16',
        bg: 'radial-gradient(1100px 550px at 20% -5%, rgba(255,255,255,0.88) 0%, transparent 55%), linear-gradient(180deg, #d3ffec 0%, #6fe3b5 40%, #c8f78d 76%, #2b7a16 100%)'
      },
      sunCitrus: {
        nome: 'Sun Citrus',
        sky: '#ffe97d', deep: '#c45b00', lime: '#a3e635', grass: '#3b820e',
        bg: 'radial-gradient(1100px 550px at 80% -10%, rgba(255,255,255,0.90) 0%, transparent 55%), linear-gradient(180deg, #fff6b8 0%, #ffc84a 42%, #c9f28a 78%, #3b820e 100%)'
      },
      crystalRose: {
        nome: 'Crystal Rose',
        sky: '#ffc2e5', deep: '#9e2a6b', lime: '#6be8ff', grass: '#0e7490',
        bg: 'radial-gradient(1100px 550px at 15% -10%, rgba(255,255,255,0.92) 0%, transparent 55%), linear-gradient(180deg, #ffe5f4 0%, #ff9ed2 42%, #b8f2ff 78%, #0e7490 100%)'
      }
    };

    const $ = (id) => document.getElementById(id);
    const lerSkin = () => { try { return localStorage.getItem(SKIN_KEY) || 'crt'; } catch (_) { return 'crt'; } };
    const lerPal = () => { try { return localStorage.getItem(AERO_PAL_KEY) || 'aqua'; } catch (_) { return 'aqua'; } };
    const lerBub = () => { try { return localStorage.getItem(AERO_BUB_KEY) || 'bubbles'; } catch (_) { return 'bubbles'; } };

    function aplicarPaletaAero(id) {
      const p = AERO_PALETAS[id] || AERO_PALETAS.aqua;
      const root = document.documentElement;
      root.dataset.aeroPreset = id;
      root.style.setProperty('--aero-sky', p.sky);
      root.style.setProperty('--aero-deep', p.deep);
      root.style.setProperty('--aero-lime', p.lime);
      root.style.setProperty('--aero-grass', p.grass);
      root.style.setProperty('--aero-bg', p.bg);
    }

    function aplicarSkin(skin) {
      const root = document.documentElement;
      root.dataset.skin = skin;
      root.dataset.aeroBubbles = lerBub() === 'none' ? 'off' : 'on';
      const isAero = skin === 'aero';
      $('aeroPaletteBox')?.classList.toggle('hidden', !isAero);
      $('aeroFundoBox')?.classList.toggle('hidden', !isAero);
      $('crtThemeBox')?.classList.toggle('hidden', isAero);
      $('crtFundoBox')?.classList.toggle('hidden', isAero);
      document.querySelectorAll('#skinList button').forEach((b) => b.classList.toggle('btn-primary', b.dataset.skin === skin));
      if (isAero) {
        aplicarPaletaAero(lerPal());
        $('aeroFundoSel').value = lerBub();
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#58cbff');
      } else {
        window.aplicarTema?.(window.lerTema?.() || 'oliva');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#050805');
      }
      renderAeroPaletas();
    }

    function renderAeroPaletas() {
      const box = $('aeroPaletteList'); if (!box) return;
      const atual = lerPal();
      box.innerHTML = Object.entries(AERO_PALETAS).map(([id, p]) =>
        `<button type="button" class="btn btn-sm ${atual === id ? 'btn-primary' : ''}" data-aeropal="${id}"><span style="color:${p.sky};font-size:16px">●</span>${p.nome}</button>`
      ).join('');
      box.querySelectorAll('button').forEach((b) => b.onclick = () => {
        try { localStorage.setItem(AERO_PAL_KEY, b.dataset.aeropal); } catch (_) {}
        aplicarPaletaAero(b.dataset.aeropal);
        renderAeroPaletas();
        window.som?.('aba');
      });
    }

    window.renderSkinUI = () => {
      aplicarSkin(lerSkin());
    };

    document.querySelectorAll('#skinList button').forEach((b) => b.addEventListener('click', () => {
      const s = b.dataset.skin;
      try { localStorage.setItem(SKIN_KEY, s); } catch (_) {}
      aplicarSkin(s);
      window.som?.('novo');
    }));

    $('aeroFundoSel')?.addEventListener('change', (e) => {
      try { localStorage.setItem(AERO_BUB_KEY, e.target.value); } catch (_) {}
      document.documentElement.dataset.aeroBubbles = e.target.value === 'none' ? 'off' : 'on';
      window.som?.('aba');
    });

    // Gerador de bolhas SVG translúcidas
    const group = $('aeroBubblesGroup');
    if (group) {
      const bolhas = Array.from({ length: 16 }, () => ({
        x: Math.random() * 1000,
        y: Math.random() * 1000,
        r: 14 + Math.random() * 44,
        vy: 0.35 + Math.random() * 0.75,
        fase: Math.random() * Math.PI * 2
      }));
      const ns = 'http://www.w3.org/2000/svg';
      const els = bolhas.map((b) => {
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('r', b.r.toFixed(1));
        c.setAttribute('fill', 'url(#aeroBubbleGrad)');
        c.setAttribute('stroke', 'rgba(255,255,255,0.65)');
        c.setAttribute('stroke-width', '1.4');
        group.appendChild(c);
        return c;
      });
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const tick = (t) => {
        if (document.documentElement.dataset.skin === 'aero' && document.documentElement.dataset.aeroBubbles !== 'off') {
          bolhas.forEach((b, i) => {
            b.y -= b.vy;
            if (b.y < -b.r * 2) { b.y = 1000 + b.r * 2; b.x = Math.random() * 1000; }
            const sway = Math.sin(t * 0.001 + b.fase) * 14;
            els[i].setAttribute('cx', (b.x + sway).toFixed(1));
            els[i].setAttribute('cy', b.y.toFixed(1));
          });
        }
        if (!reduced) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    // Paralaxe suave no fundo Aero
    addEventListener('pointermove', (e) => {
      if (document.documentElement.dataset.skin !== 'aero') return;
      const px = ((e.clientX / innerWidth) - 0.5) * -18;
      const py = ((e.clientY / innerHeight) - 0.5) * -18;
      document.documentElement.style.setProperty('--px', px.toFixed(1) + 'px');
      document.documentElement.style.setProperty('--py', py.toFixed(1) + 'px');
    }, { passive: true });

    aplicarSkin(lerSkin());
  })();
  