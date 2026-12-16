/* r01 1.75-3.85 (ff): "từ những nền tảng OTA xuyên biên giới"
   CONCEPT: our booking card is swallowed by an OTA window on "OTA"; a border line slices the frame on "xuyên" and the window slides across it on "biên giới". */
/*MEDIA[]MEDIA*/
window.RUN = (function () {
  const { abs, set, enter, life, sp, p, ease, icon, col, lerp } = C;
  let E = {};
  const T = { nen: at(2.12), ota: at(2.54), xuyen: at(3.06), bien: at(3.46), gioi: at(3.64) };
  function build(stage) {
    E.t1 = abs(stage, 0, 250, 1080, 130, 'disp'); E.t1.style.cssText += 'font-size:112px;text-align:center';
    E.t1.innerHTML = 'Nền tảng <i>OTA</i>';
    E.t2 = abs(stage, 0, 390, 1080, 110, 'disp'); E.t2.style.cssText += 'font-size:84px;text-align:center;color:#8B857B';
    E.t2.innerHTML = 'xuyên biên giới';
    E.win = C.win(stage, 110, 760, 860, 600, 'OTA · booking.global');
    E.line = abs(stage, 0, 1420, 1080, 6, ''); E.line.style.background = 'repeating-linear-gradient(90deg,#FEC529 0 36px,transparent 36px 60px)';
    E.ll = abs(stage, 60, 1450, 960, 60, 'lbl'); E.ll.style.cssText += 'font-size:34px;text-align:right;color:#FEC529;font-weight:600'; E.ll.textContent = 'BIÊN GIỚI';
    E.card = abs(stage, 190, 920, 700, 280, 'card');
    E.card.innerHTML = `<div style="display:flex;gap:30px;align-items:center;padding:46px 50px">
      <div style="color:#FEC529">${icon('user', 120, 1.6)}</div>
      <div><div style="font-size:58px;font-weight:700">Đặt phòng</div><div class="lbl" style="font-size:36px;margin-top:10px">Hồ Tràm · 2 đêm</div></div></div>`;
  }
  function render(t) {
    set(E.t1, life(t, T.nen - 0.1, null, { dy: 50, blur: 16 }));
    set(E.t2, life(t, T.xuyen - 0.08, null, { dy: 40, blur: 14 }));
    const w = enter(t, T.ota - 0.1, { dy: 0, s0: 0.86, blur: 18 });
    const slide = sp(t, T.bien - 0.05, 0.55) * 1;   // window crosses the border
    set(E.win, { ...w, y: (w.y || 0) + 520 * slide * 0.0, s: w.s * lerp(1, 0.62, slide) });
    E.win.style.transformOrigin = '50% 0%';
    E.win.style.top = (760 + 640 * slide) + 'px';
    const c0 = enter(t, 0.0, { dy: 60, blur: 12, dur: 0.5 });
    const suck = sp(t, T.ota - 0.05, 0.5);
    set(E.card, { o: c0.o, x: 0, y: (c0.y || 0) + lerp(0, 140, suck) + 640 * slide, s: (c0.s || 1) * lerp(1, 0.78, suck) * lerp(1, 0.62, slide), blur: c0.blur });
    E.card.style.transformOrigin = '50% 0%';
    E.card.style.zIndex = 5;
    const cut = p(t, T.xuyen - 0.05, T.xuyen + 0.35, ease.outCubic);
    E.line.style.clipPath = `inset(0 ${(100 - cut * 100).toFixed(1)}% 0 0)`;
    set(E.ll, life(t, T.xuyen + 0.1, null, { dx: 40, dy: 0, blur: 10 }));
  }
  return { build, render };
})();
