/* r02 7.92-9.68 (ff): "xây nhà trên đất của người khác"
   CONCEPT: a plot of land is the stage; house blocks stack on "xây nhà", the land is labelled OTA on "đất", and a stamp lands on "người khác". */
/*MEDIA[]MEDIA*/
window.RUN = (function () {
  const { abs, set, enter, life, sp, p, ease, icon, lerp } = C;
  let E = {};
  const T = { xay: at(7.98), nha: at(8.34), tren: at(8.60), dat: at(8.88), nguoi: at(9.24) };
  function build(stage) {
    E.t1 = abs(stage, 0, 230, 1080, 130, 'disp'); E.t1.style.cssText += 'font-size:120px;text-align:center'; E.t1.innerHTML = 'Xây nhà';
    E.t2 = abs(stage, 0, 380, 1080, 110, 'disp'); E.t2.style.cssText += 'font-size:84px;text-align:center'; E.t2.innerHTML = 'trên đất <i>người khác</i>';
    E.ground = abs(stage, 90, 1330, 900, 130, 'card');
    E.ground.innerHTML = '<div class="lbl" style="font-size:40px;font-weight:700;text-align:center;line-height:130px;color:#F5F2EA;letter-spacing:.12em">ĐẤT CỦA OTA</div>';
    E.glbl = E.ground.firstChild;
    E.blocks = [];
    const bw = 170, bh = 130, x0 = 540 - 1.5 * bw - 15;
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]].forEach(([cx, cy], i) => {
      const b = abs(stage, x0 + cx * (bw + 15), 1330 - 15 - (cy + 1) * (bh + 12), bw, bh, '');
      b.style.cssText += 'border-radius:14px;background:#1A2440;box-shadow:inset 0 0 0 3px #FEC529';
      E.blocks.push(b);
    });
    E.roof = abs(stage, x0 - 40, 1330 - 15 - 2 * (bh + 12) - 230, 3 * bw + 30 + 80, 230, '');
    E.roof.innerHTML = `<svg viewBox="0 0 100 40" preserveAspectRatio="none" style="width:100%;height:100%"><path d="M2 39 L50 2 L98 39 Z" fill="#FEC529"/></svg>`;
    E.stamp = abs(stage, 160, 1520, 760, 150, 'chip co');
    E.stamp.style.cssText += 'justify-content:center;font-size:52px;font-weight:800;letter-spacing:.02em';
    E.stamp.textContent = 'KHÔNG PHẢI CỦA BẠN';
  }
  function render(t) {
    set(E.t1, life(t, T.xay - 0.1, null, { dy: 50, blur: 16 }));
    set(E.t2, life(t, T.tren - 0.08, null, { dy: 40, blur: 14 }));
    set(E.ground, enter(t, 0.0, { dy: 80, blur: 12, dur: 0.5 }));
    E.glbl.style.opacity = p(t, T.dat - 0.1, T.dat + 0.15);
    E.blocks.forEach((b, i) => {
      const t0 = T.xay - 0.05 + i * 0.07;
      if (t < t0) { set(b, { o: 0 }); return; }
      const dt = t - t0, fall = Math.min(1, (dt / 0.22) ** 2);           // gravity drop
      const bounce = dt > 0.22 ? Math.exp(-(dt - 0.22) * 14) * Math.sin((dt - 0.22) * 40) * 10 : 0;
      set(b, { o: 1, y: lerp(-420, 0, fall) - bounce });
    });
    const r = sp(t, T.nha - 0.05, 0.45, 0.25);
    set(E.roof, { o: Math.min(1, r * 3), y: lerp(-200, 0, r), s: lerp(0.8, 1, r) });
    const s = sp(t, T.nguoi - 0.08, 0.35, 0.35);
    set(E.stamp, { o: t < T.nguoi - 0.08 ? 0 : 1, s: lerp(1.8, 1, s), r: -6, blur: 10 * (1 - s) });
  }
  return { build, render };
})();
