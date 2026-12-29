// All dimensions here are metres. Keep the scene in roof coordinates, including
// any beads already in free fall, and move the orthographic camera around it.
const macro={
  active:false, target:null, blend:0, field:.024, goal:.024,
  corner:new THREE.Vector2(), frame:new THREE.Vector2(), weatherRate:1/12
};
const choices=[.048,.024,.016];
function tipX(b){
  const down=b.channel.length,seed=b.spec.seed.value;
  return b.x+down*(.014*Math.sin(seed*58)+.006*Math.sin(seed+down*35));
}
function selectIce(direction=0){
  const row=bodies.filter(b=>b.offset===0);
  // Prefer a live, wet tip. At the coldest point in the cycle all outlets
  // can freeze their entire supply. Keep showing the ice until it thaws.
  const long=row.filter(b=>b.channel.length>.014);
  const options=long.length ? long : row;
  if(direction){
    const i=macro.target.index;
    macro.target=direction>0
      ? options.find(b=>b.index>i)||options[0]
      : options.slice().reverse().find(b=>b.index<i)||options.at(-1);
  }else{
    const score=b=>(b.channel.drip*HOUR*1000>.01?5:0)+b.channel.drip*HOUR*1000+2*b.channel.length-.8*Math.abs(b.x);
    macro.target=options.reduce((a,b)=>score(a)>score(b)?a:b);
  }
  byId('number').textContent=String(macro.target.index+1).padStart(2,'0');
  dirty=true;
}
function closeUp(on){
  macro.seekWater=false;
  if(on)selectIce();
  macro.active=on;
  document.body.classList.toggle('macro',on);
  byId('inspect').setAttribute('aria-pressed',on);
  byId('inspectName').textContent=on?'Wide view':'Close-up';
  byId('inspect').title=on?'Return to the eaves':'Follow an icicle tip';
  dirty=true;wake();
}
function magnify(){
  macro.goal=choices[(choices.indexOf(macro.goal)+1)%choices.length];
  dirty=true;
}
function cameraView(dt){
  const m=macro;
  const step=reduced.matches?1:dt/.72;
  m.blend=clamp(m.blend+(m.active?step:-step));
  if(!jumpTo&&m.seekWater){selectIce();m.seekWater=false}
  if(m.active&&m.target.channel.length<.008&&roof.channels.some(c=>c.length>.014))selectIce();
  const x=m.blend,amount=x*x*(3-2*x);
  const field=Math.max(m.goal,.008*size.y/size.x);
  m.field+=(field-m.field)*(reduced.matches?1:1-Math.exp(-dt*14));
  if(Math.abs(m.field-field)<.00001)m.field=field;
  const h=size.y*Math.pow(m.field/size.y,amount);
  m.frame.set(h*size.x/size.y,h);
  m.corner.set(-m.frame.x*.5,0);
  if(amount){
    const b=m.target;
    // Leave a clear fall path below the bead even at maximum magnification.
    const y=size.y*.86-b.channel.length;
    const anchor=Math.max(.45,.22+.0076/h)+(innerWidth<600 ? .045 : 0);
    const follow=amount===1?1:(size.y-h)/(size.y-m.field);
    m.corner.x+=follow*tipX(b);
    m.corner.y=follow*(y-m.field*anchor);
    const zoom=size.y/h;
    const label=zoom.toFixed(0)+'×';
    if(byId('magnify').textContent!==label)byId('magnify').textContent=label;
    const ruler=byId('ruler');
    const mm=m.frame.x<.024?2:5;
    ruler.style.width=mm*.001*innerHeight/h+'px';
    ruler.textContent=mm+' mm';
    const flow=b.channel.drip*HOUR*1000;
    byId('detail').textContent=(b.channel.length*100).toFixed(1)+' cm · '+
      (flow>.01?'Dripping':b.channel.change>0?'Freezing':'Dry tip');
    const find=byId('findFlow');
    find.hidden=flow>.01;
    if(!find.hidden)find.textContent=roof.channels.some(c=>c.length>.014&&c.drip*HOUR*1000>.01)
      ? 'Find a dripping tip' : 'Jump to morning drips';
  }
  shared.macroView.value=amount;
}
function cameraMoving(){
  return macro.blend!==Number(macro.active)||
    (macro.active&&macro.field!==Math.max(macro.goal,.008*size.y/size.x));
}
function macroInput(){
  byId('inspect').onclick=()=>closeUp(!macro.active);
  byId('prevIce').onclick=()=>selectIce(-1);
  byId('nextIce').onclick=()=>selectIce(1);
  byId('magnify').onclick=magnify;
  byId('findFlow').onclick=()=>{
    selectIce();
    if(macro.target.channel.drip*HOUR*1000<=.01){
      macro.seekWater=true;
      const hour=phase(roof.t);
      jumpTo=roof.t+((9-hour+24)%24)*HOUR;
    }
  };
  if(location.hash==='#close-up')closeUp(true);
}
