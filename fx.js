(()=>{
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const PAL=['#8b5cff','#1ba3c0','#6f9a14','#d9487f','#c4860c','#77738f'];
document.querySelector('#boot h2').innerHTML=[...'HOMOORA PULSE'].map((c,i)=>`<span style="animation-delay:${.3+i*.05}s">${c}</span>`).join('');
setTimeout(()=>$('boot').remove(),2300);
/* 3D particle globe */
const cv=$('space'),x=cv.getContext('2d'),N=260;
const pts=[...Array(N)].map((_,i)=>{const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.39996;return[Math.cos(a)*r,y,Math.sin(a)*r]});
let W,H,mx=0,my=0;const size=()=>{W=cv.width=innerWidth;H=cv.height=innerHeight;if(calm)frame(0)};
function frame(t){x.clearRect(0,0,W,H);const light=document.documentElement.dataset.theme==='light',cols=light?['#6b3fd4','#c2277d','#e8384f']:['#c6ff4a','#38e1ff','#8b5cff'];
 const a=t/9000+mx*.4,b=.35+my*.3,R=Math.min(W,H)*.55,cx=W*.78,cy=H*.3;
 pts.forEach(([px,py,pz],i)=>{const X=px*Math.cos(a)-pz*Math.sin(a),Z=px*Math.sin(a)+pz*Math.cos(a),Y=py*Math.cos(b)-Z*Math.sin(b),Z2=py*Math.sin(b)+Z*Math.cos(b),s=2.4/(2.4-Z2);
  x.globalAlpha=.12+(Z2+1)*.22;x.fillStyle=cols[i%3];x.beginPath();x.arc(cx+X*R*s,cy+Y*R*s,1.4*s,0,7);x.fill()});
 x.globalAlpha=1;if(!calm)requestAnimationFrame(frame)}
addEventListener('resize',size);size();if(!calm)requestAnimationFrame(frame);
/* 3D tilt */
if(!calm&&matchMedia('(hover:hover)').matches){let cur;
 addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5;
  const el=e.target.closest?.('.kpi,.board .panel,.pies .panel,.hero');if(cur&&cur!==el)cur.style.transform='';cur=el;if(!el)return;
  const r=el.getBoundingClientRect(),k=el.classList.contains('hero')?3:8;
  el.style.transform=`perspective(800px) rotateY(${((e.clientX-r.left)/r.width-.5)*k}deg) rotateX(${-((e.clientY-r.top)/r.height-.5)*k}deg) translateY(-3px)`})}
window.celebrate=()=>{if(calm)return;for(let i=0;i<90;i++){const e=document.createElement('i');e.className='confetti';e.style.cssText=`left:${Math.random()*100}vw;background:${['#c6ff4a','#38e1ff','#8b5cff'][i%3]};animation-delay:${Math.random()*.6}s`;document.body.appendChild(e);setTimeout(()=>e.remove(),3300)}};
/* charts */
function donut(id,parts,unit){const tot=parts.reduce((s,p)=>s+p[1],0);if(!tot){$(id).innerHTML='<p>No data in this period.</p>';return}
 let off=0;const seg=parts.map(([l,v,c])=>{if(!v)return'';const p=v/tot*100,gap=p>2?.8:0;
  const s=`<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${c}" stroke-width="7" stroke-dasharray="${p-gap} ${100-p+gap}" stroke-dashoffset="${25-off}" data-tip="${esc(l)}: ${nf(v)} (${p.toFixed(1)}%)"/>`;off+=p;return s}).join('');
 $(id).innerHTML=`<svg class="pie" viewBox="0 0 42 42">${seg}<text x="21" y="22" text-anchor="middle">${nf(tot)}</text><text x="21" y="28" text-anchor="middle" style="font-size:3px">${unit}</text></svg>`+
  parts.map(([l,v,c])=>`<div class="key"><span><i style="background:${c}"></i>${esc(l)}</span><b>${(v/tot*100).toFixed(0)}%</b></div>`).join('')}
const LOW=50;
function dayOne(live){
 const units=live.reduce((s,r)=>s+Math.max(r.now,0),0),out=live.filter(r=>r.now<=0),low=live.filter(r=>r.now>0&&r.now<LOW),priced=live.some(r=>r.price);
 $('kpis').innerHTML=[['Units in stock',units],['Products',live.length],['In stock',live.length-out.length],['Low stock (under 50)',low.length],['Out of stock',out.length],
  priced?['Stock value',live.reduce((s,r)=>s+Math.max(r.now,0)*(r.price||0),0),'₹']:['Average per product',live.length?units/live.length:0]]
  .map(([l,v,p=''])=>`<div class="kpi"><span>${l}</span><b data-v="${v}" data-p="${p}" data-x="">${p}${nf(v)}</b><small>from today's upload</small></div>`).join('');
 countUp();
 $('trend').innerHTML='<p>Sales appear after the next daily upload.</p>';
 const by=[...live].sort((a,b)=>b.now-a.now),top=by.slice(0,10),max=Math.max(top[0]?.now||0,1);
 $('top').innerHTML=top.map(r=>`<div class="hb" data-k="${esc(r.k)}"><span>${esc(r.t)}</span><div><i style="display:block;width:${Math.max(r.now,0)/max*100}%"></i></div><em>${nf(r.now)}</em></div>`).join('');
 donut('pieShare',[...by.slice(0,5).map((r,i)=>[r.t,Math.max(r.now,0),PAL[i]]),['All others',by.slice(5).reduce((s,r)=>s+Math.max(r.now,0),0),PAL[5]]],'units');
 donut('piePH',[['✔ 50 units or more',live.length-out.length-low.length,'#0ca30c'],['⏳ Under 50 units',low.length,'#fab219'],['✖ Out of stock',out.length,'#d03b3b']],'products');
 donut('pieBand',[['1 to 49 units',1,50],['50 to 199',50,200],['200 to 999',200,1000],['1000 and above',1000,1e12]].map(([l,a,b],i)=>[l,live.filter(r=>r.now>=a&&r.now<b).length,PAL[i]]),'products');
 $('map').innerHTML='<p>The map appears after the next daily upload.</p>';
 $('board').innerHTML=[['✖ Out of stock','Do not advertise these.',out],['⏳ Low stock','Under 50 units left.',[...low].sort((a,b)=>a.now-b.now)],['📦 Highest stock','Plenty available.',by]]
  .map(([t,w,a])=>`<div class="panel"><h3>${t} · ${nf(a.length)}</h3><p>${w}</p>${a.slice(0,5).map(r=>`<div class="item" data-k="${esc(r.k)}"><span>${esc(r.t)}</span><b>${nf(r.now)}</b></div>`).join('')||'<p>Nothing here.</p>'}</div>`).join('')}
let wasOne=false;
function extras(){const n=D.snaps.length;if(!n)return;const live=rows.filter(r=>!r.gone),one=n===1;
 $('range').hidden=one;
 $('trendT').textContent=one?'Daily sales':'Estimated units sold per day';$('topT').textContent=one?'Top 10 by stock':'Top 10 movers';
 $('shareT').textContent=one?'Stock share by product':'Sales share by product';$('boardT').innerHTML=one?'Stock board':'Decision board <small>based on the last 7 days</small>';
 if(one!==wasOne){sort=one?['now',-1]:['score',-1];wasOne=one;table()}
 if(one){dayOne(live);$('bandT').textContent='Products by stock size'}
 if(!one){const s=live.filter(r=>r.sold>0).sort((a,b)=>b.sold-a.sold),share=s.slice(0,5).map((r,i)=>[r.t,r.sold,PAL[i]]),rest=s.slice(5).reduce((a,r)=>a+r.sold,0);
 if(rest)share.push(['All others',rest,PAL[5]]);donut('pieShare',share,'units sold');
 const out=live.filter(r=>r.now<=0).length,low=live.filter(r=>r.now>0&&r.cover!==null&&r.cover<7).length,dead=live.filter(r=>r.dead).length;
 donut('piePH',[['✔ Healthy or too early',live.length-out-low-dead,'#0ca30c'],['⏳ Low cover',low,'#fab219'],['✖ Out of stock',out,'#d03b3b'],['💤 Dead',dead,'#77738f']],'products');
 const priced=live.some(r=>r.price),bands=priced?[['Under ₹200',0,200],['₹200 to 399',200,400],['₹400 to 599',400,600],['₹600 and above',600,1e12]]:[['Stock under 50',0,50],['50 to 199',50,200],['200 to 999',200,1000],['1000 and above',1000,1e12]];
 $('bandT').textContent=priced?'Sales by price band':'Sales by stock size';
 donut('pieBand',bands.map(([l,a,b],i)=>[l,live.reduce((t,r)=>{const v=priced?r.price:r.now;return v!==null&&v>=a&&v<b?t+r.sold:t},0),PAL[i]]),'units sold');
 const m=live.filter(r=>r.vel>0&&r.cover!==null).sort((a,b)=>b.vel-a.vel).slice(0,300),max=Math.max(...m.map(r=>r.vel),1);
 const X=c=>50+Math.min(c,42)/42*530,Y=v=>260-Math.sqrt(v/max)*240;
 $('map').innerHTML=m.length?`<svg viewBox="0 0 600 300"><rect x="50" y="20" width="${X(7)-50}" height="240" fill="#d03b3b" opacity=".1"/><rect x="${X(14)}" y="20" width="${580-X(14)}" height="240" fill="#0ca30c" opacity=".1"/>
  <line x1="50" x2="580" y1="260" y2="260" stroke="var(--line)"/><line x1="50" x2="50" y1="20" y2="260" stroke="var(--line)"/>
  <text x="54" y="14">RESTOCK RISK</text><text x="576" y="14" text-anchor="end">SAFE TO SCALE</text><text x="315" y="293" text-anchor="middle">Days of stock left</text><text x="14" y="140" transform="rotate(-90 14 140)" text-anchor="middle">Units sold per day</text>
  ${[0,7,14,28,42].map(d=>`<text x="${X(d)}" y="275" text-anchor="middle">${d}${d===42?'+':''}</text>`).join('')}<text x="44" y="24" text-anchor="end">${nf(max)}</text><text x="44" y="264" text-anchor="end">0</text>
  ${m.map((r,i)=>`<circle cx="${X(r.cover).toFixed(1)}" cy="${Y(r.vel).toFixed(1)}" r="5" style="animation-delay:${Math.min(i*6,900)}ms" data-k="${esc(r.k)}" data-tip="${esc(r.t.slice(0,28))}: ${r.vel.toFixed(1)}/day"/>`).join('')}</svg>`:'<p>No sales yet.</p>';}
 const S=D.snaps;$('log').innerHTML=S.slice(-60).map((c,j)=>{const i=S.length-Math.min(S.length,60)+j,p=S[i-1];let st=0,sold=0,re=0,so=0;
  for(const k in c.q){st+=Math.max(c.q[k],0);const a=p?.q[k];if(a===undefined)continue;const d=c.q[k]-a;d<0?sold-=d:re+=d;if(c.q[k]===0&&a>0)so++}
  return `<tr><td class="l">${nice(c.at,{weekday:'short',day:'numeric',month:'short'})}</td><td>${nf(Object.keys(c.q).length)}</td><td>${nf(st)}</td><td>${p?nf(sold):'–'}</td><td>${p?nf(re):'–'}</td><td>${p?so:'–'}</td></tr>`}).reverse().join('')}
const base=draw;draw=function(){base();extras()};
if(db)draw();
})();
