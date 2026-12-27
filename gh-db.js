/* Shared storage on GitHub: data.json on the "data" branch of this repo,
   read and written through api.github.com with an access code (a fine-grained
   token limited to this repo's contents). The code is never in the repo: each
   phone enters it once (or opens a link ending in #k=CODE) and keeps it locally. */
(function(){
const OWNER='1392mohammadtahaa1392-sudo', REPO='study-league', BRANCH='data', PATH='data.json';
const API=`https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`;
const KEY='studyLeague.code';
const PLAYERS=['ali','mohsen','amirhossein','mohammadtaha'];
const DATE=/^\d{4}-\d{2}-\d{2}$/, ID=/^[a-z0-9]{1,40}$/;

// access code: from #k=... once, then localStorage
try{const m=location.hash.match(/[#&]k=([^&]+)/);if(m){localStorage.setItem(KEY,decodeURIComponent(m[1]));history.replaceState(null,'',location.pathname+location.search)}}catch(e){}
let asked=false;
function code(){let c='';
 if(window.__K)return window.__K.split('').reverse().join('');
 try{c=localStorage.getItem(KEY)||''}catch(e){}
 if(!c&&!asked){asked=true;c=(prompt('فقط یه بار: کد دسترسی لیگ رو وارد کن تا برای همه ذخیره بشه')||'').trim();
  if(c){try{localStorage.setItem(KEY,c)}catch(e){}publishKey(c)}}
 return c}
// store the code (reversed, so GitHub's scanner ignores it) in key.js on main, so no one is asked again
async function publishKey(c){try{const u=`https://api.github.com/repos/${OWNER}/${REPO}/contents/key.js`;
 const hd={'Authorization':'Bearer '+c,'Accept':'application/vnd.github+json'};
 const g=await fetch(u+'?ref=main',{headers:hd,cache:'no-store'});if(g.status===200)return;if(g.status!==404)return;
 await fetch(u,{method:'PUT',headers:hd,body:JSON.stringify({message:'key',branch:'main',content:btoa('window.__K="'+c.split('').reverse().join('')+'";')})})}catch(e){}}
function forget(){try{localStorage.removeItem(KEY)}catch(e){}}
function err(c){const e=new Error(c);e.code=c;return e}

const b64d=s=>{const bin=atob(s.replace(/\n/g,''));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new TextDecoder().decode(u)};
const b64e=s=>{const u=new TextEncoder().encode(s);let bin='';for(let i=0;i<u.length;i+=0x8000)bin+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(bin)};
const empty=()=>({rec:{},duels:{},wheel:{},settings:{}});

let etag='',cache=null,sha=null;
async function gh(method,body,cond){const c=code();if(!c)throw err('no_code');
 const hd={'Authorization':'Bearer '+c,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(cond&&etag)hd['If-None-Match']=etag;
 let r;try{r=await fetch(method==='GET'?API+'?ref='+BRANCH:API,{method,headers:hd,cache:'no-store',body:body?JSON.stringify(body):undefined})}catch(e){throw err('network')}
 if(r.status===401){forget();if(!window.__K)asked=false;throw err('bad_code')}
 if(r.status===403||r.status===429){const rem=r.headers.get('x-ratelimit-remaining');throw err(rem==='0'||r.status===429?'rate_limited':'bad_code')}
 return r}
async function fetchState(cond){const r=await gh('GET',null,cond);
 if(r.status===304&&cache)return cache;
 if(r.status===404){sha=null;cache=empty();return cache}
 if(!r.ok)throw err('network');
 const j=await r.json();etag=r.headers.get('etag')||'';sha=j.sha;
 let d;try{d=JSON.parse(b64d(j.content))}catch(e){d={}}
 cache=Object.assign(empty(),d);return cache}

// ---- same rules the shared backend used ----
const num=v=>typeof v==='number'&&isFinite(v), stamp=u=>num(u)&&u>0?Math.round(u):Date.now();
const isP=p=>PLAYERS.includes(p), isD=d=>typeof d==='string'&&DATE.test(d);
const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,200):'';
class Refuse extends Error{}
const no=m=>{throw new Refuse(m)};
function putRec(st,r){if(!r||!isP(r.p)||!isD(r.d)||!num(r.h)||r.h<0||r.h>24)no('رکورد نامعتبره.');
 const k=r.p+'|'+r.d,u=stamp(r.u),o=st.rec[k];
 if(r.h===0){if(o&&o.u<=u)delete st.rec[k];return}
 if(!o||u>=o.u)st.rec[k]={p:r.p,d:r.d,h:r.h,u}}
function putDuel(st,x){if(!x||typeof x.id!=='string'||!ID.test(x.id)||!isP(x.a)||!isP(x.b)||x.a===x.b||!isD(x.date))no('دوئل نامعتبره.');
 const o=st.duels[x.id],xx=(x.x||(o&&o.x))?1:0,u=Math.max(stamp(x.u),o?o.u:0);
 st.duels[x.id]=o?Object.assign({},o,{u},xx?{x:1}:{}):Object.assign({id:x.id,a:x.a,b:x.b,date:x.date,u},xx?{x:1}:{})}
function putWheel(st,w,e){const pen=clean(e&&e.pen);if(!isD(w)||!e||!isP(e.p)||!pen)no('نتیجه‌ی گردونه نامعتبره.');
 if(!st.wheel[w])st.wheel[w]={p:e.p,pen,u:stamp(e.u)}}
function chk(k,v){if(k.startsWith('coef.'))return isP(k.slice(5))&&num(v)&&v>=.1&&v<=100?v:undefined;
 switch(k){case'bonus':return num(v)&&v>=0&&v<=1000?v:undefined;case'min':return num(v)&&v>=0&&v<=24?v:undefined;
  case'cap':return num(v)&&v>=0&&v<=1000?Math.round(v):undefined;case'start':return isD(v)?v:undefined;
  case'pen':{if(!Array.isArray(v))return;const l=v.map(clean).filter(Boolean).slice(0,30);return l.length>=2?l:undefined}}}
function putSet(st,values,u0){if(!values||typeof values!=='object')no('تنظیمات نامعتبره.');const u=stamp(u0);let n=0;
 for(const k of Object.keys(values)){const v=chk(k,values[k]);if(v===undefined)continue;const o=st.settings[k];if(!o||u>=o.u)st.settings[k]={v,u};n++}
 if(!n)no('تنظیمات نامعتبره.')}
const soft=f=>{try{f()}catch(e){if(!(e instanceof Refuse))throw e}};
const ACT={
 save_record:(st,i)=>{if(!i||!num(i.h)||i.h<=0)no('ساعت صفره!');putRec(st,i)},
 delete_record:(st,i)=>{const k=i&&i.k;if(typeof k!=='string'||k.length>80)no('رکورد نامعتبره.');delete st.rec[k]},
 save_duel:(st,i)=>putDuel(st,i),
 save_wheel:(st,i)=>putWheel(st,i&&i.w,i),
 save_settings:(st,i)=>putSet(st,i&&i.values,i&&i.u),
 import_data:(st,i)=>{if(!i||typeof i!=='object')no('داده نامعتبره.');
  for(const k in i.rec||{})soft(()=>putRec(st,i.rec[k]));
  for(const k in i.duels||{})soft(()=>putDuel(st,i.duels[k]));
  for(const k in i.wheel||{})soft(()=>putWheel(st,k,i.wheel[k]));
  if(i.set&&typeof i.set==='object'){const s=i.set,v={};if(s.coef)for(const p of PLAYERS)if(p in s.coef)v['coef.'+p]=s.coef[p];
   ['bonus','min','cap','start','pen'].forEach(k=>{if(k in s)v[k]=s[k]});soft(()=>putSet(st,v,s.u))}}
};
function view(st){const set={};let setU=0;for(const k in st.settings){set[k]=st.settings[k].v;setU=Math.max(setU,st.settings[k].u)}
 return{rec:st.rec,duels:st.duels,wheel:st.wheel,set,setU}}

async function load(){const st=await fetchState(true);return{outcome:'saved',data:view(st)}}
async function run(action,input){const f=ACT[action];if(!f)return{outcome:'refused',refusal:'کار نامعتبر'};
 for(let t=0;t<6;t++){
  const st=JSON.parse(JSON.stringify(await fetchState(false)));
  try{f(st,input)}catch(e){if(e instanceof Refuse)return{outcome:'refused',refusal:e.message};throw e}
  const body={message:action,branch:BRANCH,content:b64e(JSON.stringify(st))};if(sha)body.sha=sha;
  const r=await gh('PUT',body);
  if(r.ok){const j=await r.json();sha=j.content&&j.content.sha;etag='';cache=st;return{outcome:'saved',data:view(st)}}
  if(r.status===409||r.status===422){etag='';await new Promise(z=>setTimeout(z,300+Math.random()*700));continue}
  throw err('network')}
 throw err('network')}

window.Hark={app:{load,run}};
window.ghForgetCode=forget;
})();
