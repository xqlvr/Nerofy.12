"use strict";
/* ===== Rekam video: mashup / video lirik / lirik biasa -> file video di galeri =====
   Digambar ke canvas 720x1280 atau 1080x1920, audio dari WebAudio, direkam dengan MediaRecorder. */
const REC={on:false,cancel:false,q:load("recq","hd"),len:load("reclen",60)};
const recOk=()=>!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&(window.AudioContext||window.webkitAudioContext));
const recUrl=u=>/^https:/.test(u)&&hasNative()?"/xm?u="+encodeURIComponent(u):u;
const recSrc=t=>t?(streamUrl(t)||(t.local?"/media/"+t.id:"")):"";
async function recBuf(ctx,url){const r=await fetch(recUrl(url));if(!r.ok)throw new Error("audio "+r.status);return ctx.decodeAudioData(await r.arrayBuffer())}
let recImgFail=0;
async function recImg(url){try{const r=await fetch(recUrl(url));if(!r.ok)throw 0;return await createImageBitmap(await r.blob())}catch(e){}
try{return await new Promise((ok,no)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>ok(i);i.onerror=no;i.src=url})}catch(x){}
recImgFail++;return null}
const rFont=()=>getComputedStyle(document.body).fontFamily||"sans-serif";
function rCover(c,im,x,y,w,h,z){if(!im){c.fillStyle="#15151c";c.fillRect(x,y,w,h);return}const s=Math.max(w/im.width,h/im.height)*(z||1),dw=im.width*s,dh=im.height*s;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh);c.restore()}
function rRound(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function rWrap(c,txt,maxW){const ws=String(txt).split(/\s+/),L=[];let cur="";for(const w of ws){const t=cur?cur+" "+w:w;if(c.measureText(t).width>maxW&&cur){L.push(cur);cur=w}else cur=t}if(cur)L.push(cur);return L}
function rText(c,txt,x,y,maxW,lh,al,maxL){c.textAlign=al||"left";let L=rWrap(c,txt,maxW);if(maxL&&L.length>maxL){L=L.slice(0,maxL);L[maxL-1]=L[maxL-1].replace(/\s*\S*$/,"")+"…"}L.forEach((l,i)=>c.fillText(l,x,y+i*lh));return L.length}
/* sampul diperkecil lalu diperbesar = latar buram halus tanpa filter berat */
function rSmall(im,w,h){const cv=document.createElement("canvas");cv.width=w;cv.height=h;rCover(cv.getContext("2d"),im,0,0,w,h);return cv}
/* latar buram halus: lukis kecil, buramkan bertahap (turun/naik skala) + filter blur bila ada, supaya tidak terlihat kotak-kotak piksel */
function rBlurBg(paint,w,h,passes){let cv=document.createElement("canvas");cv.width=w;cv.height=h;paint(cv.getContext("2d"),w,h);
for(let i=0;i<passes;i++){const d=document.createElement("canvas");d.width=Math.max(8,Math.round(cv.width/4));d.height=Math.max(8,Math.round(cv.height/4));const dc=d.getContext("2d");dc.imageSmoothingQuality="high";dc.drawImage(cv,0,0,d.width,d.height);const u=document.createElement("canvas");u.width=w;u.height=h;const uc=u.getContext("2d");uc.imageSmoothingQuality="high";uc.drawImage(d,0,0,w,h);cv=u}
try{const f=document.createElement("canvas");f.width=w;f.height=h;const fc=f.getContext("2d");if("filter" in fc){fc.filter="blur("+Math.round(w/36)+"px)";fc.drawImage(cv,-8,-8,w+16,h+16);return f}}catch(e){}return cv}
function rWm(c,W,H,k,av){if(!load("wmon",true))return;const tx=(wmText()||"").toUpperCase();c.save();c.globalAlpha=.85;c.font=`700 ${22*k}px ${rFont()}`;c.letterSpacing=`${4*k}px`;const tw=c.measureText(tx).width,r=18*k,gap=14*k,tot=r*2+gap+tw,x0=(W-tot)/2,y=H-70*k;
if(av){c.save();c.beginPath();c.arc(x0+r,y,r,0,6.283);c.clip();c.drawImage(av,x0,y-r,r*2,r*2);c.restore()}
c.fillStyle="#fff";c.textAlign="left";c.textBaseline="middle";c.fillText(tx,x0+r*2+gap,y);c.restore();c.letterSpacing="0px"}
const rIdx=(L,p)=>{let k=-1;while(k+1<L.length&&L[k+1][0]<=p)k++;return k};
function rProg(c,W,H,k,f){const x=60*k,w=W-120*k,y=H-150*k;c.fillStyle="#ffffff30";c.fillRect(x,y,w,4*k);c.fillStyle="#ffffffd0";c.fillRect(x,y,w*f,4*k);rRound(c,x+w*f-18*k,y-3*k,36*k,10*k,5*k);c.fillStyle="#fff";c.fill()}
const VG={rain:["#0c1a3a","#030409"],snow:["#44628f","#0f1a2b"],dusk:["#8a3a52","#1a0b33"],neon:["#2b333d","#0a0c10"],clean:["#000","#000"]};

/* ---------- adegan: mashup ---------- */
function sceneMashup(W,H,d){const k=W/720,{av,bgm,photo}=d;const ia=d.ia||d.ib,ib=d.ib||d.ia;
const sm=(bgm==="mix"&&ia)?rBlurBg((c,w,h)=>{rCover(c,ia,0,0,w,h);const t=document.createElement("canvas");t.width=w;t.height=h;const x=t.getContext("2d");rCover(x,ib,0,0,w,h);x.globalCompositeOperation="destination-in";const g=x.createLinearGradient(0,0,w,0);g.addColorStop(.3,"rgba(0,0,0,0)");g.addColorStop(.7,"rgba(0,0,0,1)");x.fillStyle=g;x.fillRect(0,0,w,h);c.drawImage(t,0,0)},360,640,3):null;
const A=d.A,B=d.B,dur=d.dur;
return{dur,draw(c,t){c.fillStyle="#000";c.fillRect(0,0,W,H);
 const z=1.06+.0012*t;c.save();c.translate(W/2,H/2);c.scale(z,z);c.translate(-W/2,-H/2);
 if(sm){c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";c.drawImage(sm,0,0,W,H)}else if(photo)rCover(c,photo,0,0,W,H);c.restore();
 if(sm||photo){c.fillStyle="rgba(0,0,0,.42)";c.fillRect(0,0,W,H);const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,"rgba(0,0,0,.45)");g.addColorStop(.45,"rgba(0,0,0,.05)");g.addColorStop(1,"rgba(0,0,0,.75)");c.fillStyle=g;c.fillRect(0,0,W,H)}
 for(let i=0;i<5;i++){const bx=W*(.15+.7*((Math.sin(t*.25+i*1.9)+1)/2)),by=H*(.2+.6*((Math.cos(t*.2+i*2.3)+1)/2)),br=(110+i*40)*k;const rg=c.createRadialGradient(bx,by,0,bx,by,br);rg.addColorStop(0,"rgba(255,255,255,.07)");rg.addColorStop(1,"rgba(255,255,255,0)");c.fillStyle=rg;c.beginPath();c.arc(bx,by,br,0,6.283);c.fill()}
 const cw=W*.4,y0=H*.3,xa=W*.04,xb=W*.56;
 [[xa,ia,0],[xb,ib,1.7]].forEach(([x,im,ph])=>{const y=y0+Math.sin(t*1.1+ph)*7*k;c.save();c.shadowColor="rgba(255,255,255,.65)";c.shadowBlur=38*k;rRound(c,x,y,cw,cw,30*k);c.fillStyle="#15151c";c.fill();c.restore();c.save();rRound(c,x,y,cw,cw,30*k);c.clip();rCover(c,im,x,y,cw,cw);const gl=c.createLinearGradient(x,y,x+cw,y+cw);gl.addColorStop(0,"rgba(255,255,255,.18)");gl.addColorStop(.4,"rgba(255,255,255,0)");c.fillStyle=gl;c.fillRect(x,y,cw,cw);c.restore();rRound(c,x,y,cw,cw,30*k);c.lineWidth=4*k;c.strokeStyle="rgba(255,255,255,.95)";c.stroke()});
 c.fillStyle="#fff";c.font=`500 ${40*k}px ${rFont()}`;c.textAlign="center";c.textBaseline="alphabetic";c.fillText("X",W/2,y0+cw/2+14*k);
 for(const [x,tt] of [[xa,A],[xb,B]]){c.save();c.shadowColor="rgba(0,0,0,.7)";c.shadowBlur=14*k;c.fillStyle="#fff";c.font=`700 ${28*k}px ${rFont()}`;const n=rText(c,tt.title,x+cw/2,y0+cw+56*k,cw+30*k,34*k,"center",2);c.fillStyle="rgba(255,255,255,.62)";c.font=`500 ${24*k}px ${rFont()}`;rText(c,mainArtist(tt.artist),x+cw/2,y0+cw+56*k+n*34*k+6*k,cw+30*k,30*k,"center",1);c.restore()}
 rProg(c,W,H,k,Math.min(1,t/dur));rWm(c,W,H,k,av)}}}

/* ---------- adegan: video lirik ---------- */
function sceneVideo(W,H,d){const k=W/720,{im,av,photo,L,off,pos0,dur,tt,st,fo}=d,cols=VG[st]||VG.rain;const bgv=photo?null:rBlurBg((c,w,h)=>rCover(c,im,0,0,w,h),360,640,1);const parts=Array.from({length:st==="rain"?70:st==="snow"?60:14},()=>({x:Math.random()*W,y:Math.random()*H,v:.4+Math.random()*.9,r:1+Math.random()*3,a:.15+Math.random()*.4}));let lt=0;
return{dur,draw(c,t){const dt=Math.max(0,t-lt);lt=t;c.fillStyle="#05060b";c.fillRect(0,0,W,H);
 const z=1.08+.0012*t;if(photo)rCover(c,photo,0,0,W,H,z);else{c.save();c.translate(W/2,H/2);c.scale(z,z);c.translate(-W/2,-H/2);c.imageSmoothingQuality="high";c.drawImage(bgv,0,0,W,H);c.restore()}
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,cols[0]);g.addColorStop(1,cols[1]);c.save();c.globalAlpha=st==="clean"?.0:.55;c.fillStyle=g;c.fillRect(0,0,W,H);c.restore();
 const v=c.createLinearGradient(0,H*.4,0,H);v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(1,"rgba(0,0,0,.72)");c.fillStyle=v;c.fillRect(0,0,W,H);c.fillStyle="rgba(0,0,0,.18)";c.fillRect(0,0,W,H);
 for(const p of parts){if(st==="rain"){p.y+=p.v*900*dt*k;p.x-=p.v*140*dt*k;if(p.y>H||p.x<0){p.y=-30;p.x=Math.random()*W*1.2}c.strokeStyle=`rgba(190,215,255,${p.a})`;c.lineWidth=1.5*k;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+4*k,p.y-26*k*p.v);c.stroke()}
  else if(st==="snow"){p.y+=p.v*60*dt*k;p.x+=Math.sin(t+p.r)*10*dt*k;if(p.y>H){p.y=-6;p.x=Math.random()*W}c.fillStyle=`rgba(255,255,255,${p.a+.2})`;c.beginPath();c.arc(p.x,p.y,p.r*k,0,6.283);c.fill()}
  else if(st!=="clean"){p.y-=p.v*20*dt*k;if(p.y<-30){p.y=H+30;p.x=Math.random()*W}c.fillStyle=`rgba(255,200,150,${p.a*.2})`;c.beginPath();c.arc(p.x,p.y,(p.r*8)*k,0,6.283);c.fill()}}
 const p=pos0+t+off+.1,i=rIdx(L,p),x=W*.09,mw=W*.8;
 c.textBaseline="alphabetic";c.fillStyle="rgba(255,255,255,.55)";c.font=`800 ${70*k}px ${rFont()}`;c.textAlign="left";c.fillText("“",x,H*.56);
 if(i>=0){const age=Math.min(1,(p-L[i][0])/.55),e=1-Math.pow(1-age,3);c.save();c.globalAlpha=e;c.fillStyle="#fff";c.shadowColor="rgba(0,0,0,.6)";c.shadowBlur=18*k;c.font=`${fo==="thin"?300:fo==="serif"?700:700} ${52*k}px ${fo==="serif"?"Georgia,serif":rFont()}`;rText(c,L[i][1],x,H*.62+(1-e)*24*k,mw,60*k,"left",4);c.restore()}
 c.fillStyle="rgba(255,255,255,.7)";c.font=`600 ${26*k}px ${rFont()}`;c.textAlign="left";c.fillText(tt,x,H*.8);
 rProg(c,W,H,k,Math.min(1,t/dur));rWm(c,W,H,k,av)}}}

/* ---------- adegan: lirik biasa ---------- */
function sceneLyrics(W,H,d){const k=W/720,{im,av,L,off,pos0,dur,tt,al}=d,sm=rBlurBg((c,w,h)=>rCover(c,im,0,0,w,h),360,640,3);let sc=0,hs=null,cum=null;const fs=46*k,lh=56*k;
return{dur,draw(c,t){c.fillStyle="#000";c.fillRect(0,0,W,H);c.imageSmoothingEnabled=true;c.drawImage(sm,0,0,W,H);c.fillStyle="rgba(0,0,0,.52)";c.fillRect(0,0,W,H);
 c.font=`700 ${fs}px ${rFont()}`;if(!hs){hs=L.map(l=>rWrap(c,l[1],W*.82).length);cum=[];let a=0;for(const n of hs){cum.push(a);a+=n*lh+26*k}}
 const p=pos0+t+off+.1,i=rIdx(L,p);const tgt=i>=0?cum[i]:0;sc+=(tgt-sc)*.12;const ax=al==="left"?W*.09:W/2,cy=H*.4;
 c.save();c.beginPath();c.rect(0,H*.1,W,H*.7);c.clip();
 for(let j=Math.max(0,i-3);j<Math.min(L.length,i+7);j++){const y=cy+cum[j]-sc;const on=j===i;c.font=`700 ${fs}px ${rFont()}`;c.textAlign=al==="left"?"left":"center";
  if(on){const age=Math.min(1,(p-L[j][0])/.45);c.fillStyle="rgba(255,255,255,.3)";rText(c,L[j][1],ax,y,W*.82,lh,al);c.save();c.globalAlpha=age;c.fillStyle="#fff";c.shadowColor="rgba(255,255,255,.35)";c.shadowBlur=24*k;rText(c,L[j][1],ax,y,W*.82,lh,al);c.restore()}
  else{const dist=Math.abs(j-i);c.fillStyle=`rgba(255,255,255,${Math.max(.1,.34-dist*.07)})`;rText(c,L[j][1],ax,y,W*.82,lh,al)}}
 c.restore();c.fillStyle="rgba(255,255,255,.75)";c.font=`700 ${28*k}px ${rFont()}`;c.textAlign="left";c.fillText(tt,W*.09,H*.08);
 rProg(c,W,H,k,Math.min(1,t/dur));rWm(c,W,H,k,av)}}}

/* ---------- mesin rekam ---------- */
function recUi(show,txt){$("rec").hidden=!show;if(txt!==undefined)$("rect").textContent=txt}
function recAsk(kind){if(!recOk()||!hasNative()&&!window.__recTest)return snack("Rekam video hanya tersedia di aplikasi Android Nerofy");
openSheet(`<div class="sh"><h2>Rekam video</h2></div><p class="m">Hasilnya video dengan suara dan watermark, disimpan ke galeri (folder Movies/Nerofy). Selama merekam, biarkan aplikasi terbuka.</p><button class="mxopt" data-recq="hd" aria-pressed="${REC.q==="hd"}">HD 720p (lancar)</button><button class="mxopt" data-recq="fhd" aria-pressed="${REC.q==="fhd"}">Full HD 1080p (lebih berat)</button><p class="m" style="margin:10px 0 4px">Panjang video</p><div style="display:flex;gap:6px;margin-bottom:6px">${[15,30,60,120,0].map(n=>`<button class="mxopt" style="flex:1;justify-content:center;padding:10px 4px" data-reclen="${n}" aria-pressed="${REC.len===n}">${n?n+"s":"Penuh"}</button>`).join("")}</div><button class="mxopt" data-recgo="${kind}" style="color:var(--gold)">Mulai merekam</button>`)}
document.addEventListener("click",e=>{const q=e.target.closest("[data-recq]");if(q){REC.q=q.dataset.recq;save("recq",REC.q);document.querySelectorAll("[data-recq]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.recq===REC.q));return}
const ln=e.target.closest("[data-reclen]");if(ln){REC.len=+ln.dataset.reclen;save("reclen",REC.len);document.querySelectorAll("[data-reclen]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.reclen===REC.len));return}
const g=e.target.closest("[data-recgo]");if(g){closeSheet();recStart(g.dataset.recgo)}});
$("reccan").addEventListener("click",()=>{REC.cancel=true});
async function recPrepare(kind,ctx,W,H){const av=await recImg("avatar.jpg");
 if(kind==="mashup"){if(!MX.a||!MX.b)throw new Error("Pilih dua lagu dulu");mxPause();
  const [ba,bb,ia,ib]=await Promise.all([recBuf(ctx,recSrc(MX.a)),recBuf(ctx,recSrc(MX.b)),recImg(big(MX.a)),recImg(big(MX.b))]);
  let photo=null;if(MX.bg==="foto"&&mxPhoto())photo=await recImg(mxPhoto());if(!ia||!ib)snack("Sampul gagal dimuat, video memakai warna polos");
  const dur=REC.len||Math.min(300,Math.max(ba.duration,bb.duration));
  const sc=sceneMashup(W,H,{ia,ib,av,bgm:photo?"foto":MX.bg==="off"?"off":"mix",photo,A:MX.a,B:MX.b,dur});
  sc.audio=(dest)=>{const [gA,gB]=eqp(MX.bal);const mk=(buf,gain,off)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;const g=ctx.createGain();g.gain.value=gain*1.1;s.connect(g);g.connect(dest);g.connect(ctx.destination);return [s,off]};
   const a=mk(ba,gA,0),b=mk(bb,gB,MX.off);return t0=>{a[0].start(t0);if(b[1]>=0)b[0].start(t0,b[1]);else b[0].start(t0-b[1])}};return sc}
 let t=queue[at];if(!t)throw new Error("Tidak ada lagu");if(SPM||!recSrc(t))throw new Error("Lagu ini diputar lewat Spotify, audionya tidak bisa direkam");
 try{t=await fullOf(t)}catch(e){}
 if(playingNow())toggle();
 const [buf,im]=await Promise.all([recBuf(ctx,recSrc(t)),recImg(big(t))]);
 const synced=lySynced();if(!synced)snack("Lirik tidak disertakan: lagu pratinjau belum disinkronkan");const L=synced?lrc.slice():[],off=lyOff(),pos0=buf.duration>45?Math.min(curPos,Math.max(0,buf.duration-20)):0,dur=Math.min(REC.len||300,buf.duration-pos0);
 const tt=cleanTitle(t.title)+" - "+mainArtist(t.artist);let sc;
 if(kind==="video"){let photo=null;try{const d=localStorage.getItem("vbgimg");if(d)photo=await recImg(d)}catch(e){}sc=sceneVideo(W,H,{im,av,photo,L,off,pos0,dur,tt,st:vst,fo:vfont})}
 else sc=sceneLyrics(W,H,{im,av,L,off,pos0,dur,tt,al:lst==="classic"?"left":"center"});
 sc.audio=dest=>{const s=ctx.createBufferSource();s.buffer=buf;const g=ctx.createGain();g.gain.value=1;s.connect(g);g.connect(dest);g.connect(ctx.destination);return t0=>s.start(t0,pos0)};return sc}
async function recStart(kind){if(REC.on)return;REC.on=true;REC.cancel=false;recUi(true,"Menyiapkan lagu dan gambar...");$("recp").style.width="0%";$("recv").innerHTML="";
 const W=REC.q==="fhd"?1080:720,H=REC.q==="fhd"?1920:1280;let ctx=null,sc=null,raf=0;
 try{ctx=new(window.AudioContext||window.webkitAudioContext)();await ctx.resume();sc=await recPrepare(kind,ctx,W,H)}catch(e){REC.on=false;recUi(false);try{ctx&&ctx.close()}catch(x){}return snack(String(e.message||"Gagal menyiapkan video").slice(0,90))}
 if(REC.cancel){REC.on=false;recUi(false);try{ctx.close()}catch(x){}return}
 const cv=document.createElement("canvas");cv.width=W;cv.height=H;$("recv").appendChild(cv);const c=cv.getContext("2d",{alpha:false});
 const dest=ctx.createMediaStreamDestination(),start=sc.audio(dest);
 const types=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];const mime=types.find(m=>MediaRecorder.isTypeSupported(m))||"";
 const vs=cv.captureStream(30),ms=new MediaStream([...vs.getVideoTracks(),...dest.stream.getAudioTracks()]);
 let rec;try{rec=new MediaRecorder(ms,{mimeType:mime||undefined,videoBitsPerSecond:W>800?10e6:6e6,audioBitsPerSecond:192000})}catch(e){REC.on=false;recUi(false);try{ctx.close()}catch(x){}return snack("Perekam video tidak didukung")}
 const chunks=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
 const done=new Promise(r=>rec.onstop=r);
 const t0=ctx.currentTime+.25;start(t0);sc.draw(c,0);rec.start(1000);recUi(true,"Merekam... jangan tutup aplikasi");
 let last=0;const step=ts=>{raf=requestAnimationFrame(step);if(ts-last<30)return;last=ts;const t=Math.max(0,ctx.currentTime-t0);sc.draw(c,Math.min(t,sc.dur));$("recp").style.width=Math.min(100,t/sc.dur*100).toFixed(1)+"%";$("rect").textContent="Merekam... "+Math.min(100,Math.round(t/sc.dur*100))+"%";
  if(t>=sc.dur||REC.cancel){cancelAnimationFrame(raf);setTimeout(()=>{try{rec.stop()}catch(e){}},250)}};
 raf=requestAnimationFrame(step);await done;try{ctx.close()}catch(e){}
 const cancelled=REC.cancel;REC.on=false;
 if(cancelled||!chunks.length){recUi(false);return snack("Perekaman dibatalkan")}
 recUi(true,"Menyimpan video...");const base=(mime.split(";")[0])||"video/webm",ext=base.includes("mp4")?"mp4":"webm",name="Nerofy_"+Date.now()+"."+ext,blob=new Blob(chunks,{type:base});
 try{await recSave(blob,name,base)}catch(e){snack("Gagal menyimpan video")}recUi(false)}
async function recSave(blob,name,mime){window.__recLast={size:blob.size,mime};if(window.__recTest)window.__recBlob=blob;
 if(window.Android&&Android.saveVideoChunk){const CH=1200000;let n=0;for(let o=0;o<blob.size;o+=CH){const part=blob.slice(o,Math.min(blob.size,o+CH));const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]||"");r.onerror=no;r.readAsDataURL(part)});Android.saveVideoChunk(name,b64,o+CH>=blob.size,mime);n++;$("rect").textContent="Menyimpan video... "+Math.min(100,Math.round((o+CH)/blob.size*100))+"%"}snack(mime&&mime.startsWith("image/")?"Gambar disimpan ke galeri (Pictures/Nerofy)":"Video disimpan ke galeri (Movies/Nerofy)");return}
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
/* tombol */
$("mxrec").addEventListener("click",()=>recAsk("mashup"));$("vrec").addEventListener("click",()=>recAsk("video"));$("lrec").addEventListener("click",()=>recAsk("lyrics"));
if(!recOk()){$("mxrec").hidden=$("vrec").hidden=$("lrec").hidden=true}

/* kartu lirik: poster gambar 1080x1350 */
async function lyCard(){const t=queue[at];if(!t)return snack("Putar lagu dulu");
 const W=1080,H=1350,k=W/720,cv=document.createElement("canvas");cv.width=W;cv.height=H;const c=cv.getContext("2d");
 const [im,av]=await Promise.all([recImg(big(t)),recImg("avatar.jpg")]);
 const sm=rBlurBg((x,w,h)=>rCover(x,im,0,0,w,h),270,338,3);c.imageSmoothingEnabled=true;c.drawImage(sm,0,0,W,H);
 const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,"rgba(0,0,0,.25)");g.addColorStop(1,"rgba(0,0,0,.7)");c.fillStyle=g;c.fillRect(0,0,W,H);
 const cs=300*k;c.save();c.shadowColor="rgba(0,0,0,.5)";c.shadowBlur=50*k;c.shadowOffsetY=18*k;c.beginPath();c.roundRect((W-cs)/2,120*k,cs,cs,28*k);c.clip();rCover(c,im,(W-cs)/2,120*k,cs,cs);c.restore();
 let ls=[];if(lrc.length&&lastLine>=0){for(let i=Math.max(0,lastLine-1);i<=Math.min(lrc.length-1,lastLine+2);i++)ls.push([lrc[i][1],i===lastLine])}
 c.textAlign="center";let y=520*k;
 if(ls.length){ls.forEach(([s,on])=>{c.font=`700 ${(on?46:36)*k}px ${rFont()}`;c.fillStyle=on?"#fff":"rgba(255,255,255,.45)";const lh=(on?56:46)*k,n=rText(c,s,W/2,y,W*.8,lh,"center");y+=n*lh+14*k})}
 else{c.font=`700 ${52*k}px ${rFont()}`;c.fillStyle="#fff";rText(c,cleanTitle(t.title),W/2,y,W*.8,64*k,"center")}
 c.font=`600 ${24*k}px ${rFont()}`;c.fillStyle="rgba(255,255,255,.75)";c.fillText((cleanTitle(t.title)+" · "+mainArtist(t.artist)).slice(0,48),W/2,H-150*k);
 rWm(c,W,H,k,av);
 const blob=await new Promise(r=>cv.toBlob(r,"image/png"));if(!blob)return snack("Gagal membuat gambar");
 await recSave(blob,"Nerofy-kartu-"+Date.now()+".png","image/png")}
