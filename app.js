'use strict';
const M=window.DiffLab,$=id=>document.getElementById(id);
let p={...M.DEFAULT},sim=null,records=[],frozen=false,frame=null,freezeSim=null;
const fmt=(v,d=3)=>v===null||v===undefined||Number.isNaN(v)?'—':!Number.isFinite(v)?(v>0?'∞':'−∞'):Math.abs(v)>1e5?v.toExponential(2):Math.abs(v)>0&&Math.abs(v)<0.001?v.toExponential(2):String(Number(v.toFixed(d)));
const volt=v=>Math.abs(v)<1&&v!==0?fmt(v*1000,2)+' mV':fmt(v,3)+' V';
const nodes={gen:'Generator output',inv:'741 output',vi1:'Vi1 · terminal',vi2:'Vi2 · terminal',b1:'VB1 · base Q1',b2:'VB2 · base Q2',c1:'Vo1 · collector Q1',c2:'Vo2 · collector Q2',e:'VE · common emitter',v12:'V12 · computed differential',vd:'Vd · base difference',vcm:'VCM · base average',ground:'Ground'};
const scales=[.0001,.0002,.0005,.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20];
const times=[.000001,.000002,.000005,.00001,.00002,.00005,.0001,.0002,.0005,.001,.002,.005,.01,.02,.05];
function optionList(el,items,formatter){el.replaceChildren(...items.map(v=>new Option(formatter(v),v)));}
for(let k=1;k<=2;k++){optionList($('ch'+k),Object.keys(nodes),v=>nodes[v]);optionList($('scale'+k),scales,v=>volt(v));$('ch'+k).value=k===1?'c1':'c2';$('scale'+k).value='1';}
optionList($('time'),times,v=>v<.001?fmt(v*1e6,0)+' µs':fmt(v*1e3,2)+' ms');$('time').value='.0002';$('time').value=0.0002;
const controls=[...document.querySelectorAll('[data-key]')];
function sync(){for(const el of controls){const k=el.dataset.key;if(el.type==='checkbox')el.checked=!!p[k];else el.value=p[k];}document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===p.mode);b.setAttribute('aria-pressed',String(b.dataset.mode===p.mode))});$('ampRange').value=Math.min(500,p.amp);$('invGain').textContent='−'+fmt(p.rf/p.rin,3);$('circuitMode').textContent=p.mode.toUpperCase();}
function setParam(el){const k=el.dataset.key;if(el.type==='checkbox')p[k]=el.checked;else if(el.type==='number'){if(el.value==='')return;let n=Number(el.value);if(!Number.isFinite(n))return;p[k]=Math.min(Number(el.max),Math.max(Number(el.min),n));}else p[k]=el.value;sync();queue();}
function queue(){if(frame!==null)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=null;update()});}
for(const el of controls){el.addEventListener(el.type==='number'?'change':'change',()=>setParam(el));}
$('ampRange').addEventListener('input',e=>{p.amp=+e.target.value;sync();queue()});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{p.mode=b.dataset.mode;sync();queue()}));
$('preset').addEventListener('change',e=>{p={...M.PRESETS[e.target.value]};$('q1type').value='BC547B';$('q2type').value='BC547B';sync();update();autoScale();});
for(const i of [1,2])$('q'+i+'type').addEventListener('change',e=>{const val=M.MODELS[e.target.value];if(val){p['beta'+i]=val;sync();queue();}});
$('reset').onclick=()=>{$('preset').value='lab';p={...M.DEFAULT};frozen=false;freezeSim=null;$('freeze').textContent='Freeze';$('scopeState').textContent='● RUN';$('display').value='dual';$('invert2').checked=false;$('ch1').value='c1';$('ch2').value='c2';for(let k=1;k<=2;k++){$('probe'+k).value='1';$('couple'+k).value='AC';$('pos'+k).value='0';$('q'+k+'type').value='BC547B'}sync();update();autoScale();};
function condition(s){if(!s.p.power)return 'Power off';if(!s.p.generator||s.p.amp===0)return 'No AC excitation';if(s.satFraction>.005||s.cutFraction>.005)return 'Clipping / cutoff';if(s.inverterLimited)return 'Inverter limited';if(!s.theory.biasValid)return 'Nonlinear DC bias';return 'Active region';}
function update(){
 sim=M.simulate(p);
 const g=sim.theory; $('ad').textContent=fmt(Math.abs(g.ad),2);$('ac').textContent=fmt(Math.abs(g.ac),5);
 $('cmrr').textContent=g.biasValid?fmt(g.cmrr,2):'—';$('cmrrDb').textContent=g.biasValid?(g.db===null?'Undefined':fmt(g.db,2)+' dB'):'Invalid small-signal bias';
 const cond=condition(sim);let t=cond==='Active region'?'Both transistors are in the modeled active region. Headline gains use infinitesimal ideal inputs; table values use the selected waveform.':cond==='Power off'?'DC supply is off. Device output nodes are shown as zero in this teaching model.':cond==='No AC excitation'?'Generator is disabled or amplitude is zero. Enable it to see an AC waveform.':cond==='Clipping / cutoff'?'Nonlinear operation: '+fmt(100*sim.satFraction,1)+'% saturated, '+fmt(100*sim.cutFraction,1)+'% cutoff. Reduce input or adjust bias. Peak-to-peak ratios are not linear gain.':cond==='Inverter limited'?'The inverting stage reaches a modeled rail or slew-rate limit. Check the inverter trace and reduce the amplitude or frequency.':'The nominal DC operating point is outside the active region; CMRR is not meaningful.';
 if(p.mode==='single')t+=' Single-ended excitation mixes DI and CM.';
 $('health').textContent=t;$('health').classList.toggle('warn',!['Active region','No AC excitation'].includes(cond));
 const dc=g.dc;for(const [id,k] of [['vc1','c1'],['vc2','c2'],['ve','e']])$(id).textContent=volt(dc[k]);$('tail').textContent=fmt(dc.ie*1e3,3)+' mA';
 $('dcRows').innerHTML='<tr>'+[dc.c1,dc.c2,dc.e,p.power?-p.vee:0,dc.b1,dc.b2,dc.ie*1000].map(v=>'<td>'+fmt(v,3)+'</td>').join('')+'</tr>';
 const s=sim.st;const a=[p.mode,s.b1.pp*1e3,s.b2.pp*1e3,s.vd.pp*1e3,s.vcm.pp*1e3,s.c1.pp,s.c2.pp,s.v12.pp,s.e.pp*1e3,p.mode==='single'?'mixed':sim.largeGain];
 $('acRows').innerHTML='<tr>'+a.map(v=>'<td>'+((typeof v==='string')?v:fmt(v,4))+'</td>').join('')+'</tr>';
 drawCircuit();if(!frozen)drawScope();
}
function scConfig(i){return {node:$('ch'+i).value,scale:+$('scale'+i).value,probe:+$('probe'+i).value,couple:$('couple'+i).value,pos:+$('pos'+i).value||0};}
function adjusted(s,c){const a=s.nodes[c.node];return c.couple==='GND'?a.map(()=>0):c.couple==='AC'?a.map(x=>x-s.st[c.node].mean):a;}
function nextScale(v){return scales.find(x=>x>=v)||scales.at(-1);}
function autoScale(){
 const s=frozen?freezeSim:sim;if(!s)return;
 for(let i=1;i<=2;i++){const c=scConfig(i),a=adjusted(s,c),peak=Math.max(...a.map(Math.abs));$('scale'+i).value=nextScale(Math.max(.0001,peak/(2.9*c.probe)));}
 if($('display').value==='add'){
   const c1=scConfig(1),c2=scConfig(2),a1=adjusted(s,c1),a2=adjusted(s,c2),sign=$('invert2').checked?-1:1;
   $('probe1').value='1';$('probe2').value='1';const peak=Math.max(...a1.map((v,i)=>Math.abs(v+sign*a2[i])));
   $('scale1').value=$('scale2').value=nextScale(Math.max(.0001,peak/3));
 }
 $('time').value=times.reduce((a,b)=>Math.abs(Math.log(b/(.2/s.p.freq)))<Math.abs(Math.log(a/(.2/s.p.freq)))?b:a);drawScope();
}
function setProbes(a,b,disp='dual',invert=false){$('ch1').value=a;$('ch2').value=b;$('display').value=disp;$('invert2').checked=invert;for(let i=1;i<=2;i++){$('couple'+i).value='AC';$('pos'+i).value='0';}autoScale();}
$('autoScale').onclick=autoScale;$('inputs').onclick=()=>setProbes('b1','b2');$('outputs').onclick=()=>setProbes('c1','c2');$('difference').onclick=()=>setProbes('c1','c2','add',true);$('inverter').onclick=()=>setProbes('gen','inv');
$('freeze').onclick=()=>{frozen=!frozen;freezeSim=frozen?sim:null;$('freeze').textContent=frozen?'Run':'Freeze';$('scopeState').textContent=frozen?'Ⅱ HOLD':'● RUN';drawScope();};
for(const id of ['ch1','ch2','scale1','scale2','probe1','probe2','couple1','couple2','pos1','pos2','time','display','invert2'])$(id).addEventListener('change',drawScope);
function drawScope(){
 const s=frozen?freezeSim:sim;if(!s)return;
 const cv=$('scope'),x=cv.getContext('2d'),w=cv.width,h=cv.height,left=48,right=w-16,top=20,bottom=h-32,gw=right-left,gh=bottom-top,dx=gw/10,dy=gh/8;
 x.fillStyle='#071a19';x.fillRect(0,0,w,h);
 x.lineWidth=1;for(let i=0;i<=50;i++){x.strokeStyle=i%5===0?'#315b50':'#17392f';x.beginPath();x.moveTo(left+i*gw/50,top);x.lineTo(left+i*gw/50,bottom);x.stroke();}
 for(let i=0;i<=40;i++){x.strokeStyle=i%5===0?'#315b50':'#17392f';x.beginPath();x.moveTo(left,top+i*gh/40);x.lineTo(right,top+i*gh/40);x.stroke();}
 x.strokeStyle='#6d9180';x.beginPath();x.moveTo(left,top+gh/2);x.lineTo(right,top+gh/2);x.moveTo(left+gw/2,top);x.lineTo(left+gw/2,bottom);x.stroke();
 let c1=scConfig(1),c2=scConfig(2),a1=adjusted(s,c1),a2=adjusted(s,c2),inv=$('invert2').checked?-1:1,disp=$('display').value,dt=+$('time').value,periods=dt*10*s.p.freq,outside=false;
 x.font='12px monospace';x.fillStyle='#89ad9c';x.textAlign='right';for(let j=0;j<=8;j++)x.fillText(String(4-j),left-9,top+j*dy+4);x.textAlign='center';for(let j=0;j<=10;j+=2)x.fillText(fmt(j*dt*1000,3)+' ms',left+j*dx,bottom+19);
 function line(color,fn){x.save();x.beginPath();x.rect(left,top,gw,gh);x.clip();x.strokeStyle=color;x.shadowColor=color;x.shadowBlur=6;x.lineWidth=2.1;x.beginPath();for(let i=0;i<=1600;i++){const phase=i/1600*periods,div=fn(phase);if(Math.abs(div)>4)outside=true;let px=left+i/1600*gw,py=top+gh/2-div*dy;if(i===0)x.moveTo(px,py);else x.lineTo(px,py);}x.stroke();x.restore();}
 const f1=t=>M.sample(a1,t)/(c1.scale*c1.probe)+c1.pos,f2=t=>inv*M.sample(a2,t)/(c2.scale*c2.probe)+c2.pos;
 if(disp==='dual'||disp==='ch1')line('#b5fa80',f1);
 if(disp==='dual'||disp==='ch2')line('#ffca65',f2);
 if(disp==='add')line('#73e8ff',t=>f1(t)+f2(t)); // analog ADD is a sum of deflections (divisions)
 const q1=M.stats(a1).pp,q2=M.stats(a2).pp;
 $('ch1pp').textContent='Vpp '+volt(q1);$('ch2pp').textContent='Vpp '+volt(q2);
 $('timeReadout').textContent=fmt(dt*1000,4)+' ms/div · '+fmt(s.p.freq,0)+' Hz'+(frozen?' · held':'');
 $('traceReadout').textContent=(disp==='add'?'ADD '+(inv<0?'−CH2':'+CH2'):'CH1 '+volt(c1.scale)+' /div · CH2 '+volt(c2.scale)+' /div')+(outside?' · OFF SCREEN':'')+(periods>80?' · reduce time/div (display aliasing)':'');
 if(disp==='add'){
   const match=Math.abs(c1.scale*c1.probe-c2.scale*c2.probe)<1e-10;
   const mathv=a1.map((v,i)=>v+inv*a2[i]);
   $('mathNote').textContent=match?'Matched effective sensitivities. Math Vpp = '+volt(M.stats(mathv).pp)+'. '+(inv<0?'Subtracting CH2.':'Adding CH2.'):'Different effective V/div: ADD sums display deflections, not physical voltages. Match scale × probe for V12.';
 }else $('mathNote').textContent='AC removes the mean; DC retains bias. Probe Vpp is corrected to the node voltage.'; $('resolution').textContent='5 small divisions per major division: CH1 '+volt(c1.scale*c1.probe/5)+' / small div; CH2 '+volt(c2.scale*c2.probe/5)+' / small div. Half a small div is an illustrative reading bound.';
}
function drawCircuit(){
 const s=sim,g=s.theory.dc,svg=$('circuit');const wire='#8da9b8',label='#c4d6e0',hi='#66e9d1',gold='#ffca65';const q=p.mode==='common'?'COMMON: same signal':p.mode==='single'?'SINGLE: second input grounded':p.source==='ideal'?'DI: ideal opposite signals':'DI: generator + inverter';
 const line=(x1,y1,x2,y2,c=wire,d='')=>'<path d="M'+x1+' '+y1+' L'+x2+' '+y2+'" stroke="'+c+'" stroke-width="2" fill="none" '+(d?'stroke-dasharray="'+d+'"':'')+'/>';
 const text=(x,y,t,c=label,size=13,anchor='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'">'+t+'</text>';
 function resistor(x,y,horiz,val){let pts=[];for(let i=0;i<=10;i++){let a=i*5,b=i===0||i===10?0:(i%2?5:-5);pts.push(horiz?(x+a)+','+(y+b):(x+b)+','+(y+a));}return '<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+wire+'" stroke-width="2"/>'+text(horiz?x+25:x+14,horiz?y-13:y+27,val,label,12,horiz?'middle':'start');}
 function dot(x,y,k,t){return '<g tabindex="0" role="button" aria-label="Probe '+t+'" data-node="'+k+'"><circle class="node" cx="'+x+'" cy="'+y+'" r="5"/>'+text(x,y-11,t,hi,11)+'</g>';}
 function ground(x,y){return line(x,y,x,y+8)+line(x-11,y+8,x+11,y+8)+line(x-7,y+13,x+7,y+13)+line(x-3,y+18,x+3,y+18);}
 let h='<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="'+wire+'"/></marker></defs><rect x="9" y="8" width="802" height="409" rx="12" fill="#0e1923" stroke="#2d4354"/>';
 h+=text(25,34,q,hi,13,'start')+text(590,34,p.power?'SUPPLY ON':'SUPPLY OFF',p.power?hi:gold,11);
 // Pair, left and right base branches
 h+=line(450,58,700,58)+line(575,35,575,58)+text(575,24,'+'+(p.power?p.vcc:0)+' V',gold,12);
 h+=line(450,58,450,77)+resistor(450,77,false,'RC1 '+fmt(p.rc1,2)+'k')+line(450,127,450,170);
 h+=line(700,58,700,77)+resistor(700,77,false,'RC2 '+fmt(p.rc2,2)+'k')+line(700,127,700,170);
 h+=line(450,142,410,142)+dot(410,142,'c1','Vo1')+line(700,142,742,142)+dot(742,142,'c2','Vo2');
 for(const [cx,baseX,sgn,num] of [[450,416,-1,1],[700,734,1,2]]){
   h+='<circle cx="'+cx+'" cy="194" r="30" fill="none" stroke="'+wire+'" stroke-width="1.5"/>';
   h+=line(baseX+sgn*4,194,baseX-sgn*12,194)+line(baseX-sgn*12,177,baseX-sgn*12,211)+line(baseX-sgn*12,185,cx,170)+line(baseX-sgn*12,202,cx,219);
   h+='<path d="M'+(baseX-sgn*12)+' 202 L'+cx+' 219" stroke="'+wire+'" stroke-width="2" marker-end="url(#arr)" fill="none"/>';
   h+=line(cx,219,cx,258)+text(cx+(num===1?-34:34),239,'Q'+num+' NPN',label,11);
 }
 h+=line(450,258,700,258)+line(575,258,575,278)+dot(575,258,'e','VE')+resistor(575,278,false,'RE '+fmt(p.re,2)+'k')+line(575,328,575,354)+text(575,370,'−'+(p.power?p.vee:0)+' V',gold,12);
 h+=line(349,194,366,194)+resistor(366,194,true,'RB1 '+fmt(p.rb1,2)+'k')+dot(349,194,'vi1','Vi1')+dot(416,194,'b1','VB1');
 h+=line(734,194,748,194)+resistor(748,194,true,'RB2 '+fmt(p.rb2,2)+'k')+dot(798,194,'vi2','Vi2')+dot(734,194,'b2','VB2');
 h+=text(575,398,'Q1 β '+p.beta1+'  •  Q2 β '+p.beta2+'  •  I tail '+fmt(g.ie*1000,3)+' mA',label,12);
 // Generator and inverter with correctly connected negative feedback
 h+='<rect x="26" y="68" width="105" height="75" rx="9" fill="#142c36" stroke="#466a78"/>';
 h+=text(78,88,'Generator',hi,12)+text(78,111,fmt(p.amp,1)+' mVpp',label,13)+text(78,129,fmt(p.freq,0)+' Hz',label,11);
 h+=line(131,105,165,105,hi)+dot(165,105,'gen','Vs')+line(165,105,302,105,hi)+line(302,105,302,194,hi)+line(302,194,349,194,hi);
 // standalone stage drawing at left bottom
 h+=line(165,105,165,226,hi)+line(165,226,180,226)+resistor(180,226,true,fmt(p.rin,2)+'k')+line(230,226,250,226);
 h+='<path d="M250 200 L250 280 L315 240 Z" stroke="'+wire+'" stroke-width="2" fill="#182e39"/>';
 h+=text(260,225,'−',label,17)+text(260,263,'+',label,17)+text(278,243,'741',hi,12);
 h+=line(250,256,235,256)+ground(235,256)+line(315,240,333,240)+dot(333,240,'inv','−Vs')+line(333,240,333,170)+line(333,170,300,170)+resistor(250,170,true,fmt(p.rf,2)+'k')+line(250,170,230,170)+line(230,170,230,226);
 h+=text(278,293,'±'+p.opV+' V',gold,12)+text(165,330,'Av = −'+fmt(p.rf/p.rin,2),hi,13);
 // routed second input (shown as an external wire under pair, not crossing supply wires)
 if(p.mode==='single')h+=line(798,194,798,222,hi)+ground(798,222);
 else {const start=p.mode==='common'||p.source==='ideal'?165:333;const sy=p.mode==='common'||p.source==='ideal'?105:240;
 h+=line(start,sy,start,346,hi,'5 5')+line(start,346,805,346,hi,'5 5')+line(805,346,805,194,hi,'5 5')+line(805,194,798,194,hi,'5 5')+text(405,337,p.mode==='common'?'Same phase':p.source==='ideal'?'Ideal inverted signal (dashed)':'Inverted signal (dashed)',hi,11);}
 svg.innerHTML=h;
 svg.querySelectorAll('[data-node]').forEach(n=>{const set=e=>{$(e.shiftKey?'ch2':'ch1').value=n.dataset.node;autoScale();};n.addEventListener('click',set);n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();set(e);}});});
}
function download(content,name,type='text/csv'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('png').onclick=()=>{const a=document.createElement('a');a.download='simulated-cro-trace.png';a.href=$('scope').toDataURL('image/png');a.click();};
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
function csv(rows){return rows.map(row=>row.map(csvCell).join(',')).join('\n');}
$('waveCsv').onclick=()=>{const s=frozen?freezeSim:sim,ks=Object.keys(s.nodes);download(csv([['time_s',...ks.map(k=>k+'_V')],...Array.from({length:s.n},(_,i)=>[i/(s.n*s.p.freq),...ks.map(k=>s.nodes[k][i])])]),'theoretical-waveform.csv');};
const recordKeys=['trace','mode','frequency_Hz','generator_mVpp','Vi1_base_mVpp','Vi2_base_mVpp','Vd_mVpp','VCM_mVpp','Vo1_Vpp','Vo2_Vpp','V12_Vpp','VE_mVpp','AC_ratio','CMRR_dB','condition','parameters_json'];
$('capture').onclick=()=>{const s=sim,t=s.st,g=s.theory;records.push([records.length+1,s.p.mode,s.p.freq,s.p.amp,t.b1.pp*1e3,t.b2.pp*1e3,t.vd.pp*1e3,t.vcm.pp*1e3,t.c1.pp,t.c2.pp,t.v12.pp,t.e.pp*1e3,s.p.mode==='single'?null:s.largeGain,g.biasValid?g.db:null,condition(s),JSON.stringify(s.p)]);renderRecords();};
function pairReport(){
 const conf=r=>{const q=JSON.parse(r[15]);delete q.mode;delete q.amp;return JSON.stringify(q);};
 const di=[...records].reverse().find(r=>r[1]==='differential'&&r[12]!==null);
 const cm=di?[...records].reverse().find(r=>r[1]==='common'&&r[12]!==null&&conf(r)===conf(di)):null;
 $('pairRatio').textContent='—';$('pairDb').textContent='—';
 if(!di||!cm){$('pairStatus').textContent='Record DI and CM with identical circuit, waveform, frequency and inverter settings (amplitudes may differ).';return;}
 if(di[14]!=='Active region'||cm[14]!=='Active region'){$('pairStatus').textContent='One captured trace is clipped, cutoff, unpowered, or inverter-limited. Record undistorted signals before calculating the ratio.';return;}
 const ratio=cm[12]<1e-12?(di[12]>1e-12?Infinity:null):Math.abs(di[12]/cm[12]);$('pairRatio').textContent=fmt(ratio,2);$('pairDb').textContent=ratio===null?'Undefined':fmt(20*Math.log10(ratio),2)+' dB';$('pairStatus').textContent='Trace '+di[0]+' (DI) / Trace '+cm[0]+' (CM) · base-referred voltage ratios; finite-amplitude model, not a measured instrument result.';
}
function renderRecords(){pairReport();$('count').textContent=records.length;$('records').innerHTML=records.length?records.map(r=>'<tr>'+[r[0],r[1],r[2],r[3],r[6],r[7],r[10],r[12],r[13],r[14]].map(v=>'<td>'+((typeof v==='string')?v:fmt(v,4))+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="10" class="empty">No readings yet. Configure a mode, then record a reading.</td></tr>';}
$('clear').onclick=()=>{records=[];renderRecords();};$('csv').onclick=()=>download(csv([recordKeys,...records]),'theoretical-observations.csv');
sync();update();autoScale();
