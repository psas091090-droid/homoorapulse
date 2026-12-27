(()=>{
const C=window.PULSE_CONFIG||{};if(!C.url||!C.key)return;
const base=C.url.replace(/\/+$/,'');
let ses=JSON.parse(ls.get('pulseSession')||'null'),busy=false,again=false;
const btn=document.createElement('button');btn.id='cloud';document.querySelector('header .sp').after(btn);
const dlg=document.createElement('dialog');dlg.innerHTML=`<form id="login" style="display:grid;gap:10px"><h3>Cloud sync</h3><p>Sign in once on this device. Your days are then saved to the cloud automatically.</p><input id="em" type="email" placeholder="Email" autocomplete="username" required><input id="pw" type="password" placeholder="Password" autocomplete="current-password" required><button class="pri">Sign in</button><button type="button" id="later">Not now</button><button type="button" id="out">Sign out</button></form>`;document.body.appendChild(dlg);
const status=t=>btn.textContent='☁ '+t;
const keep=s=>{ses=s;ls.set('pulseSession',JSON.stringify(s))};
async function auth(type,body){const r=await fetch(`${base}/auth/v1/token?grant_type=${type}`,{method:'POST',headers:{apikey:C.key,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error_description||j.msg||'Sign in failed');e.code=r.status;throw e}
 keep({token:j.access_token,refresh:j.refresh_token,until:Date.now()+(j.expires_in-60)*1000})}
async function api(path,opt={}){if(Date.now()>ses.until)await auth('refresh_token',{refresh_token:ses.refresh});
 const r=await fetch(`${base}/rest/v1/${path}`,{...opt,headers:{apikey:C.key,Authorization:'Bearer '+ses.token,'Content-Type':'application/json',...opt.headers}});
 if(!r.ok)throw new Error('Cloud error '+r.status);const t=await r.text();return t?JSON.parse(t):null}
const upsert=(table,key,row)=>api(`${table}?on_conflict=${key}`,{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(row)});
const store=(n,m='readonly')=>db.transaction(n,m).objectStore(n);
const baseSave=save;
async function sync(){
 if(!ses){status('Sign in');return}
 if(busy){again=true;return}busy=true;status('Syncing…');
 try{
  const remote=await api('pulse_days?select=day,at,saved,deleted&order=day');
  const cloudKv=Object.fromEntries((await api('pulse_kv?select=k,v')).map(x=>[x.k,x.v]));
  const local=new Map((await req(store('snap').getAll())).map(s=>[s.day,s]));
  const meta=await req(store('kv').get('meta'))||{},info=await req(store('kv').get('info'))||{};
  Object.assign(real.meta,cloudKv.meta,meta);Object.assign(real.info,cloudKv.info,info);
  const pull=[];let changed=false;
  for(const r of remote){const l=local.get(r.day);local.delete(r.day);
   if(l&&(l.saved||0)>=r.saved){if((l.saved||0)>r.saved)local.set(r.day,l);continue}
   if(r.deleted){if(l){await req(store('snap','readwrite').delete(r.day));changed=true}continue}
   const [full]=await api(`pulse_days?select=day,at,saved,q&day=eq.${r.day}`);if(full){pull.push(full);changed=true}}
  if(changed||Object.keys(real.meta).length>Object.keys(meta).length||Object.keys(real.info).length>Object.keys(info).length){await baseSave(pull);await load()}
  for(const s of local.values())await upsert('pulse_days','day',{day:s.day,at:s.at,saved:s.saved||0,q:s.q,deleted:false});
  if(local.size||ls.get('pulseDirty')){await upsert('pulse_kv','k',[{k:'meta',v:real.meta},{k:'info',v:real.info}]);ls.set('pulseDirty','')}
  status('Synced')
 }catch(e){status(navigator.onLine?'Sync failed':'Offline');if(e.code===400||e.code===401){keep(null);status('Sign in')}else toast(e.message+'. Data is safe on this device.')}
 busy=false;if(again){again=false;sync()}}
save=async snaps=>{for(const s of snaps)s.saved=Date.now();await baseSave(snaps);ls.set('pulseDirty','1');sync()};
$('del').onclick=safe(async()=>{const s=real.snaps.at(-1);if(!s||!confirm(`Delete the data for ${s.day}?`))return;
 if(!ses)throw new Error('Sign in to cloud sync before deleting');
 await upsert('pulse_days','day',{day:s.day,at:s.at,saved:Date.now(),q:null,deleted:true});
 await req(store('snap','readwrite').delete(s.day));demo=false;await load();sync()});
btn.onclick=()=>{$('em').hidden=$('pw').hidden=!!ses;$('em').required=$('pw').required=!ses;dlg.querySelector('.pri').hidden=!!ses;$('out').hidden=!ses;dlg.showModal();if(ses)sync()};
$('later').onclick=()=>dlg.close();$('out').onclick=()=>{keep(null);dlg.close();status('Sign in')};
$('login').onsubmit=safe(async e=>{e.preventDefault();try{await auth('password',{email:$('em').value,password:$('pw').value})}catch(x){dlg.close();throw x}$('pw').value='';dlg.close();sync()});
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
status(ses?'Syncing…':'Sign in');
const wait=setInterval(()=>{if(db){clearInterval(wait);sync()}},200);
})();
