varying vec2 point;
void main(){
  vec3 c=fixture(landscape(point,macroView),point,macroView);
  c*=1.-.25*dot(point-.5,point-.5);
  c+=(hash(gl_FragCoord.xy)-.5)*.015;
  gl_FragColor=vec4(c,1.);
}
