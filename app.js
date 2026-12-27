const $=id=>document.getElementById(id),DAY=864e5;
const ls={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
let db,real={snaps:[],meta:{},info:{}},D=real,demo=false,rows=[],range=7,page=0,sort=['score',-1],watch=new Set(JSON.parse(ls.get('watch')||'[]'));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=n=>Math.round(n).toLocaleString('en-IN');
const dayKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const nice=(t,o={day:'numeric',month:'short'})=>new Date(t).toLocaleDateString('en-GB',o);
function toast(m){const t=$('toast');t.textContent=m;t.className='on';clearTimeout(t._h);t._h=setTimeout(()=>t.className='',4000)}
/* CSV */
function parseCSV(t){const out=[];let r=[],f='',q=false;t=t.replace(/^\uFEFF/,'');
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=c}
  else if(c=='"')q=true;else if(c==','){r.push(f);f=''}
  else if(c=='\n'){r.push(f);out.push(r);r=[];f=''}else if(c!='\r')f+=c}
 if(f||r.length){r.push(f);out.push(r)}return out}
const col=(h,...n)=>{for(const x of n){const i=h.findIndex(v=>v.trim().toLowerCase()==x);if(i>=0)return i}return -1};
function readInventory(text){
 const [h=[],...d]=parseCSV(text),hi=col(h,'handle','url handle'),ti=col(h,'title'),si=col(h,'sku'),li=col(h,'location');
 let qi=col(h,'available (not editable)','available');if(qi<0)qi=col(h,'wukusy');
 if(hi<0||qi<0)throw new Error('This does not look like a Shopify inventory CSV');
 const ops=[1,2,3].map(n=>col(h,`option${n} value`)),useW=li>=0&&d.some(r=>/wukusy/i.test(r[li])),q={},meta={};
 for(const r of d){if(!r[hi]||(useW&&!/wukusy/i.test(r[li])))continue;
  const v=String(r[qi]??'').replace(/,/g,'').trim();if(!/^-?\d+$/.test(v))continue;
  const sku=(si>=0?r[si]:'').replace(/^'/,'').trim(),k=sku||r[hi]+'|'+ops.map(i=>i>=0?r[i]:'').join('|');
  q[k]=+v;meta[k]=[sku,r[hi],(ti>=0&&r[ti])||r[hi]]}
 if(!Object.keys(q).length)throw new Error('No quantities found in this file');
 return{q,meta}}
function readProducts(text){
 const [h=[],...d]=parseCSV(text),hi=col(h,'handle','url handle'),im=col(h,'image src','product image url'),pr=col(h,'variant price','price');
 if(hi<0||(im<0&&pr<0))throw new Error('This does not look like a Shopify products CSV');
 const out={};for(const r of d){if(!r[hi])continue;const o=out[r[hi]]||={};if(!o.img&&r[im])o.img=r[im];if(!o.price&&r[pr])o.price=r[pr]}return out}
/* storage */
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
function save(snaps){return new Promise((ok,no)=>{const t=db.transaction(['snap','kv'],'readwrite');
 for(const s of snaps)t.objectStore('snap').put(s);t.objectStore('kv').put(real.meta,'meta');t.objectStore('kv').put(real.info,'info');
 t.oncomplete=ok;t.onerror=t.onabort=()=>no(new Error('Could not save. Browser storage may be full.'))})}
async function load(){const t=n=>db.transaction(n).objectStore(n);
 real.snaps=(await req(t('snap').getAll())).sort((a,b)=>a.day.localeCompare(b.day));
 real.meta=await req(t('kv').get('meta'))||{};real.info=await req(t('kv').get('info'))||{};D=demo?D:real;draw()}
/* analytics */
function analyse(){
 const S=D.snaps,n=S.length;rows=[];if(!n)return;
 const end=S[n-1].at,keys=new Set(S.flatMap(s=>Object.keys(s.q)));
 for(const k of keys){const [sku,h,t]=D.meta[k]||[k,k,k],iv=[];
  for(let i=1;i<n;i++){const a=S[i-1].q[k],b=S[i].q[k];if(a===undefined||b===undefined)continue;
   iv.push({at:S[i].at,days:Math.max((S[i].at-S[i-1].at)/DAY,.5),sold:Math.max(a-b,0),re:Math.max(b-a,0)})}
  const within=d=>d?iv.filter(x=>x.at>end-d*DAY+DAY/2):iv,sum=(a,f)=>a.reduce((s,x)=>s+x[f],0);
  const w=within(range),w7=within(7),rate=a=>a.length?sum(a,'sold')/sum(a,'days'):0;
  const now=S[n-1].q[k],prev=S[n-2]?.q[k],vel=rate(w7),recent=rate(iv.slice(-3)),older=rate(iv.slice(-7,-3));
  const before=iv.slice(0,-1),avg=before.length?sum(before,'sold')/before.length:0,last=iv.at(-1);
  rows.push({k,sku,h,t,now:now??null,sold:sum(w,'sold'),re:sum(w,'re'),vel,
   cover:now!==undefined&&vel>0?now/vel:null,mom:iv.length>=4&&older>0?recent/older:null,
   cons:w7.length?w7.filter(x=>x.sold>0).length/w7.length:0,
   price:parseFloat(D.info[h]?.price)||null,gone:now===undefined,soldout:now===0&&prev>0,back:now>0&&prev===0,
   dead:now>0&&iv.length>=2&&sum(iv,'days')>=6.5&&sum(within(7),'sold')===0,
   spike:before.length>=3&&last.at===end&&last.sold>20&&last.sold>5*avg,score:0})}
 const vs=rows.filter(r=>r.vel>0).map(r=>r.vel).sort((a,b)=>a-b);
 const rank=v=>{let l=0,h=vs.length;while(l<h){const m=l+h>>1;vs[m]<=v?l=m+1:h=m}return l/vs.length};
 for(const r of rows)if(r.vel>0&&!r.gone){ 
  r.score=Math.round(45*rank(r.vel)+25*r.cons+15*Math.min((r.mom??1)/2,1)+15*Math.min((r.cover??0)/14,1))}}
/* views */
const VIEWS={all:['Full catalog',r=>!r.gone],watch:['★ Watchlist',r=>watch.has(r.k)],sold:['Selling',r=>r.sold>0],
 scale:['Scale with ads',r=>r.score>=70&&r.cover>=14],risk:['Running out',r=>r.now>0&&r.cover!==null&&r.cover<7],
 rising:['Rising',r=>r.mom>=1.5&&!r.gone],cooling:['Cooling',r=>r.mom!==null&&r.mom<=.5&&!r.gone],
 soldout:['Just sold out',r=>r.soldout],oos:['Out of stock',r=>r.now===0],back:['Back in stock',r=>r.back],
 dead:['Dead stock (7 days)',r=>r.dead],re:['Restocked',r=>r.re>0],spike:['Unusual drop',r=>r.spike],gone:['Removed',r=>r.gone]};
const CARDS=[['scale','🚀 Scale these','Score 70+ with 14+ days of stock. Best ad candidates.','score',r=>r.score+'/100'],
 ['risk','⏳ Running out','Under 7 days of stock. Do not raise ad spend.','vel',r=>Math.ceil(r.cover)+'d left'],
 ['rising','📈 Rising','Last 3 uploads 1.5× faster than before. Test early.','mom',r=>r.mom.toFixed(1)+'×'],
 ['soldout','🛑 Just sold out','Pause ads and hide these on the store.','sold',r=>'0 left'],
 ['cooling','🧊 Cooling','Speed halved. Review price or creative.','sold',r=>r.mom.toFixed(1)+'×'],
 ['back','🔁 Back in stock','Safe to relist and promote again.','now',r=>nf(r.now)],
 ['spike','⚠ Unusual drop','May be a bulk order or correction. Verify first.','sold',r=>'check'],
 ['dead','💤 Dead stock','No movement for 7 days. Skip for ads.','now',r=>nf(r.now)]];
function draw(){
 const S=D.snaps,n=S.length,today=dayKey(new Date()),done=real.snaps.some(s=>s.day===today);
 $('today').textContent=nice(Date.now(),{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
 let streak=0;const have=new Set(real.snaps.map(s=>s.day)),d=new Date();if(!done)d.setDate(d.getDate()-1);
 while(have.has(dayKey(d))){streak++;d.setDate(d.getDate()-1)}
 const last=real.snaps.at(-1);
 $('headline').textContent=!last?'Ready for the first sync':done?"Today is locked in ✓":"Today's upload is pending";
 $('sub').textContent=last?`🔥 ${streak}-day streak · ${real.snaps.length} days saved · last upload ${nice(last.at)}, ${new Date(last.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}. Upload around the same time daily.`:'Export the Wukusy inventory from Shopify and drop it in.';
 $('drop').classList.toggle('done',done);$('upTitle').textContent=done?'SYNCED TODAY':"UPLOAD TODAY'S CSV";$('upSub').textContent=done?'Upload again to replace today':'Tap or drop the Wukusy inventory export';
 $('demoBar').hidden=!demo;$('empty').hidden=n>=1;$('dash').hidden=n<1;
 analyse();if(n<1)return;
 const live=rows.filter(r=>!r.gone),tot=f=>rows.reduce((s,r)=>s+f(r),0),sold=tot(r=>r.sold),re=tot(r=>r.re);
 const rev=tot(r=>r.price?r.sold*r.price:0),priced=rows.some(r=>r.price),stock=live.reduce((s,r)=>s+Math.max(r.now,0),0);
 $('kpis').innerHTML=[['Est. units sold',sold,`${nf(rows.filter(r=>r.sold>0).length)} products moved`],
  priced?['Est. sales value',rev,'at your listed price','₹']:['Restocked units',re,'added by supplier'],
  ['Sell-through',sold+stock?sold/(sold+stock)*100:0,'sold ÷ (sold + current stock)','','%'],
  ['Active products',live.length,`${nf(stock)} units in stock`],
  ['Running out',rows.filter(VIEWS.risk[1]).length,'under 7 days cover'],
  ['Out of stock',rows.filter(r=>r.now===0).length,`${rows.filter(r=>r.soldout).length} new today`]]
  .map(([l,v,s,p='',x=''],i)=>`<div class="kpi" style="animation-delay:${i*70}ms"><span>${l}</span><b data-v="${v}" data-p="${p}" data-x="${x}">${p}${x?v.toFixed(1):nf(v)}${x}</b><small>${s}</small></div>`).join('');
 countUp();trend();
 const top=live.filter(r=>r.sold>0).sort((a,b)=>b.sold-a.sold).slice(0,10);
 $('top').innerHTML=top.map(r=>`<div class="hb" data-k="${esc(r.k)}"><span>${esc(r.t)}</span><div><i style="display:block;width:${r.sold/top[0].sold*100}%"></i></div><em>${nf(r.sold)}</em></div>`).join('')||'<p>No sales in this period.</p>';
 const out=live.filter(r=>r.now<=0).length,low=live.filter(r=>r.now>0&&r.cover!==null&&r.cover<7).length,dead=live.filter(r=>r.dead).length;
 const hs=[['✔ Healthy or too early to tell',live.length-out-low-dead,'good'],['⏳ Low cover',low,'warn'],['✖ Out of stock',out,'bad'],['💤 Dead',dead,'idle']];
 $('health').innerHTML=`<div class="stack">${hs.map(([,v,c])=>v?`<div style="flex:${v};background:var(--${c});min-width:4px"></div>`:'').join('')}</div><div class="legend">${hs.map(([l,v,c])=>`<span><i style="background:var(--${c})"></i>${l}: <b>${nf(v)}</b></span>`).join('')}</div>`;
 $('board').innerHTML=CARDS.map(([v,title,why,key,show],i)=>{const a=rows.filter(VIEWS[v][1]).sort((x,y)=>y[key]-x[key]);
  return `<div class="panel" style="animation-delay:${i*60}ms"><h3>${title} · ${nf(a.length)}</h3><p>${why}</p>${a.slice(0,5).map(r=>`<div class="item" data-k="${esc(r.k)}"><span>${esc(r.t)}</span><b>${show(r)}</b></div>`).join('')||'<p>Nothing here right now.</p>'}${a.length>5?`<button class="more" data-view="${v}">See all</button>`:''}</div>`}).join('');
 page=0;table()}
function countUp(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 document.querySelectorAll('.kpi b').forEach(e=>{const v=+e.dataset.v,{p,x}=e.dataset,t0=performance.now();
  const f=t=>{const k=Math.min((t-t0)/800,1),c=v*(1-(1-k)**3);e.textContent=p+(x?c.toFixed(1):nf(c))+x;if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)})}
function columns(vals,labels,unit){const W=600,H=190,max=Math.max(...vals,1),step=(W-40)/vals.length,bw=Math.max(Math.min(step-2,34),1);
 return `<svg viewBox="0 0 ${W} ${H}" role="img">${[0,.5,1].map(f=>{const y=160-f*140;return `<line x1="36" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="32" y="${y+4}" text-anchor="end">${nf(max*f)}</text>`}).join('')}${vals.map((v,i)=>{const x=40+i*step+(step-bw)/2,h=v/max*140,r=Math.min(4,h,bw/2);
  return `<path class="col" style="animation-delay:${i*20}ms" d="M${x} 160v${-(h-r)}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}v${h-r}z"/><rect x="${40+i*step}" y="15" width="${step}" height="150" fill="transparent" data-tip="${labels[i]}: ${nf(v)} ${unit}"/>`}).join('')}<text x="40" y="180">${labels[0]}</text><text x="${W}" y="180" text-anchor="end">${labels.at(-1)}</text></svg>`}
function trend(){const S=D.snaps.slice(range===1?-8:-(range||90)-1),vals=[],lab=[];
 for(let i=1;i<S.length;i++){let s=0;for(const k in S[i].q){const a=S[i-1].q[k];if(a!==undefined)s+=Math.max(a-S[i].q[k],0)}vals.push(s);lab.push(nice(S[i].at))}
 $('trend').innerHTML=columns(vals,lab,'units')}
const COLS=[['t','Product'],['score','Score'],['now','Stock'],['sold','Sold'],['vel','Per day (7d)'],['cover','Days left'],['mom','Momentum'],['price','Price']];
function list(){const q=$('q').value.toLowerCase(),f=VIEWS[$('view').value][1],[k,dir]=sort;
 return rows.filter(r=>f(r)&&(!q||(r.sku+' '+r.t).toLowerCase().includes(q))).sort((a,b)=>{const x=a[k],y=b[k];
  if(x==null)return y==null?0:1;if(y==null)return -1;return(k==='t'?x.localeCompare(y):x-y)*dir})}
function table(){const a=list(),pages=Math.max(1,Math.ceil(a.length/50));page=Math.min(Math.max(page,0),pages-1);
 $('pg').textContent=`Page ${page+1} of ${pages} · ${nf(a.length)} products`;
 $('head').innerHTML=COLS.map(([k,l])=>`<th data-s="${k}" class="${k==='t'?'l':''}">${l}${sort[0]===k?(sort[1]>0?' ↑':' ↓'):''}</th>`).join('');
 $('body').innerHTML=a.slice(page*50,page*50+50).map(r=>{const img=D.info[r.h]?.img;
  return `<tr data-k="${esc(r.k)}"><td class="l">${img?`<img loading="lazy" alt="" src="${esc(img)}">`:''}${watch.has(r.k)?'★ ':''}${esc(r.t)}<br><small>${esc(r.sku)}</small></td><td><b>${r.score}</b></td><td>${r.now??'–'}</td><td>${nf(r.sold)}</td><td>${r.vel.toFixed(1)}</td><td>${r.cover===null?'–':Math.ceil(r.cover)}</td><td>${r.mom===null?'–':r.mom.toFixed(1)+'×'}</td><td>${r.price?'₹'+nf(r.price):'–'}</td></tr>`}).join('')}
function detail(k){const r=rows.find(x=>x.k===k);if(!r)return;const S=D.snaps.filter(s=>s.q[k]!==undefined).slice(-31),lab=S.map(s=>nice(s.at));
 const sold=S.slice(1).map((s,i)=>Math.max(S[i].q[k]-s.q[k],0));
 $('detail').innerHTML=`<h3>${esc(r.t)}</h3><p>${esc(r.sku)} · score ${r.score}/100 · stock ${r.now??'removed'}</p><h3>Units sold per day</h3>${sold.length?columns(sold,lab.slice(1),'sold'):''}<h3>Stock level</h3>${columns(S.map(s=>Math.max(s.q[k],0)),lab,'in stock')}
 <p><button data-star="${esc(k)}">${watch.has(k)?'★ Remove from watchlist':'☆ Add to watchlist'}</button> <a target="_blank" rel="noopener" href="https://deodap.in/search?q=${encodeURIComponent(r.sku||r.t)}"><button>Open on DeoDap ↗</button></a> <button data-close>Close</button></p>`;
 if(!$('detail').open)$('detail').showModal()}
function makeDemo(){const meta={},info={},snaps=[],q={};let x=7;const rnd=()=>(x=x*16807%2147483647)/2147483647;
 const names=['Kitchen Jar','Car Organizer','Potato Masher','LED Lamp','Water Bottle','Cleaning Brush','Kids Spoon Set','Cable Holder','Chopping Board','Travel Pouch'];
 const P=[...Array(120)].map((_,i)=>{const k='DEMO-'+(1000+i);meta[k]=[k,k,names[i%10]+' #'+(i+1)];info[k]={price:99+Math.floor(rnd()*600)};q[k]=20+Math.floor(rnd()*500);return{k,b:i%6?rnd()**3*30:0,t:.85+rnd()*.3}});
 for(let d=13;d>=0;d--){for(const p of P){q[p.k]=Math.max(0,q[p.k]-Math.round(p.b*p.t**(13-d)*(.5+rnd())));if(rnd()<.02)q[p.k]+=200}
  const at=Date.now()-d*DAY;snaps.push({at,day:dayKey(new Date(at)),q:{...q}})}
 return{snaps,meta,info}}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
/* events */
async function upload(file){const {q,meta}=readInventory(await file.text());
 const now=new Date(),past=$('past').value,at=past?new Date(past+'T'+now.toTimeString().slice(0,8)):now;
 if(at>now)throw new Error('Date cannot be in the future');
 const day=dayKey(at),count=Object.keys(q).length,prev=real.snaps.at(-1);
 if(prev&&count<Object.keys(prev.q).length*.7&&!confirm(`This file has only ${count} products against ${Object.keys(prev.q).length} last time. It may be a partial export. Save anyway?`))return;
 if(real.snaps.some(s=>s.day===day)&&!confirm(`Replace the data already saved for ${day}?`))return;
 Object.assign(real.meta,meta);await save([{day,at:at.getTime(),q}]);$('past').value='';demo=false;D=real;
 navigator.storage?.persist?.();await load();window.celebrate?.();toast(`Saved ${nf(count)} products for ${nice(at)}`)}
const safe=fn=>async(...a)=>{try{await fn(...a)}catch(e){toast(e.message)}};
function pick(id,fn){$(id).onchange=safe(async e=>{const f=e.target.files[0];e.target.value='';if(f)await fn(f)})}
pick('inv',upload);
pick('prod',async f=>{Object.assign(real.info,readProducts(await f.text()));await save([]);demo=false;D=real;draw();toast('Images and prices added')});
pick('rs',async f=>{const b=JSON.parse(await f.text());if(!Array.isArray(b.snaps))throw new Error('Not a backup file');
 Object.assign(real.meta,b.meta);Object.assign(real.info,b.info);
 const snaps=b.snaps.map(s=>{if(s.q)return s;const q={};for(const[k,v]of Object.entries(s.items)){q[k]=v.q;real.meta[k]=[v.sku,v.h,v.t]}return{day:dayKey(new Date(s.at)),at:s.at,q}});
 await save(snaps);demo=false;await load();toast('Backup restored')});
['dragover','dragleave','drop'].forEach(t=>$('drop').addEventListener(t,e=>{e.preventDefault();$('drop').classList.toggle('over',t==='dragover');if(t==='drop'&&e.dataTransfer.files[0])safe(upload)(e.dataTransfer.files[0])}));
$('bk').onclick=()=>download(`pulse-backup-${dayKey(new Date())}.json`,JSON.stringify({v:2,...real}),'application/json');
$('del').onclick=safe(async()=>{const s=real.snaps.at(-1);if(s&&confirm(`Delete the data for ${s.day}?`)){await req(db.transaction('snap','readwrite').objectStore('snap').delete(s.day));demo=false;await load()}});
$('exp').onclick=()=>{const c=v=>{v=String(v??'');if(/^[=+\-@]/.test(v)&&isNaN(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 download('pulse-report.csv','\uFEFF'+[['SKU','Title','Score','Stock','Sold','Per day','Days left','Momentum','Price'],...list().map(r=>[r.sku,r.t,r.score,r.now,r.sold,r.vel.toFixed(2),r.cover===null?'':Math.ceil(r.cover),r.mom?.toFixed(2),r.price])].map(r=>r.map(c).join(',')).join('\n'),'text/csv')};
$('view').innerHTML=Object.entries(VIEWS).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');
$('q').oninput=$('view').onchange=()=>{page=0;table()};
$('prev').onclick=()=>{page--;table()};$('next').onclick=()=>{page++;table()};
$('gear').onclick=()=>$('settings').showModal();
$('demoBtn').onclick=()=>{demo=true;D=makeDemo();draw()};$('exitDemo').onclick=()=>{demo=false;D=real;draw()};
document.addEventListener('click',e=>{const t=e.target.closest('[data-r],[data-s],[data-view],[data-k],[data-star],[data-close]');if(!t)return;const d=t.dataset;
 if(d.r!==undefined){range=+d.r;document.querySelectorAll('#range button').forEach(b=>b.classList.toggle('on',b===t));draw()}
 else if(d.s){sort=[d.s,sort[0]===d.s?-sort[1]:(d.s==='t'||d.s==='cover'?1:-1)];table()}
 else if(d.view){$('view').value=d.view;page=0;table();$('view').scrollIntoView({behavior:'smooth'})}
 else if(d.star!==undefined){watch.has(d.star)?watch.delete(d.star):watch.add(d.star);ls.set('watch',JSON.stringify([...watch]));table();detail(d.star)}
 else if(d.close!==undefined)$('detail').close();else if(d.k!==undefined)detail(d.k)});
document.addEventListener('pointermove',e=>{const t=e.target.dataset?.tip,tip=$('tip');if(!t){tip.style.display='none';return}
 (e.target.closest('dialog')||document.body).appendChild(tip);tip.textContent=t;tip.style.display='block';tip.style.left=Math.min(e.clientX+12,innerWidth-150)+'px';tip.style.top=e.clientY-34+'px'});
function theme(t){document.documentElement.dataset.theme=t;ls.set('theme2',t);document.querySelector('meta[name=theme-color]').content=t==='light'?'#f7f5ff':'#07060f'}
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='light'?'dark':'light');
theme(ls.get('theme2')||'dark');
const open=indexedDB.open('homoora-pulse',1);
open.onupgradeneeded=()=>{open.result.createObjectStore('snap',{keyPath:'day'});open.result.createObjectStore('kv')};
open.onsuccess=()=>{db=open.result;safe(load)()};open.onerror=()=>toast('Storage is blocked. Do not use private browsing.');
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
