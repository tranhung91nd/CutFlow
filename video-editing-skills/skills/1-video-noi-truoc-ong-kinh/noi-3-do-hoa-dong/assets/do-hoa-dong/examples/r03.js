/* r03 13.52-15.7 (ff): "dòng tiền và dữ liệu khách hàng của mình"
   CONCEPT: callback to r01 - the OTA window returns; a money chip and a data chip peel off our booking card on their words and fly into it; the card is left hollow on "của mình". */
/*MEDIA[]MEDIA*/
window.RUN = (function () {
  const { abs, set, enter, life, sp, p, kf, ease, icon, lerp } = C;
  let E = {};
  const T = { dong: at(13.58), du: at(14.46), cua: at(15.20) };
  function build(stage) {
    E.win = C.win(stage, 140, 220, 800, 470, 'OTA · booking.global');
    E.card = abs(stage, 190, 1180, 700, 300, 'card');
    E.card.innerHTML = `<div style="display:flex;gap:30px;align-items:center;padding:50px 50px">
      <div style="color:#FEC529">${icon('user', 120, 1.6)}</div>
      <div><div style="font-size:58px;font-weight:700">Khách của bạn</div><div class="lbl ask" style="font-size:40px;margin-top:10px;color:#FEC529;opacity:0">của mình?</div></div></div>`;
    E.ask = E.card.querySelector('.ask');
    E.c1 = abs(stage, 300, 1080, null, null, 'chip co'); E.c1.innerHTML = icon('chart', 44, 2.2) + '<span style="font-size:44px;font-weight:700">Dòng tiền</span>';
    E.c2 = abs(stage, 210, 1080, null, null, 'chip co'); E.c2.innerHTML = icon('user', 44, 2.2) + '<span style="font-size:44px;font-weight:700">Dữ liệu khách hàng</span>';
  }
  function fly(el, t, t0, dx, dy) {
    if (t < t0) { set(el, { o: 0 }); return; }
    const a = sp(t, t0, 0.35, 0.2);                       // pop off the card
    const b = p(t, t0 + 0.3, t0 + 0.75, ease.inOutCubic); // fly into the window
    set(el, { o: 1, x: dx * b, y: lerp(60, 0, a) + dy * b, s: lerp(0.7, 1, a) * lerp(1, 0.8, b), blur: 10 * Math.sin(Math.PI * b) });
  }
  function render(t) {
    set(E.win, enter(t, 0.0, { dy: -60, blur: 14, dur: 0.5 }));
    const hollow = p(t, T.cua - 0.1, T.cua + 0.3);
    set(E.card, { ...enter(t, 0.0, { dy: 60, blur: 12, dur: 0.5 }), o: lerp(1, 0.55, hollow) });
    E.card.style.boxShadow = hollow > 0 ? `0 0 0 ${3 * hollow}px rgba(254,197,41,.6)` : '';
    E.ask.style.opacity = hollow;
    fly(E.c1, t, T.dong - 0.08, 0, -640);
    fly(E.c2, t, T.du - 0.08, 0, -520);
  }
  return { build, render };
})();
