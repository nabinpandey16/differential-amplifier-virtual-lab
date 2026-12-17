/* Educational transistor model. All voltages in V, resistance in ohms internally.
 * No lab observations or manufacturer SPICE models are embedded. */
(function(root,factory){const model=factory();if(typeof module==='object'&&module.exports)module.exports=model;else root.DiffLab=model;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const IREF=0.0005, VT0=0.02585, N=512;
const DEFAULT={mode:'differential',source:'741',amp:50,freq:1000,wave:'sine',offset:0,generator:true,power:true,vcc:12,vee:12,rc1:10,rc2:10,re:10,rb1:1,rb2:1,beta1:200,beta2:205,vbe1:650,vbe2:652,temp:25,rin:1,rf:1,opamp:'741',opV:12};
const PRESETS={lab:{...DEFAULT},manual:{...DEFAULT,re:8.2,vcc:12,vee:12},bias:{...DEFAULT,re:8.2,vcc:10,vee:9},matched:{...DEFAULT,beta2:200,vbe2:650},clipping:{...DEFAULT,amp:250},mismatch:{...DEFAULT,rc2:9.1,vbe2:660,beta2:140}};
const MODELS={'BC547A':110,'BC547B':200,'BC547C':420,'2N3904':150,'Custom':null};
// Nominal teaching parameters only; not manufacturer guarantees.
const OPS={'741':{gbw:1e6,slew:0.5e6,head:2,name:'µA741 (nominal)'},'fast':{gbw:5e6,slew:5e6,head:1.5,name:'Generic faster op amp'},'ideal':{gbw:Infinity,slew:Infinity,head:0,name:'Ideal op amp'}};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function shape(w,p){p=((p%1)+1)%1;return w==='square'?(p<.5?1:-1):w==='triangle'?(1-4*Math.abs(p-.5)):Math.sin(2*Math.PI*p);}
function params(p){return {...DEFAULT,...p};}
function solve(p,a,b){
 p=params(p);
 if(!p.power)return {vi1:a,vi2:b,b1:0,b2:0,c1:0,c2:0,e:0,v12:0,ic1:0,ic2:0,ie:0,sat1:false,sat2:false,cut1:true,cut2:true,residual:0};
 const vt=VT0*(p.temp+273.15)/298.15;
 function branch(v,e,rc,rb,beta,vbe){
   const cap=Math.max(0,(p.vcc-e-.2)/(rc*1000));
   if(cap<1e-15)return {i:0,base:v,sat:true};
   const z=(v-e-vbe/1000)/vt;
   const k=rb*1000/(Math.max(1,beta)*vt);
   const ymax=Math.log(cap/IREF);
   let y=Math.min(ymax,Math.max(-60,z));
   const fcap=ymax+k*cap-z;
   if(fcap<=0)return {i:cap,base:v-cap*rb*1000/beta,sat:true};
   // Monotonic log-current equation, bracketed Newton.
   let lo=-100,hi=ymax;
   for(let j=0;j<24;j++){
     const i=IREF*Math.exp(y),f=y+k*i-z;
     if(Math.abs(f)<1e-11)break;
     if(f>0)hi=y;else lo=y;
     const ny=y-f/(1+k*i);
     y=ny>lo&&ny<hi?ny:(lo+hi)/2;
   }
   const i=IREF*Math.exp(y);
   return {i,base:v-i*rb*1000/beta,sat:false};
 }
 function at(e){
   const q1=branch(a,e,p.rc1,p.rb1,p.beta1,p.vbe1),q2=branch(b,e,p.rc2,p.rb2,p.beta2,p.vbe2);
   const ie=q1.i*(1+1/p.beta1)+q2.i*(1+1/p.beta2);
   return {q1,q2,ie,r:ie-(e+p.vee)/(p.re*1000)};
 }
 let lo=-p.vee,hi=p.vcc;
 for(let j=0;j<45;j++){const e=(lo+hi)/2;if(at(e).r>0)lo=e;else hi=e;}
 const e=(lo+hi)/2,{q1,q2,ie,r}=at(e);
 const c1=p.vcc-q1.i*p.rc1*1000,c2=p.vcc-q2.i*p.rc2*1000;
 return {vi1:a,vi2:b,b1:q1.base,b2:q2.base,c1,c2,e,v12:c1-c2,ic1:q1.i,ic2:q2.i,ie,sat1:q1.sat,sat2:q2.sat,cut1:q1.i<1e-6,cut2:q2.i<1e-6,residual:r};
}
function gain(p){
 p=params(p);if(!p.power)return {ad:0,ac:0,cmrr:null,db:null,dc:solve(p,0,0),biasValid:false};
 const h=1e-5,d1=solve(p,h/2,-h/2),d0=solve(p,-h/2,h/2),c1=solve(p,h,h),c0=solve(p,-h,-h),dc=solve(p,0,0);
 const ad=(d1.v12-d0.v12)/(2*h),ac=(c1.v12-c0.v12)/(2*h);
 const valid=!dc.sat1&&!dc.sat2&&!dc.cut1&&!dc.cut2;
 const cmrr=Math.abs(ad)<1e-12?null:Math.abs(ac)<1e-9?Infinity:Math.abs(ad/ac);
 return {ad,ac,cmrr,db:cmrr===null?null:20*Math.log10(cmrr),dc,biasValid:valid};
}
function invert(p,src,n){
 const op=OPS[p.opamp]||OPS['741'],g=p.rf/p.rin;
 if(!p.power)return {values:src.map(()=>0),limited:false};
 const dt=1/(p.freq*n),fc=op.gbw/(1+g),alpha=Number.isFinite(fc)?-Math.expm1(-2*Math.PI*fc*dt):1;
 const rail=Math.max(0,p.opV-op.head),delta=op.slew*dt;
 let y=0,limited=false,values=[];
 // Warm up periodic filter until near steady periodic state.
 for(let cycle=0;cycle<12;cycle++){
   values=[];limited=false;
   for(const x of src){const target=-g*x;const dv=alpha*(target-y);
     if(Math.abs(target)>rail||Math.abs(dv)>delta)limited=true;
     y=clamp(y+clamp(dv,-delta,delta),-rail,rail);values.push(y);
   }
 }
 return {values,limited};
}
function stats(arr){let min=Infinity,max=-Infinity,sum=0,sum2=0;
 for(const x of arr){min=Math.min(min,x);max=Math.max(max,x);sum+=x;sum2+=x*x;}
 const mean=sum/arr.length;return {min,max,mean,pp:max-min,rms:Math.sqrt(Math.max(0,sum2/arr.length-mean*mean))};}
function simulate(p,n=N){
 p=params(p);const src=Array.from({length:n},(_,i)=>p.generator?(p.offset+p.amp/2000*shape(p.wave,i/n)):0);
 const inv=invert(p,src,n);
 const nodes={gen:[],inv:[],vi1:[],vi2:[],b1:[],b2:[],c1:[],c2:[],e:[],v12:[],vd:[],vcm:[],srcd:[],srcc:[],ground:[]};
 let sat=0,cut=0,err=0;
 for(let i=0;i<n;i++){
   const a=src[i],b=p.mode==='common'?a:p.mode==='single'?0:p.source==='ideal'?-a:inv.values[i];
   const q=solve(p,a,b);nodes.gen.push(a);nodes.inv.push(inv.values[i]);nodes.vi1.push(a);nodes.vi2.push(b);
   ['b1','b2','c1','c2','e','v12'].forEach(k=>nodes[k].push(q[k]));
   nodes.vd.push(q.b1-q.b2);nodes.vcm.push((q.b1+q.b2)/2);nodes.srcd.push(a-b);nodes.srcc.push((a+b)/2);nodes.ground.push(0);
   if(q.sat1||q.sat2)sat++;if(q.cut1||q.cut2)cut++;err=Math.max(err,Math.abs(q.residual));
 }
 const st=Object.fromEntries(Object.entries(nodes).map(([k,a])=>[k,stats(a)]));
 const den=p.mode==='common'?st.vcm.pp:st.vd.pp;
 return {p,n,nodes,st,largeGain:p.power&&den>1e-10?st.v12.pp/den:null,satFraction:sat/n,cutFraction:cut/n,inverterLimited:p.mode==='differential'&&p.source==='741'&&inv.limited,kcl:err,theory:gain(p)};
}
function sample(a,phase){let k=(((phase%1)+1)%1)*a.length,i=Math.floor(k)%a.length;return a[i]+(a[(i+1)%a.length]-a[i])*(k-Math.floor(k));}
return {DEFAULT,PRESETS,MODELS,OPS,shape,solve,gain,simulate,stats,sample,invert,N};
});
