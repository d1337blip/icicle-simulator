const T=window.THREE;
const stage=byId('scene'),overlay=byId('particles'),ctx=overlay.getContext('2d');
const roof=winterRoof(),scene=new T.Scene(),camera=new T.Camera();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const dialog=document.querySelector('dialog');
const U=value=>({value}),vec=(x=0,y=0)=>new T.Vector2(x,y);
const shared={
  viewOrigin:U(macro.corner),viewSize:U(macro.frame),macroView:U(0),
  valley:U(null),lantern:U(null),frameSize:U(vec()),lightPos:U(vec(.784,.549)),
  sunPos:U(vec()),moonPos:U(vec()),day:U(0),sunshine:U(0),twilight:U(0),
  seconds:U(0),sunUp:U(0),snowpack:U(0),lampOn:U(1)
};
const size=shared.frameSize.value,light=shared.lightPos.value;
const bodies=[],spills=[],shards=[];
// Cross-section of the eave. Each surface trickle lines up with its outlet.
function drainage(){
  const values=new Uint8Array(2048);
  for(const [mm,,,,share] of outlets){
    const centre=mm*.001/span*values.length;
    const strength=Math.pow(share/111,.36);
    for(let k=Math.ceil(centre-23);k<centre+24;k++){
      values[k]=Math.min(255,Math.exp(-Math.pow((k-centre)/(3+10*strength),2))*255*strength);
    }
  }
  const map=new T.DataTexture(values,values.length,1,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
const board={...shared,span:U(span),channels:U(drainage()),feed:U(0)};
const screenVertex='varying vec2 point; void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sheet=new T.PlaneGeometry(2,2);
const levels=[48,94,180].map(n=>new T.PlaneGeometry(1,1,26,n));
const bead=new T.PlaneGeometry(1,1,18,18);
const closeIce=new T.PlaneGeometry(1,1,112,320);
const closeBead=new T.PlaneGeometry(1,1,96,84);
let renderer,ratio,paused=reduced.matches,speed=1,lamp=true,dirty=true,elapsed=0,jumpTo=0,drag=null;
let lastDrop=0,hideTimer,tipTimer;
function add(geo,uniforms,vertexShader,fragmentShader,order=1){
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:shaders.environment+fragmentShader,
    depthTest:order===1,depthWrite:order===1});
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);
  return mesh;
}
function makeIce(channel,index,offset){
  const x=(outlets[index][0]*.001+offset*span)-span/2;
  const spec={...shared,root:U(.86),axis:U(x),extent:U(0),scaleA:U(channel.profile.a),seed:U(index+.17),fill:U(0),detail:U(0),release:U(0),
    dropSize:U(0),dropY:U(0),secondsWet:U(0),wet:U(0)};
  const bud={...spec,dropSize:U(1),axis:U(x)};
  bodies.push({x,channel,spec,bud,ice:add(levels[0],spec,shaders.vertex,shaders.ice),
    drop:add(bead,bud,shaders.vertex,shaders.ice),water:Math.random(),index});
}
function resize(){
  const w=innerWidth,h=innerHeight;
  ratio=Math.min(devicePixelRatio,2,Math.sqrt(2350000/(w*h)));
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  size.set(.538*w/h,.538);
  overlay.width=w*ratio;overlay.height=h*ratio;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const repeat=Math.ceil((size.x*1.46+.05-span)/(2*span));
  for(let i=0;i<=repeat;i++){
    for(const s of i===0?[0]:[i,-i]){
      if(!bodies.some(b=>b.offset===s)){
        roof.channels.forEach((ch,k)=>{makeIce(ch,k,s);bodies.at(-1).offset=s});
      }
    }
  }
  dirty=true;
}
function sky(){
  const {hour,sun}=roof.weather;
  const level=Math.sin(Math.PI*(clamp((hour-6)/12)));
  const solar=(hour-6)/12,lunar=((hour+6)%24)/12;
  const above=clamp((Math.min(hour-5.6,18.4-hour))/.82);
  shared.day.value=clamp((Math.min(hour-4.7,19.3-hour))/3.4);
  shared.twilight.value=Math.max(0,1-Math.abs(hour-6)/2.4,1-Math.abs(hour-18)/2.4);
  shared.sunshine.value=sun;
  shared.sunUp.value=above;
  shared.sunPos.value.set(.135+.73*clamp(solar),.487+.26*level);
  shared.moonPos.value.set(.16+.62*lunar,.45+.227*Math.sin(Math.PI*lunar));
  shared.snowpack.value=roof.pack/23;
  board.feed.value=clamp(Math.sqrt(roof.runoff*HOUR));
  shared.seconds.value=elapsed;
  shared.lampOn.value=lamp ? .99+.015*Math.cos(elapsed*4) : 0;
}
function positionDrop(b,age){
  b.age=age;
  b.spec.release.value=clamp(age/.037);
  b.spec.dropY.value=b.startY-4.905*age*age;
  b.mesh.geometry=macro.blend>.7?closeBead:bead;
}
function drip(x,y,birth){
  let b=spills.find(s=>!s.mesh.visible);
  if(!b){
    if(spills.length>=70)return;
    const spec={...shared,root:U(0),axis:U(x),fill:U(1),release:U(0),detail:U(0),extent:U(0),scaleA:U(.001),seed:U(1),
      dropSize:U(.00255),dropY:U(y),secondsWet:U(0),wet:U(0)};
    b={spec,mesh:add(bead,spec,shaders.vertex,shaders.ice)};
    spills.push(b);
  }
  b.mesh.visible=true;b.spec.axis.value=x;
  b.spec.dropSize.value=.00263;b.startY=y;
  positionDrop(b,birth);
}
function renderIce(dt){
  for(const b of spills){
    if(!b.mesh.visible)continue;
    // Slow motion for the flight of a bead, independent of the weather clock.
    const t=dt*(.48-.414*shared.macroView.value);
    positionDrop(b,b.age+t);
    if(b.spec.dropY.value<-.005){
      b.mesh.visible=false;
      if(macro.blend<.5&&elapsed-lastDrop>.52+Math.random()*.56){effect('drip');lastDrop=elapsed}
    }
  }
  const root=size.y*.86;
  for(const b of bodies){
    const {x,spec,bud,channel:c,ice,drop}=b;
    if(x<macro.corner.x-.035||x>macro.corner.x+macro.frame.x+.035){
      ice.visible=drop.visible=false;continue
    }
    const len=c.length;
    const flow=c.drip*HOUR*1000;
    const detailed=macro.blend>.68;
    if(detailed&&root-len>macro.corner.y+macro.frame.y+.01){
      ice.visible=drop.visible=false;continue
    }
    spec.root.value=root;spec.extent.value=len;
    spec.wet.value=clamp(Math.sqrt(flow/3));spec.secondsWet.value=elapsed;
    spec.detail.value=detailed?1:0;
    ice.visible=len>.00035;
    ice.geometry=detailed?closeIce:levels[len<.08?0:len<.19?1:2];
    drop.geometry=detailed?closeBead:bead;
    drop.visible=flow>.01;
    if(!drop.visible){b.water=spec.fill.value=0;continue}
    // Wide view samples the runoff. Follow each representative bead in
    // detail at a slower rate, with release tied to its accumulated volume.
    const fast=Math.min(3.5,.24*Math.sqrt(flow));
    const slow=Math.min(.54,.17+.03*Math.sqrt(flow));
    const rate=fast+(slow-fast)*shared.macroView.value;
    b.water+=dt*rate;
    const xTip=tipX(b);
    if(b.water>=1){
      b.water%=1;
      drip(xTip,root-len-.0042,b.water/rate*(.48-.414*shared.macroView.value));
      if(macro.active&&b===macro.target)effect('drip');
    }
    spec.fill.value=b.water;
    bud.axis.value=xTip;
    bud.dropSize.value=.00265*Math.cbrt(.036+.964*b.water);
    const neck=clamp((b.water-.77)/.23);
    bud.dropY.value=root-len-bud.dropSize.value*(.13+.88*b.water+.56*neck*neck);
  }
}
const flakes=Array.from({length:450},()=>({x:Math.random(),y:Math.random(),z:Math.random()}));
function particles(dt){
  const w=innerWidth,h=innerHeight;
  ctx.clearRect(0,0,w,h);
  const snowfall=clamp(Math.min(roof.weather.hour-20,24-roof.weather.hour)*1.4)*(1-.69*shared.macroView.value);
  if(snowfall>0){
    ctx.fillStyle='#fff';
    for(const f of flakes){
      f.y=(f.y+dt*(.064+f.z*.17))%1;
      f.x=(f.x+dt*(.034+.031*Math.cos(elapsed*1.9+f.z*41)))%1;
      ctx.globalAlpha=(.22+f.z*.56)*snowfall;
      ctx.beginPath();ctx.arc(f.x*w,f.y*h,.6+f.z*1.7,0,7);ctx.fill();
    }
  }
  for(let j=shards.length-1;j>=0;j--){
    const s=shards[j];
    s.dy+=dt*1240;s.y+=s.dy*dt;s.x+=s.dx*dt;s.a+=dt*s.da;
    if(s.y>h+100){shards.splice(j,1);continue}
    ctx.save();ctx.globalAlpha=.77;ctx.translate(s.x,s.y);ctx.rotate(s.a);
    ctx.fillStyle='#ceeeffb8';ctx.strokeStyle='white';
    ctx.beginPath();ctx.moveTo(-s.r,0);ctx.lineTo(s.r*.8,s.r*.5);ctx.lineTo(s.r*.22,s.r*2.7);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function render(dt,realDt=dt){
  const longest=Math.max(...roof.channels.map(c=>c.length));
  // Back up as the longest icicle grows during a cold spell.
  const height=Math.max(.538,longest/.68);
  size.set(innerWidth/innerHeight*height,height);
  cameraView(realDt);
  sky();renderIce(dt);particles(dt);
  renderer.render(scene,camera);
  const w=roof.weather,minutes=Math.floor(phase(roof.t)*60);
  const fmt=v=>String(v).padStart(2,'0');
  byId('time').textContent=fmt(Math.floor(minutes/60))+':'+fmt(minutes%60);
  byId('air').textContent=w.air.toFixed(1)+' °C';
  const change=roof.channels.reduce((sum,c)=>sum+c.change,0);
  byId('status').textContent=' · '+(change>1e-9?'Freezing':change< -1e-9?'Thawing':'Dripping');
  const night=w.hour<6.7||w.hour>=17.7;
  state('jump',night,night?'Go to morning':'Go to night');
  if(dialog.open)measure();
  dirty=false;
}
let last=0;
function frame(t){
  requestAnimationFrame(frame);
  if(document.hidden){last=t;return}
  if(!dirty&&paused&&!jumpTo&&!cameraMoving()){last=t;return}
  if(!dirty&&t-last<1000/(drag?60:33))return;
  const dt=Math.min(.12,Math.max(.001,(t-last)/1000));last=t;
  if(jumpTo){
    const left=jumpTo-roof.t;
    roof.advance(Math.min(left,reduced.matches ? left : dt*DAY*.45));
    if(jumpTo-roof.t<.01)jumpTo=0;
  }else if(!paused)roof.advance(dt*DAY*speed/60*(macro.active?macro.weatherRate:1));
  if(!paused)elapsed+=dt;
  render(paused?0:dt,dt);
}
function state(id,value,title){
  const b=byId(id);
  b.setAttribute('aria-pressed',value);b.title=title;b.setAttribute('aria-label',title);
}
function wake(){
  document.body.classList.remove('idle');clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>{if(!dialog.open&&!drag&&!paused)document.body.classList.add('idle')},5600);
}
function tip(text){
  const n=byId('tip');n.textContent=text;n.classList.add('show');
  clearTimeout(tipTimer);tipTimer=setTimeout(()=>n.classList.remove('show'),2600);
}
function play(stop){
  paused=stop;state('pause',stop,stop?'Play':'Pause');wake();dirty=true;
}
function toggleLamp(){
  lamp=!lamp;dirty=true;effect('click');
  state('lamp',lamp,lamp?'Switch lantern off':'Light the lantern');
}
function hit(e){
  const u=e.clientX/innerWidth,v=1-e.clientY/innerHeight;
  const x=macro.corner.x+u*macro.frame.x,y=.86*size.y-macro.corner.y-v*macro.frame.y;
  const scale=Math.min(.216+shared.macroView.value*.145,innerWidth/innerHeight*(.29+.14*shared.macroView.value));
  if(Math.abs((u-light.x)*size.x/size.y)<scale*.35&&v>light.y-scale*.59&&v<light.y+scale*.4)return 'lamp';
  if(macro.active)return;
  let best,dist=1;
  for(const b of bodies){
    const c=b.channel,d=Math.abs(b.x-x);
    if(c.length>.002&&y>0&&y<c.length+.009&&d<dist&&d<radiusAt(c.length-y,c.profile.a)*1.1+.006){
      best=b;dist=d;
    }
  }
  return best;
}
function crack(body){
  const c=body.channel;
  const x=(body.x/size.x+.5)*innerWidth,y=innerHeight*.14;
  if(!paused&&!reduced.matches)for(let i=0;i<34;i++){
    shards.push({x:x+Math.random()*8-4,y:y+innerHeight*c.length/size.y*Math.random(),dx:Math.random()*206-103,dy:Math.random()*90,
      a:Math.random()*5,da:Math.random()*18-9,r:1.6+Math.random()*8});
  }
  roof.out+=c.ice;c.ice=0;c.profile.lookup(c);dirty=true;effect('crack');
}
function measure(){
    byId('snow').textContent=roof.pack.toFixed(1)+' mm';
    byId('flow').textContent=(roof.runoff*HOUR).toFixed(2)+' L/h';
    byId('longest').textContent=(Math.max(...roof.channels.map(c=>c.length))*100).toFixed(1)+' cm';
    byId('mass').textContent=Math.round(roof.frozen*1000)+' g';
    byId('delta').textContent=(roof.bias>0?'+':'')+roof.bias.toFixed(1)+' °C';
    byId('actual').textContent=byId('time').textContent+'  ·  '+byId('air').textContent;
  }
function input(){
  for(const event of ['pointerdown','pointermove','pointerup','keydown','focusin'])document.addEventListener(event,wake);
  window.addEventListener('resize',resize);
  macroInput();
  stage.onpointerdown=e=>{
    if(drag)return;
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,item:hit(e),start:light.clone()};
  };
  stage.onpointermove=e=>{
    if(!drag){
      const item=hit(e);stage.style.cursor=item==='lamp'?'grab':item?'pointer':'default';return;
    }
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<5&&!drag.moved)return;
    drag.moved=true;stage.style.cursor='grabbing';
    light.set(clamp(drag.start.x+dx/innerWidth,.09,.91),clamp(drag.start.y-dy/innerHeight,.235,.737));dirty=true;
  };
  stage.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved){
      if(drag.item==='lamp')toggleLamp();
      else if(drag.item)crack(drag.item);
      else if(macro.active)magnify();
      else tip('Drag the lantern · Tap an icicle');
    }
    drag=null;stage.style.cursor='default';
  };
  stage.onlostpointercapture=()=>drag=null;
  stage.addEventListener('webglcontextrestored',()=>{dirty=true});
  byId('pause').onclick=()=>play(!paused);
  byId('speed').onclick=()=>{
    speed=speed===1 ? 2 : speed===2 ? 4 : speed===4 ? .5 : 1;
    byId('speed').textContent=speed+'×';tip(macro.active?'One day in '+12/speed+' minutes':'One day in '+60/speed+' seconds');if(paused)play(false);
  };
  byId('jump').onclick=()=>{
    const hour=phase(roof.t),target=hour<5.8||hour>=18.2?6.85:23;
    jumpTo=roof.t+((target-hour+24)%24)*HOUR;
    dirty=true;
  };
  byId('lamp').onclick=toggleLamp;
  byId('info').onclick=()=>{dialog.showModal();measure()};
  byId('bias').oninput=e=>{
    roof.bias=Number(e.target.value);
    roof.weather=weather(roof.t,roof.bias);dirty=true;
  };
  byId('done').onclick=()=>dialog.close();dialog.onclose=wake;
  const full=byId('full');full.hidden=!document.fullscreenEnabled;
  full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  document.onfullscreenchange=()=>state('full',!!document.fullscreenElement,document.fullscreenElement?'Exit full screen':'Full screen');
  document.onkeydown=e=>{
    if(dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key===' '&&e.target===document.body){e.preventDefault();play(!paused)}
    if(e.key.toLowerCase()==='l')toggleLamp();
    if(e.key.toLowerCase()==='z')closeUp(!macro.active);
    if(macro.active){
      if(e.key==='Escape')closeUp(false);
      if(e.key==='['||e.key===']')selectIce(e.key==='['?-1:1);
      if(e.key==='+'||e.key==='=')magnify();
    }
    const d={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,.025],ArrowDown:[0,-.025]}[e.key];
    if(d){light.set(clamp(light.x+d[0],.09,.91),clamp(light.y+d[1],.235,.737));dirty=true;e.preventDefault()}
  };
  reduced.onchange=()=>play(reduced.matches);play(paused);
}
async function boot(){
  renderer=new T.WebGLRenderer({canvas:stage,antialias:true});
  await Promise.all(['village','fixture'].map(async(id,i)=>{
    const image=byId(id);await image.decode();
    const tex=new T.Texture(image);tex.needsUpdate=true;
    (i?shared.lantern:shared.valley).value=tex;
  }));
  add(sheet,shared,screenVertex,shaders.sky,0);
  add(sheet,board,screenVertex,shaders.eave,2);
  resize();input();render(0);requestAnimationFrame(frame);
}
boot().catch(e=>{byId('sorry').hidden=false;console.error(e)});
