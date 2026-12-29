varying vec3 N;
varying vec2 point, localXY;
varying vec3 radial;
varying float radius, frost, stream;
uniform float seed, dropSize, secondsWet, wet;
void main(){
  bool drop=dropSize>0.;
  vec2 st=localXY+vec2(seed*1.35,seed*.31);
  float stria=noise2(st*vec2(2300.,80.));
  float fine=noise2(st*vec2(660.,560.));
  float film=noise2(st*vec2(1480.,260.)-vec2(0.,secondsWet*3.));
  float water=drop?1.:smoothstep(.01,.25,stream);
  vec3 n=normalize(N);
  if(!drop){
    n=normalize(n+(1.-water*.8)*vec3(.075*(stria-.5),.06*(fine-.5)+wet*.045*(film-.5),0.));
  }

  float indexIce=mix(1.309,1.333,water);
  vec3 view=vec3(0.,0.,-1.);
  vec3 inner=refract(view,n,1./indexIce);
  // Intersection with a locally cylindrical far wall (spherical for beads).
  vec3 sideDir=drop?inner:vec3(inner.x,0.,inner.z);
  float path=max(0.,-2.*dot(radial,sideDir)/max(.001,dot(sideDir,sideDir)));
  vec3 back=normalize(radial+path*sideDir);
  if(!drop)back=normalize(back+vec3((fine-.5)*.052,n.y*.8+.067*(stria-.5),0.));
  vec3 exitRay=refract(inner,-back,indexIce);
  if(dot(exitRay,exitRay)<.01)exitRay=reflect(inner,-back);
  // Physical distance inside the ice, then a separate projection for the
  // distant scene. A droplet acts as a tiny ball lens, inverting the valley.
  vec2 origin=point+path*inner.xy/viewSize;
  vec2 slope=exitRay.xy/max(.45,-exitRay.z);
  vec2 screen=vec2(frameSize.y/frameSize.x,1.);
  vec2 farUV=origin+slope*screen*mix(.42/frameSize.y,drop?.91:.84,macroView);
  vec2 nearUV=origin+slope*screen*mix(.18/frameSize.y,drop?1.02:.62,macroView);
  vec3 through=fixture(landscape(farUV,0.),nearUV,0.);
  // Rays that encounter the underside of the eave return a dark reflection.
  through=mix(through,vec3(.04,.065,.087),.86*smoothstep(.865+macroView*.3,.899+macroView*.3,farUV.y));
  float fresnel=.018+.982*pow(1.-sat(n.z),5.);
  vec3 refl=reflect(view,n);
  vec3 reflected=landscape(point+vec2(refl.x*.5,refl.y*.65),0.);
  reflected+=vec3(.42,.56,.73)*smoothstep(-.2,.5,refl.y);
  vec3 sunTone=mix(vec3(1.,.6,.22),vec3(1.,.95,.82),sunshine);
  vec2 lens=metric(farUV-sunPos),warm=metric(nearUV-lightPos);
  float focus=exp(-length(lens)*18.)*sunUp;
  float ember=exp(-length(warm)*19.)*lampOn;
  // Internal reflections of the bright snow, and grazing highlights.
  vec3 iceBlue=mix(vec3(.40,.66,.91),vec3(.72,.90,1.),day);
  float rim=pow(1.-sat(n.z),2.3);
  float band=pow(abs(sin(n.x*5.1+.3)),14.);
  float shine=pow(abs(cos(n.x*10.8+.95)),45.);
  vec3 c=mix(through,reflected,fresnel);
  c*=mix(vec3(1.),vec3(.61,.765,.87),sat(path*49.));
  float contrast=.84+.15*fine-.41*pow(abs(sin(n.x*7.+1.2)),10.)*day;
  c*=mix(contrast,drop?1.04:.87+.09*fine,macroView);
  c+=iceBlue*(.04+rim*.36+(band*.19+shine*.44)*(1.-macroView))*(.85+.34*fine);
  c+=sunTone*(.92*focus+.22*shine*sunUp*(1.-macroView));
  c+=lampColor*ember*1.76;
  vec2 l=metric(lightPos-point);
  vec3 halfDir=normalize(normalize(vec3(l,-.35))+vec3(0.,0.,1.));
  c+=vec3(1.,.76,.33)*pow(sat(dot(n,halfDir)),92.)*lampOn*1.34*exp(-length(l)*4.);
  if(!drop){
    float dense=pow(sat(1.-abs(radial.x)/max(.00001,radius)),5.);
    float bubbles=smoothstep(.78,.94,noise2(st*vec2(1130.,770.)));
    float cloud=sat(frost*(.43+.5*fine)+dense*(.22+.43*stria)+.34*bubbles);
    c=mix(c,iceBlue,cloud*.71*(1.-water*.8))+iceBlue*bubbles*.58*(1.-water);
    // Thin specular seams on the edges of a runnel.
    c+=vec3(.84,.96,1.)*water*(.09+.86*pow(sat(dot(n,normalize(vec3(-.46,.28,.84)))),42.));
    if(macroView>.01){
      // Inclusions frozen into the surface. Pair a dark edge with a small
      // glint on the opposite side to suggest the depth of each bubble.
      vec2 cell=st*vec2(2700.,1920.);
      vec2 id=floor(cell);
      vec2 p=fract(cell)-.5+.27*(vec2(hash(id),hash(id+3.))-.5);
      float r=.045+.17*hash(id+4.);
      float d=length(p)/r;
      float trapped=step(.76,hash(id+2.))*(1.-water)*macroView;
      c*=1.-.45*trapped*(1.-smoothstep(.54,1.22,d));
      c+=iceBlue*trapped*(1.-smoothstep(.31,1.,length(p/r+vec2(.42,-.55))));
      c+=vec3(.92,.97,1.)*pow(stream,2.)*.24;
      // Liquid ribbons have a raised leading edge and a dark trailing edge.
      float seam=exp(-sq((stream-.12)*25.));
      float beadRim=exp(-sq((stream-.43)*11.));
      c*=1.-.41*seam-.18*beadRim;
      c+=iceBlue*(.16*water+.62*beadRim*sat(n.y*2.+.35));
    }
    c+=vec3(1.)*.028*(hash(gl_FragCoord.xy)-.5);
  }else c+=iceBlue*(.22+.45*pow(sat(-n.y),3.))*(1.-.85*macroView);
  if(macroView>0.){
    float catchLight=pow(sat(dot(n,normalize(vec3(-.53,.52,.72)))),140.);
    float bounce=pow(sat(dot(n,normalize(vec3(.42,-.60,.69)))),60.);
    c+=macroView*(vec3(.87,.97,1.)*catchLight*2.8+lampColor*bounce*lampOn);
    // Reflections along the curved water-air interface.
    float window=exp(-sq((refl.x+.85)*12.)-sq((refl.y-.23)*1.95));
    c+=vec3(.73,.89,1.)*macroView*window*water*.48;
    c+=iceBlue*macroView*water*pow(1.-sat(n.z),3.)*.4;
  }
  float underRoof=1.-smoothstep(.82,.866,point.y);
  c*=mix(.51+.49*underRoof,1.,macroView);
  gl_FragColor=vec4(c,1.);
}
