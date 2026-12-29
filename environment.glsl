// Background and transmitted rays share the same lighting and lens projection.
// Coordinates here are screen fractions with y increasing upwards.
uniform vec2 viewOrigin,viewSize;
uniform float macroView;
uniform sampler2D valley, lantern;
uniform vec2 frameSize, lightPos, sunPos, moonPos;
uniform float day, twilight, sunshine, lampOn, seconds, snowpack, sunUp;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise2(vec2 p){
  vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
vec2 metric(vec2 q){return q*vec2(frameSize.x/frameSize.y,1.);}
vec3 lampColor=vec3(1.,.51,.125);
vec3 landscape(vec2 q,float blur){
  vec2 p=(q-.5)*min(vec2(1.0),vec2(frameSize.x/frameSize.y/1.78,1.78*frameSize.y/frameSize.x))+.5;
  vec3 base=textureLod(valley,clamp(p,.001,.999),1.+blur*4.).rgb;
  float windows=smoothstep(.04,.36,base.r-base.b+.05)*smoothstep(.2,.65,base.r)*(1.-smoothstep(.32,.5,p.y));
  vec3 night=base*vec3(.20,.31,.49)+vec3(.006,.014,.055);
  vec3 noon=base*vec3(1.05,1.13,1.18)+vec3(.018,.037,.041);
  vec3 color=mix(night,noon,day);
  color=mix(color,base*vec3(1.22,1.08,.82),windows*(1.-day*.76));
  float horizon=exp(-sq((p.y-.495)*5.5));
  vec2 s=metric(q-sunPos),m=metric(q-moonPos);
  float ds=length(s),dm=length(m);
  float sky=smoothstep(.32,.65,base.r)*smoothstep(.37,.49,p.y);
  color+=twilight*vec3(.44,.145,.017)*horizon*(.3+.7*sky);
  color+=vec3(1.,.608,.23)*twilight*.38*exp(-ds*4.8);
  vec3 sunColor=mix(vec3(1.,.49,.06),vec3(1.,.83,.45),sunshine);
  color+=sunUp*sunColor*(.34*exp(-ds*20.)+.12*exp(-ds*6.)+
    (1.-smoothstep(.025-.021*blur,.027+.029*blur,ds))*vec3(3.,2.8,2.4))*sky;
  color+=(1.-day)*vec3(.7,.88,1.)*(.26*exp(-dm*14.)+
    (1.-smoothstep(.019-.015*blur,.0202+.02*blur,dm))*(1.-.19*noise2(m*230.)))*sky;
  if(q.y>.5){
    vec2 cell=metric(q)*42.;float id=hash(floor(cell));
    float star=(1.-smoothstep(.004,.065,length(fract(cell)-.5)));
    color+=star*step(.906,id)*(1.-day)*(.58+.22*sin(2.*seconds+id*37.));
  }
  return min(vec3(1.45),color);
}
vec3 fixture(vec3 color,vec2 q,float blur){
  vec2 d=metric(q-lightPos);
  float size=min(.216+.145*macroView,frameSize.x/frameSize.y*(.29+.14*macroView));
  vec2 p=d/vec2(size*.66667,size)+vec2(.5,.631);
  if(p.y>.906&&abs(d.x)<.006){
    vec2 chain=vec2(d.x/.0046,mod(d.y-size*.275,.018)/.009-1.);
    float link=length(chain*vec2(1.31,1.));
    float band=1.-smoothstep(.14,.39,abs(link-.77));
    color=mix(color,mix(vec3(.052,.042,.034),vec3(.51,.34,.2),sat(-chain.x)),band*(1.-.66*blur));
  }
  if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){
    vec4 lamp=textureLod(lantern,p,1.2+3.25*blur);
    vec3 unlit=lamp.rgb*vec3(.20,.24,.32)+vec3(.015,.026,.044);
    float fade=smoothstep(0.,.052,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
    color=mix(color,mix(unlit,lamp.rgb*(1.+.10*lamp.r),lampOn),lamp.a*mix(1.,fade,blur));
  }
  float dist=length(d)/size;
  color+=lampOn*lampColor*(.30*exp(-dist*2.3)+.27*exp(-dist*7.));
  return color;
}
