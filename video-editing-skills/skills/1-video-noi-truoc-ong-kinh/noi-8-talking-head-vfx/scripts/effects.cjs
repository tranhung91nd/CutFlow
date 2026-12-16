const fs = require('node:fs')
const path = require('node:path')
const {createCanvas, ImageData, GlobalFonts, loadImage, Path2D} = require('@napi-rs/canvas')
const {width, height, fps, events, tracks, maskWidth, maskHeight} = JSON.parse(fs.readFileSync('scene.json'))
const voice = JSON.parse(fs.readFileSync('voice.json'))
const assets = path.join(__dirname, '../assets')
const fonts = {round:'Montserrat.ttf', italic:'PlayfairDisplay-Italic.ttf', headline:'Anton.ttf', ink:'GreatVibes-Regular.ttf'}
for (const [key,name] of Object.entries(fonts)) {
  if (!GlobalFonts.registerFromPath(path.join(assets,'fonts',name),'g'+key)) throw Error(name)
}
const c=createCanvas(width,height), g=c.getContext('2d')
const buf=Buffer.alloc(width*height*4)
const frame=new ImageData(new Uint8ClampedArray(buf.buffer,buf.byteOffset,buf.length),width,height)
const ratio=Math.min(width,height)/1080, W=width/ratio, H=height/ratio
const matte=Buffer.alloc(maskWidth*maskHeight)
const masks=fs.existsSync('subject.raw') ? fs.openSync('subject.raw','r') : null

const {PI,sin,cos,exp,min,max,round,floor,hypot}=Math,T=2*PI
const gold='#ffcb48',cream='#fff4ce',white='#ffffff',black='#26170b',aqua='#66f4ec'
let images={},t=0,f=0
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const mix=(a,b,v)=>a+(b-a)*v
const ease=v=>v*v*(3-2*v)
const step=(a,b,v=t)=>ease(clamp((v-a)/(b-a)))
const out=v=>1-(1-clamp(v))**3
const pop=v=>1+2.62*(clamp(v)-1)**3+1.62*(clamp(v)-1)**2
const rng=i=>{let x=sin(i*137.43+8.534)*2784.543;return x-floor(x)}
const tween=(p,q,k)=>[mix(p[0],q[0],k),mix(p[1],q[1],k)]
function interp(arr,tm){
 let i=arr.findIndex(p=>p[0]>=tm)
 if(i<0)return arr.at(-1).slice(1)
 if(i===0)return arr[0].slice(1)
 let a=arr[i-1],b=arr[i],v=clamp((tm-a[0])/(b[0]-a[0]))
 return a.slice(1).map((x,k)=>mix(x,b[k+1],v))
}
function layer(alpha,fn){
 if(alpha<=.0001)return
 g.save();g.globalAlpha*=clamp(alpha);fn();g.restore()
}
function section(s,e,fn,fade=.18){if(t>=s&&t<e)layer(step(s,s+fade)*step(e,e-fade),()=>fn(t-s,e-t))}
function line(pts,color,w=3){
 if(!pts.length)return
 g.beginPath();g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.lineWidth=w;g.strokeStyle=color;g.stroke()
}
function oval(x,y,rx,ry,col,stroke=0,start=0,end=T){
 g.beginPath();g.ellipse(x,y,rx,ry,0,start,end)
 if(stroke){g.strokeStyle=col;g.lineWidth=stroke;g.stroke()}else{g.fillStyle=col;g.fill()}
}
function box(x,y,w,h,r,color,outline){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill()
 if(outline){g.lineWidth=1.8;g.strokeStyle=outline;g.stroke()}
}
function shadow(x,y,b,col){g.shadowOffsetX=x;g.shadowOffsetY=y;g.shadowBlur=b;g.shadowColor=col}
function text(s,x,y,size,font,color,align='center',maxWidth=1000,weight=400,extra=0){
 g.font=weight+' '+size+'px g'+font;g.textAlign=align;g.textBaseline='alphabetic';g.fillStyle=color
 if(extra>0){g.lineWidth=extra;g.strokeStyle=color;g.strokeText(s,x,y,maxWidth)}
 g.fillText(s,x,y,maxWidth)
}
function grad(x,y,x1,y1,stops){const d=g.createLinearGradient(x,y,x1,y1);stops.forEach(([u,v])=>d.addColorStop(u,v));return d}
function shade(strength,bottom=845){
 layer(strength,()=>{g.fillStyle=grad(0,0,0,bottom,[[0,'#02081df2'],[.45,'#091123b6'],[.76,'#0e183547'],[1,'#080e2300']]);g.fillRect(0,0,W,bottom)})
}
function glow(x,y,r,rgb='255,186,32',a=1){
 const d=g.createRadialGradient(x,y,0,x,y,r)
 ;[[0,.98],[.1,.91],[.24,.55],[.5,.18],[1,0]].forEach(([k,v])=>d.addColorStop(k,'rgba('+rgb+','+a*v+')'))
 g.fillStyle=d;g.fillRect(x-r,y-r,2*r,2*r)
}
function star(x,y,r,angle=0,color=cream){
 r=Math.max(.1,r)
 layer(1,()=>{g.translate(x,y);g.rotate(angle);g.scale(r,r);g.fillStyle=color
 g.beginPath();g.moveTo(0,-1.35);g.quadraticCurveTo(.08,-.09,.97,0);g.quadraticCurveTo(.08,.08,0,1.35);g.quadraticCurveTo(-.08,.08,-.97,0);g.quadraticCurveTo(-.08,-.08,0,-1.35);g.fill()})
}
function spark(x,y,r=1){
 glow(x,y,98*r,'255,168,29',.61);glow(x,y,39*r,'255,221,90',.9);oval(x,y,7*r,7*r,white);star(x,y,r*24,.18,white)
}
function burst(x,y,u,r=165,n=32){
 if(u<0||u>1)return
 for(let i=0;i<n;i++){
 let k=rng(i+28)*T,dist=(1-(1-u)**2)*r*(.22+.8*rng(i+1))
 let px=x+dist*cos(k),py=y+dist*sin(k)+u*u*75
 layer(clamp(1.25-u*1.32)*(.54+.46*sin(i*22+u*10)),()=>{
 const rad=(2+5*rng(i*.7))*(1-u*.3)
 glow(px,py,rad*4,'255,173,22',.55);if(i%4)oval(px,py,rad*.68,rad*.68,cream);else star(px,py,rad*2,u)
 })
 }
}
function cubic(a,b,c,d,u){return [0,1].map(i=>a[i]*(1-u)**3+3*b[i]*u*(1-u)**2+3*c[i]*u*u*(1-u)+d[i]*u**3)}
function flareLine(points,s=1){
 if(points.length<2)return
 line(points,'#ff980c3a',21*s);line(points,'#ffbc2375',10*s);line(points,'#ffda61',5*s);line(points,'#fffce2',2.7*s)
}
function comet(start,duration,curve,width=.8){
 let u=(t-start)/duration
 if(u<0||u>1.72)return
 const part=clamp(u),tail=clamp(u-.62)
 if(tail<1){
 const pts=Array.from({length:32},(_,i)=>curve(mix(tail,part,i/31)))
 layer(clamp((1.53-u)*2.6),()=>{flareLine(pts,width);line(pts.map(([x,y],i)=>[x+13*sin(i*.14),y-18*sin(i*.10)]),'#ffe991be',2.1*width)})
 }
 if(u<1.07)spark(...curve(part),width*1.5)
 for(let i=0;i<39;i++){
 const k=rng(i+9),a=u-k
 if(a<0||a>.58)continue
 const [x,y]=curve(k)
 layer(1-a/.58,()=>{let px=x+(rng(i+1)-.5)*a*140,py=y+a*(rng(i+2)-.5)*137+a*a*94
 glow(px,py,14,'255,179,11',.65);star(px,py,i%3?3:8,i*.7)})
 }
}
function follow(s,e,point,size=.91){
 section(s,e,()=>{
 const ps=Array.from({length:13},(_,j)=>at(point,max(s,t-(12-j)*.013)))
 for(let j=1;j<13;j++){const v=j/12;layer(.78*v,()=>{line([ps[j-1],ps[j]],'#ffbf38a8',v*11*size);line([ps[j-1],ps[j]],cream,v*4*size)})}
 spark(...ps[12],size)
 for(let i=0;i<12;i++){
 let age=((t*1.94+rng(i))%1),[x,y]=at(point,max(s,t-age*.25))
 layer((1-age)*.9,()=>{star(x+age*(rng(i+5)-.5)*133,y+age*(rng(i+8)-.5)*144+age*age*55,7*size,i+age)})
 }
 },.115)
}
function ink(s,x,y,size,w,progress,col){
 if(progress<=0)return
 const edge=mix(x-w*.5,x+w*.5+32,progress)
 layer(1,()=>{
 g.beginPath();g.rect(x-w*.65,y-size*1.45,edge-x+w*.65,size*2);g.clip()
 shadow(0,0,10,col+'72')
 text(s,x,y,size,'ink',col,'center',w,400,1.6)
 })
 if(progress<1)spark(edge,y-size*(.22+.105*sin(progress*29)+.09*sin(progress*49)),.72)
}
function spectrum(e,u){
 const bars=voice[min(f,voice.length-1)]
 const [px,py]=at(e.anchor)
 g.translate(px-540,py-355)
 const x=264,y=355
 let zoom=pop(u/.39)
 layer(1,()=>{g.translate(x,y);g.scale(zoom,zoom)
 let disk=g.createRadialGradient(0,0,10,0,0,144);disk.addColorStop(0,'#1e3554');disk.addColorStop(.8,'#071629');disk.addColorStop(1,'#0a1b30')
 oval(0,0,143,143,disk);oval(0,0,116,116,'#60859888',2)
 for(let i=0;i<90;i++){
 let ang=i*T/90,amp=bars[Math.floor(i%26)],clr=i%45<23?aqua:gold,r=153
 let h=13+amp*52+3*sin(t*6+i*.8)
 line([[r*cos(ang),r*sin(ang)],[(r+h)*cos(ang),(r+h)*sin(ang)]],clr,4.6)
 }
 glow(0,0,100,'255,187,34',.26)
 box(-22,-64,44,79,22,gold)
 oval(0,-5,42,42,gold,9,0,PI);line([[-42,-5],[-42,-15]],gold,9);line([[42,-5],[42,-15]],gold,9);line([[0,38],[0,62]],gold,9);line([[-23,62],[23,62]],gold,9)
 })
 layer(step(.11,.34,u),()=>{
 text(e.text,494,323,62,'round',white,'left',515,820)
 for(let i=0;i<53;i++){let h=6+82*bars[(i+12)%26]*(.46+.54*sin(i*PI/52));box(496+i*9,399-h*.5,5,h,2.5, i%53<18?aqua:gold)}
 })
}
function at(point, tm=t){
  const [x,y]=typeof point==='string' ? interp(tracks[point],tm) : point
  return [x*W,y*H]
}
function title(e,u){
  const [x,y]=at(e.anchor)
  if(y<H*.37) shade(.76,y+350)
  g.translate(x-63*(1-out(u/.38)),y)
  shadow(0,4,12,'#040915ba')
  const w=Math.min(930,Math.min(x,W-x)*1.86)
  if(e.label)text(e.label,0,-127,53,'round',white,'center',w,730)
  text(e.text.toUpperCase(),0,47,153,'headline','#dcff47','center',w)
  if(e.sub)layer(step(.14,.38,u),()=>text(e.sub,0,151,75,'italic',white,'center',w,400,1.2))
}
function tag(e,u){
  const [x,y]=at(e.anchor)
  const [tx,ty]=e.to ? at(e.to) : [clamp(x-320,280,W-280),clamp(y+228,155,H-155)]
  const p=[tx+182,ty]
  layer(1,()=>{shadow(1,2,6,'#180c06');line([[x,y],tween([x,y],p,out(u/.30))],white,5)})
  glow(x,y,62,'255,214,65',.46)
  oval(x,y,22,22,'#fff6b5',3);oval(x,y,7,7,cream)
  const h=(t*1.25)%1
  layer((1-h)*.8,()=>oval(x,y,26+41*h,26+41*h,cream,3))
  burst(x,y,(u-.06)/.62,103,18)
  layer(step(.07,.25,u),()=>{
    const z=pop((u-.05)/.32)
    g.translate(...p);g.scale(z,z);g.translate(-413,0)
    const path=new Path2D('M26 -94 H383 Q393 -94 401 -85 L456 -20 Q469 -6 456 12 L399 85 Q393 94 379 94 H26 Q0 94 0 68 V-68 Q0 -94 26 -94 Z')
    layer(1,()=>{shadow(2,10,24,'#15091259');g.fillStyle=grad(0,-96,350,96,[[0,'#fffbed'],[1,'#ffefc6']]);g.fill(path)})
    oval(413,0,18,18,'#e0a744');oval(413,0,11,11,black)
    if(e.label)text(e.label.toUpperCase(),29,-27,31,'round',black,'left',343,800)
    text(e.text,26,e.label?55:29,82,'round',black,'left',345,860)
  })
}
function writing(e,u){
  const k=u/(e.end-e.start)
  g.translate(...at(e.anchor))
  layer(1,()=>{shadow(0,10,38,'#02071450');box(-349,-205,698,410,48,grad(-310,-180,270,150,[[0,'#051b29f4'],[1,'#08122cde']]),'#75bcca95')})
  if(e.label)ink(e.label,-39,-28,121,502,step(0,.40,k),white)
  ink(e.text,23,e.label?110:46,144,538,step(e.label ? .29 : 0,.78,k),gold)
  if(k>.77)line([[-116,153],[-116+232*step(.77,.91,k),153]],gold,4)
}
function sticker(e,u){
  const p=at(e.anchor,e.start),q=at(e.to),dir=q[0]>p[0]?1:-1
  const curve=k=>cubic(p,[p[0]+dir*113,p[1]-227],[q[0]+dir*137,q[1]+100],q,k)
  comet(e.start,.34,curve,.65)
  if(u<.22)return
  const k=clamp((u-.22)/.44)
  const [x,y]=tween(curve(.7),[q[0],q[1]+8*sin(3*u+dir)],out(k))
  const size=1080*(e.size||.25)
  const img=images[e.file], z=pop(k)*size/max(img.width,img.height)
  burst(x,y,(u-.22)/.7,size*.65,27)
  g.translate(x,y);g.rotate(.026*sin(u*2+dir)+dir*.16*(1-k));g.scale(z,z)
  shadow(0,15,23,'#10142c80');g.drawImage(img,-img.width/2,-img.height/2)
}
function orb(e,u){
  const release=e.start+.48*(e.end-e.start), span=(e.end-release)*.74
  let p=at(e.anchor,e.to ? min(t,release) : t)
  p[1]-=80
  if(e.to){
    const q=at(e.to)
    const curve=k=>cubic(p,[p[0],p[1]-165],[q[0],q[1]+167],q,k)
    comet(release,span,curve,1.13)
    burst(...q,(t-release-span)/.5,218,42)
    p=curve(clamp((t-release)/span))
  }
  g.translate(...p)

 let s=pop(u/.23)
 g.scale(s,s)
 let r=50+3*sin(u*9)
 glow(0,0,148,'255,169,18',.72)
 glow(0,0,75,'255,238,126',.99)
 const orb=g.createRadialGradient(-14,-16,7,0,0,45)
 orb.addColorStop(0,'#ffffff');orb.addColorStop(.53,'#fff7bf');orb.addColorStop(.88,'#ffdc63');orb.addColorStop(1,'#fffbd4')
 oval(0,0,45,45,orb);oval(0,0,46,46,'#fffde8',2.2)
 for(let i=0;i<14;i++){
 let ang=t*(1.4+rng(i)*2.5)+T*rng(i+12),rad=73+rng(i+4)*52
 layer(.6+.38*sin(t*12+i),()=>{star(rad*cos(ang),rad*.77*sin(ang),2+rng(i+6)*7,ang)})
 }
 g.rotate(-.23+sin(t*6)*.19)
 for(let i=0;i<3;i++){
 let ang=t*5+i*T/3
 oval(0,0,r+29,r*.46,'#fff5b6',2,ang,ang+1.72)
 star((r+29)*cos(ang),r*.46*sin(ang),7,ang)
 }
}
function route(e,u){
  const p=at(e.anchor),q=at(e.to),k=u/(e.end-e.start)
  const curve=v=>cubic(p,[p[0]+320,p[1]-128],[q[0]+139,q[1]+195],q,v)
  const head=step(.02,.36,k),tail=step(.82,1,k)
  if(head>tail){
    const pts=Array.from({length:80},(_,i)=>curve(mix(tail,head,i/79)))
    layer(1,()=>{shadow(1,6,13,'#4c2c1190');line(pts,'#d5840a5c',31);line(pts,'#ffb42075',17);line(pts,'#ffd348',9);line(pts,'#fffcce',3.7)})
    for(let i=0;i<4;i++){
      const v=(i/4+t*.6)%1
      if(v>head||v<tail)continue
      const [x,y]=curve(v)
      glow(x,y,49,'255,172,25',.84);star(x,y,13,0,white)
    }
    if(head<1)spark(...curve(head),1.35)
  }
  if(k<.31)return
  const [x,y]=q
  layer(step(.31,.39,k),()=>{
    for(let i=0;i<2;i++){
      const a=(i*.5+t*.94)%1
      layer((1-a)*.92,()=>oval(x,y,31+94*a,9+28*a,'#ffe58c',4))
    }
    glow(x,y,54,'255,197,35',.78)
    const h=pop((k-.31)/.1)
    const rx=clamp(x+96,179,W-179),ry=max(143,y-269-6*sin(t*3.3))
    shadow(0,1,8,'#18213699');line([[x,y],[x+6,y-143],[rx,ry+43]],cream,4)
    g.translate(rx,ry);g.scale(h,h)
    box(-155,-99,310,189,36,grad(-68,-86,65,100,[[0,'#12304c'],[1,'#071326']]),'#ffc74a')
    if(e.label)text(e.label,0,-39,28,'round',white,'center',276,760)
    text(e.text,0,e.label?57:30,85,'round',gold,'center',276,850)
  })
}
function mask(x,y){
  return matte[floor(y*maskHeight/height)*maskWidth+floor(x*maskWidth/width)]/255
}
function wardrobe(e){
  const [cx,cy]=at(e.anchor),[l,top,r,bottom]=e.rect
  const k=(t-e.start)/(e.end-e.start), rad=1500*(k<.5?step(0,.19,k):step(.8,1,k))
  for(let y=floor(top*height);y<bottom*height;y++){
    for(let x=floor(l*width);x<r*width;x++){
      const i=(y*width+x)*4,R=buf[i],G=buf[i+1],B=buf[i+2],sat=B-R
      if(sat<5||B>185||B-G<2)continue
      const m=clamp((sat-5)/13)*clamp((B-G-2)/6)*clamp((B-18)*.06)*clamp((190-B)*.024)*clamp(mask(x,y)*1.6)*step(.99,.94,k)
      if(m<.01)continue
      const d=(rad-hypot(x/ratio-cx,y/ratio-cy))*(k<.5?1:-1)
      const v=clamp((d+10)*.05),glint=exp(-.0021*d*d)
      const val=.34*R+.66*B,h=clamp(sat/42)
      buf[i]=clamp(round(R+m*(v*(val*(1.27+.51*h)+4-R)+glint*280)),0,255)
      buf[i+1]=clamp(round(G+m*(v*(val*(.59-.21*h)-G)+glint*211)),0,255)
      buf[i+2]=clamp(round(B+m*(v*(val*(.73-.145*h)-B)+glint*105)),0,255)
    }
  }
}
function restoreSubject(){
  const layer=g.getImageData(0,0,width,height),dst=layer.data
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=clamp((mask(x,y)-.04)/.82)
    if(!v)continue
    const j=(y*width+x)*4
    for(let i=j;i<j+3;i++)dst[i]=mix(dst[i],buf[i],v)
  }
  g.putImageData(layer,0,0)
}
function read(fd,buffer){
  let i=0
  while(i<buffer.length){
    const n=fs.readSync(fd,buffer,i,buffer.length-i,null)
    if(!n){
      if(i===0&&fd===0)return false
      throw Error('Thiếu dữ liệu khung '+f)
    }
    i+=n
  }
  return true
}
function draw(e){
  if(e.type==='trail')return follow(e.start,e.end,e.anchor)
  const fx={title,tag,sticker,orb,writing,spectrum,route}
  section(e.start,e.end,u=>fx[e.type](e,u),min(.14,(e.end-e.start)*.21))
}
async function main(){
  for(const e of events)if(e.type==='sticker'&&!images[e.file]){
    images[e.file]=await loadImage(fs.readFileSync(e.file))
  }
  g.scale(ratio,ratio);g.lineJoin='round';g.lineCap='round'
  while(read(0,buf)){
    t=f/fps
    const active=events.filter(e=>f>=e.first&&f<e.last)
    let out=buf
    if(active.length){
      if(active.some(e=>e.behind||e.type==='wardrobe'))read(masks,matte)
      for(const e of active)if(e.type==='wardrobe')wardrobe(e)
      g.putImageData(frame,0,0)
      const back=active.filter(e=>e.behind)
      if(back.length){back.forEach(draw);restoreSubject()}
      for(const e of active)if(!e.behind&&e.type!=='wardrobe')draw(e)
      out=c.data()
    }
    let i=0
    while(i<out.length)i+=fs.writeSync(1,out,i,out.length-i)
    f++
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})

