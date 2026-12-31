'use strict';
const VER='1.10',API='https://script.google.com/macros/s/AKfycbyiFcnKo278lb9UA6-ARwBi3RkPDd8UO_Fn_3WHGoMGrDktBkr07bQPANsIrIAS74NI/exec',GD='https://www.googleapis.com/drive/v3/files';
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),el=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e};
const DEF={style:'film',sec:5,order:'time',video:'on',vmax:30,music:'mix',vol:50,cap:'on'};
const SONGS={entertainer:['The Entertainer','電影《刺激》的爵士鋼琴'],cancan:['康康舞曲','熱鬧輕快'],turkish:['土耳其進行曲','莫札特'],danube:['藍色多瑙河','華爾滋，電影《2001 太空漫遊》'],spring:['四季：春','韋瓦第'],mountain:['山魔王的宮殿','俏皮，愈來愈熱鬧'],saints:['聖者的行進','紐奧良爵士'],susanna:['噢！蘇珊娜','斑鳩琴與口琴'],daisy:['黛西・貝爾','雙人自行車之歌'],clock:['古老的大鐘','音樂盒與吉他'],ode:['快樂頌','流行版'],cucaracha:['蟑螂歌','拉丁節奏'],jingle:['聖誕鈴聲','歡樂版'],maple:['楓葉爵士樂','鋼琴'],canon:['卡農','弦樂合奏'],minuet:['小步舞曲','音樂盒'],jasmine:['茉莉花','長笛與豎琴'],uke:['晴天烏克麗麗','輕鬆活潑'],roadtrip:['公路旅行','木吉他與口哨'],seaside:['海邊午後','巴薩諾瓦'],cafe:['街角咖啡館','爵士鋼琴']};
/* 選單：左邊分類，右邊選項。每組 = [設定名稱, 小標題, [[值, 名稱, 說明]…]] */
const MENU=[['播放樣式',[['style','',[['film','電影感全螢幕','照片鋪滿畫面，緩慢移動'],['frame','白邊相框','像裱框的作品'],['collage','多張拼貼','一次看幾張，不裁切']]]]],
 ['播放速度',[['sec','每張照片停留',[[2,'2 秒'],[3,'3 秒'],[5,'5 秒'],[10,'10 秒']]]]],
 ['播放順序',[['order','',[['time','依拍攝時間','從最早的照片開始'],['random','隨機','每次順序都不同']]]]],
 ['影片',[['video','播放照片時',[['on','影片一起播放'],['off','略過影片']]],['vmax','每段影片播多久',[[15,'15 秒'],[30,'30 秒'],[60,'1 分鐘'],[0,'播完整段']]]]],
 ['背景音樂',[['music','',[['mix','全部輪流播放','每首播完換下一首'],['off','不播音樂',''],...Object.entries(SONGS).map(([k,v])=>[k,...v])]]]],
 ['音樂音量',[['vol','',[[20,'小聲'],[50,'適中'],[80,'大聲']]]]],
 ['日期與地點',[['cap','照片左下角的文字',[['on','顯示'],['off','隱藏']]]]]];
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
 const[fs,it]=await Promise.all([list(`'${root}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,'id,name,createdTime,appProperties'),list(`appProperties has {key='ktv' and value='o'} and trashed=false`,'id,name,size,mimeType,parents,appProperties')]);
 const by={};ITEMS=it.map(f=>{const a=f.appProperties||{};return{id:a.up||f.id,al:(f.parents||[])[0],size:+(a.us||f.size)||0,v:a.v==='1',pv:a.pv,d:a.d||'',p:a.p||'',w:+a.w||0,h:+a.h||0}}).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 for(const x of ITEMS)(by[x.al]=by[x.al]||[]).push(x);
 ALB=fs.filter(f=>f.appProperties&&f.appProperties.ktv==='album'&&by[f.id]&&!(f.appProperties.exp&&f.appProperties.exp<today())).sort((a,b)=>a.createdTime<b.createdTime?1:-1).map(f=>({id:f.id,name:f.name,items:by[f.id]}));
 if(ALB.length>1)ALB.unshift({id:'all',name:'全部照片',items:ALB.flatMap(a=>a.items).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0)})}
const mem=new Map();
async function pic(x){ // 顯示用圖片：先看電視快取，再向硬碟下載
 if(mem.has(x.id)){const u=mem.get(x.id);mem.delete(x.id);mem.set(x.id,u);return u}
 const fid=x.pv||(!x.v&&x.size<3e7?x.id:null);if(!fid)throw Error('沒有預覽圖');let b,c=null;const k=location.origin+'/pv/'+fid;
 try{c=await caches.open('ktv');const r=await c.match(k);if(r)b=await r.blob()}catch{c=null}
 if(!b){b=await(await gd(`/${fid}?alt=media`)).blob();if(c)c.put(k,new Response(b)).catch(()=>caches.delete('ktv'))}
 const u=URL.createObjectURL(b);mem.set(x.id,u);
 return u}
const trim=()=>{for(const[k,u]of mem){if(mem.size<=70)break;if([...document.images].some(i=>i.src===u))continue;URL.revokeObjectURL(u);mem.delete(k)}};
/* 小縮圖：在電視上縮好後存起來，下次直接讀 */
const tm=new Map();let tq=[],tn=0;
async function mk(x){const fid=x.pv||x.id,k=location.origin+'/th/'+fid;let c=null,b;try{c=await caches.open('ktvt');const r=await c.match(k);if(r)b=await r.blob()}catch{c=null}
 if(!b){if(!x.pv&&(x.v||x.size>3e7))throw 0;const r=await gd(`/${fid}?alt=media`),m=await createImageBitmap(await r.blob()),s=Math.max(400/m.width,270/m.height),q=el('canvas');q.width=Math.round(m.width*s);q.height=Math.round(m.height*s);q.getContext('2d').drawImage(m,0,0,q.width,q.height);m.close();b=await new Promise(r=>q.toBlob(r,'image/jpeg',.82));if(c)c.put(k,new Response(b)).catch(()=>{})}
 return URL.createObjectURL(b)}
function thumbs(){while(tn<4&&tq.length){const j=tq.pop();if(!j.e.isConnected||j.e.dataset.t!=='1')continue;tn++;mk(j.x).then(u=>{tm.set(j.x.id,u);if(j.e.isConnected)j.e.style.backgroundImage=`url(${u})`}).catch(()=>{}).finally(()=>{tn--;thumbs()})}}
function thumb(x,e){if(tm.has(x.id)){e.style.backgroundImage=`url(${tm.get(x.id)})`;return}e.dataset.t='1';tq.push({x,e});thumbs()}
async function img(x,c){const i=new Image;i.src=await pic(x);if(c)i.className=c;await i.decode();return i}

/* ---- 首頁 ---- */
const wd='日一二三四五六',day=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(d);return m?`${+m[1]}年${+m[2]}月${+m[3]}日 (${wd[new Date(+m[1],m[2]-1,+m[3]).getDay()]})`:''},ym=d=>/^\d{4}-\d\d/.test(d)?`${+d.slice(0,4)}年${+d.slice(5,7)}月`:'';
const cnt=a=>{const v=a.items.filter(x=>x.v).length,n=a.items.length-v;return[n&&`${n} 張照片`,v&&`${v} 段影片`].filter(Boolean).join('、')};
const cover=a=>{const q=a.items.filter(x=>x.pv&&!x.v),w=q.filter(x=>x.w>x.h);return(w.length?w:q.length?q:a.items)[Math.floor((w.length||q.length||a.items.length)/2)]};
function bg(x){if(!x||bg.id===x.id)return;bg.id=x.id;pic(x).then(u=>{if(bg.id!==x.id)return;const i=el('i');i.style.backgroundImage=`url(${u})`;$('#bg').append(i);i.offsetWidth;i.classList.add('in');const o=[...$('#bg').children].slice(0,-1);setTimeout(()=>o.forEach(n=>n.remove()),800)}).catch(()=>{})}
function info(a){const A=ym(a.items[0].d),Z=ym(a.items[a.items.length-1].d),pl={};for(const x of a.items)if(x.p)pl[x.p]=(pl[x.p]||0)+1;
 return[A&&(A===Z?A:`${A} 到 ${Z}`),Object.keys(pl).sort((x,y)=>pl[y]-pl[x]).slice(0,3).join('、'),cnt(a)].filter(Boolean).join('　')}
const screen=v=>{for(const k of['pair','home','album','play'])$('#'+k).hidden=k!==v;view=v};
function home(){
 screen('home');const g=$('#row');g.textContent='';
 if(!ALB.length){$('#hero h2').textContent='還沒有照片';$('#hero p').textContent='請用手機的「家庭相簿」App 挑照片上傳，這裡會自動出現'}
 ALB.forEach((a,i)=>{const b=el('button','card f'),k=el('i'),t=el('b'),s=el('small');t.textContent=a.name;s.textContent=cnt(a);b.append(k,t,s);b.onclick=()=>{foc=i;album(a)};g.append(b);const c=cover(a);if(c)thumb(c,k)});
 foc=Math.max(0,Math.min(foc,ALB.length-1));focus()}
/* 相簿內頁：0~2 是上方按鈕，3 以後是縮圖 */
function album(a,at){CUR=a;screen('album');$('#album h2').textContent=a.name;const g=$('#thumbs');g.textContent='';a.items.forEach((x,i)=>{const b=el('button',x.v?'th f v':'th f');if(x.h>x.w)b.style.backgroundPosition='50% 18%';b.onclick=()=>{foc=i+3;start(a,x)};g.append(b)});g.scrollTop=0;foc=at===undefined?3:at+3;focus()}
function lazy(){const g=$('#thumbs'),r=Math.max(0,(page.n||0)-1)*PG;for(let i=0;i<g.children.length;i++){const e=g.children[i],n=i>=r&&i<r+60;if(n&&!e.dataset.t&&!e.style.backgroundImage)thumb(CUR.items[i],e);else if(!n){e.style.backgroundImage='';delete e.dataset.t}}
 if(tm.size>240){const keep=new Set(CUR.items.slice(r,r+60).map(x=>x.id));for(const[k,u]of tm){if(tm.size<=160)break;if(!keep.has(k)){URL.revokeObjectURL(u);tm.delete(k)}}}}
const fs=()=>view==='album'?[...document.querySelectorAll('#album .f')]:[...document.querySelectorAll('#home .f')];
function focus(hov){const l=fs();l.forEach((e,i)=>e.classList.toggle('on',i===foc));const e=l[foc];if(!e)return;
 if(view==='home'){const a=ALB[foc];if(!a)return;const g=$('#row');if(!hov)g.scrollTo({left:Math.max(0,e.offsetLeft-g.clientWidth/2+150),behavior:'smooth'});$('#hero h2').textContent=a.name;$('#hero p').textContent=info(a);bg(cover(a))}
 else if(view==='album'){const x=CUR.items[foc-3];if(!hov)page(x?Math.floor((foc-3)/PG):0);$('#album p').textContent=x?[day(x.d),x.p,`第 ${foc-2} 個，共 ${CUR.items.length} 個`].filter(Boolean).join('　'):info(CUR)}}
/* 游標：只移動醒目框，畫面絕不跟著捲動。要真的移動 8 點以上才算，手抖或畫面自己換頁都不理會 */
let mx=-99,my=-99;document.addEventListener('mousemove',e=>{if(Math.hypot(e.clientX-mx,e.clientY-my)<8)return;mx=e.clientX;my=e.clientY;const t=e.target.closest?e.target:null;if(!t)return;
 if(view==='ask'){const b=t.closest('#ask button');if(b){foc=b.id==='ayes'?1:0;aFoc()}return}
 if(view==='bar'){const b=t.closest('#bopt button');if(b){const i=bo().indexOf(b);if(!bside||i!==foc){bside=1;foc=i;bfoc(true)}}return}
 const b=t.closest('#home .f,#album .f');if(!b)return;const i=fs().indexOf(b);if(i>=0&&i!==foc){foc=i;focus(true)}});
/* 縮圖一頁 28 張 (7×4)，整頁翻；滾輪、上下一頁按鈕、方向鍵都能翻 */
const COL=7,PG=28,pages=()=>Math.max(1,Math.ceil(CUR.items.length/PG));
function page(n){n=Math.max(0,Math.min(pages()-1,n));page.n=n;$('#thumbs').scrollTop=n*952;$('#pn').textContent=`${n+1} / ${pages()} 頁`;$('#pager').hidden=pages()<2;$('#pu').disabled=!n;$('#pd').disabled=n>=pages()-1;lazy()}
function turnPg(d){const n=page.n+d;if(n<0||n>=pages())return;page(n);foc=3+n*PG;focus(true)}
document.addEventListener('wheel',e=>{const n=Date.now(),d=Math.sign(e.deltaY);if(!d||n-(page.t||0)<350)return;page.t=n;if(view==='album')turnPg(d);else if(view==='home')$('#row').scrollBy({left:d*900,behavior:'smooth'})},{passive:true});

/* ---- 設定列 ---- */
const bn=()=>[...document.querySelectorAll('#bcat button')],bo=()=>[...document.querySelectorAll('#bopt button')];
let bc=0,bside=0,cats=[];
function bar(){const b=$('#bar');$('#msg').hidden=true;barFrom=view==='bar'?barFrom:{view,foc};const p=barFrom.view==='play';
 cats=[[p?'繼續播放':'回到上一個畫面',null],...MENU,...(p?[['結束播放',[[null,'',[['album','回到縮圖清單','這本相簿的所有照片'],['home','回到首頁','挑選其他相簿']]]]]]:[])];
 $('#bcat').textContent='';cats.forEach(([n,g],i)=>{const e=el('button'),t=el('b');t.textContent=n;e.append(t,el('small'));e.onclick=()=>{if(!g)return unbar();bcat(i);bgo(1)};$('#bcat').append(e)});
 b.hidden=false;view='bar';bcat(bar.last&&p?Math.min(bar.last,cats.length-1):1)}
const bval=()=>bn().forEach((e,i)=>{const g=cats[i][1],k=g&&g[0][0],o=k&&g[0][2].find(o=>o[0]===S[k]);e.children[1].textContent=o?o[1]:''});
function bcat(i){bc=i;bside=0;if(barFrom.view==='play')bar.last=i;const r=$('#bopt');r.textContent='';r.scrollTop=0;bval();const g=cats[i][1];
 if(!g){const h=el('h3');h.textContent=barFrom.view==='play'?'按 OK 繼續看照片':'按 OK 回到剛才的畫面';r.append(h)}
 for(const[k,t,l]of g||[]){if(t){const h=el('h3');h.textContent=t;r.append(h)}const w=el('div',l.length>6?'og two':'og');for(const[v,n,d]of l){const e=el('button'),x=el('b');x.textContent=n;e.append(el('i'),x);if(d){const q=el('small');q.textContent=d;e.append(q)}e.classList.toggle('sel',k!==null&&S[k]===v);
   e.onclick=()=>{if(k===null){unbar();stop();if(v==='home')toHome();return}S[k]=v;save(k);w.querySelectorAll('.sel').forEach(z=>z.classList.remove('sel'));e.classList.add('sel');bval()};w.append(e)}r.append(w)}
 bfoc()}
function bgo(n){const l=bo();if(n&&!l.length)return;bside=n;if(n)foc=Math.max(0,l.findIndex(e=>e.classList.contains('sel')));bfoc()}
function bfoc(hov){bn().forEach((e,i)=>{e.classList.toggle('cur',i===bc);e.classList.toggle('on',i===bc&&!bside)});bo().forEach((e,i)=>{e.classList.toggle('on',!!bside&&i===foc);if(!hov&&bside&&i===foc)e.scrollIntoView({block:'nearest'})})}
function bkey(dx,dy){if(!bside){if(dy){const n=bc+dy;if(n>=0&&n<cats.length)bcat(n)}else if(dx>0)bgo(1);return}
 const l=bo(),a=l[foc].getBoundingClientRect(),c=r=>[r.left+r.width/2,r.top+r.height/2],[X,Y]=c(a);let best=-1,m=1e9;l.forEach((e,i)=>{if(i===foc)return;const[x,y]=c(e.getBoundingClientRect()),u=dx?(x-X)*dx:(y-Y)*dy,v=Math.abs(dx?y-Y:x-X);if(u<8||(dx&&v>20))return;const z=u+v*3;if(z<m){m=z;best=i}});
 if(best>=0){foc=best;bfoc()}else if(dx<0)bgo(0)}
function unbar(){$('#bar').hidden=true;view=barFrom.view;foc=barFrom.foc;if(!P.on)mus.stop();if(view!=='play')focus()}
const pace=()=>{const o=[2,3,5,10];if(!o.includes(S.sec))S.sec=o.reduce((a,b)=>Math.abs(b-S.sec)<Math.abs(a-S.sec)?b:a);document.documentElement.style.setProperty('--k',Math.min(1.4,S.sec*.25)+'s')};
function save(k){if(k==='sec')pace();localStorage.ktvSet=JSON.stringify(S);clearTimeout(save.t);save.t=setTimeout(()=>call({type:'tv_set',settings:S}).catch(()=>{}),4000);if(k==='music'){mus.k=null;mus.play()}if(k==='vol'){mus.a.volume=S.vol/100;mus.play()}if(k==='order'&&P.on)order();if(k==='cap'&&P.on)caption(P.cur)}

/* ---- 背景音樂 ---- */
const mus={a:new Audio,k:null,pos:0,n:0,L:Object.keys(SONGS).map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]),
 play(){if((!P.on&&view!=='bar')||(P.pause&&view!=='bar')||P.vid)return;if(S.music==='off'){this.stop();return}const k=SONGS[S.music]?S.music:this.L[this.n%this.L.length];if(this.k!==k){this.k=k;this.pos=0}if(!this.a.getAttribute('src')){this.a.src=`music/${k}.mp3`;this.a.currentTime=this.pos}else if(!this.a.src.endsWith(`/${k}.mp3`))this.a.src=`music/${k}.mp3`;this.a.volume=S.vol/100;this.a.play().catch(()=>{})},
 stop(){if(this.a.getAttribute('src')){this.pos=this.a.currentTime;this.a.pause();this.a.removeAttribute('src');this.a.load()}}}; // 電視一次只能播一個媒體，播影片前要完全放開
mus.a.onended=()=>{mus.n++;mus.k=null;mus.a.removeAttribute('src');mus.play()};

/* ---- 播放 ---- */
const P={on:false,l:[],i:0,pause:false,vid:null,g:0,cur:[]};
const wake=()=>P.wake&&P.wake();
function order(){const c=P.l[P.i];P.l=P.src.filter(x=>S.video==='on'||!x.v);if(S.order==='random')for(let i=P.l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[P.l[i],P.l[j]]=[P.l[j],P.l[i]]}P.i=Math.max(0,P.l.indexOf(c))}
function start(a,x){if(P.on){P.g++;P.on=false;if(P.vid)P.vid()}P.src=a.items;P.i=0;P.l=x?[x]:[];order();if(!P.l.length)return say('這本相簿只有影片，請到播放設定把影片改成「一起播放」');setTimeout(()=>{if(P.on)say('按「返回」回到縮圖清單，按「往下鍵」開啟選單',5000)},600);P.on=true;P.pause=false;P.jump=0;P.cur=x?[x]:[];pace();$('#stage').textContent='';screen('play');mus.play();run(++P.g)}
function stop(){P.on=false;P.g++;vkeep([]);wake();if(P.vid)P.vid();mus.stop();$('#vid').classList.remove('on');album(CUR,Math.max(0,CUR.items.indexOf(P.cur[0])))}
const hold=async(ms,g)=>{let t=0;while(g===P.g&&P.on&&!P.jump&&(t<ms||P.pause||view==='bar')){const a=performance.now();await new Promise(r=>{P.wake=r;setTimeout(r,200)});if(!P.pause&&view!=='bar')t+=performance.now()-a}};
function take(){const x=P.l[P.i];if(!x||x.v)return[x];const n=S.style==='collage'?4:(x.h>x.w?2:1),o=[x];for(let k=1;o.length<n&&P.i+k<P.l.length;k++){const y=P.l[P.i+k];if(y.v||(S.style!=='collage'&&!(y.h>y.w)))break;o.push(y)}return o}
async function run(g){let bad=0;const his=[];
 while(g===P.g&&P.on){const s=take(),i0=P.i;P.jump=0;
  for(const x of P.l.slice(P.i+s.length,P.i+s.length+4))pic(x).catch(()=>{});
  const nv=P.l.slice(P.i+1,P.i+13).find(x=>x.v),cv=s[0].v?s[0]:null;vkeep([cv,nv]);if(!cv&&nv)vget(nv);
  try{if(cv){vget(cv);(async()=>{while(g===P.g&&P.cur[0]===cv&&VF.has(cv.id)&&VF.get(cv.id).have<VF.get(cv.id).need)await sleep(500);if(nv&&g===P.g)vget(nv)})();await video(cv,g)}else{const e=await slide(s);if(g!==P.g)return;show(e,s);await hold(S.sec*1000*(s.length>2?1.5:1),g)}bad=0}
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
 get need(){const m=S.vmax;return this.dur&&m&&m<this.dur?Math.min(this.x.size,Math.ceil(this.x.size*(m+3)/this.dur)):this.x.size}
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
async function video(x,g){
 if(x.pv)try{const i=await img(x,'fit'),e=el('div','sl');if(i.naturalHeight>i.naturalWidth){const b=i.cloneNode();b.className='blur';e.append(b)}e.append(i);if(g!==P.g)return;show(e,[x])}catch{}
 mus.stop();const logs=[];let last=null;
 for(const mode of['av','v']){const l={mode,ev:[]};logs.push(l);try{await play1(x,g,mode,l);if(logs.length>1||l.stall||l.drop>.03||!REP.ok){REP.ok=1;REP.send(x,logs)}last=null;break}catch(e){last=e;l.error=String(e&&e.message||e);console.warn('video',mode,l.error);if(e.turn||g!==P.g||P.jump||e.started)break}}
 P.vid=null;if(g!==P.g)return;
 if(last&&last.turn){say('這段直拍影片還沒轉正。請在手機打開一次「家庭相簿」App，會自動處理',7000);await hold(6000,g)}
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
  const rot=((Math.round(Math.atan2(V.matrix[1],V.matrix[0])/Math.PI*2)%4)+4)%4*90;L.rot=rot;if(rot){const e=Error('還沒轉正');e.turn=1;throw e}
  
  for(const t of[V,mode==='av'?f.audioTracks[0]:null]){if(!t)continue;const k=t===V?'video':'audio',c=t.codec,L2=[c,c.replace(/^hvc1/,'hev1'),c.replace(/^(hvc1\.\d+\.\w+)\..*/,'$1.L153.B0')],ty=L2.map(n=>`${k}/mp4; codecs="${n}"`),m=ty.find(n=>MediaSource.isTypeSupported(n));ev('type',m||'none '+c);if(!m&&t!==V)continue;
   let sb;try{sb=MS.addSourceBuffer(m||ty[0])}catch(e){if(t!==V)continue;throw Error('電視不支援 '+c)}const q={sb,k,q:[],n:0};sb.onupdateend=()=>pump(q);sb.onerror=()=>ev('sberror',k);sbs.push(q);mp.setSegmentOptions(t.id,q,{nbSamples:30})}
  for(const n of mp.initializeSegmentation('per-track')){n.user.q.push(n.buffer);pump(n.user)}ready=true;mp.start()}catch(e){bad(e)}};
 const EV=['loadedmetadata','canplay','playing','waiting','stalled'],onev=e=>ev(e.type,v.readyState,+v.currentTime.toFixed(2),+ahead().toFixed(1));EV.forEach(n=>v.addEventListener(n,onev));
 try{v.onerror=()=>bad(Error('播放器錯誤 '+(v.error?v.error.code+' '+(v.error.message||''):'')));v.src=url;await new Promise((r,j)=>{MS.onsourceopen=r;setTimeout(()=>j(Error('影片開啟逾時')),9000)});ev('open');
  let pos=0,paused=false,asked=0;const max=S.vmax||1e9;v.volume=1;
  (async()=>{while(!dead&&!err&&pos<x.size){if(ready&&(ahead()>15||sbs.some(s=>s.q.length>12))){await sleep(250);continue}const b=await F.read(pos),e=pos+b.byteLength-1;if(dead)return;b.fileStart=pos;const was=ready,n=mp.appendBuffer(b);if(L.ev.length<30)ev('got',pos,b.byteLength);if(ready&&!was)pos=mp.seek(0,true).offset;else pos=n>e?n:e+1}
   if(!dead&&!err){if(!ready)throw Error('影片格式無法讀取 '+pe);mp.flush();done=true;sbs.forEach(pump)}})().catch(bad);
  while(g===P.g&&P.on&&!P.jump&&!err){sbs.forEach(pump);const wait=P.pause||view==='bar',now=performance.now();
   if(!started){ // 有些電視要先呼叫播放，才會開始解碼
    if(v.readyState>=1)v.classList.add('on');
    const okk=F.ok;if(!okk){go0=0;if(now-t0>1500){tip=1;$('#state').classList.add('on');$('#state').textContent=`影片下載中 ${Math.floor(F.have/F.need*100)}%`}}else{if(!go0){go0=now;ev('go',Math.round(F.rate/1e5)/10,+(F.have/F.need).toFixed(2))}if(tip){tip=0;$('#state').classList.remove('on')}}
    if(okk&&!wait&&sbs.length&&sbs.every(q=>q.n>1)&&(ahead()>=4||done||sbs.some(q=>q.full)||now-go0>9000)&&now-asked>2500){asked=now;v.play().catch(e=>ev('play',e.name))}
    if(v.currentTime>.05){started=true;ev('started');setTimeout(()=>{try{const c=el('canvas');c.width=c.height=8;const z=c.getContext('2d');z.drawImage(v,0,0,8,8);L.canvas=[...z.getImageData(0,0,8,8).data].reduce((a,b)=>a+b,0)}catch(e){L.canvas=String(e)}},1200)}else if(go0&&now-go0>40000)throw Error('等不到畫面 (狀態 '+v.readyState+')')}
   else{if(!rebuf&&!wait&&!done&&ahead()<.25){rebuf=true;L.stall++;ev('stall',+v.currentTime.toFixed(1),Math.round(F.rate/1e5)/10)}else if(rebuf&&(done||ahead()>=4&&F.ok))rebuf=false;const wt=wait||rebuf;if(wt!==paused){paused=wt;wt?v.pause():v.play().catch(()=>{})}if(v.ended||v.currentTime>=max)break;const l=max-v.currentTime;if(l<1.5)v.volume=Math.max(0,l/1.5)}
   await sleep(120)}
  if(err)throw err}
 catch(e){e.started=started&&v.currentTime>2;L.state=[v.readyState,v.networkState,MS.readyState,+v.currentTime.toFixed(2),ahead(),v.videoWidth,v.videoHeight];throw e}
 finally{const q=v.getVideoPlaybackQuality&&v.getVideoPlaybackQuality();if(q){L.frames=[q.totalVideoFrames,q.droppedVideoFrames];L.drop=q.totalVideoFrames?q.droppedVideoFrames/q.totalVideoFrames:0}L.net={rateMBs:+(F.rate/1e6).toFixed(2),videoMBs:F.dur?+(x.size/F.dur/1e6).toFixed(2):0,dur:F.dur,need:F.need,have:F.have};if(tip)$('#state').classList.remove('on');dead=true;mp.stop();v.pause();v.onerror=null;EV.forEach(n=>v.removeEventListener(n,onev));v.classList.remove('on');v.style.cssText='';v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}}

/* ---- 遙控器 ---- */
function back(){if(view==='bar')unbar();else if(view==='play')stop();else if(view==='album')toHome();else if(view==='ask')stay();else ask()}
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
 if(view==='play'){if(dx){P.jump=dx;P.pause=false;flash(dx>0?'下一張':'上一張');wake()}else if(k===413)stop();else if(dy>0)bar();else if(dy<0){S.cap=S.cap==='on'?'off':'on';save('cap')}else if(!e.repeat){P.pause=k===415?false:k===19?true:!P.pause;flash(P.pause?'暫停':'繼續');P.pause?mus.a.pause():mus.play();wake()}return}
 if(view==='ask'){if(dx||dy){foc=(dx||dy)>0?1:0;aFoc()}else if(!e.repeat)document.querySelectorAll('#ask button')[foc].click();return}
 if(view==='bar'){if(dx||dy)bkey(dx,dy);else if((k===13||k===32)&&!e.repeat)(bside?bo()[foc]:bn()[bc]).click();return}
 const l=fs();if(k===13||k===32){if(!e.repeat&&l[foc])l[foc].click();return}
 let n=foc;if(view==='home'){const z=ALB.length;if(dy<0)n=z;else if(foc===z)n=dy>0||dx<0?Math.max(0,home.f||0):z;else n=Math.max(0,Math.min(z-1,foc+dx));if(n===z)home.f=foc===z?home.f:foc}
 else if(view==='album'){const z=l.length,i=foc-3;if(foc<3)n=dy<0?Math.min(z-1,3+page.n*PG+Math.floor((Math.min(PG,z-3-page.n*PG)-1)/COL)*COL):dx?Math.max(0,Math.min(2,foc+dx)):foc;else if(dy<0)n=i<COL?foc:foc-COL;else if(dy>0)n=Math.floor(i/COL)<Math.floor((z-4)/COL)?Math.min(z-1,foc+COL):0;else n=Math.max(3,Math.min(z-1,foc+dx))}
 if(n!==foc){foc=n;focus()}});
pace();$('#pu').onclick=()=>turnPg(-1);$('#pd').onclick=()=>turnPg(1);$('#ver').textContent='版本 '+VER;$('#bset').onclick=()=>bar();{const b=document.querySelectorAll('#album header button');b[0].onclick=()=>{S.order='time';save('order');start(CUR)};b[1].onclick=()=>{S.order='random';save('order');start(CUR)};b[2].onclick=()=>bar()}
$('#play').onclick=()=>{P.pause=!P.pause;flash(P.pause?'暫停':'繼續');P.pause?mus.a.pause():mus.play()};

/* ---- 啟動 ---- */
{let t='';for(let i=0;i<60;i++){const a=i*Math.PI/30,q=i%5===0,r=q?158:168;if(i%15)t+=`<line x1="${Math.sin(a)*r}" y1="${-Math.cos(a)*r}" x2="${Math.sin(a)*172}" y2="${-Math.cos(a)*172}" stroke-width="${q?6:2}"/>`;else t+=`<text x="${Math.sin(a)*150}" y="${-Math.cos(a)*150}">${i/5||12}</text>`}$('#ticks').innerHTML=t}
const tick=()=>{const d=new Date,h=d.getHours(),m=d.getMinutes(),s=d.getSeconds(),r=(i,a)=>$(i).setAttribute('transform',`rotate(${a})`);r('#sh',s*6);r('#mh',m*6+s/10);r('#hh',h%12*30+m/2);const t=`${h}:${String(m).padStart(2,'0')}`;if(tick.t!==t){tick.t=t;$('#date').textContent=`${d.getMonth()+1}月${d.getDate()}日`;const w=el('small');w.textContent=`${d.getFullYear()}年　星期${wd[d.getDay()]}`;$('#date').append(w)}setTimeout(tick,1000-d.getMilliseconds())};tick();
async function boot(){for(;;)try{const j=await call({type:'tv_hello'});if(j.ok){tok=j.token;root=j.folder;S={...DEF,...j.settings};break}if(j.error!=='pair')throw Error(j.error);screen('pair');$('#code').textContent=j.code;await sleep(5000)}catch(e){say('連不上雲端：'+e.message+'。正在重試',9000);await sleep(8000)}
 screen('home');$('#hero h2').textContent='讀取中';for(;;)try{await load();break}catch(e){say('讀取相簿失敗：'+e.message+'。正在重試',9000);await sleep(8000)}home();
 setInterval(async()=>{if(view!=='home')return;try{const a=JSON.stringify(ALB),c=ALB[foc]&&ALB[foc].id;await load();if(view==='home'&&JSON.stringify(ALB)!==a){const i=ALB.findIndex(x=>x.id===c);if(i>=0)foc=i;home()}}catch{}},60000);
 setInterval(async()=>{if(view!=='home')return;try{const j=await(await fetch('version.json?t='+Date.now(),{cache:'no-store'})).json();if(j.v!==VER&&sessionStorage.ktvUp!==j.v){sessionStorage.ktvUp=j.v;location.replace('?v='+j.v)}}catch{}},600000)}
boot();
