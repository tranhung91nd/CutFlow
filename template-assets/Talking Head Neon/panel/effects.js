const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo3 = t=>{t=clamp(t);return 1-Math.pow(1-t,3)};
const eio2 = t=>{t=clamp(t);return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2};
const eback = t=>{t=clamp(t);const s=1.6;return 1+(s+1)*Math.pow(t-1,3)+s*Math.pow(t-1,2)};
const off = document.createElement('canvas'), octx = off.getContext('2d');
function measure(c, font, size, text, track){
  c.font = `${size}px ${font}`;
  if(!track) return c.measureText(text).width;
  let w=0; for(const ch of text) w+=c.measureText(ch).width+track*size; return w-track*size;
}
function drawTextRaw(c, it, text, x, y, size){
  // x,y = centre (canvas px). handles gradient, extrude, glow, shadow, tracking
  c.save();
  c.font = `${size}px ${it.font}`; c.textBaseline='middle'; c.textAlign='left';
  const track = it.track||0;
  const w = measure(c,it.font,size,text,track);
  const x0 = x - w/2;
  const put = (dx,dy)=>{ if(!track){c.fillText(text,x0+dx,y+dy);return;} let xx=x0+dx; for(const ch of text){c.fillText(ch,xx,y+dy); xx+=c.measureText(ch).width+track*size;} };
  if(it.shadow>0){ c.save(); c.fillStyle='rgba(0,0,0,'+(it.shadow/100*.55)+')'; c.filter=`blur(${Math.max(1,size*.07)}px)`; put(0,size*.04); c.restore(); }
  if(it.extrude){ const ec=shade(it.c2,-.62); for(let i=7;i>0;i--){ c.fillStyle=ec; put(i*size*.004,i*size*.011);} }
  const g = c.createLinearGradient(0,y-size*.42,0,y+size*.38); g.addColorStop(0,it.c1); g.addColorStop(1,it.c2);
  if(it.glowAmt>0){ c.save(); c.shadowColor=hexA(it.glow,Math.min(1,it.glowAmt/70)); c.shadowBlur=size*.32*(it.glowAmt/80); c.fillStyle=g; put(0,0); c.shadowBlur=size*.1; put(0,0); c.restore(); }
  c.fillStyle=g; put(0,0);
  c.restore();
  return w;
}
function shade(hex,amt){ const n=parseInt(hex.slice(1),16); let r=n>>16,g=n>>8&255,b=n&255; const f=v=>Math.round(clamp(amt<0?v*(1+amt):v+(255-v)*amt,0,255)); return `rgb(${f(r)},${f(g)},${f(b)})`; }
function hexA(hex,a){ const n=parseInt(hex.slice(1),16); return `rgba(${n>>16},${n>>8&255},${n&255},${a})`; }
function itemText(it,t){
  let s = it.text;
  if(it.counter){ const c=it.counter; const p=eo3((t-it.t0-c.d0)/Math.max(.01,c.d1-c.d0)); s=Math.round(c.start+(c.end-c.start)*p)+c.suffix; }
  return it.caps? s.toUpperCase(): s;
}
// draw one element through an offscreen layer so blur / alpha / sweep apply to it alone
let offDirty=null;
function layer(fn, alpha, blurPx, sweep, box){
  if(off.width!==cv.width||off.height!==cv.height){ off.width=cv.width; off.height=cv.height; offDirty=null; }
  else if(offDirty) octx.clearRect(offDirty.x,offDirty.y,offDirty.w,offDirty.h); else octx.clearRect(0,0,off.width,off.height);
  // vùng làm việc = khung chữ + lề cho glow/blur (nhỏ hơn cả khung hình nhiều lần -> mượt)
  let R=null;
  if(box&&box.w>0&&box.h>0&&isFinite(box.x+box.y+box.w+box.h)){ const m=box.h*.75+(blurPx||0)*3+24;
    const x0=Math.max(0,Math.floor(box.x-m)), y0=Math.max(0,Math.floor(box.y-m)), x1=Math.min(off.width,Math.ceil(box.x+box.w+m)), y1=Math.min(off.height,Math.ceil(box.y+box.h+m));
    if(x1>x0&&y1>y0) R={x:x0,y:y0,w:x1-x0,h:y1-y0}; }
  octx.save(); if(R){ octx.beginPath(); octx.rect(R.x,R.y,R.w,R.h); octx.clip(); }
  try{ fn(octx);
    if(sweep!=null && box){
      octx.save(); octx.globalCompositeOperation='source-atop';
      const span=box.w+box.h*.45, pos=box.x-span*.15+span*1.3*sweep;
      const g=octx.createLinearGradient(pos-80,box.y,pos+80,box.y+box.h*.45);
      g.addColorStop(0,'rgba(255,255,255,0)'); g.addColorStop(.5,'rgba(255,255,255,.85)'); g.addColorStop(1,'rgba(255,255,255,0)');
      octx.fillStyle=g; octx.fillRect(box.x,box.y,box.w,box.h); octx.restore();
    }
  } finally { octx.restore(); offDirty=R; }
  ctx.save(); ctx.globalAlpha=clamp(alpha); if(blurPx>.4) ctx.filter=`blur(${blurPx}px)`;
  if(R) ctx.drawImage(off,R.x,R.y,R.w,R.h,R.x,R.y,R.w,R.h); else ctx.drawImage(off,0,0);
  ctx.restore();
}
// Chữ đã ổn định (không còn hiệu ứng vào/ra, không quét sáng) được vẽ MỘT LẦN ra ảnh nhỏ rồi chỉ dán lại mỗi khung hình.
// Glow/bóng đổ là phần nặng nhất khi vẽ chữ, nên cách này làm tua và phát mượt hơn nhiều.
const SPR=new Map(); let MC=null;
function textSprite(it,text,s){
  if(exporting) return null;                                     // xuất video: vẽ trực tiếp để giữ nét tuyệt đối
  s=Math.round(s); if(s<4) return null;
  const key=[text,it.font,s,it.c1,it.c2,it.glow,it.glowAmt,it.shadow,it.extrude?1:0,it.track||0].join('|');
  let sp=SPR.get(key); if(sp) return sp;
  try{ if(!document.fonts.check(`${s}px ${it.font}`)) return null; }catch(e){}
  if(!MC) MC=document.createElement('canvas').getContext('2d');
  const w=Math.ceil(measure(MC,it.font,s,text,it.track||0)), M=Math.ceil(s*.95), W=w+2*M, H=Math.ceil(s*1.4)+2*M;
  if(W>4096||H>2048||w<1) return null;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  drawTextRaw(c.getContext('2d'),it,text,W/2,H/2,s);
  sp={c,cx:W/2,cy:H/2}; if(SPR.size>300) SPR.delete(SPR.keys().next().value); SPR.set(key,sp); return sp;
}
function drawSprite(it,text,s,X,Y,sc){ const sp=textSprite(it,text,s); if(!sp) return false; ctx.drawImage(sp.c,X-sp.cx*sc,Y-sp.cy*sc,sp.c.width*sc,sp.c.height*sc); return true; }
function drawText(it,t){
  if(t<it.t0-.01||t>it.t1) return;
  const s=it.size*K, X=it.x*K, Y=it.y*K;
  const dout=.38, ex=eio2((t-(it.t1-dout))/dout);
  const life=clamp((t-it.t0)/Math.max(.1,it.t1-it.t0)), idle=1+.03*life;
  const text=itemText(it,t);
  if(it.anim==='word'){
    const words=text.split(' '); ctx.save(); ctx.font=`${s}px ${it.font}`;
    const sp=ctx.measureText(' ').width; const ws=words.map(w=>ctx.measureText(w).width); ctx.restore();
    const total=ws.reduce((a,b)=>a+b,0)+sp*(words.length-1); let x=X-total/2;
    words.forEach((w,i)=>{
      const tw=it.t0+((it.wt&&it.wt[i]!=null)?it.wt[i]:i*.09); const p=(t-tw)/.45; const cx=x+ws[i]/2; x+=ws[i]+sp;
      if(p<=0) return; const e=eo3(p); const wa=clamp(p*1.6)*(1-ex), wb=.12*s*(1-e)*.5+.2*s*ex*.5, wy=Y+.3*s*(1-e)-.25*s*ex;
      if(wa>=.995&&wb<.4){ if(!drawSprite(it,w,s,cx,wy,1)) drawTextRaw(ctx,it,w,cx,wy,s); }          // chữ đã ổn định: dán ảnh đã vẽ sẵn
      else layer(c=>drawTextRaw(c,it,w,cx,wy,s), wa, wb, null, {x:cx-ws[i]/2-20,y:Y-s*.7,w:ws[i]+40,h:s*1.4});
    });
    return;
  }
  const p=(t-it.t0)/(it.anim==='rise'?.58:it.anim==='drop'?.5:.45), e=eo3(p);
  let sc=idle, dy=0, a=1, bl=0;
  if(it.anim==='rise'){ a=clamp((t-it.t0)/.36); sc*=1+.22*(1-e); dy=.55*s*(1-e)-.3*s*ex; bl=(.26*s*(1-e)+.22*s*ex)*.45; }
  else if(it.anim==='drop'){ a=e; dy=-.3*s*(1-e)-.25*s*ex; bl=(.2*s*(1-e)+.15*s*ex)*.45; }
  else if(it.anim==='pop'){ sc*=.55+.45*eback(p); a=clamp(p*2.5); dy=-.2*s*ex; bl=.15*s*ex*.45; }
  else { a=e; bl=(6*(1-e)+10*ex)*.5; }
  a*=(1-ex);
  let sw=null; if(it.sweep){ const q=(t-it.t0-.5)/.75; if(q>0&&q<1) sw=q; }
  ctx.save(); ctx.font=`${s*sc}px ${it.font}`; const w=measure(ctx,it.font,s*sc,text,it.track); ctx.restore();
  const box={x:X-w/2-20,y:Y+dy-s*sc*.7,w:w+40,h:s*sc*1.4};
  if(sw==null&&bl<.4&&a>=.995){ if(!drawSprite(it,text,s,X,Y+dy,sc)) drawTextRaw(ctx,it,text,X,Y+dy,s*sc); }
  else layer(c=>drawTextRaw(c,it,text,X,Y+dy,s*sc), a, bl, sw, box);
}