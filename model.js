// SI units. One square metre of roof, with individual drainage channels below it.
const HOUR=3600, DAY=24*HOUR, FUSION=334000, DENSITY=917, DROP=0.00245;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const phase=(seconds)=>((seconds/HOUR)%24+24)%24;
const cycle=(hour,peak)=>Math.cos(Math.PI*(hour-peak)/12);

// Short, Baygents & Goldstein (2006), Eq. 10, axial origin shifted to the tip.
// a is the chosen scale in metres. A rounded start replaces the ideal singular end.
function radiusAt(z,a){
  if(z<=0)return 0;
  const u=Math.sqrt(1+z/a);
  const r=(4*a/3)*(u+2)*Math.sqrt(u-1);
  return Math.hypot(r,Math.sqrt(Math.max(0,DROP**2-Math.max(0,DROP-z)**2)));
}

// Integrate disks and frusta once. Invert the mass table after each heat step.
// For the wet-surface heat flux use the paper's z^(-1/4) weighting, regularised
// at the pendant drop. h is the effective coefficient at 10 cm above the tip.
class Profile {
  constructor(scale){
    this.a=scale;
    const count=2001,dz=this.dz=.0005;
    this.mass=new Float64Array(count);
    this.cooling=new Float64Array(count);
    this.area=new Float64Array(count);
    let r=0;
    for(let k=1;k<count;k++){
      const s=radiusAt(k*dz,scale);
      const da=Math.PI*(r+s)*Math.hypot(dz,s-r);
      this.mass[k]=this.mass[k-1]+DENSITY*Math.PI*dz*(r*r+r*s+s*s)/3;
      this.area[k]=this.area[k-1]+da;
      this.cooling[k]=this.cooling[k-1]+da*Math.pow(.1/Math.max(DROP,(k-.5)*dz),.25);
      r=s;
    }
  }
  lookup(channel){
    let lo=0,hi=this.mass.length-1;
    while(hi-lo>1){
      const mid=(hi+lo)>>1;
      if(this.mass[mid]<=channel.ice)lo=mid;else hi=mid;
    }
    const t=(channel.ice-this.mass[lo])/(this.mass[hi]-this.mass[lo]);
    channel.length=(lo+t)*this.dz;
    channel.surface=this.area[lo]*(1-t)+this.area[hi]*t;
    channel.effective=this.cooling[lo]*(1-t)+this.cooling[hi]*t;
  }
}
function weather(t,bias=0){
  const hour=phase(t),sun=Math.max(0,Math.sin(Math.PI*(hour-6)/12));
  // Slowly passing weather systems keep successive nights from repeating.
  const days=t/DAY;
  const drift=.21*Math.sin(days*1.81)+.13*Math.cos(days*2.71);
  const air=-1.2+4.45*cycle(hour,14)+drift+bias;
  // A warmed roof deck under snow at the melting point. Positive flux
  // goes into melting, negative flux is not a source of liquid water.
  const power=Math.max(0,33+8*air+(101+10*Math.cos(days*1.51))*sun);
  return {hour,sun,air,power};
}
class Roof {
  constructor(){
    this.t=0;this.bias=0;this.pack=23;this.water=0;this.melt=0;this.runoff=0;
    this.channels=[];this.out=0;this.snowfall=0;
    this.weather=weather(0);
  }
  add(scale,h,exposure,share){
    const channel={profile:new Profile(scale),h,exposure,share,ice:0,length:0,surface:0,effective:0,drip:0,change:0};
    this.channels.push(channel);return channel;
  }
  step(dt){
    const w=this.weather=weather(this.t+dt/2,this.bias);
    // Fresh snow tops up the pack during a cold late-night shower.
    const snow=w.hour>=21&&w.air<0?clamp(23-this.pack,0,dt*.0018):0;
    this.snowfall+=snow;
    const melt=Math.min(this.pack+snow,w.power*dt/FUSION);
    this.pack+=snow-melt;
    this.melt=melt/dt;
    // Liquid retained in the warmer snowpack drains with a time lag.
    this.water+=melt;
    const runoff=this.water*(-Math.expm1(-dt/(2.15*HOUR)));
    this.water-=runoff;this.runoff=runoff/dt;
    let bypass=runoff;
    for(const ch of this.channels){
      const incoming=runoff*ch.share;
      bypass-=incoming;
      const tip=2*Math.PI*DROP*DROP;
      const heat=ch.h*w.air*(ch.effective+tip*2.5)
        +w.sun*ch.exposure*(ch.surface+tip);
      // Freezing cannot use more water than arrived. Thaw cannot consume
      // more ice than exists. Water beyond the cold surface's capacity drips.
      const change=clamp(-heat*dt/FUSION,-ch.ice,Math.min(incoming,ch.profile.mass.at(-1)-ch.ice));
      ch.ice+=change;
      ch.change=change/dt;
      ch.drip=(incoming-change)/dt;
      this.out+=incoming-change;
      ch.profile.lookup(ch);
    }
    this.out+=bypass;
    this.t+=dt;
  }
  advance(seconds){
    while(seconds>0){
      const dt=Math.min(45,seconds);
      this.step(dt);seconds-=dt;
    }
  }
  get frozen(){return this.channels.reduce((sum,ch)=>sum+ch.ice,0)}
}

// One repeating run of the eaves. Narrow tributaries dry out first. Leaves a
// share of the roof draining between the points where the icicles nucleate.
// [x in mm, scale in micrometres, h, solar absorption, catchment in 1/1000 m²]
const outlets=[
  [10,.29,19,24,35],[36,.37,13,65,3],[64,.22,21,43,41],
  [107,.65,12,58,4],[127,.32,16,47,13],[147,.56,12,70,3],
  [191,.15,25,21,111],[221,.3,19,51,27],[249,.61,15,48,8],
  [288,.5,16,43,4],[317,.19,21,16,63],[358,.35,18,28,25],
  [383,.87,11,61,3],[421,.31,15,33,21],[443,.35,11,45,4],
  [478,.13,26,20,108],[510,.27,22,31,61],[536,.51,12,65,5],
  [568,.37,20,27,46],[594,.69,13,65,4],[630,.54,12,52,9],
  [677,.18,22,14,81],[710,.44,19,52,19],[734,.65,11,59,3],
  [765,.29,18,21,45],[798,.49,16,36,15],[845,.24,25,19,101],
  [874,.48,12,58,3],[904,.43,19,26,34],[939,.16,15,41,11]
];
const span=.968;
function winterRoof(){
  const roof=new Roof();
  outlets.forEach(([mm,a,h,solar,share])=>roof.add(a*1e-6,h,solar,share*.001));
  roof.advance(4*DAY+6.85*HOUR);
  return roof;
}
