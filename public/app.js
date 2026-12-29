import{PLACES,LOCS}from'./places.js';
// One page, two uses: / is the public inspection form, /admin is the SHE administrator's view of every record.
const ADMIN=location.pathname.replace(/\/$/,'')==='/admin';
// Item ids (i1..i25) and location ids are keys of saved data: keep them.
const ITEMS=[['Triangular bandages 130cm x 90cm x 90cm',5],['Sterile eye pads',2],['Non-sterile 4x4" gauze pads',1],['Sterile 4x4" gauze pads',1],['Sterile 10x10" gauze pads',1],['Elastic bandage',1],['Roller bandages 7.5 cm',4],['Roller bandages 3 cm',4],['Roller bandages 2.5 cm',4],['Cold pack compress gel',1],['Burn sheet/dressing',1],['Pairs of gloves (disposable/non sterile)',1],['Stainless steel bandage scissors',1],['Adhesive tape',1],['Sterile multi-trauma dressing/gauze',1],['Alcohol prep pads',1],['Cetavlon (Bacidin)',1],['Cotton buds',1],['Barrier device for CPR (pocket mask, face shield)',1],['Elastoplasts/sterile adhesive dressing',10],['Safety pin for triangular bandages',2],['Thermometer',1],['First Aid Manual',1],['Waterproof Waste Bag',1],['Inventory of box contents (Checklist)',1]].map(([n,q],i)=>({k:'i'+(i+1),no:i+1,n,q}));
const OLDQ={jan:'01',apr:'04',jul:'07',oct:'10'}; // records made before dates were picked are <loc>-<year>-<quarter>
const MON=['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'],DAY=['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'];
const $=i=>document.getElementById(i),p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),dmy=s=>s?s.split('-').reverse().join('/'):'';
const now=new Date();
const subOf=k=>PLACES.find(s=>s.k===k),brOf=(k,b)=>subOf(k)?.branches.find(x=>x.k===b);
const isD=t=>/^\d{4}-\d\d-\d\d$/.test(t||'');
let v={sub:'',br:'',loc:'',d:iso(now),y:now.getFullYear()},yr=v.y,filt='all',ready=false,ro=false,sending=false,unsent=[];
try{const l=JSON.parse(sessionStorage.getItem('fa-place'));if(l&&subOf(l.sub)){v.sub=l.sub;if(brOf(l.sub,l.br)){v.br=l.br;if(LOCS[l.loc]?.br===brOf(l.sub,l.br))v.loc=l.loc}}const d=sessionStorage.getItem('fa-date');if(isD(d)){v.d=d;yr=v.y=+d.slice(0,4)}}catch{}

// Store: checks/<loc>-<yyyy-mm-dd> {items,by,date,sig,done}; sheets/<loc>-<year> {exp,rem}
const data={checks:{},sheets:{}},pend={},busy={};
const isO=o=>o&&typeof o==='object'&&!Array.isArray(o);
const merge=(a,b)=>{const r={...(isO(a)?a:{})};for(const k in b)r[k]=isO(b[k])?merge(r[k],b[k]):b[k];return r};
const get=(c,id)=>{const p=c+'/'+id;let o=data[c][id]||{};if(busy[p])o=merge(o,busy[p]);if(pend[p])o=merge(o,pend[p]);return o};
const timers={};
function put(c,id,patch,wait=0){if(!ready||ro||!v.loc)return;const p=c+'/'+id;pend[p]=merge(pend[p],patch);clearTimeout(timers[p]);timers[p]=setTimeout(()=>flush(c,id),wait);draw()}
const say=m=>({message:m});
async function api(path,body){let r,o={};try{r=await fetch('/api/'+path,{...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(40000)});o=await r.json().catch(()=>({}))}catch{throw say('Tiada sambungan ke server. Semak internet anda dan cuba lagi.')}
 if(!r.ok)throw{...say(o.error||'Ralat pada server. Cuba lagi sebentar.'),code:o.code};return o}
// Public form: unfinished and submitted forms stay on this device. draft = expiry dates and remarks not sent yet, sent = remarks already sent.
const mine={checks:{},draft:{},sent:{}};let kit={};
function keep(){try{localStorage.setItem('fa-forms',JSON.stringify({...mine,checks:data.checks}))}catch{note('Pelayar ini tidak dapat menyimpan borang separuh siap. Jangan tutup halaman sebelum menghantar.')}}
function blend(){const o={};for(const id of new Set([...Object.keys(kit),...Object.keys(mine.draft),...Object.keys(mine.sent)]))o[id]=merge(merge({rem:mine.sent[id]?.rem||{}},{exp:kit[id]?.exp||{}}),mine.draft[id]||{});data.sheets=o}
let saves=0;
async function flush(c,id,again){const p=c+'/'+id;if(busy[p]||!pend[p])return;const b=busy[p]=pend[p];delete pend[p];
 try{if(ADMIN){saves++;const o=await api('admin',{action:'save',col:c,id,patch:b});saves++;data[c][id]=o.data;if(o.emailed===false){unsent=[...new Set([...unsent,id])]}else if(o.emailed)unsent=unsent.filter(x=>x!==id)}
  else if(c==='checks'){data.checks[id]=merge(data.checks[id],b);keep()}else{mine.draft[id]=merge(mine.draft[id],b);blend();keep()}
  delete busy[p]}
 catch(e){delete busy[p];
  if(e?.code==='bad'||e?.code==='config'){toast(e.message)}
  else{pend[p]=merge(b,pend[p]);if(e?.code==='login')return door('Sesi tamat. Log masuk semula; perubahan terakhir masih ada.');
   if(!again)timers[p]=setTimeout(()=>flush(c,id,true),2000);else note('Perubahan terakhir belum disimpan. Semak sambungan internet, kemudian ubah semula mana-mana item untuk cuba lagi.')}
  draw();return}
 if(pend[p])flush(c,id);draw()}
addEventListener('pagehide',()=>{for(const p in pend){const[c,id]=p.split('/');flush(c,id)}});
function note(t){$('note').hidden=!t;$('note').firstChild.textContent=t||''}

// Every inspection of a location, oldest first: {id,d,c}
function recs(l){const ids=new Set(Object.keys(data.checks));for(const p of[...Object.keys(pend),...Object.keys(busy)])if(p.startsWith('checks/'))ids.add(p.slice(7));
 const o={},old=[];for(const id of ids){if(!id.startsWith(l+'-'))continue;const t=id.slice(l.length+1),c=get('checks',id);if(isD(t))o[t]={id,d:t,c};else if(/^\d{4}-(jan|apr|jul|oct)$/.test(t))old.push([id,t,c])}
 for(const[id,t,c]of old){const f=t.slice(0,5)+OLDQ[t.slice(5)]+'-01',d=isD(c.date)&&!o[c.date]?c.date:f;if(!o[d])o[d]={id,d,c}}
 return Object.values(o).sort((a,b)=>a.d<b.d?-1:1)}
const real=x=>!!(sum(x.c).n||x.c.done||x.c.by||x.c.sig?.length),recY=(l,y)=>recs(l).filter(x=>real(x)&&+x.d.slice(0,4)===y);
const cls=c=>{const t=sum(c),b=t.low+t.no;return c.done?(b?'iss':'done'):'part'},txt=c=>{const t=sum(c),b=t.low+t.no;return c.done?(b?b+' isu':'Lengkap'):t.n+'/25'};
const cid=()=>recs(v.loc).find(x=>x.d===v.d)?.id??`${v.loc}-${v.d}`,sid=(l=v.loc,y=v.y)=>`${l}-${y}`;
const putc=(patch,wait)=>put('checks',cid(),{date:v.d,...patch},wait);
// An expiry date carries over from earlier years until it is changed
const exp=(k,l=v.loc,Y=v.y)=>{for(let y=Y;y>Y-6;y--){const e=get('sheets',`${l}-${y}`).exp?.[k];if(e!=null)return String(e)}return''};
const xs=d=>{if(!d)return 2;const t=new Date(),n=new Date(t);n.setDate(n.getDate()+90);return d<iso(t)?0:d<=iso(n)?1:2};
const st=(c,k)=>{const s=c.items?.[k]?.s;return['ok','low','no'].includes(s)?s:''};
const sum=c=>{const r={ok:0,low:0,no:0};for(const i of ITEMS){const s=st(c,i.k);if(s)r[s]++}r.n=r.ok+r.low+r.no;return r};
const locN=()=>LOCS[v.loc]?.n??'',where=()=>{const l=LOCS[v.loc];return l?[['Subsidiari',l.sub.n],['Cawangan',l.br.n],['Lokasi pemeriksaan',l.n]]:[]},long=t=>{const[y,m,d]=t.split('-').map(Number);return`${DAY[new Date(y,m-1,d).getDay()]}, ${d} ${MON[m-1]} ${y}`};
const val=(e,x)=>{if(e!==document.activeElement&&e.value!==x)e.value=x};

// Subsidiary, then branch, then location: each list holds only what belongs to the choice before it
function opts(e,first,list,on){const h=`<option value="">${first}</option>`+list.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');if(e.dataset.h!==h){e.innerHTML=h;e.dataset.h=h}if(e.value!==on)e.value=on;e.disabled=!list.length}
function chooser(){const s=subOf(v.sub),b=brOf(v.sub,v.br),nam=x=>[x.k,x.n];
 opts($('sub'),'Pilih subsidiari',PLACES.map(nam),v.sub);opts($('br'),'Pilih cawangan',(s?.branches||[]).map(nam),v.br);opts($('loc'),b&&!b.locs.length?'Belum ditetapkan':'Pilih lokasi',b?.locs||[],v.loc);
 $('pick').hidden=!!v.loc;$('pick').textContent=!s?'Pilih subsidiari untuk mula.':!b?'Pilih cawangan.':b.locs.length?'Pilih lokasi pemeriksaan untuk buka checklist.':`Senarai lokasi untuk ${b.n} belum ditetapkan. Hubungi admin SHE.`;
 $('stick').hidden=$('mn').hidden=!v.loc}
$('list').innerHTML=ITEMS.map(i=>`<li data-k="${i.k}"><span class="no">${i.no}</span><div class="nm">${i.n}<small>${i.q?'Kuantiti diperlukan: '+i.q:'Kuantiti tidak dinyatakan dalam borang'}</small></div>
<div class="seg" role="group" aria-label="Status item ${i.no}"><button data-s="ok">Cukup</button><button data-s="low">Kurang</button><button data-s="no">Tiada</button></div>
<button class="tg" aria-controls="x-${i.k}" aria-label="Tarikh luput dan catatan, item ${i.no}"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l6 6 6-6"/></svg></button>
<div class="ex" id="x-${i.k}"><label class="n" hidden>Baki ada<input id="n-${i.k}" data-t="n" type="number" min="0" inputmode="numeric"></label><label class="d"><span>Tarikh luput</span><input id="e-${i.k}" data-t="exp" type="date"></label><label class="r">Catatan<input id="r-${i.k}" data-t="rem" maxlength="200"></label></div></li>`).join('');
const rows=[...$('list').children],opened=new Set();let asking=false;

function issues(c){return ITEMS.flatMap(i=>{const s=st(c,i.k),x=xs(exp(i.k)),o=[],n=c.items?.[i.k]?.n;
 if(s==='no')o.push(['no2','Tiada']);if(s==='low')o.push(['lo2','Kurang'+(n!=null&&n!==''?`, ada ${n}${i.q?' daripada '+i.q:''}`:'')]);
 if(x===0)o.push(['no2','Luput '+dmy(exp(i.k))]);if(x===1)o.push(['lo2','Hampir luput '+dmy(exp(i.k))]);return o.length?[{i,o}]:[]})}

function draw(){const c=get('checks',cid()),sh=get('sheets',sid()),lock=!ready||ro||sending||!v.loc,dn=!!c.done,s=sum(c),is=issues(c),isK=new Set(is.map(x=>x.i.k));
 chooser();$('dtx').textContent=long(v.d);if(!$('cal').hidden)days();
 $('ttl').innerHTML=`${locN()}<em>, ${dmy(v.d)}</em> <span><b class="m" style="font-weight:500">${dmy(v.d)} · </b>${s.n}/25<em> disemak</em></span>`;$('toiss').hidden=!is.length;$('toiss').textContent=is.length+' isu';
 $('mt').innerHTML=[['ok',s.ok],['low',s.low],['bad',s.no]].map(([a,n])=>`<i style="width:${n*4}%;background:var(--${a})"></i>`).join('');
 const f=$('find').value.trim().toLowerCase();let shown=0;
 rows.forEach((r,j)=>{const i=ITEMS[j],a=st(c,i.k),e=exp(i.k),x=xs(e);
  for(const b of r.querySelectorAll('.seg button')){b.setAttribute('aria-pressed',b.dataset.s===a);b.disabled=lock||dn}
  const n=$('n-'+i.k),d=$('e-'+i.k),m=$('r-'+i.k);n.parentNode.hidden=a!=='low';n.disabled=lock||dn;d.disabled=m.disabled=lock;
  val(n,String(c.items?.[i.k]?.n??''));val(d,e);val(m,String(sh.rem?.[i.k]??''));
  // Details stay open once they hold something or the item has an issue
  const must=isK.has(i.k)||!!e||!!sh.rem?.[i.k],op=must||opened.has(i.k)||r.lastElementChild.contains(document.activeElement),g=r.querySelector('.tg');
  r.lastElementChild.hidden=!op;g.setAttribute('aria-expanded',op);g.style.visibility=must?'hidden':'';
  r.className='x'+x;d.previousSibling.textContent=['Sudah luput','Hampir luput','Tarikh luput'][x];
  r.hidden=!((!f||(i.no+' '+i.n).toLowerCase().includes(f))&&(filt==='all'||(filt==='todo'?!a:isK.has(i.k))||r.contains(document.activeElement)));if(!r.hidden)shown++});
 $('none').hidden=shown>0;for(const b of $('fl').children)b.setAttribute('aria-pressed',b.dataset.f===filt);
 const left=25-s.n;if(lock||dn||!left)asking=false;$('rest').hidden=asking||dn||!left;$('rest').disabled=lock;$('rest').textContent=`Tandakan baki ${left} item sebagai cukup`;$('ask').hidden=!asking;$('askt').textContent=`Adakah anda sudah memeriksa ${left} item ini dalam peti? Nombor `+ITEMS.filter(i=>!st(c,i.k)).map(i=>i.no).join(', ')+'.';$('yes').textContent=`Ya, tandakan ${left} item`;
 const u=$('iss');u.replaceChildren(...is.map(({i,o})=>{const l=document.createElement('li'),b=document.createElement('b');b.textContent=i.no+'. '+i.n;l.append(b);o.forEach(([k,t])=>{const p=document.createElement('div');p.className=k;p.textContent=t;l.append(p)});return l}));
 if(!is.length){const l=document.createElement('li');l.textContent=s.n?'Tiada isu direkodkan setakat ini.':'Item yang kurang, tiada atau hampir luput (90 hari) akan tersenarai di sini.';u.append(l)}
 $('copy').hidden=!is.length;
 val($('by'),String(c.by??''));$('sd').innerHTML=[...where(),['Tarikh pemeriksaan',dmy(v.d)]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('');$('by').disabled=$('clr').disabled=lock||dn;
 const sg=Array.isArray(c.sig)&&c.sig.length;if(!stroke)ink(c.sig);
 const need=[s.n<25&&`${25-s.n} item belum disemak`,!c.by&&'nama pemeriksa',!sg&&'tandatangan',!ADMIN&&!$('pin').value.trim()&&'PIN pemeriksaan'].filter(Boolean);
 $('why').textContent=dn?`${ADMIN?'Disahkan':'Sudah dihantar'} oleh ${c.by} untuk pemeriksaan ${dmy(v.d)}.`+(ADMIN?'':' Untuk pembetulan, hubungi admin SHE.'):need.length?'Belum lengkap: '+need.join(', ')+'.':ADMIN?'Semua lengkap. Sedia untuk disahkan.':'Semua lengkap. Sedia untuk dihantar.';
 $('done').hidden=dn;$('done').disabled=lock||need.length>0;$('done').textContent=ADMIN?'Sahkan pemeriksaan':sending?'Menghantar…':'Hantar pemeriksaan';$('pinl').hidden=ADMIN||dn;$('open').hidden=!dn||!ADMIN;$('open').disabled=lock;
 $('del').hidden=!ADMIN||!data.checks[cid()];$('del').disabled=lock;if($('del').hidden)$('dask').hidden=true;$('mail').hidden=!unsent.length;$('mailt').textContent=`${unsent.length} pemeriksaan sudah disimpan tetapi emailnya belum dihantar.`;
 $('yr').textContent=yr;$('xl').textContent='Muat turun Excel '+yr;$('xl').disabled=!ready;
 $('bd').innerHTML=PLACES.flatMap(s=>s.branches.map(b=>`<h3>${b.n}<span>${s.n}</span></h3>`+(b.locs.length?'<dl>'+b.locs.map(([k,n])=>`<div><dt>${n}</dt><dd>${recY(k,yr).map(x=>`<button class="${cls(x.c)}" data-l="${k}" data-d="${x.d}">${x.d.slice(8)}/${x.d.slice(5,7)} · ${txt(x.c)}</button>`).join('')||(ADMIN?'Belum ada pemeriksaan':'Tiada borang')}</dd></div>`).join('')+'</dl>':'<p class="hint">Senarai lokasi belum ditetapkan.</p>'))).join('');
}

let tt;function toast(t,undo){const e=$('toast');e.hidden=false;e.firstChild.textContent=t;e.lastChild.hidden=!undo;e.lastChild.onclick=()=>{undo();e.hidden=true};clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,undo?8000:3500)}
function go(o){document.activeElement?.blur();opened.clear();asking=false;Object.assign(v,o);v.y=+v.d.slice(0,4);if(o.d)yr=v.y;try{sessionStorage.setItem('fa-place',JSON.stringify({sub:v.sub,br:v.br,loc:v.loc}));sessionStorage.setItem('fa-date',v.d)}catch{}draw()}
// A new subsidiary or branch clears the choices below it
$('sub').onchange=e=>go({sub:e.target.value,br:'',loc:''});$('br').onchange=e=>go({br:e.target.value,loc:''});$('loc').onchange=e=>go({loc:e.target.value});
$('toiss').onclick=()=>$('sis').scrollIntoView({block:'start'});$('tosign').onclick=()=>$('ssg').scrollIntoView({block:'start'});
// Calendar: future dates are closed unless they already hold a record
let cm='';const sh=(m,n)=>{const[y,k]=m.split('-').map(Number);return iso(new Date(y,k-1+n,1)).slice(0,7)};
function days(){const[y,m]=cm.split('-').map(Number),pad=(new Date(y,m-1,1).getDay()+6)%7,n=new Date(y,m,0).getDate(),t=iso(new Date()),R={};for(const x of recs(v.loc))if(real(x))R[x.d]=x.c;
 $('mn2').textContent=MON[m-1]+' '+y;$('m1').disabled=cm>=t.slice(0,7)&&!Object.keys(R).some(d=>d.slice(0,7)>cm);
 const f=document.activeElement?.dataset?.d;
 $('days').innerHTML=Array.from({length:n},(_,i)=>{const d=cm+'-'+p2(i+1),c=R[d];return`<button data-d="${d}" ${i?'':`style="grid-column-start:${pad+1}"`} class="${d===t?'now':''}" aria-pressed="${d===v.d}" aria-label="${long(d)}${c?', '+(c.done?'disahkan':'belum disahkan')+', '+txt(c):''}" ${d>t&&!c?'disabled':''}>${i+1}${c?`<i class="${cls(c)}"></i>`:''}</button>`}).join('');
 if(f)$('days').querySelector(`[data-d="${f}"]`)?.focus()}
function cal(on){$('cal').hidden=!on;$('dbtn').setAttribute('aria-expanded',on);if(on){cm=v.d.slice(0,7);days();$('days').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}}
$('dbtn').onclick=()=>cal($('cal').hidden);$('m0').onclick=()=>{cm=sh(cm,-1);days()};$('m1').onclick=()=>{cm=sh(cm,1);days()};
const pick=d=>{cal(false);go({d});$('dbtn').focus({preventScroll:true})};
$('days').onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.d)};$('today').onclick=()=>pick(iso(new Date()));
$('cal').onkeydown=e=>{if(e.key==='Escape'){cal(false);return $('dbtn').focus()}const n={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key],d=e.target.dataset.d;if(!n||!d)return;e.preventDefault();const[y,m,k]=d.split('-').map(Number),x=iso(new Date(y,m-1,k+n));if(x>iso(new Date())&&n>0&&!recs(v.loc).some(r=>r.d===x))return;if(x.slice(0,7)!==cm){cm=x.slice(0,7);days()}$('days').querySelector(`[data-d="${x}"]`)?.focus()};
document.addEventListener('pointerdown',e=>{if(!$('cal').hidden&&!e.target.closest('.when'))cal(false)});
$('y0').onclick=()=>{yr--;draw()};$('y1').onclick=()=>{yr++;draw()};
$('bd').onclick=e=>{const b=e.target.closest('button');if(b){const l=LOCS[b.dataset.l];go({sub:l.sub.k,br:l.br.k,loc:l.k,d:b.dataset.d});$('mn').scrollIntoView({block:'start'})}};
$('find').oninput=draw;$('fl').onclick=e=>{if(e.target.dataset.f){filt=e.target.dataset.f;draw()}};
$('list').onclick=e=>{const g=e.target.closest('.tg');if(g){const k=g.closest('li').dataset.k;opened.has(k)?opened.delete(k):opened.add(k);return draw()}const b=e.target.closest('.seg button');if(!b)return;const k=b.closest('li').dataset.k,on=st(get('checks',cid()),k)===b.dataset.s;putc({items:{[k]:{s:on?null:b.dataset.s,n:null}}})};
$('list').oninput=e=>{opened.add(e.target.closest('li').dataset.k);const t=e.target.dataset.t,k=e.target.closest('li').dataset.k,x=e.target.value;if(t==='n')putc({items:{[k]:{n:x===''?null:Math.max(0,+x)}}},500);else if(t)put('sheets',sid(),{[t]:{[k]:x}},500)};
$('rest').onclick=()=>{asking=true;draw();$('yes').focus()};$('noo').onclick=()=>{asking=false;draw();$('rest').focus()};
$('yes').onclick=()=>{asking=false;const c=get('checks',cid()),id=cid(),dd=v.d,ks=ITEMS.filter(i=>!st(c,i.k)).map(i=>i.k),mk=s=>({date:dd,items:Object.fromEntries(ks.map(k=>[k,{s,n:null}]))});put('checks',id,mk('ok'));toast(ks.length+' item ditandakan cukup',()=>put('checks',id,mk(null)))};
$('by').oninput=e=>putc({by:e.target.value},500);
$('done').onclick=()=>{if(!ADMIN)return submit();putc({done:true});toast('Pemeriksaan disahkan')};$('pin').oninput=draw;$('open').onclick=()=>putc({done:false});
$('copy').onclick=async()=>{const t=`First aid kit ${where().map(x=>x[1]).join(', ')}, ${dmy(v.d)}\n`+issues(get('checks',cid())).map(({i,o})=>`${i.no}. ${i.n}: ${o.map(x=>x[1]).join('; ')}`).join('\n');try{await navigator.clipboard.writeText(t);toast('Senarai disalin')}catch{toast('Tidak dapat menyalin dalam pelayar ini')}};

// Signature: strokes as flat [x,y,...] arrays on a 300 x 115 grid
const pad=$('pad'),cx=pad.getContext('2d');let stroke=null,cur=null,curD='';
function ink(sig,w=pad,c=cx){const r=w===pad?pad.getBoundingClientRect():{width:600},W=Math.round(r.width*(w===pad?devicePixelRatio:1)),H=Math.round(W*115/300);if(!W)return;w.width=W;w.height=H;c.scale(W/300,W/300);c.lineWidth=2;c.lineCap=c.lineJoin='round';c.strokeStyle='#12264d';for(const s of Array.isArray(sig)?sig:[]){let a=s;if(typeof s==='string')a=s.split(' ').map(Number);c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);if(a.length<4)c.lineTo(a[0]+.1,a[1]);c.stroke()}}
const pt=e=>{const r=pad.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*300),Math.round((e.clientY-r.top)/r.height*115)]};
pad.onpointerdown=e=>{const c=get('checks',cid());if(!ready||ro||c.done)return;document.activeElement?.blur();pad.setPointerCapture(e.pointerId);cur=cid();curD=v.d;stroke=pt(e);ink([...(c.sig||[]),stroke])};
pad.onpointermove=e=>{if(!stroke)return;stroke.push(...pt(e));ink([...(get('checks',cur).sig||[]),stroke])};
pad.onpointerup=pad.onpointercancel=()=>{if(!stroke)return;const c=get('checks',cur),s=[...(c.sig||[]),stroke.join(' ')];stroke=null;put('checks',cur,{sig:s,date:curD},300)};
$('clr').onclick=()=>putc({sig:[]});
const rz=new ResizeObserver(()=>{if(!stroke)ink(get('checks',cid()).sig)});rz.observe(pad);

function pdf(){const d=new jspdf.jsPDF({unit:'mm',format:'a4'}),// The paper form has four inspection columns: the latest four of the year, up to the date on show
 R=recY(v.loc,v.y).filter(x=>x.d<=v.d).slice(-4),cs=[0,1,2,3].map(i=>R[i]?.c||{}),hd=[0,1,2,3].map(i=>dmy(R[i]?.d)),sh=get('sheets',sid());
 const e=$('logo');if(e.naturalWidth)d.addImage(e,'PNG',80,5,50,50*e.naturalHeight/e.naturalWidth);
 d.setFont('helvetica','bold').setFontSize(12).text('FIRST AID KIT CONTENT CHECKLIST',105,31,{align:'center'});
 d.setFontSize(9);where().forEach(([a,b],i)=>d.text(a.toUpperCase()+': '+b,14,37+i*4.5));d.text('YEAR: '+v.y,196,46,{align:'right'});
 const mark=(c,i)=>{const s=st(c,i.k),n=c.items?.[i.k]?.n;return s==='ok'?'OK':s==='low'?'Low'+(n!=null?` (${n})`:''):s==='no'?'Nil':''};
 const foot=(l,f,h)=>[{content:l,colSpan:4,styles:{halign:'right',fontStyle:'bold',minCellHeight:h}},...cs.map(f),''];
 const base=ITEMS.length;
 d.autoTable({startY:48.5,margin:{left:14,right:14,bottom:8},theme:'grid',styles:{fontSize:8,cellPadding:1.15,lineColor:60,lineWidth:.15,textColor:20,valign:'middle',halign:'center'},headStyles:{fillColor:[200,200,200],textColor:20},
  columnStyles:{0:{cellWidth:9},1:{cellWidth:50,halign:'left'},2:{cellWidth:19},3:{cellWidth:23},4:{cellWidth:15},5:{cellWidth:15},6:{cellWidth:15},7:{cellWidth:15},8:{halign:'left'}},
  head:[['NO.','FIRST AID ITEM','EXPIRY DATE','REQUIREMENT QUANTITY',...hd.map(t=>({content:t,styles:{fontSize:6.5,cellPadding:.6}})),'REMARKS']],
  body:[...ITEMS.map(i=>[i.no,i.n,dmy(exp(i.k)),i.q??'',...cs.map(c=>mark(c,i)),String(sh.rem?.[i.k]??'')]),foot('Signature:',()=>'',9),foot('Inspection by:',c=>String(c.by??'')),[{content:'Date:',colSpan:4,styles:{halign:'right',fontStyle:'bold'}},...hd.map(t=>({content:t,styles:{fontSize:7}})),'']],
  didDrawCell:h=>{if(h.section==='body'&&h.row.index===base&&h.column.index>3&&h.column.index<8){const g=cs[h.column.index-4].sig;if(g?.length){const w=document.createElement('canvas');ink(g,w,w.getContext('2d'));d.addImage(w.toDataURL('image/png'),'PNG',h.cell.x+.5,h.cell.y+1.5,14,14*115/300)}}}});
 d.setFont('helvetica','normal').setFontSize(8).text('OK = sufficient    Low (n) = short, n on hand    Nil = missing',14,Math.min(292,d.lastAutoTable.finalY+5));
 return d}
function save(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('pdf').onclick=async()=>{if(!window.jspdf)return toast('Penjana PDF masih dimuatkan. Cuba sebentar lagi.');
 try{const b=pdf().output('blob'),f=`First-Aid-Checklist-${[LOCS[v.loc].sub.short,LOCS[v.loc].br.n,locN()].join('-').replace(/ /g,'-')}-${v.d}.pdf`;save(f,b)}catch(e){console.error(e);toast('PDF tidak dapat dimuat turun. Cuba lagi.')}};

// Excel: every location for the year on show. ExcelJS is fetched only when asked for.
const libs={},lib=f=>libs[f]??=new Promise((ok,no)=>{const e=document.createElement('script');e.src='/vendor/'+f;e.onload=ok;e.onerror=()=>{delete libs[f];no(Error('load '+f))};document.head.append(e)});
const xd=t=>/^\d{4}-\d\d-\d\d$/.test(t||'')?new Date(t+'T00:00:00Z'):null;
function book(){const w=new ExcelJS.Workbook(),L={ok:'Cukup',low:'Kurang',no:'Tiada'},X=['Sudah luput','Hampir luput',''];
 const add=(n,cols,rows)=>{const h=w.addWorksheet(n,{views:[{state:'frozen',ySplit:1}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
  h.columns=cols.map(([header,width,date])=>({header,width,style:{alignment:{vertical:'top',wrapText:true},...(date?{numFmt:'dd/mm/yyyy'}:{})}}));h.addRows(rows);
  const t=h.getRow(1);t.font={bold:true,color:{argb:'FFFFFFFF'}};t.eachCell(c=>c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF00713A'}});
  h.autoFilter={from:{row:1,column:1},to:{row:1,column:cols.length}};
  const tint={Kurang:'FFFFEDCC',Tiada:'FFFFE3E1','Sudah luput':'FFFFE3E1','Hampir luput':'FFFFEDCC'};
  h.eachRow((q,i)=>i>1&&q.eachCell(c=>{if(tint[c.value])c.fill={type:'pattern',pattern:'solid',fgColor:{argb:tint[c.value]}}}))};
 const A=[],B=[],C=[];
 for(const[l,o]of Object.entries(LOCS)){const ln=[o.sub.n,o.br.n,o.n],rem=get('sheets',sid(l,yr)).rem||{};
  const R=recY(l,yr);if(!R.length)A.push([...ln,null,'Belum diperiksa',0,0,0,0,'']);
  for(const{d,c}of R){const t=sum(c),qn=xd(d);A.push([...ln,qn,c.done?'Disahkan':'Belum disahkan',t.n,t.ok,t.low,t.no,String(c.by??'')]);
   if(t.n)for(const i of ITEMS){const a=st(c,i.k),n=c.items?.[i.k]?.n??null;B.push([...ln,qn,i.no,i.n,i.q,L[a]||'Belum disemak',n,String(rem[i.k]??'')]);if(a==='low'||a==='no')C.push([...ln,qn,i.no,i.n,L[a],i.q,a==='no'?0:n,xd(exp(i.k,l,yr)),String(rem[i.k]??'')])}}
  for(const i of ITEMS){const e=exp(i.k,l,yr),x=xs(e);if(x<2)C.push([...ln,null,i.no,i.n,X[x],i.q,null,xd(e),String(rem[i.k]??'')])}}
 const E=Object.entries(LOCS).flatMap(([l,o])=>ITEMS.flatMap(i=>{const e=exp(i.k,l,yr);return e?[[o.sub.n,o.br.n,o.n,i.no,i.n,xd(e),X[xs(e)]||'Masih elok']]:[]}));
 add('Ringkasan',[['Subsidiari',26],['Cawangan',24],['Lokasi pemeriksaan',22],['Tarikh pemeriksaan',20,1],['Status',18],['Item disemak',14],['Cukup',10],['Kurang',10],['Tiada',10],['Diperiksa oleh',26]],A);
 add('Butiran',[['Subsidiari',26],['Cawangan',24],['Lokasi pemeriksaan',22],['Tarikh pemeriksaan',20,1],['No.',7],['Item',46],['Diperlukan',12],['Status',16],['Baki ada',11],['Catatan',36]],B);
 add('Isu',[['Subsidiari',26],['Cawangan',24],['Lokasi pemeriksaan',22],['Tarikh pemeriksaan',20,1],['No.',7],['Item',46],['Isu',16],['Diperlukan',12],['Baki ada',11],['Tarikh luput',14,1],['Catatan',36]],C);
 add('Tarikh luput',[['Subsidiari',26],['Cawangan',24],['Lokasi pemeriksaan',22],['No.',7],['Item',46],['Tarikh luput',14,1],['Status',16]],E);
 return w}
$('xl').onclick=async()=>{const b=$('xl');b.disabled=true;b.textContent='Menyediakan Excel…';
 try{await lib('exceljs.min.js');const f=`First-Aid-Rekod-${yr}.xlsx`,d=await book().xlsx.writeBuffer();save(f,new Blob([d]))}catch(e){console.error(e);toast('Excel tidak dapat dimuat turun. Cuba lagi.')}finally{draw()}};

// QR poster (A5) for the public form, wherever the site is hosted
$('qr').onclick=async()=>{try{await lib('qrcode.js');const u=location.origin+'/',q=qrcode(0,'Q');q.addData(u);q.make();
 const d=new jspdf.jsPDF({unit:'mm',format:'a5'}),n=q.getModuleCount(),m=100/n,x=(148-100)/2;
 d.setFillColor(0,113,58).rect(0,0,148,46,'F');d.setFillColor(255,255,255).roundedRect(12,12,22,22,3,3,'F');d.setFillColor(0,132,63).rect(20.5,15,5,16,'F').rect(15,20.5,16,5,'F');
 d.setTextColor(255,255,255).setFont('helvetica','bold').setFontSize(28).text('First Aid Kit',41,22).text('Checklist',41,33);
 d.setFillColor(0,0,0);for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d.rect(x+c*m,58+r*m,m+.02,m+.02,'F');
 d.setTextColor(16,33,26).setFontSize(18).text('Imbas untuk isi pemeriksaan',74,174,{align:'center'});
 d.setTextColor(83,100,91).setFont('helvetica','normal').setFontSize(12).text('PIN pemeriksaan:',52,186).line(88,186.5,118,186.5);d.setFontSize(10).text(u,74,199,{align:'center'});
 save('First-Aid-QR-Poster.pdf',d.output('blob'))}catch(e){console.error(e);toast('Poster QR tidak dapat dibuat. Cuba lagi.')}};

// Public: send one finished form
async function submit(){const id=cid(),sd=sid(),c=get('checks',id);if(sending)return;
 for(const p of Object.keys(pend)){const[a,b]=p.split('/');clearTimeout(timers[p]);await flush(a,b)}
 const key=c.key||(crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''));data.checks[id]=merge(data.checks[id],{key});keep();
 sending=true;draw();const{items,by,sig}=get('checks',id),pin=$('pin').value.trim(),sheet=mine.draft[sd]||{};
 try{await api('submit',{id,key,pin,check:{items,by,sig},sheet});
  data.checks[id]=merge(data.checks[id],{done:true});kit[sd]=merge(kit[sd],{exp:sheet.exp||{}});mine.sent[sd]=merge(mine.sent[sd],{rem:sheet.rem||{}});delete mine.draft[sd];blend();keep();
  try{localStorage.setItem('fa-pin',pin)}catch{}note('');toast('Pemeriksaan dihantar. Terima kasih.')}
 catch(e){if(e.code==='pin')$('pin').value='';note(e.message);$('note').scrollIntoView({block:'center'})}
 finally{sending=false;draw()}}

// Administrator: sign in, then keep in step with new submissions
let poll;
async function load(){const n=saves;const o=await api('admin');if(n!==saves)return;data.checks=o.checks;data.sheets=o.sheets;unsent=o.unsent;ready=true;document.body.dataset.view='admin';note('');draw()}
const tick=()=>{if(document.hidden||document.body.dataset.view!=='admin')return;load().catch(e=>e.code==='login'?door('Sesi tamat. Log masuk semula.'):note('Rekod mungkin tidak terkini. '+e.message))};
function door(t){ready=false;document.body.dataset.view='login';note(t||'');$('pw').focus()}
$('login').onsubmit=async e=>{e.preventDefault();$('enter').disabled=true;try{await api('admin',{action:'login',password:$('pw').value});$('pw').value='';await load();for(const p in pend){const[c,id]=p.split('/');flush(c,id)}}catch(x){note(x.message)}finally{$('enter').disabled=false}};
$('see').onchange=e=>$('pw').type=e.target.checked?'text':'password';
$('out').onclick=async()=>{try{await api('admin',{action:'logout'});location.reload()}catch(e){toast(e.message)}};
$('del').onclick=()=>{$('dask').hidden=false;$('dt').textContent=`Padam pemeriksaan ${where().map(x=>x[1]).join(', ')} bertarikh ${dmy(v.d)}? Rekod ini tidak boleh dipulihkan.`;$('dyes').focus()};$('dno').onclick=()=>$('dask').hidden=true;
$('dyes').onclick=async()=>{const id=cid();try{saves++;await api('admin',{action:'delete',id});saves++;delete data.checks[id];unsent=unsent.filter(x=>x!==id);$('dask').hidden=true;draw();toast('Rekod dipadam')}catch(e){toast(e.message)}};
$('again').onclick=async()=>{$('again').disabled=true;let bad=0;for(const id of[...unsent])try{if((await api('admin',{action:'notify',id})).emailed)unsent=unsent.filter(x=>x!==id);else bad++}catch{bad++}$('again').disabled=false;draw();toast(bad?'Email masih gagal. Semak tetapan Gmail di Netlify.':'Email dihantar')};

for(const e of document.querySelectorAll(ADMIN?'[data-only=public]':'[data-only=admin]'))e.hidden=true;
if(ADMIN){document.title='Admin First Aid Checklist';load().catch(e=>door(e.code==='login'?'':e.message));setInterval(tick,30000);addEventListener('visibilitychange',tick)}
else{document.body.dataset.view='public';
 try{const o=JSON.parse(localStorage.getItem('fa-forms'));if(isO(o)){data.checks=isO(o.checks)?o.checks:{};mine.draft=isO(o.draft)?o.draft:{};mine.sent=isO(o.sent)?o.sent:{}}$('pin').value=localStorage.getItem('fa-pin')||''}catch{}
 blend();ready=true;note('');draw();
 // The form works before this arrives; it only fills in expiry dates already on record
 api('kit').then(o=>{kit=o.sheets;blend();draw()}).catch(e=>note(e.message))}
