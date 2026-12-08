const isEV = m => m.features.split(',').includes('electric');
const profiles = {
 suv:[111,43,246,43,278,79],hatch:[118,52,224,49,266,81],wagon:[115,48,254,45,281,80],
 large:[107,39,252,39,287,79],sedan:[116,53,202,46,257,80],sport:[114,52,200,44,249,77],
 wing:[116,51,201,44,249,77],coupe:[110,60,183,48,251,80],electric:[113,50,218,46,271,80],
 ewagon:[110,45,244,44,279,78],ehatch:[112,54,220,48,266,80],pickup:[111,47,197,46,223,80]
};
function silhouette(m) {
 const [a,b,c,d,e,f] = profiles[m.shape];
 const tail = ['sedan','sport','wing','coupe','pickup'].includes(m.shape);
 const wheelAt = x => '<g transform="translate('+(x-32)+' 104) scale(.64)">'+wheel()+'</g>';
 const glass = path('M84 82L'+(a+5)+' '+(b+5)+'Q'+(a+12)+' '+(b+1)+' '+(a+22)+' '+(b+2)+'L'+(c-4)+' '+(d+2)+'Q'+c+' '+(d+2)+' '+(c+4)+' '+(d+8)+'L'+(e-6)+' '+(f-1)+'Z','#47666b');
 const body=path('M18 101Q24 89 37 87L79 80 '+a+' '+b+'Q'+(a+7)+' '+(b-6)+' '+(a+22)+' '+(b-5)+'L'+(c-9)+' '+(d-5)+'Q'+c+' '+(d-5)+' '+(c+6)+' '+(d+3)+'L'+e+' '+f+' '+(tail?'297 82':'292 88')+'Q305 94 304 111L299 124 279 126Q278 102 255 101 234 102 232 126H99Q96 101 74 101 53 101 49 125L20 121 14 113Z','#a3bfb3');
 const trim=path('M22 112l22 2m59 4h125m52-4 17-2M28 96l24-4-5 8-23 4ZM290 93l10 3v9l-12-5Z',light);
 return '<g stroke="#2b4c46" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+wheelAt(74)+wheelAt(255)+body+glass+path('M'+(a+40)+' '+(b+1)+'l-4 32m6-32-4 32m49-31 11 29M150 84l-1 27m75-28-3 28m-83-23h8m61-1h8M69 83l-25 4')+trim+
 (['wing','sport'].includes(m.shape)?path('M44 83l17-6h13l-1 5Z',dark):'')+
 (m.shape==='wing'?path('M276 82v-8l21-2 5 4-19 3v4Z',dark):'')+
 (['suv','large','wagon','ewagon'].includes(m.shape)?path('M'+(a+16)+' '+(b-7)+'l8-5 '+(c-a-39)+' -1 9 6'):'')+'</g>';
}
const artAt = (id,x,y,w) => '<g transform="translate('+x+' '+y+') scale('+w/100+')" stroke="#294b43" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+plateArt[id]()+'</g>';
const sceneLabels={body:'Side view',bay:'Under the hood',wheel:'Wheel assembly',under:'Underside',electric:'Electric drive'};
function sceneData(m,view) {
 const ev=isEV(m),sport=['wrx','sti'].includes(m.id);
 const ctx = '<g stroke="#9fb3a9" stroke-width="1.6" stroke-dasharray="3 5" fill="none">';
 let drawing='',points=[];
 if (view==='body') {
   drawing=silhouette(m);
   points=[['tire',75,126],['hood',62,84],['rearcam',288,88],['plate',20,105]];
   if(m.features.split(',').includes('eyesight')) points.push(['camera',profiles[m.shape][0]+7,profiles[m.shape][1]+3]);
 } else if(view==='wheel'){
   drawing=ctx+path('M24 88H302')+'</g>'+artAt('tire',5,49,94)+artAt('rotor',92,52,92)+artAt('caliper',164,55,72)+artAt('hub',235,51,85);
   points=[['tire',48,85],['rotor',135,86],['caliper',214,77],['hub',275,83]];
 } else if(view==='bay'){
   const middle=sport?'intercooler':'engine';
   drawing=ctx+path('M50 35q110-20 219 0l13 91q-120 26-242-1Z')+path('M75 55h175M70 108h182')+'</g>'+artAt('battery',48,55,63)+artAt(middle,116,34,91)+artAt('filter',217,54,58)+artAt('radiator',105,100,99);
   points=[['battery',78,74],[middle,162,66],['filter',245,74],['radiator',154,127]];
 } else if(view==='electric'){
   drawing=ctx+path('M36 84H278')+'</g>'+artAt('port',16,52,69)+artAt('pack',95,39,113)+artAt('motor',217,49,79);
   points=[['port',47,76],['pack',152,78],['motor',260,77]];
 } else {
   const box= ['sti','brz','wrx','baja','tribeca'].includes(m.id)?(m.id==='tribeca'?'converter':'shaft'):'cvt';
   drawing=ctx+path('M36 44h243m-243 78h243M69 39v88m178-88v88')+'</g>'+[47,234].map(x=>[25,115].map(y=>rect(x,y,33,15,dark,5)).join('')).join('')+
     artAt('engine',22,48,75)+(box!=='shaft'?artAt(box,82,60,58):'')+artAt('shaft',133,58,65)+artAt('diff',208,52,80);
   points=[['engine',57,74],['shaft',166,82],['diff',246,82]];if(box!=='shaft')points.push([box,111,80]);
 }
 return {drawing,points};
}
function availableViews(m) {return isEV(m)?['body','electric','wheel']:['body','bay','wheel','under'];}
function atlas(modelId,view,selected) {
 const m=models.find(item=>item.id===modelId)||models[0];
 const views=availableViews(m);
 if(!views.includes(view))view='body';
 const {drawing,points}=sceneData(m,view);
 const chosen=points.find(([id])=>id===selected)||points[0];
 const p=partById[chosen[0]], url=(v,id)=>route('atlas',m.id,v,id);
 const markers=points.map(([id,x,y],i)=>'<a href="'+url(view,id)+'" aria-label="'+esc(partById[id].name)+'" class="pin '+(id===p.id?'on':'')+'"><circle cx="'+x+'" cy="'+y+'" r="9"/><text x="'+x+'" y="'+(y+3)+'">'+(i+1)+'</text></a>').join('');
 const menu='<label class="control">Model<select id="atlas-model">'+models.map(item=>option(item.id,item.name,m.id)).join('')+'</select></label>';
 return pageTop('Vehicle explorer','Pick a view, then tap a numbered part.',menu)+
 '<div class="atlas-layout"><section class="panel"><div class="atlas-top"><h2>'+esc(m.name)+'</h2>'+link('Model guide',route('model',m.id))+'</div><div class="tabs">'+views.map(v=>link(sceneLabels[v],url(v),v===view?'active':'')).join('')+'</div><div class="diagram"><svg viewBox="0 0 322 163" role="group" aria-label="'+esc(m.name+' '+sceneLabels[view])+'">'+drawing+markers+'</svg></div><p class="fine">Simplified learning view. '+(view==='bay'?'Parts are arranged by system; positions vary by engine.':view==='body'?'Representative body style. Equipment varies by year and trim.':view==='under'?'Front is on the left. Components are spaced apart for learning.':'Parts are spaced apart for identification.')+'</p><div class="pinlist">'+points.map(([id],i)=>link('<b>'+(i+1)+'</b> '+esc(partById[id].name),url(view,id),id===p.id?'active':'')).join('')+'</div></section><aside class="panel selected"><div class="plate">'+drawPart(p.id)+'</div><small>'+esc(p.system)+'</small><h2>'+esc(p.name)+'</h2><p>'+esc(p.explain)+'</p>'+link('Open part guide '+arrow,route('part',p.id),'button')+'</aside></div>';
}
