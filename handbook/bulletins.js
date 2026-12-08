// Model bulletins and VIN check. Data: the hand-written issues (issues.psv) plus the
// generated NHTSA layer (nhtsa.json, written by scripts/fetch_nhtsa.py). A hand-written
// row wins over the generated summary when its reference matches.
// Loaded before app.js, so everything here is a function or a lazy cache.
const KIND={recall:'Safety recall',extension:'Warranty extension',tsb:'Service bulletin'};
const KIND_ORDER={recall:0,extension:1,tsb:2};
const NHTSA_VIN='https://www.nhtsa.gov/recalls?vin=';
let bulCache=null,bulShown=40,vinPending='';
function nhtsaData(){const tag=document.getElementById('nhtsa');try{return tag?JSON.parse(tag.textContent):{items:[]};}catch{return {items:[]};}}
const refKey=t=>{t=String(t||'').toUpperCase().trim();const m=t.match(/^(\d{2}-\d{1,3}-\d{2})/);return m?m[1]:t.replace(/\s+/g,'');};
function handYears(applies){return Object.fromEntries(Object.entries(applies).map(([m,y])=>{const [lo,hi]=y.split('-').map(Number);return [m,[[lo,hi||lo]]];}));}
const handKind=i=>i.type==='Safety recall'?'recall':i.type==='Warranty extension'?'extension':'tsb';
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
function clip(t,n=95){t=t.trim().replace(/[.;:,]$/,'');return t.length<=n?t:t.slice(0,t.lastIndexOf(' ',n))+'...';}
const sentences=s=>String(s||'').replace(/\b(Inc|Co|No|approx|e\.g|i\.e|U\.S)\./gi,m=>m.replace(/\./g,'')).split(/(?<=[.;!?])\s+/).filter(Boolean);
// A short plain title from NHTSA's summary text.
function genTitle(it){const s=it.summary||'';
 if(it.kind==='recall'){if(it.title)return it.title;const parts=sentences(s).filter(x=>!/is recalling|are recalling/i.test(x));return parts.length?clip(cap(parts[0])):cap(String(it.component||'').toLowerCase());}
 if(/^summary to be provided/i.test(s)||!s)return 'Bulletin '+it.ref+(it.component?' - '+cap(it.component.toLowerCase()):'');
 const ext=s.match(/extend\w* the (?:.{0,60}?)warranty(?: coverage)?(?: time period)? (?:for|of|on) (?:the )?(.{3,80}?)(?= used| on | in | installed| fitted| to | that|[.,;(])/i);
 if(ext)return clip('Coverage extended: '+ext[1]);
 const first=sentences(s)[0]||s;
 const t=first.replace(/^(the purpose of this (service information )?bulletin is to (inform|announce|provide|introduce)( you| dealers| retailers)?( of| about| with)?|this (service information |technical service |tech tip )?bulletin (announces|provides|contains|informs|describes|introduces|explains)( dealers| retailers| you)?( of| about| on)?)\s*((the|a|an) )?/i,'');
 return clip(cap(t));}
function bulletins(){if(bulCache)return bulCache;
 const data=nhtsaData(),byKey={},used=new Set();
 for(const i of issues)for(const t of i.ref.split('/'))byKey[refKey(t)]=i;
 const list=data.items.map(it=>{const keys=it.kind==='recall'?[refKey(it.ref),refKey(it.short)]:[it.base];const hand=keys.map(k=>byKey[k]).find(Boolean)||null;if(hand)used.add(hand.id);
  const title=hand?hand.name:genTitle(it);
  const refs=it.kind==='recall'?[it.ref,it.short].filter(Boolean).join(' / '):it.ref;
  return {id:it.nhtsa,kind:it.kind,item:it,hand,title,refs,date:it.date,models:hand?{...it.models,...handYears(hand.applies)}:it.models,
   hay:norm([title,refs,it.nhtsa,it.base,it.title,it.summary,it.component,KIND[it.kind],hand?[hand.words,hand.explain,hand.ref].join(' '):''].join(' '))};});
 for(const i of issues)if(!used.has(i.id))list.push({id:'',kind:handKind(i),item:null,hand:i,title:i.name,refs:i.ref,date:'',models:handYears(i.applies),hay:norm([i.name,i.ref,i.words,i.explain,i.type].join(' '))});
 const byNhtsa=Object.fromEntries(list.filter(b=>b.id).map(b=>[b.id,b]));
 return bulCache={list,byNhtsa,updated:data.updated||'',counts:data.counts||{}};}
const fitsYear=(b,m,y)=>Object.entries(b.models).some(([id,rs])=>(!m||id===m)&&(!y||rs.some(([lo,hi])=>+y>=lo&&+y<=hi)));
const yearText=rs=>rs.map(([lo,hi])=>lo===hi?lo:lo+'-'+hi).join(', ');
const bulScope=(b,only)=>Object.entries(b.models).filter(([m])=>modelById[m]&&(!only||m===only)).map(([m,rs])=>modelById[m].name+' '+yearText(rs)).join(' / ');
const bulUrl=b=>b.id?route('bulletin',b.id):route('issue',b.hand.id);
const longDate=s=>s?new Date(s+'T12:00:00').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'}):'';
function bulRow(b,extra='',only=''){return row(b.title,KIND[b.kind]+' / '+b.refs+(extra?' / '+extra:''),bulScope(b,only),bulUrl(b));}
// Pull "Forester 2019" style words out of a free-text query.
function parseQuery(q){let rest=' '+norm(q)+' ',m='',y='';
 for(const md of [...models].sort((a,b)=>b.name.length-a.name.length)){const n=' '+norm(md.name)+' ';if(rest.includes(n)){m=md.id;rest=rest.replace(n,' ');break;}}
 rest=rest.replace(/\b(19[89]\d|20[0-4]\d)\b/,(_,yr)=>{y=yr;return ' ';});
 return {m,y,text:rest.trim()};}
function issueFilters(q,m,y,locked=false,k=''){return '<div class="filters">'+field('Model, year, concern, or number','issue-q',q,'Try Forester 2019, humming, or WRE-22')+(locked?'<input type="hidden" id="issue-model" value="'+esc(m)+'">':filter('Model','issue-model',models.map(x=>[x.id,x.name]),m,'All models'))+'<label class="control">Model year<input type="text" inputmode="numeric" maxlength="4" id="issue-year" placeholder="Any year" value="'+esc(y)+'"></label>'+filter('Type','issue-kind',Object.entries(KIND).map(([key,l])=>[key,l+'s']),k,'All types')+'</div>';}
function vinMini(){return '<form class="vin-mini" id="vin-mini" role="search"><label class="control">Check a VIN for recalls<input id="vin-mini-q" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="17" placeholder="17-character VIN"></label><button class="button">Check VIN</button></form>';}
function issuesView(q='',m='',y='',k=''){const B=bulletins(),c=B.counts;bulShown=40;
 return pageTop('Model bulletins','Recalls, service bulletins, and warranty extensions by model, year, symptom, or number.')+
 '<div class="notice bul-status">'+(B.updated?'<b>Updated '+esc(longDate(B.updated))+'</b> from NHTSA: '+(c.recall||0).toLocaleString('en-US')+' recalls, '+(c.tsb||0).toLocaleString('en-US')+' service bulletins, '+(c.extension||0).toLocaleString('en-US')+' warranty extensions. ':'')+'This is a summary. Full TSB procedures and coverage are in Subaru\'s own dealer systems.</div>'+vinMini()+issueFilters(q,m,y,false,k)+'<div id="issue-new"></div><div id="issue-list"></div>';}
function paintIssues(){const B=bulletins(),raw=value('issue-q'),k=value('issue-kind');const p=parseQuery(raw);const m=value('issue-model')||p.m,y=value('issue-year')||p.y;
 let result=B.list.filter(b=>(!k||b.kind===k)&&fitsYear(b,m,y));
 const words=terms(p.text);
 if(words.length){result=result.map(b=>{let n=0;for(const w of words){if(norm(b.title).includes(w))n+=8;else if(b.hay.includes(w))n+=2;else return null;}return [n+(b.hand?3:0),b];}).filter(Boolean).sort((a,b)=>b[0]-a[0]||(b[1].date>a[1].date?1:-1)).map(x=>x[1]);}
 else result.sort((a,b)=>KIND_ORDER[a.kind]-KIND_ORDER[b.kind]||(!!b.hand-!!a.hand)||(b.date>a.date?1:b.date<a.date?-1:0));
 const newBox=el('issue-new');if(newBox){const cut=new Date(Date.now()-30*864e5).toISOString().slice(0,10);const fresh=B.list.filter(b=>b.date>=cut&&(!m||fitsYear(b,m,y))).sort((a,b)=>a.date<b.date?1:-1);
  newBox.innerHTML=!raw&&!k&&fresh.length?section('New in the last 30 days','<div class="rows">'+fresh.slice(0,6).map(b=>bulRow(b,longDate(b.date))).join('')+'</div>'+(fresh.length>6?'<details class="more"><summary>'+(fresh.length-6)+' more new entries</summary><div class="rows">'+fresh.slice(6,60).map(b=>bulRow(b,longDate(b.date))).join('')+'</div></details>':'')):'';}
 const label=(m?modelById[m].name+' ':'')+(y?y+' ':'');
 el('issue-list').innerHTML='<p class="count">'+result.length.toLocaleString('en-US')+' '+esc(label)+(result.length===1?'entry':'entries')+'</p>'+(result.length?'<div class="rows">'+result.slice(0,bulShown).map(b=>bulRow(b)).join('')+'</div>'+(result.length>bulShown?'<button type="button" class="ghost more-btn" id="bul-more">Show more ('+(result.length-bulShown)+' left)</button>':''):empty('No NHTSA or handbook entry matches these filters. Check the VIN and current Subaru information.'));}
function bulletinView(id){const b=bulletins().byNhtsa[id];if(!b)return missing();const it=b.item,h=b.hand,recall=b.kind==='recall';
 return pageTop(b.title,KIND[b.kind]+' / '+b.refs)+'<div class="detail"><section class="panel">'+
 (h?block('What the customer may notice','<p>'+esc(h.explain)+'</p>'):'')+
 (recall&&it.title&&h?block('NHTSA subject','<p>'+esc(it.title)+'</p>'):'')+
 block(recall?'NHTSA summary':'Bulletin summary','<p>'+esc(it.summary||'No summary published.')+'</p>'+(it.component?'<p class="fine">Component: '+esc(it.component)+'</p>':''))+
 (it.consequence?block('Risk','<p>'+esc(it.consequence)+'</p>'):'')+(it.remedy?block('Remedy','<p>'+esc(it.remedy)+'</p>'):'')+
 block('Which vehicles','<div class="chips">'+Object.entries(b.models).filter(([m])=>modelById[m]).map(([m,rs])=>link(esc(modelById[m].name+' '+yearText(rs)),route('model',m))).join('')+'</div><p class="fine">'+esc(h?h.qualifier:'NHTSA lists these models and years. Not every car in the range is affected; check the VIN and the bulletin.')+'</p>')+
 (h?block('What to ask','<p>'+esc(h.ask)+'</p><p class="fine">'+link('Start a write-up '+arrow,route('intake','issue',h.id))+'</p>'):'')+
 '</section><aside class="panel"><span class="badge '+(recall?'recall':'')+'">'+esc(KIND[b.kind])+'</span><h3 style="margin-top:12px">'+esc(b.refs)+'</h3><p class="fine">NHTSA ID '+esc(it.nhtsa)+(it.date?' / received '+esc(longDate(it.date)):'')+'</p>'+
 (it.pdf?'<p>'+ext('Open the PDF on NHTSA',it.pdf)+'</p>':'')+(h&&h.source&&h.source!==it.pdf?'<p class="fine">'+ext('Handbook source',h.source)+'</p>':'')+
 '<p class="fine">'+(recall?'Whether a recall applies to one car, and whether it was done, comes from a VIN check.':b.kind==='extension'?'Confirm the VIN, time, mileage, and qualifying condition in Subaru coverage records.':'A bulletin describes a service concern. Diagnosis and any coverage decision are separate.')+' Full procedures are in Subaru\'s dealer systems.</p>'+
 link('Check a VIN '+arrow,route('vin'),'button')+'</aside></div>'+(h&&h.parts?section('Related parts','<div class="grid parts-grid">'+split(h.parts).map(x=>partCard(partById[x])).join('')+'</div>'):'');}

// ---------- VIN check ----------
const VIN_MAP=Object.fromEntries([...'ABCDEFGHJKLMNPRSTUVWXYZ'].map((c,i)=>[c,[1,2,3,4,5,6,7,8,1,2,3,4,5,7,9,2,3,4,5,6,7,8,9][i]]));
const VIN_W=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
function vinProblem(v){if(v.length!==17)return 'A VIN has 17 characters. This one has '+v.length+'.';if(/[IOQ]/.test(v))return 'A VIN never uses the letters I, O, or Q. Check for a 1 or a 0.';if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(v))return 'A VIN uses only letters and numbers.';return '';}
function vinCheckDigit(v){const s=[...v].reduce((t,c,i)=>t+(/\d/.test(c)?+c:VIN_MAP[c])*VIN_W[i],0)%11;return s===10?'X':String(s);}
const cleanVin=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function recentVins(){try{return JSON.parse(localStorage.getItem('fieldwork-vins')||'[]');}catch{return [];}}
function saveVin(vin,label){try{localStorage.setItem('fieldwork-vins',JSON.stringify([{vin,label},...recentVins().filter(r=>r.vin!==vin)].slice(0,5)));}catch{/* storage off: nothing kept */}}
function vinView(){return pageTop('Check a VIN','See the recalls, service bulletins, and warranty extensions for a car\'s model and year.')+
 '<form class="panel vin-form" id="vin-form" role="search"><label class="control">Vehicle identification number<input id="vin-q" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="17 characters, e.g. JF2SK..." value="'+esc(vinPending)+'"></label><div class="vin-actions"><button class="button">Check VIN</button>'+('BarcodeDetector' in window?'<button type="button" class="ghost" id="vin-scan">Scan barcode</button>':'')+'</div><div id="vin-camera"></div><div id="vin-recent"></div><p class="fine">The VIN goes only to NHTSA\'s public lookup. Recent VINs stay on this phone.</p></form><div id="vin-out" aria-live="polite"></div>';}
function paintRecent(){const box=el('vin-recent');if(!box)return;const list=recentVins();box.innerHTML=list.length?'<div class="vin-recent"><span class="fine">Recent:</span>'+list.map(r=>'<button type="button" class="ghost" data-vin="'+esc(r.vin)+'">'+esc(r.label||r.vin)+'<small>'+esc(r.vin.slice(-6))+'</small></button>').join('')+'<button type="button" class="smallbtn" id="vin-clear">Clear</button></div>':'';}
function vinStart(){const v=cleanVin(value('vin-q'));el('vin-q').value=v;const out=el('vin-out'),bad=vinProblem(v);
 if(bad){out.innerHTML='<div class="notice">'+esc(bad)+'</div>';return;}
 if(vinCheckDigit(v)!==v[8]){out.innerHTML='<div class="notice"><b>This VIN may have a typo.</b> Its 9th character is '+esc(v[8])+' but the check digit works out to '+vinCheckDigit(v)+'. Compare it with the car or the registration. <button type="button" class="smallbtn" id="vin-force">Look it up anyway</button></div>';return;}
 vinLookup(v);}
const vinButtons=v=>'<div class="vin-actions">'+'<a class="button" href="'+esc(NHTSA_VIN+v)+'" target="_blank" rel="noopener noreferrer">Check this VIN on NHTSA '+launch+'</a>'+ext('Subaru recall lookup',recalls)+'<button type="button" class="smallbtn" data-copy-vin="'+esc(v)+'">Copy VIN</button></div>';
async function getJSON(url){const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});let body=null;try{body=await r.json();}catch{/* not JSON */}if(!body||(!r.ok&&!('results' in body)))throw new Error('HTTP '+r.status);return body;}
function modelFromName(name){const n=String(name||'').toUpperCase();const order=[['STI','sti'],['WRX','wrx'],['CROSSTREK','crosstrek'],['IMPREZA','impreza'],['FORESTER','forester'],['OUTBACK','outback'],['LEGACY','legacy'],['ASCENT','ascent'],['BRZ','brz'],['SOLTERRA','solterra'],['TRAILSEEKER','trailseeker'],['UNCHARTED','uncharted'],['BAJA','baja'],['TRIBECA','tribeca']];return (order.find(([k])=>n.includes(k))||[])[1]||'';}
async function vinLookup(v){const out=el('vin-out');out.innerHTML='<p class="count">Decoding '+esc(v)+'...</p>';
 let car;try{car=(await getJSON('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+v+'?format=json')).Results[0];}
 catch{out.innerHTML='<div class="notice"><b>Could not reach NHTSA.</b> Check the phone\'s connection and try again, or use the lookups below.</div>'+vinButtons(v);return;}
 const make=(car.Make||'').toUpperCase(),year=car.ModelYear,name=car.Model||'';
 if(!make){out.innerHTML='<div class="notice"><b>NHTSA could not decode this VIN.</b> '+esc(car.ErrorText||'')+'</div>'+vinButtons(v);return;}
 if(make!=='SUBARU'){out.innerHTML='<div class="notice"><b>This VIN decodes as a '+esc([year,car.Make,name].filter(Boolean).join(' '))+'.</b> This handbook covers Subaru vehicles only.</div>'+vinButtons(v);return;}
 const mid=modelFromName(name+' '+(car.Trim||'')+' '+(car.Series||'')),engine=[car.DisplacementL&&(+car.DisplacementL).toFixed(1)+'L',car.EngineCylinders&&car.EngineCylinders+'-cyl',car.FuelTypePrimary,car.TransmissionStyle].filter(Boolean).join(', ');
 saveVin(v,year+' '+name);paintRecent();
 const head='<section class="panel vin-car"><small>'+esc(v)+'</small><h2>'+esc(year+' Subaru '+name)+'</h2><p>'+esc([car.Trim,car.Series,car.BodyClass].filter(Boolean).join(' / '))+'</p>'+(engine?'<p class="fine">'+esc(engine)+'</p>':'')+'</section>';
 const caveat='<div class="notice">This list covers every '+esc(year+' '+name)+'. Whether a recall applies to this exact car, and whether it has already been done, comes from the VIN check on NHTSA or Subaru\'s recall lookup.</div>'+vinButtons(v);
 out.innerHTML=head+caveat+'<div id="vin-recalls"><p class="count">Loading recalls...</p></div><div id="vin-tsbs"></div>';
 const B=bulletins(),saved=B.list.filter(b=>b.kind==='recall'&&mid&&fitsYear(b,mid,year));
 let rows,note='';
 try{rows=(await getJSON('https://api.nhtsa.gov/recalls/recallsByVehicle?make=subaru&model='+encodeURIComponent(name)+'&modelYear='+encodeURIComponent(year))).results||[];}
 catch{rows=null;note='<div class="notice">NHTSA\'s recall service did not answer. Showing the handbook\'s saved list from '+esc(longDate(B.updated))+'.</div>';}
 const list=rows?rows.map(r=>{const b=B.byNhtsa[r.NHTSACampaignNumber];return {b,camp:r.NHTSACampaignNumber,date:iso(r.ReportReceivedDate),component:r.Component,summary:r.Summary,remedy:r.Remedy};}):saved.map(b=>({b,camp:b.id,date:b.date,component:b.item.component,summary:b.item.summary,remedy:b.item.remedy}));
 list.sort((a,b)=>a.date<b.date?1:-1);
 if(!el('vin-recalls'))return;
 el('vin-recalls').innerHTML=section('Recalls for this model and year',note+(list.length?'<div class="rows">'+list.map(vinRecall).join('')+'</div>':empty('None listed by NHTSA for this model and year.')));
 const tsbs=mid?B.list.filter(b=>b.kind!=='recall'&&fitsYear(b,mid,year)).sort((a,b)=>KIND_ORDER[a.kind]-KIND_ORDER[b.kind]||(!!b.hand-!!a.hand)||(a.date<b.date?1:-1)):[];
 el('vin-tsbs').innerHTML=section('Service bulletins and warranty extensions',tsbs.length?'<div class="rows">'+tsbs.slice(0,15).map(b=>bulRow(b,'',mid)).join('')+'</div>':empty('None in the handbook for this model and year.'),tsbs.length>15?link('All '+tsbs.length+' '+arrow,route('issues','',mid,year)):'');}
function iso(s){const m=String(s||'').match(/^(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:String(s||'').slice(0,10);}
function vinRecall(r){const b=r.b,it=b&&b.item,h=b&&b.hand;const sub=(it&&it.ref)||((r.remedy||'').match(/Subaru's number for this recall is ([A-Z0-9-]+)/)||[])[1]||'';
 const short=r.camp.slice(0,3)+'-'+r.camp.slice(3,6);const plain=h?h.explain:it?genTitle(it):r.component;
 return '<article class="panel vin-recall"><small>'+esc(['Recall',short,sub,longDate(r.date)].filter(Boolean).join(' / '))+'</small><h3>'+esc(h?h.name:plain)+'</h3>'+(h?'<p>'+esc(plain)+'</p>':'')+'<p class="fine">'+esc(r.summary||'')+'</p>'+(r.remedy?'<p class="fine"><b>Remedy:</b> '+esc(r.remedy)+'</p>':'')+'<p class="fine">'+(it&&it.pdf?ext('Recall PDF',it.pdf)+' / ':'')+(b?link('Details '+arrow,bulUrl(b)):'')+'</p></article>';}
let camStream=null;
function stopCamera(){if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null;}const c=el('vin-camera');if(c)c.innerHTML='';}
async function startCamera(){const box=el('vin-camera');try{const fmts=await BarcodeDetector.getSupportedFormats();const det=new BarcodeDetector({formats:['code_39','code_128','data_matrix','qr_code','pdf417'].filter(f=>fmts.includes(f))});
 camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});box.innerHTML='<video playsinline muted class="vin-video"></video><button type="button" class="smallbtn" id="vin-stop">Stop camera</button>';const video=box.querySelector('video');video.srcObject=camStream;await video.play();
 const tick=async()=>{if(!camStream)return;try{for(const c of await det.detect(video)){const m=cleanVin(c.rawValue).match(/[A-HJ-NPR-Z0-9]{17}/);if(m){stopCamera();el('vin-q').value=m[0];vinStart();return;}}}catch{/* frame not ready */}requestAnimationFrame(tick);};tick();}
 catch{stopCamera();box.innerHTML='<p class="fine">The camera is not available here. Type the VIN instead.</p>';}}
document.addEventListener('submit',e=>{if(e.target.id==='vin-form'){e.preventDefault();stopCamera();vinStart();}else if(e.target.id==='vin-mini'){e.preventDefault();vinPending=cleanVin(value('vin-mini-q'));location.hash=route('vin');}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='bul-more'){bulShown+=60;paintIssues();}else if(b.id==='vin-force')vinLookup(cleanVin(value('vin-q')));else if(b.dataset.vin){el('vin-q').value=b.dataset.vin;vinStart();}
 else if(b.id==='vin-clear'){try{localStorage.removeItem('fieldwork-vins');}catch{/* nothing kept */}paintRecent();}else if(b.dataset.copyVin)copyText(b.dataset.copyVin);else if(b.id==='vin-scan')startCamera();else if(b.id==='vin-stop')stopCamera();});
window.addEventListener('hashchange',stopCamera);
function paintVin(){paintRecent();if(vinPending&&el('vin-q')){vinPending='';vinStart();}}
