'use strict';
const VER='1.17',API='https://script.google.com/macros/s/AKfycbyiFcnKo278lb9UA6-ARwBi3RkPDd8UO_Fn_3WHGoMGrDktBkr07bQPANsIrIAS74NI/exec',GD='https://www.googleapis.com/drive/v3/files';
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),el=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e};
const DEF={style:'film',sec:5,order:'time',video:'on',vmax:30,music:'mix',vol:50,cap:'on',grid:'7x4',gfit:'on',home:'3',hs:'4x2',ht:'3x2'};
const SONGS={entertainer:['The Entertainer','電影《刺激》的爵士鋼琴'],cancan:['康康舞曲','熱鬧輕快'],turkish:['土耳其進行曲','莫札特'],danube:['藍色多瑙河','華爾滋，電影《2001 太空漫遊》'],spring:['四季：春','韋瓦第'],mountain:['山魔王的宮殿','俏皮，愈來愈熱鬧'],saints:['聖者的行進','紐奧良爵士'],susanna:['噢！蘇珊娜','斑鳩琴與口琴'],daisy:['黛西・貝爾','雙人自行車之歌'],clock:['古老的大鐘','音樂盒與吉他'],ode:['快樂頌','流行版'],cucaracha:['蟑螂歌','拉丁節奏'],jingle:['聖誕鈴聲','歡樂版'],maple:['楓葉爵士樂','鋼琴'],canon:['卡農','弦樂合奏'],minuet:['小步舞曲','音樂盒'],jasmine:['茉莉花','長笛與豎琴'],uke:['晴天烏克麗麗','輕鬆活潑'],roadtrip:['公路旅行','木吉他與口哨'],seaside:['海邊午後','巴薩諾瓦'],cafe:['街角咖啡館','爵士鋼琴']};
/* 選單：左邊分類，右邊選項。每組 = [設定名稱, 小標題, [[值, 名稱, 說明]…]] */
const HM=o=>o.filter(x=>HOME[x[0]]),SHELF=['3','11'],FIX=['5','6'];
const MENU=[['首頁版面',[['home','層架類（排列可選 3×2 到 6×3）',HM([['3','相簿層架','深色木架'],['11','北歐白層架','白牆與淺色木架']])],['home','桌面與牆面類（排列可選 3×2 到 5×3）',HM([['1','皮革相簿桌','深色木桌'],['2','亞麻布相簿','明亮布面'],['4','牛皮紙手作本','麻繩裝訂與紙膠帶'],['7','藝廊相框牆','木框、黑框與金框'],['8','燈串拍立得','磚牆、燈泡與木夾'],['9','軟木佈告欄','圖釘與彩色卡紙'],['10','幻燈片燈箱','放大的幻燈片框']])],['home','主角類（固定一頁 6 本）',HM([['5','翻開的相簿','翻到選中的相簿'],['6','夜燈書堆','選到的立起來']])]]],
 ['首頁排列',null],
 ['播放樣式',[['style','',[['film','電影感全螢幕','照片鋪滿畫面，緩慢移動'],['frame','白邊相框','像裱框的作品'],['collage','多張拼貼','一次看幾張，不裁切']]]]],
 ['播放速度',[['sec','每張照片停留',[[2,'2 秒'],[3,'3 秒'],[5,'5 秒'],[10,'10 秒']]]]],
 ['播放順序',[['order','',[['time','依拍攝時間','從最早的照片開始'],['random','隨機','每次順序都不同']]]]],
 ['影片',[['video','播放照片時',[['on','影片一起播放'],['off','略過影片']]],['vmax','每段影片播多久',[[15,'15 秒'],[30,'30 秒'],[60,'1 分鐘'],[0,'播完整段']]]]],
 ['背景音樂',null],
 ['音樂音量',[['vol','',[[20,'小聲'],[50,'適中'],[80,'大聲']]]]],
 ['縮圖排列',[['grid','相簿裡一頁的縮圖',[['5x3','5×3','一頁 15 張，縮圖最大'],['6x3','6×3','一頁 18 張'],['7x4','7×4','一頁 28 張'],['8x5','8×5','一頁 40 張，看得最多']]],['gfit','相片不多的相簿',[['on','自動放大','張數不到一頁時，換成剛好放得下的較大排列。例如選 8×5，但這本只有 25 到 28 張，就自動用 7×4；12 張以內用 4×3，6 張以內用 3×2。張數多的相簿不受影響'],['off','固定大小','每本相簿都照上面選的排列']]]]],
 ['日期與地點',[['cap','照片左下角的文字',[['on','顯示'],['off','隱藏']]]]]];
let MY=[]; // 用手機 App 傳來的歌：{k:'m:'+檔案, name, size}
const songs=()=>[['music','',[['mix','全部輪流播放','每首播完換下一首'],...(MY.length?[['mine','只輪播我的音樂',`手機傳來的 ${MY.length} 首`]]:[]),['off','不播音樂',MY.length?'':'想聽自己的歌，可從手機 App 的「我的音樂」加入'],...MY.map(m=>[m.k,m.name,'我的音樂']),...Object.entries(SONGS).map(([k,v])=>[k,...v])]]];
let id=localStorage.ktvId;if(!id){id=[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16).padStart(2,'0')).join('');localStorage.ktvId=id}
let S={...DEF},tok=null,root=null,ITEMS=[],ALB=[],foc=0,view='pair',barFrom=null,CUR=null;
const say=(t,ms=5000)=>{const m=$('#msg');m.textContent=t;m.hidden=false;clearTimeout(say.t);if(ms)say.t=setTimeout(()=>m.hidden=true,ms)};

/* ---- 後台與 Google 硬碟 ---- */
async function call(o){const r=await fetch(API,{method:'POST',body:JSON.stringify({...o,id}),redirect:'follow'});if(!r.ok)throw Error('後台 '+r.status);const t=await r.text();try{return JSON.parse(t)}catch{throw Error(t.trim()==='denied'?'共用後台還沒更新到 v2.3':'後台回應異常')}}
let tp=null;const token=()=>tp||(tp=call({type:'tv_token'}).then(j=>{if(!j.ok){if(j.error==='denied')setTimeout(()=>(leave=true,location.reload()),3000);throw Error(j.error)}tok=j.token;root=j.folder}).finally(()=>tp=null));
async function gd(path,h={}){for(let i=0;;i++){if(!tok)await token();const t=tok,r=await fetch(GD+path,{headers:{...h,Authorization:'Bearer '+t}});if(r.ok)return r;if(r.status===401&&i<2){if(tok===t)tok=null;continue}if((r.status===429||r.status===403||r.status>=500)&&i<4){await sleep(800*2**i);continue}throw Error('硬碟 '+r.status)}}
async function list(q,fields){const o=[];let p='';do{const j=await(await gd('?'+new URLSearchParams({q,fields:`nextPageToken,files(${fields})`,pageSize:'1000',...(p&&{pageToken:p})}))).json();o.push(...j.files);p=j.nextPageToken}while(p);return o}
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')};
async function load(){
 if(!root)await token();
 const[fs,it,ms]=await Promise.all([list(`'${root}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,'id,name,createdTime,appProperties'),list(`appProperties has {key='ktv' and value='o'} and trashed=false`,'id,name,size,mimeType,parents,appProperties'),list(`appProperties has {key='ktv' and value='m'} and trashed=false`,'id,name,size').catch(()=>null)]);
 if(ms)mus.mine(ms.map(f=>({k:'m:'+f.id,name:f.name.replace(/\.[A-Za-z0-9]{2,5}$/,''),size:+f.size||0})).sort((a,b)=>a.name<b.name?-1:1));
 const by={};ITEMS=it.map(f=>{const a=f.appProperties||{};return{id:a.up||f.id,al:(f.parents||[])[0],size:+(a.us||f.size)||0,v:a.v==='1',pv:a.pv,d:a.d||'',p:a.p||'',w:+a.w||0,h:+a.h||0,big:a.v==='1'&&!a.up&&Math.max(+a.w||0,+a.h||0)>4096}}).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 for(const x of ITEMS)(by[x.al]=by[x.al]||[]).push(x);
 ALB=fs.filter(f=>f.appProperties&&f.appProperties.ktv==='album'&&by[f.id]&&!(f.appProperties.exp&&f.appProperties.exp<today())).sort((a,b)=>a.createdTime<b.createdTime?1:-1).map(f=>({id:f.id,name:f.name,items:by[f.id]}));
 if(ALB.length>1)ALB.unshift({id:'all',name:'全部照片',items:ALB.flatMap(a=>a.items).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0)})}
const mem=new Map(),dl=new Map();
/* 電視版照片 (2304 點)：縮圖和播放共用同一份，只下載一次 */
function full(fid){if(dl.has(fid))return dl.get(fid);const p=(async()=>{let b,c=null;const k=location.origin+'/pv/'+fid;try{c=await caches.open('ktv');const r=await c.match(k);if(r)b=await r.blob()}catch{c=null}
 if(!b){b=await(await gd(`/${fid}?alt=media`)).blob();if(c)c.put(k,new Response(b)).catch(()=>caches.delete('ktv'))}return b})().finally(()=>dl.delete(fid));dl.set(fid,p);return p}
async function pic(x){ // 顯示用圖片：先看電視快取，再向硬碟下載
 if(mem.has(x.id)){const u=mem.get(x.id);mem.delete(x.id);mem.set(x.id,u);return u}
 const fid=x.pv||(!x.v&&x.size<3e7?x.id:null);if(!fid)throw Error('沒有預覽圖');const b=await full(fid);
 const u=URL.createObjectURL(b);mem.set(x.id,u);
 return u}
const trim=()=>{for(const[k,u]of mem){if(mem.size<=70)break;if([...document.images].some(i=>i.src===u))continue;URL.revokeObjectURL(u);mem.delete(k)}};
/* 小縮圖：在電視上縮好後存起來，下次直接讀 */
const tm=new Map();let tq=[],tn=0;
async function small(x,big){const fid=x.pv||x.id,k=location.origin+(big?'/tb/':'/th/')+fid;let c=null,b;try{c=await caches.open('ktvt');const r=await c.match(k);if(r)b=await r.blob()}catch{c=null}
 if(!b){if(!x.pv&&(x.v||x.size>3e7))throw 0;const m=await createImageBitmap(await full(fid)),s=Math.max((big?860:400)/m.width,(big?600:270)/m.height),q=el('canvas');q.width=Math.round(m.width*s);q.height=Math.round(m.height*s);q.getContext('2d').drawImage(m,0,0,q.width,q.height);m.close();b=await new Promise(r=>q.toBlob(r,'image/jpeg',.82));if(c)await c.put(k,new Response(b)).catch(()=>{})}
 return b}
const mk=async(x,big)=>URL.createObjectURL(await small(x,big));
/* 電視閒著時 (首頁或縮圖頁)，先把各相簿的縮圖與照片抓好，翻頁和播放就不用等 */
async function warm(){if(warm.on)return;warm.on=1;try{const c=await caches.open('ktvt'),has=new Set((await c.keys()).map(r=>r.url));let bad=0;for(;;){const l=(view==='album'&&CUR?CUR.items:[]).concat(ITEMS),x=l.find(x=>!warm.no.has(x.id)&&!has.has(location.origin+'/th/'+(x.pv||x.id)));if(!x||bad>4)break;while(view==='play'||view==='bar'&&barFrom.view==='play'||tn||tq.length)await sleep(700);warm.no.add(x.id);try{await small(x);bad=0}catch(e){if(e!==0)bad++}}}catch{}warm.on=0}
warm.no=new Set;
function thumbs(){while(tn<6&&tq.length){const j=tq.pop();if(!j.e.isConnected||j.e.dataset.t!=='1')continue;tn++;mk(j.x,j.big).then(u=>{tm.set(j.key,u);if(j.e.isConnected){j.e.style.backgroundImage=`url(${u})`;j.e.classList.add('in')}}).catch(()=>{}).finally(()=>{tn--;thumbs()})}}
function thumb(x,e,big){const key=(big?'b':'')+x.id;if(tm.has(key)){e.style.backgroundImage=`url(${tm.get(key)})`;e.classList.add('in');return}e.dataset.t='1';tq.push({x,e,big,key});setTimeout(thumbs)}
async function img(x,c){const i=new Image;i.src=await pic(x);if(c)i.className=c;await i.decode();return i}

/* ---- 首頁 ---- */
const wd='日一二三四五六',day=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(d);return m?`${+m[1]}年${+m[2]}月${+m[3]}日 (${wd[new Date(+m[1],m[2]-1,+m[3]).getDay()]})`:''},ym=d=>/^\d{4}-\d\d/.test(d)?`${+d.slice(0,4)}年${+d.slice(5,7)}月`:'';
const cnt=a=>{const v=a.items.filter(x=>x.v).length,n=a.items.length-v;return[n&&`${n} 張照片`,v&&`${v} 段影片`].filter(Boolean).join('、')};
const cover=a=>{const q=a.items.filter(x=>x.pv&&!x.v),w=q.filter(x=>x.w>x.h);return(w.length?w:q.length?q:a.items)[Math.floor((w.length||q.length||a.items.length)/2)]};
function info(a){const A=ym(a.items[0].d),Z=ym(a.items[a.items.length-1].d),pl={};for(const x of a.items)if(x.p)pl[x.p]=(pl[x.p]||0)+1;
 return[A&&(A===Z?A:`${A} 到 ${Z}`),Object.keys(pl).sort((x,y)=>pl[y]-pl[x]).slice(0,3).join('、'),cnt(a)].filter(Boolean).join('　')}
const screen=v=>{for(const k of['pair','home','album','play'])$('#'+k).hidden=k!==v;view=v};
/* 擬真首頁：背景圖是事先算好的空相簿，照片和書名依座標貼上去。照片用「相乘」疊在白紙上，光影就會自然落在照片上 */
function m3(e,q,k=1){const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),w=(d(q[0],q[1])+d(q[3],q[2]))/2*k,h=(d(q[0],q[3])+d(q[1],q[2]))/2*k,s=[[0,0],[w,0],[w,h],[0,h]],M=[];
 s.forEach(([x,y],i)=>{const[X,Y]=q[i];M.push([x,y,1,0,0,0,-X*x,-X*y,X],[0,0,0,x,y,1,-Y*x,-Y*y,Y])});
 for(let i=0;i<8;i++){let p=i;for(let r=i;r<8;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;[M[i],M[p]]=[M[p],M[i]];for(let r=0;r<8;r++)if(r!==i){const f=M[r][i]/M[i][i];for(let c=i;c<9;c++)M[r][c]-=f*M[i][c]}}
 const[a,b,c,D,E,F,g,H]=M.map((r,i)=>r[8]/r[i]);e.style.cssText+=`;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0;transform:matrix3d(${[a,D,0,g,b,E,0,H,0,0,1,0,c,F,0,1].join()})`;return[w,h]}
const HF={serif:'KS',kai:'KK'},mc=el('canvas').getContext('2d');
function label(e,s,q,f,c,max=1){e.className='ht '+c;e.textContent='';const t=el('span');t.textContent=s;e.append(t);const[w,h]=m3(e,q);e.style.fontFamily=`${HF[f]},"Noto Serif TC",serif`;mc.font=`100px ${HF[f]},serif`;const W=mc.measureText(s).width/100*1.06+.2,a=Math.min(h*.62*max,w/W,q.big||66),b=Math.min(h*.4,w/W*1.75);e.style.fontSize=Math.max(a,b)+'px';e.style.whiteSpace=b>a?'normal':'nowrap'}
const face=(e,x)=>{e.style.backgroundPosition=x.h>x.w?'50% 22%':'50% 50%';thumb(x,e,1)};
const HO={1:[1,4,0,5,2,3],2:[1,4,0,5,2,3],3:[1,2,5,6,0,3,4,7],4:[1,4,0,5,2,3],5:[0,3,1,4,2,5],6:[0,1,2,3,4,5]};
let hl=[],hp=0,hk0='';
/* 首頁排列：把同一款的相簿素材縮放後，重新排成 幾乘幾 */
const HG={hs:[['3x2','3×2','一頁 6 本，相簿最大'],['4x2','4×2','一頁 8 本'],['5x2','5×2','一頁 10 本'],['4x3','4×3','一頁 12 本'],['5x3','5×3','一頁 15 本'],['6x3','6×3','一頁 18 本，看得最多']],ht:[['3x2','3×2','一頁 6 本，相簿最大'],['4x2','4×2','一頁 8 本'],['4x3','4×3','一頁 12 本'],['5x3','5×3','一頁 15 本，看得最多']]};
const hK=()=>HOME[S.home]?S.home:'3',hset=()=>FIX.includes(hK())?'':SHELF.includes(hK())?'hs':'ht';
const hgrids=()=>{const k=hset();if(k&&!HG[k].some(o=>o[0]===S[k]))S[k]=DEF[k];return k?[[k,(SHELF.includes(hK())?'層架類':'桌面與牆面類')+'：一頁橫排幾本 × 幾排',HG[k]]]:[['','「主角類」固定一頁 6 本；換成其他兩類就能選幾乘幾',[]]]};
function hL(){const key=hK(),H=HOME[key],set=hset(),gr=set&&(HG[set].some(o=>o[0]===S[set])?S[set]:DEF[set]),id=key+gr;if(hL.id===id)return hL.v;hL.id=id;const at=(i,k,ax,ay,X,Y)=>{const s=H.s[i],q=p=>[X+k*(p[0]-ax),Y+k*(p[1]-ay)],r=b=>[...q(b),b[2]*k,b[3]*k];return{...s,n:i,c0:r(s.c0),b:r(s.b),g:r(s.g),p:s.p&&s.p.map(q),t:s.t.map(q)}};
 if(!set||gr===DEF[set])return hL.v={key,bg:key+'_bg',rows:2,use:HO[key]||HO[H.s.length>6?3:1],s:H.s.map((s,n)=>({...s,n})),m:H.m};
 const[c,r]=gr.split('x').map(Number),N=H.s.length,half=N/2,out=[],mx=j=>Math.max(...H.s.map(s=>s.b[j])),av=(f,a)=>a.reduce((t,s)=>t+f(s),0)/a.length;
 if(set==='hs'){const f=s=>s.b[1]+s.b[3],b0=av(f,H.s.slice(0,half)),b1=av(f,H.s.slice(half)),d=b1-b0,Y=r===2?[b0,b1]:[b0-d/4.28,b0+d*1.64/4.28,b1],row=j=>Array.from({length:c},(_,i)=>(j*(c%N===0||c===4?half:c)+i)%N),W=Math.max(...Y.map((_,j)=>row(j).reduce((t,i)=>t+H.s[i].b[2],0))),k=Math.min((1920-20*(c+1))/W,((r===2?d:d*2.64/4.28)-34)/mx(3),(b0-6)/mx(3)*(r===2?1:9));
  Y.forEach((y,j)=>{const l=row(j),g=(1920-k*l.reduce((t,i)=>t+H.s[i].b[2],0))/(c+1);let x=g;for(const i of l){const b=H.s[i].b;out.push(at(i,k,b[0],i<half?b0:b1,x,y));x+=b[2]*k+g}})}
 else{const cw=1920/c,top=8,ch=(1016-top)/r,hang=key==='8',t0=av(s=>s.b[1],H.s.slice(0,half))+14,t1=av(s=>s.b[1],H.s.slice(half))+14,y3=y=>t0+(3.45-y)*(t1-t0)/3.83,Y=r===2?[t0,t1]:[3.5,.93,-1.64].map(y3),k=Math.min((cw-14)/mx(2),hang?(Y[1]-Y[0]-16)/mx(3):(ch-10)/mx(3),1.05);
  for(let j=0;j<r;j++)for(let i=0;i<c;i++){const n=(j*c+i+(c%N?0:j))%N,b=H.s[n].b;out.push(at(n,k,b[0]+b[2]/2,hang?(n<half?t0:t1):b[1]+b[3]/2,cw*(i+.5),hang?Y[j]:top+ch*(j+.5)))}}
 const D=i=>Math.hypot(i%c-(c-1)/2,(Math.floor(i/c)-(r-1)/2)*1.1);return hL.v={key,bg:key+(r===3&&(set==='hs'||key==='8')?'_bg3':'_bg'),rows:r,re:1,use:out.map((_,i)=>i).sort((a,b)=>D(a)-D(b)||a-b),s:out,m:null}}
const hN=()=>hL().s.length,hpages=()=>Math.max(1,Math.ceil(ALB.length/hN()));
/* 把第 n 本所在的那一頁畫出來 */
function hdraw(n){const L=hL(),N=L.s.length,key=L.key,D=v=>`home/${v}.webp?v=${VER}`;hp=Math.max(0,Math.min(hpages()-1,Math.floor(Math.min(n,ALB.length-1)/N)));hk0=key;hl=[];hl.length=ALB.length+1;hl[ALB.length]=$('#bset');
 $('#home').className='h'+key;$('#hbg').src=D(L.bg);const g=$('#slots');g.textContent='';const A=ALB.slice(hp*N,hp*N+N);
 const use=L.use.slice(0,A.length).sort((a,b)=>key==='6'?b-a:a-b);
 A.forEach((a,i)=>{const s=L.s[use[i]],b=el('button','slot f'),k=el('div','bk'),at=(r,c,src)=>{const m=el('img',c);m.src=D(src);m.style.cssText=`left:${r[0]}px;top:${r[1]}px;width:${r[2]}px;height:${r[3]}px`;return m},c=at(s.c0,'',`${key}_${s.n}c`);L.re?g.prepend(c):g.append(c);
  const o=[s.b[0],s.b[1]],mv=q=>q.map(p=>[p[0]-o[0],p[1]-o[1]]),rl=r=>[r[0]-o[0],r[1]-o[1],r[2],r[3]];
  b.style.cssText=`left:${o[0]}px;top:${o[1]}px;width:${s.b[2]}px;height:${s.b[3]}px`;k.append(at(rl(s.g),'gl',`${key}_${s.n}g`),at(rl(s.b),'',`${key}_${s.n}b`));
  const x=cover(a);if(s.p&&x){const p=el('div','hp');m3(p,mv(s.p));face(p,x);k.append(p)}
  const t=el('div');label(t,a.name,mv(s.t),s.f,s.c);k.append(t);b.append(k);b.onclick=()=>{foc=hp*N+i;album(a)};b.setAttribute('aria-label',a.name);g.append(b);hl[hp*N+i]=b});
 $('#hmain').textContent='';hmain.id=null;$('#hpg').hidden=hpages()<2;$('#hpn').textContent=`${hp+1} / ${hpages()} 頁`;$('#hmsg').hidden=!!ALB.length}
/* 版面 5、6：把選到的相簿內容放在翻開的內頁或立著的相簿上 */
function hmain(a){const m=hL().m;if(!m||hmain.id===a.id)return;hmain.id=a.id;clearTimeout(hmain.t);hmain.t=setTimeout(()=>{if(view!=='home'&&view!=='bar')return;const g=$('#hmain');g.textContent='';const q=a.items.filter(x=>x.pv||!x.v),W=q.filter(x=>x.w>=x.h),T=q.filter(x=>x.w<x.h),used=new Set,pick=(l,k,n)=>{const f=l.filter(x=>!used.has(x)),z=f.length?f:q.filter(x=>!used.has(x));if(!z.length)return null;const x=z[Math.floor(z.length*(k+.5)/n)%z.length];used.add(x);return x};
  m.ps.forEach((r,i)=>{const w=Math.hypot(r[1][0]-r[0][0],r[1][1]-r[0][1]),h=Math.hypot(r[3][0]-r[0][0],r[3][1]-r[0][1]),x=m.ps.length===1?cover(a):w>=h?pick(W,i,2):pick(T,i-2,2);if(!x)return;const p=el('div','hp');m3(p,r);face(p,x);g.append(p)});
  const t=el('div');label(t,a.name,m.t,m.f,m.c);g.append(t);if(m.t2){const n=el('div');label(n,cnt(a),m.t2,m.f,m.c,.5);g.append(n)}},hmain.id0?120:0);hmain.id0=1}
function hfoc(n){const a=ALB[Math.min(n,ALB.length-1)];if(!a)return;$('#hinfo b').textContent=a.name;$('#hinfo span').textContent=info(a);hmain(a);hl.forEach((e,i)=>e.classList.toggle('on',i===n))}
function hturn(d){const n=hp+d;if(n<0||n>=hpages())return false;foc=d>0?n*hN():Math.min(ALB.length,n*hN()+hN())-1;focus();return true}
/* 依畫面位置找最近的一個 */
function near(l,i,dx,dy,tol){const c=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},[X,Y]=c(l[i]);let best=-1,m=1e9;l.forEach((e,j)=>{if(j===i)return;const[x,y]=c(e),u=dx?(x-X)*dx:(y-Y)*dy,v=Math.abs(dx?y-Y:x-X);if(u<20||(dx&&v>tol))return;const z=u+v*2;if(z<m){m=z;best=j}});return best}
function hkey(dx,dy){const z=ALB.length;if(!z)return;if(foc===z){if(dy<0||dx<0){foc=Math.min(home.f||0,z-1);focus()}return}const L=hl.slice(0,z),n=near(L,foc,dx,dy,hL().rows===3?110:160);if(n>=0)foc=n;else if(dx){hturn(dx);return}else if(dy>0){home.f=foc;foc=z}else return;focus()}
function home(){screen('home');newer();setTimeout(warm,4000);foc=Math.max(0,Math.min(foc,ALB.length-1));hdraw(foc);if(!ALB.length){$('#hmsg').textContent='還沒有照片。請用手機的「家庭相簿」App 挑照片上傳，這裡會自動出現';$('#hinfo b').textContent=$('#hinfo span').textContent='';return}focus()}
/* 相簿內頁：0~2 是上方按鈕，3 以後是縮圖 */
function album(a,at){CUR=a;setTimeout(warm,1500);grid();screen('album');$('#album h2').textContent=a.name;const g=$('#thumbs');g.textContent='';a.items.forEach((x,i)=>{const b=el('button',x.v?'th f v':'th f');if(x.h>x.w)b.style.backgroundPosition='50% 18%';b.onclick=()=>{foc=i+3;start(a,x)};g.append(b)});g.scrollTop=0;foc=at===undefined?3:at+3;focus()}
function lazy(){const g=$('#thumbs'),r=Math.max(0,(page.n||0)-1)*PG;for(let i=0;i<g.children.length;i++){const e=g.children[i],n=i>=r&&i<r+PG*2+4;if(n&&!e.dataset.t&&!e.style.backgroundImage)thumb(CUR.items[i],e,BIG);else if(!n){e.style.backgroundImage='';delete e.dataset.t}}
 if(tm.size>240){const keep=new Set(CUR.items.slice(r,r+PG*2+4).map(x=>x.id));for(const[k,u]of tm){if(tm.size<=160)break;if(!keep.has(k)&&k[0]!=='b'){URL.revokeObjectURL(u);tm.delete(k)}}}}
const fs=()=>view==='album'?[...document.querySelectorAll('#album .f')]:hl;
function focus(hov){if(view==='home'&&foc<ALB.length&&Math.floor(foc/hN())!==hp)hdraw(foc);const l=fs();l.forEach((e,i)=>e.classList.toggle('on',i===foc));const e=l[foc];if(!e)return;
 if(view==='home')hfoc(foc)
 else if(view==='album'){const x=CUR.items[foc-3];if(!hov)page(x?Math.floor((foc-3)/PG):0);$('#album p').textContent=x?[day(x.d),x.p,`第 ${foc-2} 個，共 ${CUR.items.length} 個`].filter(Boolean).join('　'):info(CUR)}}
/* 游標：只移動醒目框，畫面絕不跟著捲動。要真的移動 8 點以上才算，手抖或畫面自己換頁都不理會 */
let mx=-99,my=-99;document.addEventListener('mousemove',e=>{if(Math.hypot(e.clientX-mx,e.clientY-my)<8)return;mx=e.clientX;my=e.clientY;const t=e.target.closest?e.target:null;if(!t)return;
 if(view==='play'){if(P.vs){const i=VB().indexOf(t.closest('#vc button'));vcShow(i>=0?i:vf<0?2:vf)}return}
 if(view==='ask'){const b=t.closest('#ask button');if(b){foc=b.id==='ayes'?1:0;aFoc()}return}
 if(view==='bar'){const b=t.closest('#bopt button');if(b){const i=bo().indexOf(b);if(!bside||i!==foc){bside=1;foc=i;bfoc(true)}}return}
 const b=t.closest('#home .f,#album .f');if(!b)return;const i=fs().indexOf(b);if(i>=0&&i!==foc){foc=i;focus(true)}});
/* 縮圖一頁 28 張 (7×4)，整頁翻；滾輪、上下一頁按鈕、方向鍵都能翻 */
let COL=7,PG=28,BIG=0;
/* 實際用的排列：開了「自動放大」時，挑放得下整本、又不比所選更密的最大縮圖 */
const gpick=n=>{const c=/^[5-8]x[3-5]$/.test(S.grid)?S.grid:DEF.grid,z=g=>g[0]*g[2];return S.gfit==='off'?c:['3x2','4x3','5x3','6x3','7x4','8x5'].find(g=>z(g)>=n&&z(g)<=z(c))||c};
const grid=()=>{const g=gpick(CUR?CUR.items.length:1e9),R=+g[2],b=+(g[0]<5);COL=+g[0];PG=COL*R;if(b!==BIG){BIG=b;for(const e of $('#thumbs').children){e.style.backgroundImage='';delete e.dataset.t}}const s=$('#thumbs').style;s.gridTemplateColumns=`repeat(${COL},1fr)`;s.gridAutoRows=952/R-4+'px'},pages=()=>Math.max(1,Math.ceil(CUR.items.length/PG));
function page(n){n=Math.max(0,Math.min(pages()-1,n));page.n=n;$('#thumbs').scrollTop=n*952;$('#pn').textContent=`${n+1} / ${pages()} 頁`;$('#pager').hidden=pages()<2;$('#pu').disabled=!n;$('#pd').disabled=n>=pages()-1;lazy()}
function turnPg(d){const n=page.n+d;if(n<0||n>=pages())return;page(n);foc=3+n*PG;focus(true)}
document.addEventListener('wheel',e=>{const n=Date.now(),d=Math.sign(e.deltaY);if(!d||n-(page.t||0)<350)return;page.t=n;if(view==='album')turnPg(d);else if(view==='home')hturn(d)},{passive:true});

/* ---- 設定列 ---- */
const bn=()=>[...document.querySelectorAll('#bcat button')],bo=()=>[...document.querySelectorAll('#bopt button')];
let bc=0,bside=0,cats=[];
function bar(){newer();const b=$('#bar');$('#msg').hidden=true;barFrom=view==='bar'?barFrom:{view,foc};const p=barFrom.view==='play';
 cats=[[p?'繼續播放':'回到上一個畫面',null],...MENU.map(m=>m[0]==='背景音樂'?[m[0],songs()]:m[0]==='首頁排列'?[m[0],hgrids()]:m),...(p?[['結束播放',[[null,'',[['album','回到縮圖清單','這本相簿的所有照片'],['home','回到首頁','挑選其他相簿']]]]]]:[])];
 $('#bcat').textContent='';cats.forEach(([n,g],i)=>{const e=el('button'),t=el('b');t.textContent=n;e.append(t,el('small'));e.onclick=()=>{if(!g)return unbar();bcat(i);bgo(1)};$('#bcat').append(e)});
 b.hidden=false;view='bar';bcat(bar.last&&p?Math.min(bar.last,cats.length-1):p?cats.findIndex(c=>c[0]==='播放樣式'):barFrom.view==='album'?cats.findIndex(c=>c[0]==='縮圖排列'):1)}
const bval=()=>bn().forEach((e,i)=>{const g=cats[i][1],k=g&&g[0][0],o=k&&g.flatMap(z=>z[0]===k?z[2]:[]).find(o=>o[0]===S[k]);e.children[1].textContent=o?o[1]:''});
function bcat(i){bc=i;bside=0;if(barFrom.view==='play')bar.last=i;$('#bar').classList.toggle('see',cats[i][0].startsWith('首頁')&&barFrom.view==='home');const r=$('#bopt');r.textContent='';r.scrollTop=0;bval();const g=cats[i][1];
 if(!g){const h=el('h3');h.textContent=barFrom.view==='play'?'按 OK 繼續看照片':'按 OK 回到剛才的畫面';r.append(h)}
 for(const[k,t,l]of g||[]){if(t){const h=el('h3');h.textContent=t;r.append(h)}const w=el('div',l.length>6||cats[i][0]==='首頁版面'?'og two':'og');for(const[v,n,d]of l){const e=el('button'),x=el('b');x.textContent=n;e.append(el('i'),x);if(d){const q=el('small');q.textContent=d;e.append(q)}e.classList.toggle('sel',k!==null&&S[k]===v);e.dataset.v=v;
   e.onclick=()=>{if(k===null){unbar();stop();if(v==='home')toHome();return}S[k]=v;if(k==='home')cats.find(c=>c[0]==='首頁排列')[1]=hgrids();save(k);(k==='home'?r:w).querySelectorAll('.sel').forEach(z=>z.classList.remove('sel'));e.classList.add('sel');bval()};w.append(e)}r.append(w)}
 bfoc()}
function bgo(n){const l=bo();if(n&&!l.length)return;bside=n;if(n)foc=Math.max(0,l.findIndex(e=>e.classList.contains('sel')));bfoc()}
function bfoc(hov){bn().forEach((e,i)=>{e.classList.toggle('cur',i===bc);e.classList.toggle('on',i===bc&&!bside)});bo().forEach((e,i)=>{e.classList.toggle('on',!!bside&&i===foc);if(bside&&i===foc&&cats[bc][0]==='背景音樂'&&(e.dataset.v in SONGS||e.dataset.v[1]===':')){clearTimeout(bfoc.t);bfoc.t=setTimeout(()=>mus.dec(e.dataset.v).catch(()=>{}),60)}if(!hov&&bside&&i===foc)e.scrollIntoView({block:'nearest'})})}
function bkey(dx,dy){if(!bside){if(dy){const n=bc+dy;if(n>=0&&n<cats.length)bcat(n)}else if(dx>0)bgo(1);return}
 const l=bo(),a=l[foc].getBoundingClientRect(),c=r=>[r.left+r.width/2,r.top+r.height/2],[X,Y]=c(a);let best=-1,m=1e9;l.forEach((e,i)=>{if(i===foc)return;const[x,y]=c(e.getBoundingClientRect()),u=dx?(x-X)*dx:(y-Y)*dy,v=Math.abs(dx?y-Y:x-X);if(u<8||(dx&&v>20))return;const z=u+v*3;if(z<m){m=z;best=i}});
 if(best>=0){foc=best;bfoc()}else if(dx<0)bgo(0)}
function unbar(){$('#bar').hidden=true;view=barFrom.view;foc=barFrom.foc;if(!P.on)mus.stop();if(view!=='play')focus()}
const pace=()=>{const o=[2,3,5,10];if(!o.includes(S.sec))S.sec=o.reduce((a,b)=>Math.abs(b-S.sec)<Math.abs(a-S.sec)?b:a);document.documentElement.style.setProperty('--k',Math.min(1.4,S.sec*.25)+'s')};
function save(k){if(k==='sec')pace();if(['home','hs','ht'].includes(k)&&barFrom&&barFrom.view==='home'){hdraw(barFrom.foc);hfoc(barFrom.foc)}if(k==='grid'||k==='gfit'){grid();if(barFrom&&barFrom.view==='album'){const i=Math.max(0,barFrom.foc-3);page(Math.floor(i/PG))}}localStorage.ktvSet=JSON.stringify(S);clearTimeout(save.t);save.t=setTimeout(()=>call({type:'tv_set',settings:S}).catch(()=>{}),4000);if(k==='music'){mus.k=null;mus.play()}if(k==='vol'){mus.vol();mus.play()}if(k==='order'&&P.on)order();if(k==='cap'&&P.on)caption(P.cur)}

/* ---- 背景音樂 ---- */
const mus={a:new Audio,k:null,pos:0,n:0,id:0,c:null,raw:{},buf:new Map,src:null,g:null,lag:.25,L:[],M:[],url:new Map,job:new Map,
 mix(l){return l.map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])},
 mine(l){const s=JSON.stringify(l);if(this.sig===s)return;this.sig=s;MY=l;const m=l.map(x=>x.k);this.M=this.mix(m);this.L=this.mix([...Object.keys(SONGS),...m]);
  (async()=>{try{const c=await caches.open('ktvm');for(const r of await c.keys()){const k=decodeURIComponent(r.url.split('/ms/')[1]);if(!m.includes(k)){await c.delete(r);this.url.delete(k);this.raw[k]=null;this.buf.delete(k)}}}catch{}let n=0;for(const x of l){if((n+=x.size)>6e8)break;while(P.vid)await sleep(3000);await this.get(x.k).catch(()=>{})}})()},
 /* 自己的歌：從硬碟下載一次後留在電視；mp3 另外取開頭一小段，選到就能馬上出聲 */
 get(k){let p=this.job.get(k);if(p)return p;p=(async()=>{const u=location.origin+'/ms/'+encodeURIComponent(k);let c=null,b;try{c=await caches.open('ktvm');const r=await c.match(u);if(r)b=await r.blob()}catch{c=null}if(!b){b=await(await gd(`/${k.slice(2)}?alt=media`)).blob();if(c)c.put(u,new Response(b)).catch(()=>{})}
  const h=new Uint8Array(await b.slice(0,10).arrayBuffer());let o=0;if(h[0]===73&&h[1]===68&&h[2]===51)o=10+(h[6]<<21|h[7]<<14|h[8]<<7|h[9]);const f=new Uint8Array(await b.slice(o,o+2).arrayBuffer());if(f[0]===255&&(f[1]&0xE0)===0xE0)this.raw[k]=await b.slice(o,o+460000).arrayBuffer();
  this.url.set(k,URL.createObjectURL(b))})();p.catch(()=>this.job.delete(k));this.job.set(k,p);return p},
 warm(){(async()=>{for(const k of Object.keys(SONGS))if(!this.raw[k])try{this.raw[k]=await(await fetch(`music/p/${k}.mp3`)).arrayBuffer()}catch{}})()},
 dec(k){if(!this.c)try{this.c=new(window.AudioContext||window.webkitAudioContext)}catch{return Promise.reject()}if(this.c.state!=='running')this.c.resume().catch(()=>{});let p=this.buf.get(k);if(!p){p=(async()=>{if(k[1]===':'){await this.get(k);if(!this.raw[k])throw 0}else if(!this.raw[k])this.raw[k]=await(await fetch(`music/p/${k}.mp3`)).arrayBuffer();return new Promise((r,j)=>this.c.decodeAudioData(this.raw[k].slice(0),r,j))})();p.catch(()=>this.buf.delete(k));this.buf.set(k,p);if(this.buf.size>6)this.buf.delete(this.buf.keys().next().value)}return p},
 cutp(){if(this.src){try{this.src.stop()}catch{}this.src=null}},
 at(){return this.c.currentTime-this.t0},
 vol(){const v=S.vol/100;if(this.src)this.g.gain.value=v;else this.a.volume=v},
 play(){if((!P.on&&view!=='bar')||(P.pause&&view!=='bar')||P.vid)return;if(S.music==='off'){this.stop();return}if(!this.L.length)this.L=this.mix(Object.keys(SONGS));const l=S.music==='mine'&&this.M.length?this.M:this.L,k=SONGS[S.music]||MY.some(m=>m.k===S.music)?S.music:l[this.n%l.length],a=this.a;
  if(this.k===k&&a.getAttribute('src')){if(a.paused){if(!this.src)a.volume=S.vol/100;a.play().catch(()=>{})}return}
  if(k[1]===':'&&!this.url.has(k)){if(this.pend===k)return;this.stop();this.pend=k;const w=setTimeout(()=>{if(this.pend===k)say('這首歌第一次播放，正在下載',4000)},900);this.get(k).then(()=>{if(this.pend===k){this.pend=null;this.play()}},()=>{if(this.pend===k){this.pend=null;this.bad()}}).finally(()=>clearTimeout(w));return}
  this.pend=null;if(this.k!==k){this.k=k;this.pos=0}const id=++this.id,p=this.pos;this.cutp();a.pause();a.src=this.url.get(k)||`music/${k}.mp3`;if(p)a.currentTime=p;a.volume=p?S.vol/100:0;a.play().catch(()=>{});if(!p)this.head(k,id)},
 async head(k,id){const a=this.a,live=()=>id===this.id;let b=null;try{b=await this.dec(k)}catch{}if(!live())return;if(!b||this.c.state!=='running'||a.currentTime>.4){a.volume=S.vol/100;return}
  const s=this.src=this.c.createBufferSource(),g=this.g=this.c.createGain();s.buffer=b;g.gain.value=S.vol/100;s.connect(g);g.connect(this.c.destination);s.start(0,Math.max(0,a.currentTime));this.t0=this.c.currentTime-a.currentTime;
  const run=async()=>{const c=a.currentTime;for(let i=0;i<300&&live();i++){await sleep(40);if(!a.paused&&!a.seeking&&a.currentTime>c+.02)return}};await run();
  for(let i=0;i<3&&live()&&this.at()<b.duration-3;i++){const d=this.at()-a.currentTime;if(Math.abs(d)<.04)break;a.currentTime=this.at()+this.lag;await run();this.lag=Math.max(0,Math.min(2,this.lag+this.at()-a.currentTime))}
  if(!live())return;const v=S.vol/100;for(let i=1;i<=8;i++){a.volume=v*i/8;g.gain.value=v*(1-i/8);await sleep(35);if(!live())return}this.cutp();a.volume=S.vol/100},
 hold(){this.id++;this.cutp();this.a.volume=S.vol/100;this.a.pause()},
 bad(){say(S.music==='mix'||S.music==='mine'?'這首歌播不出來，換下一首':'這首歌播不出來，請換一首',4000);if(this.fails=(this.fails||0)+1,this.fails>5)return;this.n++;this.stop();this.k=null;if(S.music!=='mix'&&S.music!=='mine')return;setTimeout(()=>this.play(),300)},
 stop(){this.id++;this.pend=null;this.cutp();if(this.a.getAttribute('src')){this.pos=this.a.currentTime;this.a.pause();this.a.removeAttribute('src');this.a.load()}}}; // 電視一次只能播一個媒體，播影片前要完全放開
mus.a.onplaying=()=>{mus.fails=0};mus.a.onerror=()=>{if(mus.a.getAttribute('src'))mus.bad()};
mus.a.onended=()=>{mus.n++;mus.k=null;mus.a.removeAttribute('src');mus.play()};

/* ---- 播放 ---- */
const P={on:false,l:[],i:0,pause:false,vid:null,g:0,cur:[]};
const wake=()=>P.wake&&P.wake();
function order(){const c=P.l[P.i];P.l=P.src.filter(x=>S.video==='on'||!x.v);if(S.order==='random')for(let i=P.l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[P.l[i],P.l[j]]=[P.l[j],P.l[i]]}P.i=Math.max(0,P.l.indexOf(c))}
function start(a,x){if(P.on){P.g++;P.on=false;if(P.vid)P.vid()}P.src=a.items;P.i=0;P.l=x?[x]:[];order();if(!P.l.length)return say('這本相簿只有影片，請到播放設定把影片改成「一起播放」');setTimeout(()=>{if(P.on&&!P.cur.some(x=>x&&x.big))say('按「返回」回到縮圖清單，按「往下鍵」開啟選單',5000)},600);P.on=true;P.pause=false;P.jump=0;P.cur=x?[x]:[];pace();$('#stage').textContent='';screen('play');mus.play();run(++P.g)}
function stop(){P.on=false;P.g++;vkeep([]);wake();if(P.vid)P.vid();mus.stop();$('#vid').classList.remove('on');album(CUR,Math.max(0,CUR.items.indexOf(P.cur[0])))}
const hold=async(ms,g)=>{let t=0;while(g===P.g&&P.on&&!P.jump&&(t<ms||P.pause||view==='bar')){const a=performance.now();await new Promise(r=>{P.wake=r;setTimeout(r,200)});if(!P.pause&&view!=='bar')t+=performance.now()-a}};
function take(){const x=P.l[P.i];if(!x||x.v)return[x];const n=S.style==='collage'?4:(x.h>x.w?2:1),o=[x];for(let k=1;o.length<n&&P.i+k<P.l.length;k++){const y=P.l[P.i+k];if(y.v||(S.style!=='collage'&&!(y.h>y.w)))break;o.push(y)}return o}
async function run(g){let bad=0;const his=[];
 while(g===P.g&&P.on){const s=take(),i0=P.i;P.jump=0;
  for(const x of P.l.slice(P.i+s.length,P.i+s.length+4))pic(x).catch(()=>{});
  const nv=P.l.slice(P.i+1,P.i+13).find(x=>x.v&&!x.big),cv=s[0].v&&!s[0].big?s[0]:null;vkeep([cv,nv]);if(!cv&&nv)vget(nv);
  try{if(s[0].big)await nobig(s[0],g);else if(cv){vget(cv);(async()=>{while(g===P.g&&P.cur[0]===cv&&VF.has(cv.id)&&VF.get(cv.id).have<VF.get(cv.id).need)await sleep(500);if(nv&&g===P.g)vget(nv)})();await video(cv,g)}else{const e=await slide(s);if(g!==P.g)return;show(e,s);await hold(S.sec*1000*(s.length>2?1.5:1),g)}bad=0}
  catch(e){console.warn(e);if(++bad>=5){say('照片下載不了，請確認電視的網路。15 秒後再試',14000);await hold(15000,g);bad=0}}
  if(g!==P.g)return;trim();
  if(P.jump<0)P.i=his.length?his.pop():Math.max(0,i0-1);else{his.push(i0);if(his.length>200)his.shift();P.i=i0+s.length;if(P.i>=P.l.length){P.i=0;if(S.order==='random')order()}}}}
let flip=0;
/* 拼貼：試過所有左右、上下的切法，挑最能填滿畫面的一種；每張都保持原比例，不裁切 */
function tile(r){const G=14,W=1920-G,H=1080-G,all=(i,j)=>{if(i===j)return[{a:r[i],k:i}];const o=[];for(let m=i;m<j;m++)for(const A of all(i,m))for(const B of all(m+1,j))o.push({a:A.a+B.a,d:'h',A,B},{a:1/(1/A.a+1/B.a),d:'v',A,B});return o};
 const out=t=>{const c=[],w=Math.min(W,H*t.a),h=w/t.a,put=(n,x,y,w,h)=>{if(n.d==='h'){const q=w*n.A.a/n.a;put(n.A,x,y,q,h);put(n.B,x+q,y,w-q,h)}else if(n.d){const q=h*n.a/n.A.a;put(n.A,x,y,w,q);put(n.B,x,y+q,w,h-q)}else{let p=w-G,q=p/n.a;if(q>h-G){q=h-G;p=q*n.a}c.push([n.k,x+(w-p)/2,y+(h-q)/2,p,q])}};put(t,(1920-w)/2,(1080-h)/2,w,h);return c};
 let best=null,sc=-1;for(const t of all(0,r.length-1)){const c=out(t),z=c.map(q=>q[3]*q[4]),v=z.reduce((x,y)=>x+y)/2073600+.6*Math.min(...z)*z.length/2073600;if(v>sc){sc=v;best=c}}return best}
async function slide(s){const e=el('div','sl'),im=await Promise.all(s.map(x=>img(x)));flip^=1;const t=S.sec+3;
 if(S.style==='collage'&&im.length>1){e.classList.add('col');for(const[k,x,y,w,h]of tile(im.map(i=>i.naturalWidth/i.naturalHeight))){const i=im[k];i.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px;transition-delay:${k*Math.min(.3,S.sec*.06)}s`;e.append(i)}}
 else if(S.style==='frame'){e.classList.add('mat');const n=im.length,W=(1920-160-(n-1)*70)/n,H=900;im.forEach((i,k)=>{const r=i.naturalWidth/i.naturalHeight,h=Math.min(H,(W-52)/r+52),w=(h-52)*r+52,p=el('div','pic');p.style.cssText=`width:${w}px;height:${h}px;left:${80+k*(W+70)+(W-w)/2}px;top:${(1080-h)/2-14}px;transform:rotate(${n>1?(k?1.2:-1.2):0}deg)`;p.append(i);e.append(p)})}
 else{const r=im[0].naturalWidth/im[0].naturalHeight;if(S.style==='film'&&im.length===1&&r>1.6&&r<1.95){im[0].className='fill';im[0].style.animation=`z${flip+1} ${t}s linear both`;e.append(im[0])}else{const b=im[0].cloneNode();b.className='blur';e.append(b);im.forEach((i,k)=>{i.className='fit';if(im.length>1)i.style.cssText=`left:${k*960}px;width:960px;padding:0 10px`;else if(S.style==='film')i.style.animation=`z3 ${t}s linear both`;e.append(i)})}}
 return e}
function show(e,s){const st=$('#stage');st.append(e);e.offsetWidth;e.classList.add('in');const old=[...st.children].slice(0,-1);setTimeout(()=>old.forEach(o=>o.remove()),1700);document.body.classList.toggle('lite',S.style==='frame');caption(s)}
function caption(s){P.cur=s;const c=$('#cap');c.hidden=S.cap==='off'||!s.length||!s[0].d;if(c.hidden)return;const pl=[...new Set(s.map(x=>x.p).filter(Boolean))].join('、'),d=[...new Set(s.map(x=>day(x.d)))];c.children[0].textContent=pl||d[0];c.children[1].textContent=pl?(d.length>1?`${d[0]} 到 ${d[d.length-1]}`:d[0]):''}
const flash=t=>{const s=$('#state');s.textContent=t;s.classList.add('on');clearTimeout(flash.t);flash.t=setTimeout(()=>s.classList.remove('on'),1200)};

/* ---- 影片預先下載：4 段同時抓，抓過的留在電視裡，下次不必重抓 ---- */
const CH=4194304,VF=new Map,VC={c:null,l:JSON.parse(localStorage.ktvV||'[]'),max:0,async open(){if(this.c!==null)return this.c;try{const q=(await navigator.storage.estimate()).quota||0;this.max=Math.min(1.2e9,q*.4);this.c=await caches.open('ktvv')}catch{this.c=false}return this.c},
 async get(k){const c=await this.open();if(!c)return null;const r=await c.match(k).catch(()=>null);return r?r.blob():null},
 async put(id,k,b){const c=await this.open();if(!c)return;try{let e=this.l.find(v=>v.id===id);if(!e)this.l.push(e={id,n:0,k:[]});const sum=()=>this.l.reduce((a,v)=>a+v.n,0);while(sum()+b.size>this.max){const o=this.l.find(v=>v.id!==id);if(!o)return;this.l.splice(this.l.indexOf(o),1);for(const q of o.k)await c.delete(q)}await c.put(k,new Response(b));e.n+=b.size;e.k.push(k)}catch{this.c=false}finally{localStorage.ktvV=JSON.stringify(this.l)}}};
class VFetch{constructor(x){this.x=x;this.N=Math.ceil(x.size/CH);this.b=new Map;this.got=new Set;this.run=new Set;this.fail=0;this.off=false;this.dur=0;this.at=0;this.net=0;this.busy=0;this.t=0;this.go()}
 get need(){const m=S.vmax;return this.dur&&m&&!this.all&&m<this.dur?Math.min(this.x.size,Math.ceil(this.x.size*(m+3)/this.dur)):this.x.size}
 list(){const l=[0,this.N-1],e=Math.ceil(this.need/CH);if(this.N>1&&!this.dur&&!this.nodur)return l;for(let i=1;i<e;i++)if(!this.got.has(i)||i>=this.at)l.push(i);for(let i=Math.max(0,this.at);i<e;i++)if(i<this.at+3)l.unshift(i);return l}
 go(){if(this.off)return;let mem=0;for(const v of this.b.values())mem+=v.size;this.full=mem>3e8;for(const i of this.list()){if(this.run.size>=4||this.full&&i>this.at+2)break;if(!this.b.has(i)&&!this.run.has(i))this.load(i)}}
 async load(i){this.run.add(i);const k=`${location.origin}/v/${this.x.id}/${i}`,a=i*CH,z=Math.min(this.x.size,a+CH);try{let b=await VC.get(k);if(!b||b.size!==z-a){if(!this.busy++)this.t=performance.now();try{b=await(await gd(`/${this.x.id}?alt=media`,{Range:`bytes=${a}-${z-1}`})).blob();this.net+=b.size}finally{const n=performance.now();this.used=(this.used||0)+n-this.t;this.t=n;this.busy--}VC.put(this.x.id,k,b)}
   this.b.set(i,b);this.got.add(i);this.fail=0;if(!this.dur&&(i===0||i===this.N-1))await this.mvhd(b)}catch(e){if(++this.fail>24){this.err=e;this.off=true}else await sleep(Math.min(5000,500*this.fail))}
  this.run.delete(i);this.go()}
 async mvhd(b){const u=new Uint8Array(await b.arrayBuffer());for(let p=0;p+32<u.length;p++)if(u[p]===109&&u[p+1]===118&&u[p+2]===104&&u[p+3]===100){const d=new DataView(u.buffer,p+4),v=d.getUint8(0),ts=d.getUint32(v?20:12),n=v?d.getUint32(24)*4294967296+d.getUint32(28):d.getUint32(16);if(ts&&n){this.dur=n/ts;return}}if(this.b.has(0)&&this.b.has(this.N-1))this.nodur=true}
 async read(p){const i=Math.floor(p/CH);if(this.full&&i===this.at+1)for(const k of this.b.keys())if(k&&k<i-1&&k!==this.N-1)this.b.delete(k);this.at=i;this.go();while(!this.b.has(i)){if(this.err)throw this.err;if(this.off)throw Error('stop');await sleep(40)}
  try{return await this.b.get(i).slice(p-i*CH).arrayBuffer()}catch(e){ // 電視可能會把暫存在磁碟的片段收回，這一段重新下載
   if((this.lost=(this.lost||0)+1)>12)throw e;const c=await VC.open();if(c)await c.delete(`${location.origin}/v/${this.x.id}/${i}`).catch(()=>{});this.b.delete(i);this.got.delete(i);this.go();return this.read(p)}}
 get rate(){return this.used?this.net/this.used*1000:0} // 位元組／秒
 get have(){let i=0;while(this.got.has(i))i++;return Math.min(this.need,i*CH)}
 /* 剩下的部分能在播完前下載好，才開始播 */
 get ok(){const n=this.need,h=this.have;if(h>=n||this.err||this.full)return true;if(!this.dur)return !!this.nodur;const bps=this.x.size/this.dur;return this.rate>0&&h>=bps*4&&(n-h)/this.rate*1.3<h/bps+(n-h)/bps-2}}
function vget(x){let f=VF.get(x.id);if(f&&!f.off)return f;f=new VFetch(x);VF.set(x.id,f);return f}
function vkeep(l){for(const[k,f]of VF)if(!l.some(x=>x&&x.id===k)){f.off=true;VF.delete(k)}}

/* ---- 影片：邊下載邊播原始檔 (mp4box 即時重新封裝，畫質不變) ---- */
const REP={n:0,async send(x,o){ // 播不出來時，把技術紀錄 (不含畫面) 存到自己的硬碟，方便查原因
 if(this.n++>=6)return;try{const T=c=>{try{return[c,MediaSource.isTypeSupported(`video/mp4; codecs="${c}"`),vid.canPlayType(`video/mp4; codecs="${c}"`)]}catch(e){return[c,String(e)]}};
 const t=JSON.stringify({v:VER,at:new Date().toString(),ua:navigator.userAgent,size:x.size,wh:[x.w,x.h],types:['hvc1.1.6.L153.B0','hev1.1.6.L153.B0','hvc1.2.4.L153.B0','hev1.2.4.L153.B0','avc1.640033','avc1.640028'].map(T),tries:o},null,1);
 const B='ktv'+Date.now(),m={name:'電視診斷_'+new Date().toISOString().slice(0,19).replace(/:/g,'')+'.txt',mimeType:'text/plain',parents:[root],appProperties:{ktv:'log'}};
 if(!tok)await token();await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'multipart/related; boundary='+B},body:`--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(m)}\r\n--${B}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${t}\r\n--${B}--`})}catch(e){console.warn('log',e)}}};
async function still(x,g){if(x.pv)try{const i=await img(x,'fit'),e=el('div','sl');if(i.naturalHeight>i.naturalWidth){const b=i.cloneNode();b.className='blur';e.append(b)}e.append(i);if(g!==P.g)return;show(e,[x])}catch{}}
/* 8K 影片：4K 電視的硬體解不開，要播手機 App 1.6 另做的 4K 版。還沒做好時先放靜態畫面 */
const T8='這段是 8K 影片，電視最高只能播 4K。請在手機打開「家庭相簿」App，會自動做一份 4K 給電視播';
async function nobig(x,g){await still(x,g);if(g!==P.g)return;say(T8,7000);await hold(6000,g)}
async function video(x,g){await still(x,g);if(g!==P.g)return;
 mus.stop();const logs=[];let last=null;
 for(const mode of['av','v']){const l={mode,ev:[]};logs.push(l);try{await play1(x,g,mode,l);if(logs.length>1||l.stall||l.drop>.03||!REP.ok){REP.ok=1;REP.send(x,logs)}last=null;break}catch(e){last=e;l.error=String(e&&e.message||e);console.warn('video',mode,l.error);if(e.turn||g!==P.g||P.jump||e.started)break}}
 P.vid=null;if(g!==P.g)return;
 if(last&&last.turn){say(last.turn===2?T8:'這段直拍影片還沒轉正。請在手機打開一次「家庭相簿」App，會自動處理',7000);await hold(6000,g)}
 else if(last){REP.send(x,logs);say('這段影片無法播放：'+last.message,6000);await hold(4000,g)}
 mus.play()}
async function play1(x,g,mode,L){
 const v=$('#vid'),MS=new MediaSource,url=URL.createObjectURL(MS),mp=MP4Box.createFile(),t0=performance.now();const F=vget(x);let dead=false,err=null,done=false,ended=false,started=false,tip=0,go0=0,rebuf=false;L.stall=0;const sbs=[];
 mp.allowInvalidBoxTypes=true; // 手機影片的 GPS 標籤 (©xyz) 不是標準代號，預設會讓整個檔案被判定無效
 const ev=(...a)=>{if(L.ev.length<60)L.ev.push([Math.round(performance.now()-t0),...a])},bad=e=>{if(!err){err=e instanceof Error?e:Error(String(e));ev('ERR',err.name,err.message)}};
 P.vid=()=>{dead=true};
 const pump=q=>{if(dead||err||q.sb.updating||MS.readyState!=='open')return;const t=v.currentTime;try{if(q.sb.buffered.length&&q.sb.buffered.start(0)<t-10){q.sb.remove(0,t-4);return}if(q.q.length){q.sb.appendBuffer(q.q[0]);const n=q.q.shift().byteLength;if(q.n++<3)ev('append',q.k,n)}else if(done&&!ended&&sbs.every(s=>!s.q.length&&!s.sb.updating)){ended=true;MS.endOfStream()}}catch(e){if(e.name!=='QuotaExceededError')bad(e);else if(!q.full){q.full=1;ev('quota',q.k)}}};
 const ahead=()=>{const b=v.buffered;return b.length?b.end(b.length-1)-v.currentTime:0};
 let pe='';mp.onError=(m,e)=>{pe=e||m;ev('parse',m,e)};
 mp.onSegment=(i,q,b,n)=>{q.q.push(b);pump(q);mp.releaseUsedSamples(i,n)};
 let ready=false;mp.onReady=f=>{try{L.tracks=f.tracks.map(t=>[t.type,t.codec,t.nb_samples,t.video&&[t.video.width,t.video.height],Math.round(t.bitrate)]);const V=f.videoTracks[0];if(!V)throw Error('找不到影像軌');
  // 直拍影片：電視的影片硬體不理會旋轉記號，網頁也轉不動它，要由手機 App 1.2 另做一份轉正的
  const rot=((Math.round(Math.atan2(V.matrix[1],V.matrix[0])/Math.PI*2)%4)+4)%4*90;L.rot=rot;if(Math.max(V.video.width,V.video.height)>4096){const e=Error(T8);e.turn=2;throw e}if(rot){const e=Error('還沒轉正');e.turn=1;throw e}
  
  for(const t of[V,mode==='av'?f.audioTracks[0]:null]){if(!t)continue;const k=t===V?'video':'audio',c=t.codec,L2=[c,c.replace(/^hvc1/,'hev1'),c.replace(/^(hvc1\.\d+\.\w+)\..*/,'$1.L153.B0')],ty=L2.map(n=>`${k}/mp4; codecs="${n}"`),m=ty.find(n=>MediaSource.isTypeSupported(n));ev('type',m||'none '+c);if(!m&&t!==V)continue;
   let sb;try{sb=MS.addSourceBuffer(m||ty[0])}catch(e){if(t!==V)continue;throw Error('電視不支援 '+c)}const q={sb,k,q:[],n:0};sb.onupdateend=()=>pump(q);sb.onerror=()=>ev('sberror',k);sbs.push(q);mp.setSegmentOptions(t.id,q,{nbSamples:30})}
  for(const n of mp.initializeSegmentation('per-track')){n.user.q.push(n.buffer);pump(n.user)}ready=true;mp.start()}catch(e){bad(e)}};
 const EV=['loadedmetadata','canplay','playing','waiting','stalled'],onev=e=>ev(e.type,v.readyState,+v.currentTime.toFixed(2),+ahead().toFixed(1));EV.forEach(n=>v.addEventListener(n,onev));
 try{v.onerror=()=>bad(Error('播放器錯誤 '+(v.error?v.error.code+' '+(v.error.message||''):'')));v.src=url;await new Promise((r,j)=>{MS.onsourceopen=r;setTimeout(()=>j(Error('影片開啟逾時')),9000)});ev('open');
  let pos=0,paused=false,asked=0,sg=0,seeking=0;let max=S.vmax||1e9;v.volume=1;
  (async()=>{while(!dead&&!err){if(pos>=x.size){if(!done){if(!ready)throw Error('影片格式無法讀取 '+pe);mp.flush();done=true;sbs.forEach(pump)}await sleep(150);continue}
   if(seeking||ready&&(ahead()>15||sbs.some(s=>s.q.length>12))){await sleep(seeking?40:250);continue}const k=sg,b=await F.read(pos),e=pos+b.byteLength-1;if(dead)return;if(k!==sg||seeking)continue;b.fileStart=pos;const was=ready,n=mp.appendBuffer(b);if(L.ev.length<30)ev('got',pos,b.byteLength);if(ready&&!was)pos=mp.seek(0,true).offset;else pos=!ready&&n>e?n:e+1}
   })().catch(bad);
  /* 快轉／倒轉：已下載在緩衝裡就直接跳，否則清掉緩衝，從最近的關鍵畫面重新餵 */
  P.vs={v,get dur(){return F.dur||v.duration||0},async seek(to){if(!started)return;to=Math.max(0,Math.min(this.dur-.5,to));max=1e9;F.all=true;F.go();const m=++sg,B=v.buffered;for(let i=0;i<B.length;i++)if(to>=B.start(i)&&to<B.end(i)-.4){v.currentTime=to;return}
   seeking=1;mp.stop();for(const q of sbs)q.q=[];for(const q of sbs){while(q.sb.updating&&!dead)await sleep(15);if(dead||m!==sg)return;if(MS.readyState==='open')q.sb.abort();q.sb.remove(0,Infinity);while(q.sb.updating&&!dead)await sleep(15);q.q=[];q.full=0}
   if(dead||m!==sg)return;const s=mp.seek(to,true);pos=s.offset;done=ended=false;try{if(!isFinite(MS.duration)||MS.duration<this.dur)MS.duration=this.dur}catch{} /* 沒有總長度時，瀏覽器會拒絕跳到還沒下載的地方 */v.currentTime=to;mp.start();seeking=0;ev('seek',+to.toFixed(1),pos)}};
  while(g===P.g&&P.on&&!P.jump&&!err){sbs.forEach(pump);vcDraw();const wait=P.pause||view==='bar',now=performance.now();
   if(!started){ // 有些電視要先呼叫播放，才會開始解碼
    if(v.readyState>=1)v.classList.add('on');
    const okk=F.ok;if(!okk){go0=0;if(now-t0>1500){tip=1;$('#state').classList.add('on');$('#state').textContent=`影片下載中 ${Math.floor(F.have/F.need*100)}%`}}else{if(!go0){go0=now;ev('go',Math.round(F.rate/1e5)/10,+(F.have/F.need).toFixed(2))}if(tip){tip=0;$('#state').classList.remove('on')}}
    if(okk&&!wait&&sbs.length&&sbs.every(q=>q.n>1)&&(ahead()>=4||done||sbs.some(q=>q.full)||now-go0>9000)&&now-asked>2500){asked=now;v.play().catch(e=>ev('play',e.name))}
    if(v.currentTime>.05){started=true;ev('started');setTimeout(()=>{try{const c=el('canvas');c.width=c.height=8;const z=c.getContext('2d');z.drawImage(v,0,0,8,8);L.canvas=[...z.getImageData(0,0,8,8).data].reduce((a,b)=>a+b,0)}catch(e){L.canvas=String(e)}},1200)}else if(go0&&now-go0>40000)throw Error('等不到畫面 (狀態 '+v.readyState+')')}
   else{if(!rebuf&&!wait&&!done&&!seeking&&!v.seeking&&ahead()<.25){rebuf=true;L.stall++;ev('stall',+v.currentTime.toFixed(1),Math.round(F.rate/1e5)/10)}else if(rebuf&&(done||ahead()>=4&&F.ok))rebuf=false;const wt=wait||rebuf;if(wt!==paused){paused=wt;wt?v.pause():v.play().catch(()=>{})}if(v.ended&&!seeking||v.currentTime>=max)break;const l=max-v.currentTime;if(l<1.5)v.volume=Math.max(0,l/1.5)}
   await sleep(120)}
  if(err)throw err}
 catch(e){e.started=started&&v.currentTime>2;L.state=[v.readyState,v.networkState,MS.readyState,+v.currentTime.toFixed(2),ahead(),v.videoWidth,v.videoHeight];throw e}
 finally{const q=v.getVideoPlaybackQuality&&v.getVideoPlaybackQuality();if(q){L.frames=[q.totalVideoFrames,q.droppedVideoFrames];L.drop=q.totalVideoFrames?q.droppedVideoFrames/q.totalVideoFrames:0}L.net={rateMBs:+(F.rate/1e6).toFixed(2),videoMBs:F.dur?+(x.size/F.dur/1e6).toFixed(2):0,dur:F.dur,need:F.need,have:F.have};if(tip)$('#state').classList.remove('on');dead=true;P.vs=null;vcShow(false);mp.stop();v.pause();v.onerror=null;EV.forEach(n=>v.removeEventListener(n,onev));v.classList.remove('on');v.style.cssText='';v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}}

/* ---- 影片控制列 ---- */
let vf=-1,vt=0,goal=null;const VB=()=>[...document.querySelectorAll('#vc button')],mm=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
function vcShow(i){clearTimeout(vt);if(i===false){vf=-1;$('#vc').hidden=true;return}vf=i;$('#vc').hidden=false;VB().forEach((e,k)=>e.classList.toggle('on',k===i));vcDraw();vt=setTimeout(()=>vcShow(false),6000)}
function vcDraw(){if(vf<0||!P.vs)return;const d=P.vs.dur,c=goal===null?P.vs.v.currentTime:goal;$('#vbar i').style.width=(d?c/d*100:0)+'%';$('#vtime').textContent=`${mm(c)} / ${mm(d)}`;VB()[2].textContent=P.pause?'▶ 繼續':'❚❚ 暫停'}
function vcDo(i){if(!P.vs)return;if(i===0||i===4){P.jump=i?1:-1;P.pause=false;vcShow(false);wake();return}
 if(i===2){P.pause=!P.pause;vcShow(2);return}
 const c=goal===null?P.vs.v.currentTime:goal;goal=Math.max(0,Math.min(P.vs.dur-.5,c+(i===3?10:-10)));clearTimeout(vcDo.t);vcDo.t=setTimeout(async()=>{const g=goal,s=P.vs;if(s)await s.seek(g).catch(()=>{});if(goal===g)goal=null},350);vcShow(i)} // 連按會累加，停手才真的跳
VB().forEach((e,i)=>{e.onclick=q=>{q.stopPropagation();vcDo(i)}});

/* ---- 遙控器 ---- */
function back(){if(view==='bar')unbar();else if(view==='play')vf>=0?vcShow(false):stop();else if(view==='album')toHome();else if(view==='ask')stay();else ask()}
/* 首頁再按返回：先問清楚才離開 */
let leave=false,askFrom=null;
function ask(){askFrom={view,foc};$('#ask').hidden=false;view='ask';foc=0;aFoc()}
function stay(){$('#ask').hidden=true;view=askFrom.view;foc=askFrom.foc}
const aFoc=()=>document.querySelectorAll('#ask button').forEach((e,i)=>e.classList.toggle('on',i===foc));
$('#ano').onclick=()=>stay();$('#ayes').onclick=()=>{leave=true;window.close();history.go(-1-hk());setTimeout(()=>location.replace('about:blank'),1200)};
addEventListener('beforeunload',e=>{if(!leave){e.preventDefault();e.returnValue=''}});
const toHome=()=>{foc=Math.max(0,ALB.findIndex(a=>a.id===CUR.id));home()};
/* 電視瀏覽器的返回鍵會直接回上一頁，這裡攔下來改成程式內的返回；同一次按鍵只處理一次 */
let kt=0;const once=()=>{const n=Date.now();if(n-kt<350)return;kt=n;back()},hk=()=>(history.state&&history.state.k)||0;
/* 瀏覽器會略過「使用者沒按過鍵」時加的紀錄，連按兩次返回就會跳離網頁。所以每次按鍵時先墊好 12 層，按返回只用掉一層，不在返回當下補 */
const DEEP=12,arm=()=>{for(let i=hk()+1;i<=DEEP;i++)history.pushState({k:i},'')};
addEventListener('popstate',()=>{if(!hk())arm();once()});arm();addEventListener('click',arm,true);addEventListener('keydown',e=>{if(![461,27,8,1001].includes(e.keyCode))arm()},true);
document.addEventListener('keydown',e=>{const k=e.keyCode,dx=k===37?-1:k===39?1:0,dy=k===38?-1:k===40?1:0;
 if(k===461||k===27||k===8||k===1001){e.preventDefault();return once()}if(!dx&&!dy&&![13,32,415,19,413].includes(k))return;e.preventDefault();
 if(view==='play'&&P.vs&&(dx||(vf>=0&&(k===13||k===32)))){if(dx)vcShow(vf<0?(dx>0?3:1):Math.max(0,Math.min(4,vf+dx)));else if(!e.repeat||vf===1||vf===3)vcDo(vf);return}
 if(view==='play'){if(dy)vcShow(false);if(dx){P.jump=dx;P.pause=false;flash(dx>0?'下一張':'上一張');wake()}else if(k===413)stop();else if(dy>0)bar();else if(dy<0){S.cap=S.cap==='on'?'off':'on';save('cap')}else if(!e.repeat){P.pause=k===415?false:k===19?true:!P.pause;flash(P.pause?'暫停':'繼續');P.pause?mus.hold():mus.play();wake()}return}
 if(view==='ask'){if(dx||dy){foc=(dx||dy)>0?1:0;aFoc()}else if(!e.repeat)document.querySelectorAll('#ask button')[foc].click();return}
 if(view==='bar'){if(dx||dy)bkey(dx,dy);else if((k===13||k===32)&&!e.repeat)(bside?bo()[foc]:bn()[bc]).click();return}
 const l=fs();if(k===13||k===32){if(!e.repeat&&l[foc])l[foc].click();return}
 if(view==='home')return hkey(dx,dy);
 let n=foc;if(view==='album'){const z=l.length,i=foc-3;if(foc<3)n=dy<0?Math.min(z-1,3+page.n*PG+Math.floor((Math.min(PG,z-3-page.n*PG)-1)/COL)*COL):dx?Math.max(0,Math.min(2,foc+dx)):foc;else if(dy<0)n=i<COL?foc:foc-COL;else if(dy>0)n=Math.floor(i/COL)<Math.floor((z-4)/COL)?Math.min(z-1,foc+COL):0;else n=Math.max(3,Math.min(z-1,foc+dx))}
 if(n!==foc){foc=n;focus()}});
pace();$('#pu').onclick=()=>turnPg(-1);$('#pd').onclick=()=>turnPg(1);$('#ver').textContent='版本 '+VER;$('#bset').onclick=()=>bar();$('#hpu').onclick=()=>hturn(-1);$('#hpd').onclick=()=>hturn(1);{const b=document.querySelectorAll('#album header button');b[0].onclick=()=>{S.order='time';save('order');start(CUR)};b[1].onclick=()=>{S.order='random';save('order');start(CUR)};b[2].onclick=()=>bar()}
$('#play').onclick=()=>{P.pause=!P.pause;flash(P.pause?'暫停':'繼續');P.pause?mus.hold():mus.play()};

/* ---- 啟動 ---- */
/* 有新版就自動換：開啟時、回到首頁、打開選單與每 2 分鐘各檢查一次；播放中不打斷。沒換成功會再試 */
async function newer(){if(view==='play'||view==='bar'&&barFrom.view==='play'||Date.now()-(newer.t||0)<15000)return;newer.t=Date.now();try{const j=await(await fetch('version.json?t='+Date.now(),{cache:'no-store'})).json();if(!j.v||j.v===VER)return;const[v,t]=(sessionStorage.ktvUp||'').split('|');if(v===j.v&&Date.now()-t<120000)return;if(view==='play'||view==='bar'&&barFrom.view==='play')return;sessionStorage.ktvUp=j.v+'|'+Date.now();location.replace('?v='+j.v+'&t='+Date.now())}catch{}}
async function boot(){newer();for(;;)try{const j=await call({type:'tv_hello'});if(j.ok){tok=j.token;root=j.folder;S={...DEF,...j.settings};break}if(j.error!=='pair')throw Error(j.error);screen('pair');$('#code').textContent=j.code;await sleep(5000)}catch(e){say('連不上雲端：'+e.message+'。正在重試',9000);await sleep(8000)}
 screen('home');hdraw(0);$('#hmsg').textContent='讀取相簿中';for(const[f,u]of[['KS','serif'],['KK','kai']]){const o=new FontFace(f,`url(home/${u}.woff2)`);document.fonts.add(o);o.load().then(()=>{if(view==='home'&&ALB.length){hdraw(foc);hfoc(foc)}}).catch(()=>{})}mus.warm();for(;;)try{await load();break}catch(e){say('讀取相簿失敗：'+e.message+'。正在重試',9000);await sleep(8000)}home();
 setInterval(async()=>{if(view!=='home')return;try{const a=JSON.stringify(ALB),c=ALB[foc]&&ALB[foc].id;await load();if(view==='home'&&JSON.stringify(ALB)!==a){const i=ALB.findIndex(x=>x.id===c);if(i>=0)foc=i;home()}}catch{}},60000);
 setInterval(newer,120000);document.addEventListener('visibilitychange',()=>document.hidden||newer())}
boot();
