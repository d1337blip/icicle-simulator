// Short synthesized foley, with a low band of filtered wind underneath.
const byId=id=>document.getElementById(id);
const sound=byId('sound');
let audio,air;
function effect(kind,index=0){
  if(!audio||document.hidden)return;
  const start=audio.currentTime;
  function pulse(when,hz,to,volume,duration,noise=false){
    const t=start+when,amp=audio.createGain();
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(volume,t+Math.min(duration*.18,noise?.16:.008));
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
    amp.connect(audio.destination);
    const voice=noise?audio.createBufferSource():audio.createOscillator();
    const filter=noise?audio.createBiquadFilter():voice;
    if(noise){
      voice.buffer=air;voice.loop=true;filter.type='bandpass';filter.Q.value=.85;
      voice.connect(filter);
    }
    filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(to,t+duration);
    filter.connect(amp);voice.start(t);voice.stop(t+duration+.02);
  }
  function ping(f,t,vol){
    pulse(t,f,f*.999,vol,1.09);
    pulse(t,f*2.74,f*2.73,vol*.26,.31);
  }
  if(kind==='drip'){
    const f=470+Math.random()*375;
    pulse(0,f,f*1.8,.021,.105);pulse(.008,f*2,f*3,.006,.087);
  }else if(kind==='crack'){
    pulse(0,2400,463,.31,.18,true);
    for(let i=0;i<7;i++){
      const f=1250+Math.random()*3100;
      pulse(Math.random()*.28,f,f*.98,.019,.33);
    }
  }else if(kind==='charm'){
    const f=[891,1720,1137,674,786,1284,1010,1388,565][index];
    ping(f,0,.052);ping(f*1.494,.127,.028);
    if(index===1||index===4){
      pulse(.14,1420,2350,.04,.23);pulse(.34,2300,1650,.029,.24)
    }
    if(index===2||index===0||index===8)pulse(.07,3440,553,.12,.65,true);
  }else{
    pulse(0,334,126,.035,.08);pulse(0,880,321,.065,.18,true);
  }
}
const AudioEngine=window.AudioContext||window.webkitAudioContext;
sound.hidden=!AudioEngine;
sound.onclick=()=>{
  if(audio){audio.close();audio=null;air=null}
  else{
    audio=new AudioEngine();audio.resume();
    air=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
    const samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const wind=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    wind.buffer=air;wind.loop=true;filter.type='lowpass';filter.frequency.value=370;
    gain.gain.value=.039;
    const lfo=audio.createOscillator(),swell=audio.createGain();
    lfo.frequency.value=.083;swell.gain.value=165;lfo.connect(swell).connect(filter.frequency);
    wind.connect(filter).connect(gain).connect(audio.destination);
    wind.start();lfo.start();effect('charm',3);
  }
  sound.setAttribute('aria-pressed',!!audio);
  sound.title=audio?'Turn sound off':'Turn sound on';
};
document.addEventListener('visibilitychange',()=>{
  if(audio)document.hidden?audio.suspend():audio.resume();
});
