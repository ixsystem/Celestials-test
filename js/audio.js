/**
 * CELESTIALS — Motor de Som Web Audio API
 * Responde automaticamente à estética ativa:
 * - crt: synth chiptune retrô (square)
 * - aero: cristalino/aquático (sine + triangle)
 * - darksynth: synthwave quente (sawtooth + filtro lowpass)
 * - bitwave: 8-bit vaporwave + efeito de troca de canal TV
 */
(function () {
  'use strict';

  let ctx = null;

  const ensureCtx = () => {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (_) {
      return null;
    }
  };

  const somAtivo = () => {
    try {
      return localStorage.getItem('celestials_som') === '1';
    } catch (_) {
      return false;
    }
  };

  const NOTAS_CRT = {
    aba: [660],
    novo: [523, 784],
    passar: [220],
    curtir: [880],
    msg: [880, 1175],
    match: [523, 659, 784, 1047, 784, 1047],
    derrota: [392, 330, 262, 196],
    canal: [880, 330]
  };

  const NOTAS_AERO = {
    aba: [{ f: 659.25, t: 0, d: 0.14, g: 0.045, s: 880 }],
    novo: [
      { f: 523.25, t: 0, d: 0.22, g: 0.05 },
      { f: 783.99, t: 0.08, d: 0.26, g: 0.045 },
      { f: 1046.5, t: 0.16, d: 0.34, g: 0.04 }
    ],
    passar: [{ f: 440, t: 0, d: 0.18, g: 0.04, s: 293.66 }],
    curtir: [
      { f: 587.33, t: 0, d: 0.18, g: 0.045 },
      { f: 880, t: 0.07, d: 0.28, g: 0.045 }
    ],
    msg: [
      { f: 783.99, t: 0, d: 0.24, g: 0.05 },
      { f: 1174.66, t: 0.1, d: 0.36, g: 0.045 }
    ],
    match: [
      { f: 523.25, t: 0, d: 0.45, g: 0.05 },
      { f: 659.25, t: 0.09, d: 0.45, g: 0.045 },
      { f: 783.99, t: 0.18, d: 0.48, g: 0.045 },
      { f: 1046.5, t: 0.27, d: 0.65, g: 0.05 },
      { f: 1318.5, t: 0.38, d: 0.72, g: 0.035 }
    ],
    derrota: [
      { f: 440, t: 0, d: 0.28, g: 0.045 },
      { f: 392, t: 0.14, d: 0.28, g: 0.04 },
      { f: 329.63, t: 0.28, d: 0.42, g: 0.035 }
    ],
    canal: [
      { f: 880, t: 0, d: 0.08, g: 0.03, s: 440 },
      { f: 1174.66, t: 0.06, d: 0.12, g: 0.03 }
    ]
  };

  function tocarAero(c, notas) {
    notas.forEach((n) => {
      const now = c.currentTime + n.t;
      const o1 = c.createOscillator();
      const o2 = c.createOscillator();
      const g = c.createGain();
      const g2 = c.createGain();

      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(n.f, now);
      o2.frequency.setValueAtTime(n.f * 2, now);
      if (n.s) {
        o1.frequency.exponentialRampToValueAtTime(n.s, now + n.d);
        o2.frequency.exponentialRampToValueAtTime(n.s * 2, now + n.d);
      }

      g2.gain.value = 0.22;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(n.g, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.d);

      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(c.destination);

      o1.start(now);
      o2.start(now);
      o1.stop(now + n.d + 0.02);
      o2.stop(now + n.d + 0.02);
    });
  }

  function tocarDarksynth(c, freqs, isMatch) {
    freqs.forEach((f, i) => {
      const t = c.currentTime + i * 0.095;
      const o = c.createOscillator();
      const filter = c.createBiquadFilter();
      const g = c.createGain();

      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.5, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.03);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(520, t + 0.24);

      const dur = isMatch && i === freqs.length - 1 ? 0.36 : 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      o.connect(filter);
      filter.connect(g);
      g.connect(c.destination);

      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  function tocarRetro(c, freqs, isMatch, wave = 'square', gainVal = 0.04) {
    freqs.forEach((f, i) => {
      const t = c.currentTime + i * 0.105;
      const o = c.createOscillator();
      const g = c.createGain();

      o.type = wave;
      o.frequency.value = f;
      g.gain.value = gainVal;

      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + (isMatch && i === freqs.length - 1 ? 0.35 : 0.09));
    });
  }

  window.som = (tipo) => {
    try {
      if (!somAtivo()) return;
      const c = ensureCtx();
      if (!c) return;

      const skin = document.documentElement.dataset.skin || 'crt';
      if (skin === 'aero' && NOTAS_AERO[tipo]) {
        tocarAero(c, NOTAS_AERO[tipo]);
      } else if (skin === 'darksynth' && NOTAS_CRT[tipo]) {
        tocarDarksynth(c, NOTAS_CRT[tipo], tipo === 'match');
      } else if (skin === 'bitwave' && NOTAS_CRT[tipo]) {
        tocarRetro(c, NOTAS_CRT[tipo], tipo === 'match', 'triangle', 0.055);
      } else if (NOTAS_CRT[tipo]) {
        tocarRetro(c, NOTAS_CRT[tipo], tipo === 'match', 'square', 0.04);
      }
    } catch (_) {}
  };
})();
