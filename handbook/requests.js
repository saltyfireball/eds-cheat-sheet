// Top requests: the most common reasons customers come to the service drive (requests.psv).
// Loaded after app.js and bulletins.js; tools.js wires the route, filters, and search.
const REQ_GROUPS=[['maintenance','Maintenance'],['brakes','Brakes'],['suspension','Suspension, axles, bearings'],['engine','Engine and oil'],['cvt','CVT and drivetrain'],['electrical','Electrical, battery, EyeSight'],['infotainment','Infotainment'],['hvac','Heat and A/C'],['tires','Tires and alignment'],['body','Body, glass, noises'],['recalls','Recalls']];
const REQ_TAG={'maintenance':'','wear item':'wear','known issue':'known','recall/campaign':'recall','commonly declined':'declined'};
const reqSourceById=indexById(reqSources);
const reqScope=r=>{const e=Object.entries(r.models);return e.length?e.map(([m,rs])=>modelById[m].name+(rs.length?' '+yearText(rs):'')).join(' / '):'All models';};
const reqHay=r=>[r.concern,r.tag,r.fix,r.theme,r.refs.join(' '),reqScope(r),r.ask.join(' ')].join(' ');
let reqRefCache=null;
// Bulletin or recall number -> its page in this guide, when the NHTSA layer has it.
function reqRefUrl(ref){if(!reqRefCache){reqRefCache={};for(const b of bulletins().list){const keys=b.refs.split(/\s*\/\s*/).map(refKey);if(b.item&&b.item.base)keys.push(b.item.base);for(const k of keys)if(k&&!reqRefCache[k])reqRefCache[k]=bulUrl(b);}}return reqRefCache[refKey(ref)]||'';}
function reqRefs(r){return r.refs.length?'<div class="chips">'+r.refs.map(x=>{const u=reqRefUrl(x);return u?link(esc(x),u):'<span class="pill static">'+esc(x)+'</span>';}).join('')+'</div>':'';}
function reqCard(r,open=false){const tagCl=REQ_TAG[r.tag];
 return '<details class="sys req"'+(open?' open':'')+' id="req-'+esc(r.id)+'"><summary><span class="req-head"><span class="req-concern">"'+esc(r.concern)+'"</span><span class="req-meta"><span class="badge '+tagCl+'">'+esc(r.tag)+'</span> '+esc(reqScope(r))+'</span></span></summary>'+
 '<div class="req-body"><h3>Ask</h3><ul class="asks">'+r.ask.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul>'+
 '<h3>Usual cause and fix</h3><p>'+esc(r.fix)+'</p>'+
 (r.theme||r.refs.length?'<h3>Bulletin or recall</h3>'+(r.theme?'<p>'+esc(r.theme)+'</p>':'')+reqRefs(r):'')+
 '<p class="fine">Source: '+r.src.map(s=>ext(reqSourceById[s].name,reqSourceById[s].url)).join(' / ')+'</p></div></details>';}
function requestsView(q='',m='',g=''){const used=models.filter(x=>requests.some(r=>r.models[x.id]));
 return pageTop('Top requests','The most common reasons customers come to a Subaru service drive. Tap one to see what to ask.')+
 '<div class="filters">'+field('Search','req-q',q,'Try brakes, oil light, or EyeSight')+filter('Model','req-model',used.map(x=>[x.id,x.name]),m,'All models')+filter('Group','req-group',REQ_GROUPS,g,'All groups')+'</div>'+
 '<div id="req-list"></div>'+
 section('Sources','<div class="panel"><p class="fine">This list comes from public data: Subaru service bulletins and recalls filed with NHTSA, NHTSA owner complaints, Subaru TechTIPS, the Subaru maintenance booklet, and dealer blog posts. It is not based on this dealership\'s own repair orders. Coverage and recall status always come from a VIN check.</p><ul class="asks">'+reqSources.map(s=>'<li>'+ext(s.name,s.url)+'</li>').join('')+'</ul></div>');}
function paintRequests(){const words=terms(value('req-q')).map(stem),m=value('req-model'),g=value('req-group');
 const list=requests.filter(r=>(!g||r.group===g)&&(!m||!Object.keys(r.models).length||r.models[m])&&(!words.length||words.every(w=>norm(reqHay(r)).includes(w))));
 const body=REQ_GROUPS.map(([id,name])=>{const rs=list.filter(r=>r.group===id);return rs.length?'<section class="req-group"><h2>'+esc(name)+' <span class="count">'+rs.length+'</span></h2>'+rs.map(r=>reqCard(r,list.length===1)).join('')+'</section>':'';}).join('');
 el('req-list').innerHTML='<p class="count">'+list.length+' of '+requests.length+' requests</p>'+(list.length?body:empty('Nothing matches. Try one shorter word, or clear the model.'));}
