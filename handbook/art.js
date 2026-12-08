// Simplified identification drawings. All coordinates use a 100 by 70 plate.
const steel = '#b4c8bd', dark = '#54776e', light = '#e6eee6', copper = '#dd8757', hole = '#f3f4e9';
const path = (d, fill='none', extra='') => '<path d="'+d+'" fill="'+fill+'" '+extra+'/>';
const circle = (x,y,r,fill=steel) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
const rect = (x,y,w,h,fill=steel,rx=2) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
const repeat = (count, fn) => Array.from({length:count}, (_,i)=>fn(i)).join('');
const rings = (x,y,a,b) => circle(x,y,a,dark)+circle(x,y,a-3,steel)+circle(x,y,b,hole);
const boltCircle = (n,x,y,r,size) => repeat(n,i=>circle(x+Math.cos(i*2*Math.PI/n)*r,y+Math.sin(i*2*Math.PI/n)*r,size,light));
const fins = (x,y,w,h,n) => rect(x,y,w,h,steel)+repeat(n,i=>path('M'+(x+4+i*(w-8)/(n-1))+' '+(y+3)+'v'+(h-6)));
const probe = (nose='M58 44l10 8 6-7-12-8Z') => path('M24 16l19 5 8 10-10 13-15-6-8-14Z',dark)+path('M39 38l11-13 13 10-12 14Z',copper)+path(nose,steel)+path('M20 19l-9-4m12 10-12-3');
const wheel = () => rings(50,35,26,19)+circle(50,35,16,steel)+repeat(6,i=>'<g transform="rotate('+i*60+' 50 35)">'+path('M48 32l-3-12 7-2 2 13Z',dark)+'</g>')+circle(50,35,5,light);
const filterArt = (fill) => rect(15,16,70,39,dark,4)+rect(19,20,62,31,fill)+repeat(12,i=>path('M'+(21+i*5)+' 22l2 25 2-25'));
const coilArt = (x,y,n,wide=22) => repeat(n,i=>path('M'+x+' '+(y+i*5)+'q'+wide+' -8 '+wide+' -2t-'+wide+' 6', 'none','stroke-width="2.6"'));
const ribbed = () => rect(15,19,70,34,dark)+fins(19,22,62,28,13);
const pulley = (x,y,r) => rings(x,y,r,r*.28)+boltCircle(4,x,y,r*.62,r*.1);
const motorBody = () => rect(25,21,46,29,steel,8)+rect(17,25,12,22,dark)+rect(66,24,13,23,dark)+rect(78,30,12,10,copper)+repeat(5,i=>path('M'+(35+i*6)+' 24v23'));
const boot = (x,y) => path('M'+x+' '+y+'l3-5 3 3 3-6 3 4 4-5 5 2v20l-5 2-4-5-3 4-3-6-3 3-3-5Z',dark);
const disk = () => rings(50,35,25,5)+circle(50,35,12,steel)+circle(50,35,5,hole)+boltCircle(5,50,35,9,1.5);
const plateArt = {
 hub:()=>path('M24 28l11-13 30 2 12 23-14 14-34-4Z',steel)+rings(51,35,17,7)+boltCircle(5,51,35,21,2.5),
 pad:()=>path('M13 43l4-16 11-9q22-10 45 3l10 10 1 13-10 4-3-7q-22-12-44 2l-3 6Z',dark)+path('M23 34q26-20 53-2l1 7q-25-13-52 2Z',copper)+path('M49 22v11'),
 rotor:disk, caliper:()=>disk()+path('M53 12q26 0 27 18l-4 19-10 3-6-10 5-11-6-6-10 2-4-8Z',copper)+circle(69,23,2),
 fluid:()=>rect(32,14,35,17,light)+rect(38,10,25,6,dark)+path('M29 32h35l7 6h12v10H27l-7-6v-6Z',steel)+rect(16,33,8,17,copper),
 wss:()=>path('M14 46q8-22 22-15t20-9q5-10 15-4')+rect(68,13,14,9,dark)+path('M18 39l12 6-4 10-9-3-5 4-3-4Z',steel)+circle(24,47,2,copper),
 brakeswitch:()=>rect(26,20,37,25,dark)+rect(60,26,13,12,copper)+rect(73,29,12,6,steel)+path('M27 23H15v16h12m-5-10H12m10 6H12'),
 strut:()=>'<g transform="rotate(24 50 35)">'+rect(43,9,12,48,steel)+rect(39,29,20,24,dark)+coilArt(37,18,4,25)+rect(34,12,30,4,copper)+rings(49,57,6,2)+'</g>',
 arm:()=>path('M12 45l24-29 49 12-1 9-48-5-15 21Z',steel)+rings(16,48,7,3)+rings(37,22,7,3)+rings(81,31,7,3),
 ball:()=>path('M30 42q1-16 18-17t20 17l9 5-2 6H24l-3-6Z',steel)+rect(45,12,8,15,copper)+rect(40,23,18,8,dark)+circle(31,48,2)+circle(68,48,2),
 sway:()=>path('M27 46l37-29 6 6-37 29Z',steel)+rings(29,49,8,3)+rings(68,21,8,3),
 tie:()=>path('M14 46l46-22 7 7-50 22Z',steel)+circle(71,25,9,dark)+rect(69,12,5,10,copper)+path('M19 45l4 6m1-9 4 6'),
 rack:()=>rect(12,32,76,5,copper)+rect(30,26,38,17,steel)+boot(15,29)+boot(62,29)+path('M48 27l5-14 9 3-5 13Z',steel),
 tire:wheel, tpms:()=>path('M30 28l31-5 10 10-4 11-35 4-8-8Z',dark)+path('M61 33l18-14 4 4-17 15Z',copper)+circle(34,36,3,steel),
 axle:()=>rect(9,32,82,6,steel)+boot(17,28)+boot(63,28)+rect(8,29,8,12,copper)+rect(85,29,8,12,copper),
 shaft:()=>path('M12 38l68-14 4 8-69 14Z',steel)+rings(13,42,7,3)+rings(84,27,7,3),
 diff:()=>path('M18 29h13l7-10 24 1 8 10h12v13H68l-8 9-21-2-9-10H18Z',steel)+circle(50,34,13,dark)+boltCircle(6,50,34,10,1.5)+rect(45,48,11,12,copper),
 cvt:()=>path('M11 32l10-15 38 4 22 10 7 11-4 10H31L14 45Z',steel)+circle(32,34,14,dark)+circle(68,38,8,copper)+path('M32 20l36 10m-36 18 36-2')+circle(32,34,5,light),
 valvebody:()=>rect(17,16,66,39,steel,5)+repeat(4,i=>path('M22 '+(22+i*8)+'h'+(20+i*3)+'v3h24'))+repeat(3,i=>rect(66,20+i*10,10,6,copper)),
 clutch:()=>disk()+repeat(10,i=>'<g transform="rotate('+i*36+' 50 35)">'+path('M46 12h8l-1 8h-6Z',copper)+'</g>'),
 reverse:()=>probe(), engine:()=>path('M15 24l17-4 10 8h16l10-8 17 4-5 20-16 4-9-7H44l-9 7-16-5Z',steel)+rect(40,24,20,22,dark)+repeat(4,i=>path('M'+(19+i*4)+' 25l4 15m'+(40-i*8)+'-15-4 15'))+circle(50,43,7,copper),
 oil:()=>path('M31 19q18-9 37 0v31q-17 10-37 0Z',dark)+path('M32 20q15 7 35 0')+repeat(5,i=>path('M'+(35+i*7)+' 28v17'))+path('M34 18q16-6 30 0',light),
 plug:()=>'<g transform="rotate(36 50 35)">'+rect(47,4,6,10,dark)+rect(44,12,12,20,light)+repeat(4,i=>rect(42,14+i*4,16,2,steel))+path('M42 32h16l4 6-4 5H42l-4-5Z',copper)+rect(45,43,10,14,steel)+path('M46 58v5h8v-4m-4-3v4')+'</g>',
 coil:()=>path('M21 18l21-7 16 8-3 13-14 4-20-6Z',dark)+path('M42 35l10-5 24 25-8 5Z',steel)+rect(21,14,12,7,copper),
 filter:()=>filterArt(copper), fuel:()=>rect(35,18,26,35,steel,7)+rect(32,16,32,5,dark)+path('M41 16V8h9v6m5 5V9h8')+path('M39 52l-8 4 4 6 31-5-5-6Z',copper),
 turbo:()=>path('M28 43q-12-20 7-30 16-8 31 7l13-4 5 11-17 8q-2 18-18 20-12 1-21-12Z',steel)+rings(46,34,14,5)+path('M33 42l-13 9-6-8 13-11Z',dark),
 intercooler:()=>ribbed()+path('M15 25H8v-9h8m68 30h9v9h-9',steel),
 spring:()=>rect(46,13,7,40,steel)+coilArt(36,19,6,27)+rect(34,15,31,4,copper)+rect(35,53,29,4,dark),
 radiator:()=>ribbed()+rect(10,17,7,38,dark)+rect(83,17,7,38,dark)+rect(70,12,10,8,copper),
 pump:()=>path('M25 27l12-11 18 4 12 12 13 4-3 12-18-2-16 8-20-12Z',steel)+circle(44,34,14,dark)+boltCircle(6,44,34,9,2)+circle(44,34,4,copper),
 thermostat:()=>path('M23 42l15-8 7-18h11l7 18 15 8-3 4H25Z',steel)+coilArt(41,30,3,17)+rect(45,14,11,8,copper),
 tcv:()=>path('M25 25l11-8 24 4 9 10 12-2 2 10-15 4-6 9-22-3-8-8-13 1-2-12Z',dark)+circle(46,34,11,steel)+rect(45,12,15,9,copper),
 fan:()=>circle(50,35,28,light)+repeat(6,i=>'<g transform="rotate('+i*60+' 50 35)">'+path('M50 33q-10-11-2-23 12-1 17 5-11 4-11 15Z',dark)+'</g>')+circle(50,35,7,copper),
 battery:()=>rect(18,23,64,33,steel)+rect(16,19,68,7,dark)+rect(23,13,9,7,copper)+rect(68,13,9,7,dark)+path('M27 34v10m-5-5h10m35 0h9'),
 alternator:()=>motorBody()+pulley(25,36,13)+path('M38 24l5 7m4-7 5 7m4-7 5 7'),
 starter:()=>motorBody()+rect(35,13,29,10,copper),
 belt:()=>path('M15 29q0-15 16-13l49 10q14 4 8 17-5 12-19 8l-43-9q-13-2-11-13Zm6 0q-1 6 8 8l43 9q9 3 12-5t-6-10L30 21q-9-2-9 8Z',dark),
 compressor:()=>motorBody()+pulley(22,36,13)+path('M48 21V11h8v8m7 4v-9h8v12',steel),
 cabin:()=>filterArt(light), blower:()=>circle(50,39,20,dark)+rect(30,25,40,14,steel)+path('M30 25q20-14 40 0Z',light)+repeat(9,i=>path('M'+(32+i*4)+' 25v12'))+circle(50,44,7,copper),
 cat:()=>path('M9 35h15l13-14h25l13 11h16v8H73L61 51H36L24 42H9Z',steel)+repeat(5,i=>path('M'+(39+i*5)+' 25v21')),
 oxygen:()=>probe()+path('M72 47l7 7-5 6-7-8Z',copper),
 camera:()=>path('M14 21l18-5 13 7h10l13-7 18 5v22l-19 3-13-6h-9l-12 6-19-3Z',steel)+rings(29,32,9,5)+rings(71,32,9,5),
 rearcam:()=>rect(25,22,51,28,dark,5)+rings(50,35,12,7)+circle(50,35,4,dark)+path('M24 32H13m64 0h12'),
 pack:()=>rect(12,19,76,36,dark,5)+repeat(6,i=>rect(17+(i%3)*21,23+Math.floor(i/3)*13,18,11,steel))+rect(83,28,7,10,copper),
 port:()=>rect(30,10,40,49,steel,12)+circle(50,30,14,dark)+boltCircle(5,50,30,8,2)+circle(44,49,4,copper)+circle(56,49,4,copper),
 motor:()=>motorBody()+path('M38 18q4-11 10 0m1 0q4-11 10 0','none','stroke="#b86a38" stroke-width="3"'),
 hood:()=>path('M23 48V27l11-9h13v8l-6 6 6 5 13-15 14 5v22Z',steel)+circle(35,42,3)+circle(65,42,3)+path('M44 17l11-6 7 6-8 12',copper),
 plate:()=>rect(13,17,74,38,dark)+rect(18,21,64,29,light)+[22,78].map(x=>circle(x,25,2)+circle(x,47,2)).join(''),
 maf:()=>rect(22,18,32,15,dark)+path('M38 32h13l4 21H37Z',steel)+rect(47,15,20,7,copper),
 gasket:()=>path('M15 25q0-9 9-9h23l7 5h20q10 0 10 9v15q0 9-9 9H49l-8-6H24q-9 0-9-9Zm7 2v12q0 3 5 3h17l8 6h20q6 0 6-5V32q0-6-6-6H52l-8-5H27q-5 0-5 6Z',dark),
 heater:()=>ribbed()+path('M67 18V8h7v10m3 0V9h7v11',copper),
 evap:()=>rect(31,20,34,25,dark,7)+rect(19,26,14,8,steel)+rect(63,31,16,8,steel)+rect(44,12,16,9,copper),
 timing:()=>pulley(27,32,13)+pulley(74,32,13)+pulley(52,48,8)+path('M20 20q7-5 14-1h34q19-7 20 12 1 7-8 14L57 55q-6 5-13-1L19 44q-11-12 1-24Z'),
 converter:()=>circle(50,35,24,dark)+circle(50,35,19,steel)+repeat(10,i=>'<g transform="rotate('+i*36+' 50 35)">'+path('M48 17q10 5 5 12')+'</g>')+circle(50,35,7,copper),
 mount:()=>path('M15 49l8-7h9l4-20h28l5 20h9l7 7v4H15Z',steel)+path('M35 36l4-15h23l4 15Z',dark)+rect(45,12,9,10,copper),
 muffler:()=>path('M8 38h17l7-13h33l8 8h19v7H74l-8 9H34l-11-5H8Z',steel)+path('M36 27v18m27-18v19'),
 abs:()=>rect(22,26,48,27,steel)+rect(65,29,12,21,dark)+repeat(4,i=>path('M'+(28+i*10)+' 27v-9l5-5'))+circle(35,39,7,copper)
};
const drawPart = (id) => '<svg aria-hidden="true" viewBox="0 0 100 70"><g stroke="#294b43" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+plateArt[id]()+'</g></svg>';
