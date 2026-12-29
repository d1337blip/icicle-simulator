// Revolve the ideal profile. The ripple pattern is fixed to the eave, while
// rivulets on the surface run toward the moving end.
uniform vec2 frameSize,viewSize,viewOrigin;
uniform float root, axis, extent, seed, scaleA, dropSize, dropY, wet;
uniform float fill,release,detail;
varying vec3 N;
varying vec2 point,localXY;
varying vec3 radial;
varying float radius,frost,stream;
const float PI=3.14159265;
float runoff(float a,float z){
  // Ridges of water meander around the circumference. The faster front
  // of each pulse broadens into a bead before it reaches the end.
  float d=0.;
  for(int k=0;k<3;k++){
    float i=float(k);
    float track=(i-1.)*1.08+.18*sin(seed+i*7.+z*380.)+.08*sin(z*820.+i);
    if(k==2)track+=.27;
    float phase=z*(65.+i*16.)+fill*(2.+i)+i*.38;
    float dist=fract(phase+.5)-.5;
    float bead=exp(-dist*dist*(dist>0.?86.:231.));
    float width=.118+.185*bead+.021*sin(i+2.);
    float x=(a-track)/width;
    d+=exp(-x*x)*(.19+.81*bead);
  }
  return d*wet*smoothstep(0.,.0018,z);
}
vec3 surface(float a,float z,out vec3 centre){
  float down=extent-z;
  float u=sqrt(1.+max(z,0.)/scaleA);
  float ideal=(4./3.)*scaleA*(u+2.)*sqrt(u-1.);
  float end=max(0.,.00245-z);
  float r=sqrt(max(0.,ideal*ideal+.00245*.00245-end*end));
  float shoulder=exp(-max(down,0.)*106.);
  float longWave=sin(a*4.+seed+down*34.)+.51*sin(a*7.-down*46.+seed);
  float groove=down*622.+seed+.58*sin(down*63.)+longWave*.32;
  float ridges=.00020*(sin(groove)+.32*sin(2.*groove+.3))*smoothstep(.002,.016,z);
  r=r*(1.+.04*longWave+.029*sin(down*158.+seed)+.34*shoulder)
    +ridges*(1.+.68*sin(seed*13.));
  if(detail>.5)r+=.00061*runoff(a,z);
  float shift=down*(.014*sin(seed*58.)+.006*sin(seed+down*35.));
  centre=vec3(axis+shift,root-down,0.);
  return centre+vec3(r*sin(a),0.,r*cos(a));
}
// Attached pendant drop. Accumulating water stretches the top into a narrow
// neck, then the detached bead relaxes towards a sphere in flight.
vec3 pendant(float a,float t){
  float v=sin(t);
  float pinch=smoothstep(.76,1.,fill);
  float hanging=1.-release;
  float neck=smoothstep(.12,.93,v);
  float w=cos(t)*(1.-hanging*(.12*fill*v+pinch*.79*neck));
  float y=v*(1.+hanging*.09*fill)+hanging*pinch*.77*neck;
  return vec3(w*sin(a),y,w*cos(a));
}
void main(){
  float a=(uv.x-.5)*2.*PI;
  vec3 ctr,world;
  stream=0.;
  if(dropSize>0.){
    float t=(uv.y-.5)*PI;
    vec3 p=pendant(a,t);
    vec3 along=pendant(a,t+.002)-pendant(a,t-.002);
    N=normalize(cross(vec3(cos(a),0.,-sin(a)),along));
    ctr=vec3(axis,dropY,0.);
    world=ctr+dropSize*p;
    frost=0.;
  }else{
    float z=extent*uv.y*(.3+.7*uv.y);
    if(detail>.5){
      // Spend the mesh budget on the part in frame. Quadratic tip spacing
      // resolves the cap even on icicles many times taller than the viewport.
      float top=min(extent,viewOrigin.y+viewSize.y-root+extent+.002);
      float low=max(0.,viewOrigin.y-root+extent-.002);
      z=mix(low,max(low,top),uv.y*(.26+.74*uv.y));
      stream=runoff(a,z);
    }
    vec3 dummy;
    world=surface(a,z,ctr);
    vec3 tangent=surface(a+.012,z,dummy)-surface(a-.012,z,dummy);
    vec3 along=surface(a,z+.000045,dummy)-surface(a,max(0.,z-.000045),dummy);
    N=z<.000001 ? vec3(0.,-1.,0.) : normalize(cross(tangent,along));
    frost=exp(-max(0.,extent-z)*72.);
  }
  radial=world-ctr;
  radius=length(radial);
  point=(world.xy-viewOrigin)/viewSize;
  localXY=vec2(world.x-axis,root-world.y);
  gl_Position=vec4(point*2.-1.,-.1-world.z*8.,1.);
}
