const {parts,models,features,issues,photos,eds,edsLinks,edsDate,requests,reqSources}=JSON.parse(document.querySelector('#catalog').textContent);
const indexById=arr=>Object.fromEntries(arr.map(item=>[item.id,item]));
const partById=indexById(parts),modelById=indexById(models),featureById=indexById(features),issueById=indexById(issues);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const route=(...items)=>'#'+items.filter(x=>x!==undefined&&x!==null).map(x=>encodeURIComponent(x)).join('/');
const link=(html,url,cl='')=>'<a class="'+cl+'" href="'+esc(url)+'">'+html+'</a>';
const ext=(label,url)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' &#8599;</a>';
const arrow='&#8594;',launch='&#8599;',manual='https://www.subaru.com/owners/vehicle-resources.html',recalls='https://www.subaru.com/recalls';
const option=(key,label,current)=>'<option value="'+esc(key)+'" '+(key===current?'selected':'')+'>'+esc(label)+'</option>';
const norm=s=>String(s||'').toLowerCase().replace(/[^\da-z]+/g,' ').trim();
const split=s=>s?s.split(','):[];
const main=document.querySelector('main');
const iconPaths={counter:'M3 10h18M5 10v10h14V10M8 6a4 4 0 0 1 8 0M9 15h6',parts:'M3 7l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10',eds:'M4 4h16v16H4zM4 9h16M9 9v11m3-7h5m-5 4h5',search:'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-2 5 7 7',vin:'M3 6h18v12H3zM6 10h1m2 0h1m2 0h1m2 0h3M6 14h12'};
const ico=id=>'<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="'+iconPaths[id]+'"/></svg>';
// The three moments of an advisor's day. Search results are grouped by these too.
const moments=[
 {id:'counter',name:'Customer at the counter',desc:'Pick the car. See recalls, what to ask, and write it up.',color:'blue',more:[['Top requests','requests'],['Check a VIN','vin'],['All recalls and bulletins','issues'],['Write-up builder','intake']]},
 {id:'parts',name:'Tech is showing me a part',desc:'Find it by name, shop word, or the sound it makes.',color:'rust',more:[['Practice naming parts','practice']]},
 {id:'eds',name:'Writing up the claim',desc:'Find the EDS category, component, and code.',color:'gold',more:[]}];
const photosFor=subject=>photos.filter(p=>p.subject===subject);
const kindOrder={installed:0,part:1,good:2,dash:3,worn:4,model:5};
const kindLabel={installed:'On the car',part:'The part',good:'Good',worn:'Worn or failed',dash:'On the dash',model:''};
const imgSrc=p=>'handbook/photos/'+p.file;
// Dealership reference photos are not openly licensed; everything else is from Wikimedia Commons.
const isReference=p=>!p.source.startsWith('https://commons.wikimedia.org/');
function credit(p){return 'Photo: '+esc(p.author||'Unknown')+', '+esc(p.license)+' / '+ext('source',p.source);}
function photoImg(p,alt,eager=false){return '<img src="'+esc(imgSrc(p))+'" width="800" height="600" alt="'+esc(alt)+'" decoding="async"'+(eager?'':' loading="lazy"')+'>';}
function figure(p,alt,eager=false){const label=kindLabel[p.kind];return '<figure class="shot '+esc(p.kind)+'"><a href="'+esc(imgSrc(p))+'" target="_blank" rel="noopener" aria-label="Open the full photo">'+photoImg(p,alt,eager)+'</a>'+(label?'<span class="tag">'+label+'</span>':'')+'<figcaption><b>Look for:</b> '+esc(p.caption)+'<small class="credit">'+credit(p)+'</small></figcaption></figure>';}
function thumb(subject,fallback,alt){const p=photosFor(subject).sort((a,b)=>kindOrder[a.kind]-kindOrder[b.kind])[0];return p?'<div class="thumb">'+photoImg(p,alt)+'</div>':'<div class="plate">'+fallback()+'</div>';}
function pageTop(title,desc='',action=''){return link('&#8592; Home','#home','crumb')+'<div class="head"><div><h1>'+esc(title)+'</h1>'+(desc?'<p class="sub">'+esc(desc)+'</p>':'')+'</div>'+action+'</div>';}
function section(title,body,action=''){return '<section class="section"><div class="section-title"><h2>'+esc(title)+'</h2>'+action+'</div>'+body+'</section>';}
function block(title,body){return '<div class="block"><h3>'+esc(title)+'</h3>'+body+'</div>';}
function row(title,tag,desc,url,cl=''){return link('<div>'+(tag?'<small>'+esc(tag)+'</small>':'')+'<strong>'+esc(title)+'</strong>'+(desc?'<p class="sub">'+esc(desc)+'</p>':'')+'</div><span aria-hidden="true">'+arrow+'</span>',url,'rowlink '+cl);}
function chips(ids,by,type){return '<div class="chips">'+ids.map(id=>link(esc(by[id].name),route(type,id))).join('')+'</div>';}
function searchBox(value=''){return '<form class="search-form" id="search-form" role="search">'+ico('search')+'<input type="search" aria-label="Search everything" id="global-q" autocomplete="off" value="'+esc(value)+'" placeholder="Part, sound, model, or code"><button>Search</button></form>';}
function momentTile(m){return '<div class="moment-wrap">'+link('<span class="tile-icon '+m.color+'">'+ico(m.id)+'</span><span><h3>'+m.name+'</h3><p>'+m.desc+'</p></span><span class="launch">'+arrow+'</span>',route(m.id),'moment')+(m.more.length?'<div class="moment-more">'+m.more.map(([l,r])=>link(esc(l)+' '+arrow,route(r))).join('')+'</div>':'')+'</div>';}
function homeView(){return '<section class="home-top"><h1>What is happening right now?</h1><p class="sub">Search anything, or pick the moment you are in.</p>'+searchBox()+'</section><div id="home-results"></div><div id="home-moments" class="moments">'+moments.map(momentTile).join('')+'</div><p class="minor">'+link('Sources and photo credits '+arrow,'#sources')+'</p>';}
function filter(label,id,values,val='',all='All'){return '<label class="control">'+esc(label)+'<select id="'+id+'">'+option('',all,val)+values.map(([v,l])=>option(v,l,val)).join('')+'</select></label>';}
function field(label,id,value,ph=''){return '<label class="control">'+esc(label)+'<input type="search" id="'+id+'" value="'+esc(value)+'" placeholder="'+esc(ph)+'"></label>';}
function empty(msg){return '<div class="empty">'+esc(msg)+'</div>';}
function partCard(p){return link(thumb(p.id,()=>drawPart(p.id),p.name)+'<small>'+esc(p.system)+'</small><h3>'+esc(p.name)+'</h3>',route('part',p.id),'card');}
const sounds=['grinding','squeal','humming','clunk','clicking','rattle','whine','smell','leak','shake'];
function partsView(q='',sys=''){return pageTop('Tech is showing me a part','Type the name, the shop word, or the sound.')+'<div class="filters">'+field('Find the part','parts-q',q,'Try hub, grinding, or weak airflow')+filter('System','parts-system',[...new Set(parts.map(p=>p.system))].sort().map(s=>[s,s]),sys,'All systems')+'</div><div class="chips sounds" aria-label="Common sounds">'+sounds.map(s=>'<button type="button" class="pill" data-sound="'+s+'">'+s+'</button>').join('')+'</div><div id="parts-list"></div>';}
function paintParts(){const q=value('parts-q'),s=value('parts-system');const result=parts.map(p=>({p,n:score(q,p.name,partWords(p))})).filter(x=>(!s||x.p.system===s)&&x.n>=0).sort((a,b)=>b.n-a.n).map(x=>x.p);el('parts-list').innerHTML='<p class="count">'+result.length+' parts</p>'+(result.length?'<div class="grid parts-grid">'+result.map(partCard).join('')+'</div>':empty('No parts match. Try a shorter word, or ask the tech what the part does.'));}
const partWords=p=>[p.aliases,p.system,p.where,p.explain].join(' ');
function gallery(subject,name){const list=photosFor(subject).sort((a,b)=>kindOrder[a.kind]-kindOrder[b.kind]);if(!list.length)return '';const good=list.filter(p=>p.kind!=='worn'),bad=list.filter(p=>p.kind==='worn');
 return '<div class="gallery'+(list.length===1?' single':'')+'">'+[...good,...bad].map((p,i)=>figure(p,name+' - '+(kindLabel[p.kind]||'photo'),i<2)).join('')+'</div>'+(list.length>1?'<p class="fine swipe">Swipe for more photos. Tap a photo to see it full size.</p>':'');}
function systemDetails(list){return list.map(f=>'<details class="sys"><summary>'+esc(f.name)+'</summary><p>'+esc(f.intro)+'</p><div class="quote"><p>'+esc(f.example)+'</p></div><p><b>Ask:</b> '+esc(f.ask)+'</p><p class="fine">'+ext('Subaru reference',f.source)+'</p></details>').join('');}
function partView(id){const p=partById[id];if(!p)return missing();
 const related=issues.filter(i=>split(i.parts).includes(id)),sys=features.filter(f=>split(f.parts).includes(id)),ms=models.filter(m=>split(m.parts).includes(id));
 const exact=edsLinks[p.id]||[];
 const lookup=exact.length?link('Open '+exact.length+' matching EDS '+(exact.length===1?'entry':'entries')+' '+arrow,route('eds','','',p.id),'button'):link('Browse '+esc(p.category)+' in EDS '+arrow,route('eds','',p.category),'button');
 const pics=gallery(p.id,p.name);
 return pageTop(p.name,p.system)+(pics||'<div class="nophoto"><div class="plate">'+drawPart(id)+'</div><p class="fine">Drawing only. A real photo of this part is still needed.</p></div>')+
 '<section class="panel">'+block('What it does','<p>'+esc(p.explain)+'</p>')+block('How to explain it to the customer','<div class="quote"><p>'+esc(p.customer)+'</p></div>')+block('What to ask','<p>'+esc(p.ask)+'</p><p>'+link('Start a write-up '+arrow,route('intake','part',p.id),'textlink')+'</p>')+block('Where it is','<p>'+esc(p.where)+'</p>')+block('Also called','<p>'+esc(p.aliases)+'</p>')+'</section>'+
 section('Writing up the claim','<div class="panel"><p class="fine">'+(exact.length?'Pick the exact side and position from the portal labels.':'No exact EDS component is linked. Browse the category.')+'</p>'+lookup+'</div>')+
 (related.length?section('Recalls and bulletins','<div class="rows">'+related.map(issueRow).join('')+'</div>'):'')+(sys.length?section('Subaru systems it belongs to',systemDetails(sys)):'')+(ms.length?section('Models in the guide',chips(ms.map(m=>m.id),modelById,'counter')):'');}
function scope(i){return Object.entries(i.applies).map(([m,y])=>modelById[m].name+' '+y).join(' / ');}
function issueRow(i){return row(i.name,i.type+' / '+i.ref,scope(i),route('issue',i.id),i.type==='Safety recall'?'recall':'');}
const counterAsk=['When did it start? Is it every time or only sometimes?','Does it happen cold, warm, or after driving a while?','At what speed, and on what kind of road?','Any warning lights or messages? What do they say exactly?','Any recent work, new tires, or an accident?'];
function modelPicker(m,y){return '<div class="filters">'+filter('Model','counter-model',models.map(x=>[x.id,x.name]),m,'Pick a model')+'<label class="control">Model year<input type="text" inputmode="numeric" maxlength="4" id="counter-year" placeholder="Any year" value="'+esc(y)+'"></label></div>';}
function modelCard(m){return link(thumb('model:'+m.id,()=>'',m.name)+'<small>'+esc(m.body)+'</small><h3>'+esc(m.name)+'</h3>',route('counter',m.id),'card');}
function counterView(id='',y=''){const m=modelById[id];
 if(!m)return pageTop('Customer at the counter','Which car is it? Pick the model, then the year.')+modelPicker('',y)+'<div class="grid model-grid">'+models.map(modelCard).join('')+'</div>';
 const list=bulletins().list.filter(b=>fitsYear(b,id,y)).sort((a,b)=>KIND_ORDER[a.kind]-KIND_ORDER[b.kind]||(!!b.hand-!!a.hand)||(b.date>a.date?1:b.date<a.date?-1:0));
 const pic=photosFor('model:'+id)[0];
 return pageTop(m.name+(y?' '+y:''),m.body)+modelPicker(id,y)+
 '<div class="model-hero">'+(pic?'<figure class="shot model">'+photoImg(pic,m.name,true)+'<figcaption>'+esc(pic.caption)+'<small class="credit">'+credit(pic)+'</small></figcaption></figure>':'')+'<div class="panel">'+block('Know the car','<p>'+esc(m.intro)+'</p>')+'</div></div>'+
 section('Recalls and bulletins',vinMini()+(list.length?'<div class="rows">'+list.slice(0,8).map(b=>bulRow(b,'',id)).join('')+'</div>'+(list.length>8?link('See all '+list.length+' for this car '+arrow,route('issues','',id,y||undefined),'textlink'):''):empty('Nothing listed for this model'+(y?' and year':'')+'.'))+(y?'':'<p class="fine">Add the model year to narrow the list.</p>')+'<p class="fine">Whether a recall is open on this exact car comes from a VIN check.</p>')+
 section('Questions to ask','<div class="panel"><ul class="asks"><li>'+esc(m.ask)+'</li>'+counterAsk.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul>'+link('Start the write-up '+arrow,route('intake','model',id+(y?':'+y:'')),'button')+'</div>')+
 section('Systems on this car',systemDetails(split(m.features).map(f=>featureById[f])))+
 section('Parts people ask about','<div class="grid parts-grid">'+split(m.parts).map(i=>partCard(partById[i])).join('')+'</div>')+
 '<p class="fine">'+ext('Subaru owner manuals',manual)+'</p>';}
function systemView(id){const f=featureById[id];if(!f)return missing();return pageTop(f.name,'Subaru system')+'<section class="panel">'+block('How it works','<p>'+esc(f.intro)+'</p>')+block('How to explain it to the customer','<div class="quote"><p>'+esc(f.example)+'</p></div>')+block('What to ask','<p>'+esc(f.ask)+'</p>')+'<p class="fine">'+ext('Subaru reference',f.source)+'</p></section>'+section('Parts in this system','<div class="grid parts-grid">'+split(f.parts).map(i=>partCard(partById[i])).join('')+'</div>')+section('Models',chips(models.filter(m=>split(m.features).includes(id)).map(m=>m.id),modelById,'counter'));}
function issueView(id){const i=issueById[id];if(!i)return missing();const recall=i.type==='Safety recall';return pageTop(i.name,i.type+' / '+i.ref)+'<section class="panel"><span class="badge '+(recall?'recall':'')+'">'+esc(i.type)+'</span> <b>'+esc(i.ref)+'</b><p class="fine">'+(recall?'Check for an open recall by VIN, including whether it was already done.':i.type==='Warranty extension'?'Check the VIN, time, mileage, and condition in Subaru coverage records.':'A bulletin describes a known concern. Diagnosis and coverage are separate decisions.')+'</p>'+block('What the customer may notice','<p>'+esc(i.explain)+'</p>')+block('Which cars','<div class="chips">'+Object.entries(i.applies).map(([m,y])=>link(esc(modelById[m].name+' '+y),route('counter',m))).join('')+'</div><p class="fine">'+esc(i.qualifier)+'</p>')+block('What to ask','<p>'+esc(i.ask)+'</p><p>'+link('Start a write-up '+arrow,route('intake','issue',id),'textlink')+'</p>')+'<p>'+ext('Open the original bulletin or recall',i.source)+'</p><p class="fine">'+ext('Check Subaru recalls by VIN',recalls)+'</p></section>'+section('Parts involved','<div class="grid parts-grid">'+split(i.parts).map(k=>partCard(partById[k])).join('')+'</div>');}
