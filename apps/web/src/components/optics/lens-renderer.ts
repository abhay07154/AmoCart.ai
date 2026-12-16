import { framing } from "./frame";
/**
 * Raw WebGL optical lens: a circular aperture that shows the scene with a refracting rim,
 * chromatic aberration, scan band, grid and film grain. No dependencies, ~1 draw call per frame.
 * Two art directions share one shader: uTheme 0 = cinematic night, 1 = porcelain studio.
 */

export type LensState = {
  frame: number;
  rad: number;       // aperture radius, CSS px
  zoom: number;      // 1 = image covers the canvas
  fx: number; fy: number; // image pixel shown at the centre
  panX: number; panY: number; // pointer parallax, CSS px
  exposure: number;
  scan: number;      // 0..1 vertical band position, negative = off
  reveal: number;    // 0..1 grid/HUD amount
  theme: number;     // 0 dark, 1 light
};

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform sampler2D uTex;uniform vec2 uRes,uImg,uPan,uFocus;
uniform vec2 uCentre;uniform float uFrame;
uniform float uRad,uZoom,uExposure,uScan,uReveal,uTheme,uTime,uDpr;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 sp=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 c=uCentre;vec2 d=sp-c;float r=length(d);float rr=r/uRad;
  float s=max(uRes.x/uImg.x,uRes.y/uImg.y)*uZoom;
  float glass=1.-uFrame;
  if(rr>2.25){gl_FragColor=vec4(0.);return;}
  vec2 dd=d*(1.-glass*.085*pow(clamp(rr,0.,1.),3.));
  vec2 base=(dd-uPan)/s+uFocus;
  vec2 dir=d/max(r,1.);float ab=glass*smoothstep(.5,1.,rr)*3.5*uDpr/s;
  vec3 col=vec3(texture2D(uTex,(base+dir*ab)/uImg).r,texture2D(uTex,base/uImg).g,texture2D(uTex,(base-dir*ab)/uImg).b)*uExposure;
  float lum=dot(col,vec3(.299,.587,.114));
  vec3 nite=col*vec3(.95,1.,1.07)+vec3(0.,.008,.03);
  vec3 day=mix(col,vec3(lum),.08)*vec3(.98,1.,1.04)+vec3(.005,.01,.022);
  col=mix(nite,day,uTheme);
  vec3 accent=mix(vec3(.13,.83,.93),vec3(.39,.40,.95),uTheme);
  vec2 g=abs(fract(sp/(56.*uDpr))-.5);
  col+=accent*(1.-smoothstep(0.,.012,min(g.x,g.y)))*.09*uReveal;
  float on=step(0.,uScan);float dy=sp.y/uRes.y-uScan;
  col+=accent*(exp(-dy*dy/.003025)*.30+exp(-dy*dy/.00000256)*.9)*on;
  float v=length((sp/uRes-.5)*vec2(1.,.9));
  col*=1.-.55*smoothstep(.32,.85,v)*(1.-.45*uTheme);
  col+=(hash(sp+uTime*60.)-.5)*.032;
  float aa=1.-smoothstep(uRad-1.2*uDpr,uRad+1.2*uDpr,r);
  float edge=(r-uRad)/uDpr; float rim=exp(-edge*edge/4.8);
  float ang=atan(d.y,d.x+.0001);
  vec3 rimCol=mix(vec3(.39,.40,.95),vec3(.13,.83,.93),.5+.5*sin(ang*2.+uTime*.6));
  float spec=smoothstep(.86,.99,dot(dir,normalize(vec2(-.55,-.83))))*smoothstep(.84,.99,rr)*(1.-smoothstep(.99,1.01,rr));
  float coating=pow(smoothstep(.78,1.,rr),2.)*glass;
  vec3 iridescence=.5+.5*cos(ang*3.+vec3(.4,2.,3.8)+rr*19.+uTime*.32);
  float fringe=exp(-abs(edge+7.)*.43);
  vec3 inC=col+rimCol*rim*1.08+spec*.43+coating*(iridescence*.18+.24*fringe);
  float glow=exp(-max(r-uRad,0.)/(uRad*.13))*(1.-aa);
  vec3 glowC=mix(rimCol*.9,vec3(.16,.18,.42),uTheme);
  float glowA=glow*mix(.62,.27,uTheme);
  float alpha=max(aa+glowA*(1.-aa),rim*.85);
  vec3 rgb=inC*aa+glowC*glowA*(1.-aa)+rimCol*rim*(1.-aa)*.8;
  gl_FragColor=vec4(rgb,alpha);
}`;

export type Renderer = { draw: (t: number) => void; resize: () => void; dispose: () => void };

export function createLensRenderer(canvas: HTMLCanvasElement, img: HTMLImageElement, state: () => LensState): Renderer | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if(gl.getShaderParameter(sh, gl.COMPILE_STATUS))return sh;
    gl.deleteShader(sh);return null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { gl.deleteShader(vs);gl.deleteShader(fs);return null; }
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog);return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { centre:u("uCentre"), frame:u("uFrame"),tex: u("uTex"), res: u("uRes"), img: u("uImg"), pan: u("uPan"), focus: u("uFocus"), rad: u("uRad"), zoom: u("uZoom"),
    exposure: u("uExposure"), scan: u("uScan"), reveal: u("uReveal"), theme: u("uTheme"), time: u("uTime"), dpr: u("uDpr") };
  let dpr = 1;
  const resize = () => {
    const pixels=Math.max(1,canvas.clientWidth*canvas.clientHeight);
    dpr=Math.min(window.devicePixelRatio||1,matchMedia("(pointer: coarse)").matches?1.5:2,Math.sqrt(2400000/pixels));
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };
  const draw = (t: number) => {
    const st = state();
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1i(U.tex, 0);
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.img, img.naturalWidth, img.naturalHeight);
    const w=canvas.width/dpr,h=canvas.height/dpr;
    const view=framing(w,h,img.naturalWidth,img.naturalHeight,st.frame);
    gl.uniform2f(U.centre,view.cx*dpr,view.cy*dpr);
    gl.uniform1f(U.frame,st.frame);
    gl.uniform2f(U.pan, st.panX * dpr*(1-st.frame), st.panY * dpr*(1-st.frame)); gl.uniform2f(U.focus, st.fx, st.fy);
    gl.uniform1f(U.rad, st.rad * dpr); gl.uniform1f(U.zoom, st.zoom*view.scale/Math.max(w/img.naturalWidth,h/img.naturalHeight)); gl.uniform1f(U.exposure, st.exposure);
    gl.uniform1f(U.scan, st.scan); gl.uniform1f(U.reveal, st.reveal); gl.uniform1f(U.theme, st.theme);
    gl.uniform1f(U.time, t / 1000); gl.uniform1f(U.dpr, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  resize();
  return { draw, resize, dispose: () => { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(prog); } };
}
