"use strict";
/* ===== status bersama ===== */
let favs=load("favs",[]),lists=load("lists",{}),queue=[],at=-1,nowId="",NP=false,npl=false,buf=false,target=null,target_name="";
const okT=t=>t&&!t.local&&(t.src||t.url);
favs=favs.filter(okT);for(const k of Object.keys(lists))lists[k]=lists[k].filter(okT);
const slim=t=>({id:t.id,src:t.src,aid:t.aid,title:t.title,artist:t.artist,album:t.album||"",img:t.img&&!t.img.startsWith("data:")?t.img:"",th:t.th&&!t.th.startsWith("data:")?t.th:"",url:t.src==="audius"?undefined:t.url,prev:t.prev||undefined,full:t.full||undefined,link:t.link,fd:t.fd||undefined,uri:t.uri,sid:t.sid,online:true});
const store=new Map();
const thumb=t=>t.local?`/art/${t.id}?s=160&m=${t.mod||0}`:t.th||t.img||cover(t.id);
const big=t=>t.local?`/art/${t.id}?s=640&m=${t.mod||0}`:t.img||t.th||cover(t.id);
const getPl=n=>n==="__fav"?favs:(lists[n]||[]);
const plTitle=n=>n==="__fav"?"Disukai":n;
const persist=()=>{save("favs",favs);save("lists",lists)};
const isFav=t=>!!t&&favs.some(f=>f.id===t.id);
let snT;function snack(m){const s=$("snack");s.textContent=m;s.hidden=false;clearTimeout(snT);snT=setTimeout(()=>s.hidden=true,3200)}
document.addEventListener("error",e=>{const i=e.target;if(i.tagName==="IMG"&&i.dataset.fb){i.src=cover(i.dataset.fb);delete i.dataset.fb}},true);

/* ===== potongan HTML ===== */
const img=(t,cls,src)=>`<img class="${cls}" alt="" loading="lazy" decoding="async" data-fb="${esc(t.id)}" src="${esc(src||thumb(t))}">`;
const badge=t=>!SHOW_PREVIEW_BADGE||spOn()?"":t.prev&&!isFull(t)?'<span class="bd">30 DTK</span>':t.prev&&isFull(t)?'<span class="bd f">PENUH</span>':"";
function row(t,name,i,extra=""){return`<div class="tr${t.id===nowId?" now":""}" data-rid="${esc(t.id)}">${extra}<button class="go" data-play="${esc(name)}" data-i="${i}">${img(t,"art")}<span class="tt"><b>${esc(t.title)}</b><small>${badge(t)}${esc(t.artist)}</small></span></button><button class="more" data-more="${esc(name)}" data-i="${i}" aria-label="Opsi lagu">${ic("more")}</button></div>`}
function rows(list,name){store.set(name,list);return list.map((t,i)=>row(t,name,i)).join("")}
function cards(name,list){store.set(name,list);return list.map((t,i)=>`<button class="cd" data-rid="${esc(t.id)}" data-play="${esc(name)}" data-i="${i}">${img(t,"",big(t))}<b>${esc(t.title)}</b><small>${esc(t.artist)}</small></button>`).join("")}
function mos(list,cls=""){const l=list.filter(x=>x).slice(0,4);if(!l.length)return`<div class="cov one ${cls}"><img alt="" src="${cover("kosong")}"></div>`;
if(l.length<4)return`<div class="cov one ${cls}">${img(l[0],"",big(l[0]))}</div>`;return`<div class="cov ${cls}">${l.map(t=>img(t,"",thumb(t))).join("")}</div>`}
const skel=(n,w,h,r)=>`<div class="shelf">${('<div class="sk" style="width:'+w+'px;height:'+h+'px'+(r?';border-radius:50%':'')+'"></div>').repeat(n)}</div>`;
const sh=(t,s="")=>`<div class="sh"><h2>${t}</h2><small>${s}</small></div>`;

/* ===== beranda ===== */
const greeting=()=>{const h=new Date().getHours();return h<4?"Selamat dini hari":h<11?"Selamat pagi":h<15?"Selamat siang":h<18?"Selamat sore":"Selamat malam"};
let CH=[],VL=[],PC={},AR={},homeLoaded=false,chip="all";
const CHIPS=[["all","Semua"],["top","Top 50"],["viral","Viral TikTok"],["galau","Galau"],["dangdut","Dangdut"],["indie","Indie"],["pop","Pop"],["santai","Santai"],["nostalgia","Nostalgia"]];
function initHome(){$("greet").textContent=greeting();
$("chips").innerHTML=CHIPS.map(([k,n])=>`<button class="chip" data-chip="${k}" aria-pressed="${k===chip}">${n}</button>`).join("");
$("feed").innerHTML=`<div class="hero" id="hero"><span class="chipn" id="hchip">Diperbarui hari ini</span><span class="tag">Tangga lagu hari ini</span><h2>Top 50 Indonesia</h2><p>Lagu yang paling banyak diputar sekarang.</p><div class="acts"><button class="btn g" data-hero="0">${ic("play")}Putar</button><button class="btn" data-hero="1">${ic("shuffle")}Acak</button></div><div class="stack" id="stack"></div></div>
<div id="s-quick"></div>
<div id="s-mix"></div>
<div id="s-chart">${sh("Tangga lagu Indonesia","geser →")}<div class="pages"><div class="pg">${'<div class="sk" style="height:56px;margin:5px 0;border-radius:12px"></div>'.repeat(4)}</div></div></div>
<div id="s-viral">${sh("Viral di TikTok","kurasi")}${skel(4,148,196)}</div>
<div id="s-pl">${sh("Playlist populer")}${skel(3,172,172)}</div>
<div id="s-mood"></div>
<div id="s-ar">${sh("Artis Indonesia")}${skel(4,112,140,1)}</div>`;
fillQuick()}
function fillQuick(){const h=load("hist",[]).filter(okT),l=(h.length?h:CH).slice(0,6);
$("s-quick").innerHTML=l.length?sh(h.length?"Dengarkan lagi":"Mulai dari sini")+`<div class="quick">${(store.set("quick",l),l.map((t,i)=>`<button class="qk" data-rid="${esc(t.id)}" data-play="quick" data-i="${i}">${img(t,"",thumb(t))}<b>${esc(t.title)}</b></button>`).join(""))}</div>`:""}
function fillHero(){const l=CH.length?CH:VL;$("stack").innerHTML=l.slice(0,3).map(t=>`<img alt="" src="${esc(t.th||t.img)}">`).join("");
if(l[0]){const h=$("hero");h.style.setProperty("--hb",`url("${l[0].th||l[0].img}")`);tintOf(l[0]).then(c=>h.style.setProperty("--hc",c))}
$("hchip").textContent=l.length+" lagu · diperbarui hari ini"}
const MIXC=[["#5b3a9e","#2a1458"],["#b04a5c","#4a1a2c"],["#1f7a8c","#0e3a46"]];let MIX=[];
function fillMix(){const src=CH.length>=12?CH:[...CH,...VL];if(src.length<9){$("s-mix").innerHTML="";return}
MIX=[0,1,2].map(k=>src.filter((_,i)=>i%3===k).slice(0,14));
$("s-mix").innerHTML=sh("Campuran harian","dari tangga lagu")+`<div class="shelf">${MIX.map((l,k)=>{const names=[...new Set(l.map(t=>mainArtist(t.artist)))].slice(0,3).join(", ");
return`<button class="mx" data-mix="${k}" style="background:linear-gradient(135deg,${MIXC[k][0]},${MIXC[k][1]})"><i>Campuran ${k+1}</i><b>${["Pagi cerah","Sore santai","Malam panjang"][k]}</b><small>${esc(names)}</small>${l.slice(0,3).map(t=>img(t,"",thumb(t))).join("")}</button>`}).join("")}</div>`}
function fillMood(){const ok=PLS.filter(d=>PC[d.id]?.length);
$("s-mood").innerHTML=ok.length?sh("Pilih suasana")+`<div class="moods">${ok.map(d=>`<button class="mt" data-pd="${d.id}" style="--c:${d.c}"><span>${esc(d.name)}</span>${img(PC[d.id][0],"",thumb(PC[d.id][0]))}</button>`).join("")}</div>`:""}
function fillChart(){const l=CH.slice(0,20);if(!l.length){$("s-chart").innerHTML="";return}store.set("chart",CH);
let pg="";for(let p=0;p<l.length;p+=4)pg+=`<div class="pg">${l.slice(p,p+4).map((t,k)=>row(t,"chart",p+k,`<span class="num">${p+k+1}</span>`).replace('class="tr','class="tr'+(p+k<3?" top3":""))).join("")}</div>`;
$("s-chart").innerHTML=sh("Tangga lagu Indonesia","geser →")+`<div class="pages">${pg}</div>`}
function fillViral(){if(!VL.length){$("s-viral").innerHTML="";return}$("s-viral").innerHTML=sh("Viral di TikTok","kurasi")+`<div class="shelf">${cards("viral",VL)}</div>`}
function fillPl(){const ok=PLS.filter(d=>PC[d.id]?.length);
$("s-pl").innerHTML=ok.length?sh("Playlist populer")+`<div class="shelf">${ok.map(d=>`<button class="pc" style="--pt:${d.c}" data-pd="${d.id}"><div class="mos">${PC[d.id].slice(0,4).map(t=>img(t,"",thumb(t))).join("")}</div><small>${esc(d.tag)}</small><b>${esc(d.name)}</b></button>`).join("")}</div>`:""}
function fillAr(){const ok=ARTISTS.filter(n=>AR[n]);
$("s-ar").innerHTML=ok.length?sh("Artis Indonesia")+`<div class="shelf">${ok.map(n=>`<button class="ar" data-artist="${esc(n)}">${img(AR[n],"",thumb(AR[n]))}<b>${esc(n)}</b></button>`).join("")}</div>`:""}
async function loadHome(){homeLoaded=true;$("hst").textContent="";let any=false;
const a=loadChart().then(l=>{CH=l;if(l.length)any=true;fillHero();fillChart();fillQuick();fillMix()}).catch(()=>{});
const b=loadViral().then(l=>{VL=l;if(l.length)any=true;fillViral();fillHero();fillMix()}).catch(()=>{});
const c=pool(PLS.map(d=>async()=>{PC[d.id]=await iSearchC(d.terms[0],8,12*H)}),3).then(()=>{fillPl();fillMood()});
const d=pool(ARTISTS.map(n=>async()=>{const l=await iSearchC(n,5,24*H);const k=norm(n).split(" ")[0];AR[n]=l.find(x=>norm(x.artist).includes(k))||null}),3).then(fillAr);
await Promise.all([a,b,c,d]);
if(!any&&!CH.length&&!VL.length){homeLoaded=false;$("hst").innerHTML=`Gagal memuat musik. Periksa internet. <button class="chip" data-retry="home" style="display:inline-block">Coba lagi</button>`;$("feed").innerHTML=""}}
async function showMood(k){const isTop=k==="top",isViral=k==="viral",d=PLS.find(x=>x.id===k);
const title=isTop?"Top 50 Indonesia":isViral?"Viral di TikTok":d.name;$("mood").hidden=false;$("feed").hidden=true;
$("mood").innerHTML=sh(title)+`<div class="sk" style="height:64px;margin:8px 0;border-radius:14px"></div>`.repeat(6);
let l=[];try{l=isTop?CH.length?CH:await loadChart():isViral?VL.length?VL:await loadViral():await plTracks(d)}catch(e){}
if(chip!==k)return;const name="mood:"+k;
$("mood").innerHTML=sh(title,l.length+" lagu")+(l.length?`<div class="acts" style="justify-content:flex-start;margin-top:0"><button class="btn g" data-pall="${name}">${ic("play")}Putar</button><button class="btn" data-pall="${name}" data-shuf="1">${ic("shuffle")}Acak</button></div>`+rows(l,name):`<p class="m">Belum bisa dimuat. Periksa internet lalu coba lagi.</p>`)}
function setChip(k){chip=k;document.querySelectorAll("[data-chip]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.chip===k));
if(k==="all"){$("mood").hidden=true;$("feed").hidden=false}else showMood(k)}

/* ===== halaman detail ===== */
let curPage=null;
async function openPage(o){curPage=o;const pg=$("page");pg.classList.add("on");pg.scrollTop=0;
$("phero").innerHTML=`<div class="cov"><div class="sk" style="grid-column:1/3;border-radius:0"></div></div><h1>${esc(o.title)}</h1><p>${esc(o.sub||"Memuat...")}</p>`;$("pbody").innerHTML="";
let l=[];try{l=await o.list}catch(e){}
if(curPage!==o)return;o.items=l||[];renderPage()}
function renderPage(){const o=curPage;if(!o)return;const l=o.own?getPl(o.plname):o.items;o.items=l;
$("phero").innerHTML=(o.fav?`<div class="cov one heartc" style="display:grid">${ic("heart")}</div>`:mos(l))+`<h1>${esc(o.title)}</h1><p>${esc(o.sub?o.sub+" · ":"")}${l.length} lagu</p>
<div class="acts">${l.length?`<button class="btn g" data-pall="${esc(o.name)}">${ic("play")}Putar</button><button class="btn" data-pall="${esc(o.name)}" data-shuf="1">${ic("shuffle")}Acak</button>`:""}${o.own?`<button class="ib" data-pmenu="1" aria-label="Opsi playlist">${ic("more")}</button>`:""}</div>`;
$("pbody").innerHTML=l.length?rows(l,o.name):`<p class="m" style="text-align:center;margin-top:20px">${o.own?"Masih kosong. Tambahkan lagu lewat tombol titik tiga di lagu mana pun.":"Tidak ada lagu. Periksa internet."}</p>`}
function closePage(){curPage=null;$("page").classList.remove("on")}
const openPl=n=>openPage({title:plTitle(n),name:"pl:"+n,own:true,plname:n,fav:n==="__fav",list:getPl(n)});
const openDef=d=>openPage({title:d.name,sub:d.tag,name:"pd:"+d.id,list:plTracks(d)});
const openArtist=n=>openPage({title:n,sub:"Artis",name:"art:"+n,list:artistTracks(n)});

/* ===== lembar bawah ===== */
let sheetOpen=false,nameCb=null;
function openSheet(html){$("sbody").innerHTML=html;$("veil").classList.add("on");$("sheet").classList.add("on");sheetOpen=true}
function closeSheet(){$("veil").classList.remove("on");$("sheet").classList.remove("on");sheetOpen=false}
const opt=(attr,icon,text,cls="")=>`<button class="opt ${cls}" ${attr}>${ic(icon)}${text}</button>`;
function more(t,name){target=t;target_name=name;
openSheet(`<div class="tr" style="height:64px;margin-bottom:6px">${img(t,"art")}<span class="tt"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span></div>`+
(t.local?"":opt("data-sshare","link","Bagikan")+opt("data-sfav","heart0",isFav(t)?"Hapus dari Disukai":"Sukai")+opt("data-sadd","plus","Tambah ke playlist")+opt("data-sart","note","Lihat artis")+(name.startsWith("pl:")?opt("data-srm","trash","Keluarkan dari playlist ini","red"):"")+(t.link&&/^https:/.test(t.link)?`<a class="opt" href="${esc(t.link)}">${ic("link")}Buka di ${t.src==="audius"?"Audius":t.src==="jamendo"?"Jamendo":"Apple Music"}</a>`:"")))}
function addTo(){openSheet(`<h3>Tambah ke playlist</h3>`+opt('data-to="__fav"',"heart0","Disukai")+Object.keys(lists).map(n=>opt(`data-to="${esc(n)}"`,"note",esc(n))).join("")+opt("data-snew","plus","Playlist baru"))}
function askName(title,def,cb){nameCb=cb;openSheet(`<h3>${esc(title)}</h3><input class="fld" id="sname" type="text" maxlength="40" value="${esc(def||"")}" placeholder="Nama playlist" aria-label="Nama playlist" style="margin:4px 0 12px"><button class="btn g" data-sok="1" style="width:100%;justify-content:center">Simpan</button>`);setTimeout(()=>{const i=$("sname");i&&i.focus()},350)}
function addToList(n,t){const l=n==="__fav"?favs:lists[n];if(!l)return;if(!l.some(x=>x.id===t.id))l.push(slim(t));persist();snack("Ditambahkan ke "+plTitle(n))}
function newPlaylist(then){askName("Playlist baru","",n=>{n=n.trim();if(!n||n==="__fav"||n==="Disukai")return snack("Nama tidak valid");if(Object.hasOwn(lists,n))return snack("Nama sudah dipakai");lists[n]=[];persist();closeSheet();then&&then(n);renderLibrary()})}
function exportList(n,type){const l=getPl(n).filter(okT);if(!l.length)return snack("Playlist masih kosong");
const line=t=>t.link||t.url||t.artist+" - "+t.title,q=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
const text=type==="m3u"?"#EXTM3U\n"+l.map(t=>`#EXTINF:-1,${t.artist} - ${t.title}\n${line(t)}`).join("\n"):"Judul,Artis,Sumber\n"+l.map(t=>[t.title,t.artist,line(t)].map(q).join(",")).join("\n");
const file=(plTitle(n).replace(/[^\w ]+/g,"")||"playlist")+"."+type;if(window.Android&&Android.save)Android.save(file,text);else{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text]));a.download=file;a.click()}}

/* ===== pustaka ===== */
let libTab=load("libtab","pl"),LOC={q:"",items:[],total:0,busy:false};
const LT=[["pl","Playlist"],["top","Teratas"],["loc","Di perangkat"],["hist","Riwayat"]];
function renderLibrary(){$("lpills").innerHTML=LT.map(([k,n])=>`<button class="chip" data-ltab="${k}" aria-pressed="${k===libTab}">${n}</button>`).join("");
const b=$("lbody");
if(libTab==="pl"){const names=Object.keys(lists);
b.innerHTML=`<div class="grid"><button class="pcard" data-openpl="__fav"><div class="cov one heartc">${ic("heart")}</div><b>Disukai</b><small>${favs.length} lagu</small></button>`+
names.map(n=>`<button class="pcard" data-openpl="${esc(n)}">${lists[n].length?mos(lists[n].filter(okT)):`<div class="cov one" style="display:grid;place-items:center;color:var(--mut)">${ic("note")}</div>`}<b>${esc(n)}</b><small>${lists[n].length} lagu</small></button>`).join("")+
`<button class="pcard" data-newpl="1"><div class="newc">${ic("plus")}</div><b>Playlist baru</b><small>Buat sendiri</small></button></div>`}
else if(libTab==="top"){const pc=load("plays",{}),l=Object.values(pc).sort((a,b)=>b.n-a.n).slice(0,25).map(x=>x.t).filter(okT);
const all=Object.values(pc),tot=all.reduce((a,x)=>a+x.n,0),ar={};all.forEach(x=>{const k=mainArtist(x.t.artist);ar[k]=(ar[k]||0)+x.n});const ta=Object.entries(ar).sort((a,b)=>b[1]-a[1]);
const rekap=l.length?`<div class="rk"><div><b>${tot}</b><small>kali putar</small></div><div><b>${ta.length}</b><small>artis didengar</small></div><div><b>${all.length}</b><small>lagu berbeda</small></div></div><p class="m" style="margin:0 0 10px">Artis teratas: <b style="color:var(--fg)">${ta.slice(0,3).map(x=>esc(x[0])).join(", ")}</b></p>`:"";
b.innerHTML=l.length?rekap+`<p class="m" style="margin:0 0 8px">Berdasarkan lagu yang kamu putar di Nerofy.</p><div class="acts" style="justify-content:flex-start;margin-top:0"><button class="btn g" data-pall="top">${ic("play")}Putar</button></div>`+rows(l,"top"):`<p class="m">Belum ada data. Putar beberapa lagu dulu.</p>`}
else if(libTab==="hist"){const h=load("hist",[]).filter(okT);b.innerHTML=h.length?`<div class="acts" style="justify-content:flex-start;margin-top:0"><button class="btn g" data-pall="hist">${ic("play")}Putar</button></div>`+rows(h,"hist"):`<p class="m">Belum ada lagu yang diputar.</p>`;if(h.length)store.set("hist",h)}
else renderLocal()}
const mapL=x=>({id:String(x.id),local:true,title:x.title||"Tanpa judul",artist:x.artist||"Artis tidak diketahui",album:x.album||"",mod:x.mod||0,dur:x.dur||0});
function renderLocal(){const b=$("lbody");
if(!hasLocal()){b.innerHTML=`<div class="perm"><b>Musik di perangkat</b><p class="m" style="margin-top:6px">Tersedia di aplikasi Android Nerofy.</p></div>`;return}
if(!Android.hasPermission()){b.innerHTML=`<div class="perm"><b>Putar musik di HP kamu</b><p class="m" style="margin-top:6px">Izinkan akses supaya lagu di penyimpanan muncul di sini, tanpa internet.</p><button class="btn g" data-perm="1">Izinkan akses musik</button></div>`;return}
b.innerHTML=`<label class="sbox" style="height:44px"><svg class="i" viewBox="0 0 24 24"><path d="${P.search}"/></svg><input type="search" id="lq" placeholder="Cari di perangkat" value="${esc(LOC.q)}" aria-label="Cari di perangkat"></label><div id="lhead"></div><div id="lrows"></div>`;
$("lq").oninput=e=>{clearTimeout(LOC.t);LOC.t=setTimeout(()=>{LOC.q=e.target.value.trim();loadLocal(true)},250)};loadLocal(true)}
function loadLocal(reset){if(!hasLocal()||!$("lrows"))return;if(reset){LOC.items=[];LOC.total=0}
try{const j=JSON.parse(Android.tracks(LOC.items.length,100,LOC.q));LOC.total=j.total;LOC.items=LOC.items.concat(j.items.map(mapL))}catch(e){}
$("lhead").innerHTML=`<div class="acts" style="justify-content:flex-start;margin:12px 0 4px"><span class="m" style="align-self:center;margin-right:auto">${LOC.total} lagu</span>${LOC.total?`<button class="btn g" data-locall="0">${ic("play")}Putar</button><button class="btn" data-locall="1">${ic("shuffle")}Acak</button>`:""}</div>`;
$("lrows").innerHTML=(LOC.items.length?rows(LOC.items,"loc"):`<p class="m" style="margin-top:14px">${LOC.q?"Tidak ada hasil.":"Belum ada musik ditemukan di perangkat."}</p>`)+(LOC.items.length<LOC.total?`<button class="btn" data-locmore="1" style="margin:12px auto;display:flex">Muat lagi</button>`:"")}

/* ===== cari ===== */
$("tiles").innerHTML=GENRES.map(([n,q,c])=>{const [a,b]=c.split(",");return`<button class="tile" data-genre="${esc(q)}" data-gn="${esc(n)}" style="background:linear-gradient(135deg,${a},${b})">${esc(n)}</button>`}).join("");
let sid=0,qt;
function backToTiles(){sid++;$("res").hidden=true;$("tiles").hidden=false;$("st").textContent=""}
async function doSearch(q){q=q.trim();if(q.length<2){if(!q)backToTiles();return}
const my=++sid;$("st").textContent="Mencari...";
const spOk=spOn(),jobs=[iSearchC(q,25,H),aud("/v1/tracks/search",{query:q,limit:20}).then(d=>d.map(mapA).filter(Boolean))];if($("cid").value.trim())jobs.push(jam({search:q}));if(spOk)jobs.unshift(spSearch(q));
const rs=await Promise.allSettled(jobs);if(my!==sid)return;
let spR=[];if(spOk){const r0=rs.shift();if(r0.status==="fulfilled")spR=r0.value}
const a=[...spR,...(rs[0].status==="fulfilled"?rs[0].value:[])],seen=new Set(a.map(t=>norm(t.title)+"|"+norm(t.artist).split(" ")[0]));
const rest=rs.slice(1).filter(r=>r.status==="fulfilled").flatMap(r=>r.value).filter(t=>{const k=norm(t.title)+"|"+norm(t.artist).split(" ")[0];if(seen.has(k))return false;seen.add(k);return true});
const list=[...a,...rest];
if(!list.length){$("res").hidden=true;$("tiles").hidden=false;$("st").innerHTML=rs.every(r=>r.status==="rejected")?`Gagal mencari. Periksa internet. <button class="chip" data-retry="s" style="display:inline-block">Coba lagi</button>`:"Tidak ada hasil untuk “"+esc(q)+"”.";return}
$("st").textContent=list.length+" hasil";$("tiles").hidden=true;$("res").hidden=false;$("res").innerHTML=rows(list,"res")}
