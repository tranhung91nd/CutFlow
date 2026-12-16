import React from 'react';
import {AbsoluteFill,Audio,Composition,OffthreadVideo,Sequence,continueRender,delayRender,interpolate,registerRoot,spring,staticFile,useCurrentFrame} from 'remotion';
import plan from './plan.json';


const fps=30, fr=(t:number)=>Math.round(t*fps);
const yellow='#FFEB79', ink='#131217', white='#fffef9';
let loaded:Promise<void>;
function ReadyReel(){
 const [lock]=React.useState(()=>delayRender('Load Inter'));
 const [ready,setReady]=React.useState(false);
 React.useEffect(()=>{
   loaded??=new FontFace('Display','url('+staticFile('Inter.ttf')+')',{weight:'100 900'}).load().then(face=>{document.fonts.add(face)});
   loaded.then(()=>{setReady(true);continueRender(lock)});
 },[lock]);
 return ready?<Reel/>:null;
}
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const unit=(f:number,n=6)=>interpolate(f,[0,n],[0,1],clamp);
const pop=(f:number)=>spring({fps,frame:Math.max(0,f),config:{damping:16,stiffness:275,mass:.68}});
const shadow='0 3px 7px #0009, 0 7px 23px #0008';
let ctx:CanvasRenderingContext2D;
const fit=(s:string,size:number,w:number,weight=850)=>{
 ctx??=document.createElement('canvas').getContext('2d')!;
 ctx.font=weight+' 100px Display';
 return Math.min(size,Math.floor(w*100/(ctx.measureText(s).width-s.length*3.4)));
};
const at=(y:number):React.CSSProperties=>({position:'absolute',left:0,top:y*1920,width:'100%',transform:'translateY(-50%)',display:'flex',alignItems:'center',flexDirection:'column'});
const glass:React.CSSProperties={border:'2px solid #ffffff28',boxShadow:'0 12px 44px #0004',background:'linear-gradient(110deg,#17171af5,#17171ada)',borderRadius:27};
const Line=({s,f,size,weight=835,mark=false,gold=false}:{s:string;f:number;size:number;weight?:number;mark?:boolean;gold?:boolean})=>{
 if(!s)return null;
 const words=s.split(' '), p=pop(f+1);
 return <div style={{position:'relative',fontSize:fit(s,size,856,weight),fontWeight:weight,letterSpacing:'-.046em',lineHeight:1.21,whiteSpace:'nowrap',color:mark?ink:gold?yellow:white,textShadow:mark?'none':shadow,opacity:unit(f+1,3),transform:'translateY('+((1-p)*22)+'px) scale('+(mark?.89+.11*p:.98+.02*p)+')',padding:mark?'0 .18em .045em':'0',borderRadius:12,background:mark?yellow:undefined,boxShadow:mark?'0 5px 22px #0004':undefined}}>
 {words.map((word,i)=>{const k=f-i*4/words.length; return <span key={i} style={{display:'inline-block',opacity:unit(k+2,3),transform:'translateY('+((1-unit(k+1,4))*14)+'px)'}}>{word}{i<words.length-1?'\u00a0':''}</span>})}</div>
};
const Icon=({index=0}:{index?:number})=><svg width={68} height={68} viewBox="0 0 64 64" stroke={yellow} fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
 {index===0?<><rect x="8" y="12" width="48" height="44" rx="10"/><path d="M8 26h48M21 6v12M43 6v12M22 40l7 7 13-13"/></>:index===1?<><circle cx="32" cy="32" r="24"/><path d="M32 17v16l13 7"/></>:<path d="M10 31l16 16 29-32"/>}</svg>;
const Cards=({f,items,wide}:{f:number;items:any[];wide:boolean})=> <div style={{width:878,display:'grid',gridTemplateColumns:wide?'1fr':'1fr 1fr',gap:18}}>
 {items.map(([delay,title,value],i)=>{
 const k=f-fr(delay),p=pop(k),active=!items[i+1]||f<fr(items[i+1][0]);
 return <div key={i} style={{...glass,opacity:unit(k,4),borderColor:active?'#ffea89c9':'#ffffff2e',padding:wide?'32px 39px':'23px 20px',display:'flex',alignItems:'center',gap:18,transform:'translateY('+(1-p)*34+'px) scale('+(.96+.04*p)+')'}}>
 {!wide&&<Icon index={i}/>}
 <div style={{display:'flex',alignItems:wide?'center':'flex-start',justifyContent:'space-between',flexDirection:wide?'row':'column',flex:1,gap:4}}>
 <div style={{fontSize:fit(title,wide?53:47,wide?470:280),fontWeight:815}}>{title}</div>
 <div style={{color:yellow,fontSize:fit(value,wide?59:36,wide?310:273),fontWeight:wide?860:680}}>{value}</div></div></div>})}
</div>;
const Layer=({row}:{row:any[]})=>{
 const [a,b,kind,title,value,y,flag]=row,f=useCurrentFrame(),dur=fr(b)-fr(a),p=pop(f+2);
 const fade=unit(dur-f,3);
 if(kind==='board')return <AbsoluteFill style={{background:'radial-gradient(ellipse at 30% 45%,#29221a 0%,#121013 43%,#09090b 83%)',opacity:Math.min(unit(f+1,4),fade)}}>
 <div style={at(.29)}><Line s={y} f={f} size={54}/><Line s={title} f={f-2} size={98} gold/></div>
 <div style={at(.54)}><Cards items={value} f={f} wide/></div></AbsoluteFill>;
 if(kind==='grid')return <div style={{...at(y),opacity:fade}}><Cards items={value} f={f} wide={false}/></div>;
 if(kind==='search'||kind==='tag'){
 const search=kind==='search';
 return <div style={{...at(y),opacity:fade}}><div style={{...glass,transform:'scale('+(.84+.16*p)+')',display:'flex',alignItems:'center',padding:search?'16px 16px 16px 38px':'22px 36px',borderRadius:search?90:30,background:search?white:'#111115de',gap:24}}>
 {search?<><span style={{color:ink,fontWeight:750,fontSize:fit(title,49,664),width:692,whiteSpace:'nowrap'}}>{title.slice(0,Math.ceil(unit(f+1,Math.min(16,dur*.4))*title.length))}{f<20?'│':''}</span><span style={{background:ink,borderRadius:50,width:84,height:84,display:'grid',placeItems:'center'}}><svg width="48" height="48" viewBox="0 0 48 48" stroke={white} strokeWidth="4" fill="none"><circle cx="20" cy="20" r="14"/><path d="M31 31l12 12"/></svg></span></>:<>
 <svg width="79" height="78" viewBox="0 0 80 80" fill="none" stroke={yellow} strokeWidth="4" strokeLinejoin="round"><path d="M4 60L32 17L59 60ZM44 37L55 23L77 60H59M21 34l10 3 7-7"/><circle cx="65" cy="12" r="7" fill={yellow}/></svg>
 <div><div style={{fontSize:fit(title,56,650),fontWeight:890}}>{title}</div><div style={{color:yellow,fontSize:fit(value,38,650),fontWeight:680}}>{value}</div></div></>}
 </div></div>
 }
 const hero=kind==='hero', pick=flag==='pick', mark=flag==='mark'||pick;
 const move=1-unit(f-8,10);
 return <div style={{...at(y),gap:mark?9:0,opacity:fade}}>
 {y<.3&&<div style={{position:'absolute',inset:'-330px -50px -230px',background:'radial-gradient(ellipse closest-side,#13111899,transparent)'}}/>}
 <Line s={title} f={f} size={hero?57:65} weight={hero?735:810}/>
 <div style={{position:'relative'}}>
 <Line s={value} f={f-(hero?2:3)} size={hero?109:68} weight={hero?920:875} gold mark={mark}/>
 {pick&&<div style={{position:'absolute',inset:-10,opacity:unit(f-7,5)}}>
 <div style={{position:'absolute',inset:0,border:'3px solid #fffef9',opacity:unit(f-15,3),filter:'drop-shadow(0 2px 5px #15151580)'}}>
 {[0,1,2,3].map(i=><div key={i} style={{position:'absolute',top:i<2?-8:'calc(100% - 8px)',left:i%2?-8:'calc(100% - 8px)',width:16,height:16,background:white,borderRadius:3}}/>)}
 </div>
 <svg width="68" height="78" viewBox="0 0 68 78" style={{position:'absolute',bottom:-53-move*77,right:-11-move*58,filter:'drop-shadow(0 3px 5px #0009)',transform:'scale('+(1-.15*Math.max(0,1-Math.abs(f-17)/3))+')'}}><path d="M6 5L15 63L29 49L42 73L56 65L42 42L62 39Z" stroke="#141414" strokeWidth="4" fill="white" strokeLinejoin="round"/></svg>
 </div>}
 </div>
 </div>;
};
const Clip=({src,start,dur,zoom=1,x=.5,y=.5,windowed=false,joined=false}:{src:string;start:number;dur:number;zoom?:number;x?:number;y?:number;windowed?:boolean;joined?:boolean})=>{
 const f=useCurrentFrame(),p=joined?1:pop(f+1),scale=zoom*(1+.032*unit(f,dur));
 const vid=(style:React.CSSProperties)=><OffthreadVideo muted src={staticFile(src)} startFrom={fr(start)} style={{width:'100%',height:'100%',objectFit:'cover',...style}}/>;
 if(!windowed)return <AbsoluteFill style={{overflow:'hidden'}}>{vid({transformOrigin:(100*x)+'% '+(100*y)+'%',transform:'scale('+scale+')'})}</AbsoluteFill>;
 return <AbsoluteFill style={{backgroundColor:ink}}>
 {vid({filter:'blur(34px) brightness(.57)',transform:'scale(1.19)'})}
 <div style={{position:'absolute',left:85,top:549,width:910,height:790,borderRadius:34,boxShadow:'0 18px 80px #0007',overflow:'hidden',transform:'scale('+(.8+.2*p)+') translateY('+((1-p)*50)+'px)',opacity:joined?1:unit(f+1,4),border:'3px solid #ffffffaa'}}>
 {vid({objectPosition:'50% '+(y*100)+'%'})}
 </div></AbsoluteFill>;
};
let total=0;
const cuts=plan.cuts.map(([a,b])=>{const from=total,dur=fr(b)-fr(a);total+=dur;return {from,dur,start:a}});
const Reel=()=> <AbsoluteFill style={{background:ink,fontFamily:'Display',color:white,letterSpacing:'-.042em',fontOpticalSizing:'auto'}}>
 {cuts.map(({from,dur,start},i)=>{
 const z=plan.zoom.find(([a,b])=>fr(a)<=from&&from<fr(b));
 return <Sequence key={i} name={'A · '+start} from={from} durationInFrames={dur}><Clip src={plan.main} start={start} dur={dur} zoom={z?.[2]} x={z?.[3]} y={z?.[4]}/></Sequence>})}
 {(plan.shots as any[][]).map(([a,b,v,t,mode,label,z,focus],i,shots)=><Sequence key={i} name={label} from={fr(a)} durationInFrames={fr(b)-fr(a)}><Clip src={v} start={t} dur={fr(b)-fr(a)} zoom={z} y={focus} windowed={mode==='window'} joined={i>0&&shots[i-1][4]==='window'&&fr(shots[i-1][1])===fr(a)}/></Sequence>)}
 {(plan.layers as any[][]).map((r,i)=><Sequence key={i} name={r[2]+' · '+r[3]} from={fr(r[0])} durationInFrames={fr(r[1])-fr(r[0])}><Layer row={r}/></Sequence>)}
 <Audio src={staticFile('mix.wav')}/>
</AbsoluteFill>;
registerRoot(()=> <Composition id="Reel" component={ReadyReel} fps={fps} width={1080} height={1920} durationInFrames={total}/>);
