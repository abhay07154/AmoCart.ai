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
  pullX: number; pullY: number; // elastic jelly pull vector (-1..1)
  jelly: number;     // elastic liquid tension energy (0..1)
  exposure: number;
  scan: number;      // 0..1 vertical band position, negative = off
  reveal: number;    // 0..1 grid/HUD amount
  theme: number;     // 0 dark, 1 light
};

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform sampler2D uTex;uniform vec2 uRes,uImg,uPan,uFocus,uPull;
uniform vec2 uCentre;uniform float uFrame,uJelly;
uniform float uRad,uZoom,uExposure,uScan,uReveal,uTheme,uTime,uDpr;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 sp=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 c=uCentre;vec2 d=sp-c;float r=length(d);float rr=r/uRad;
  float s=max(uRes.x/uImg.x,uRes.y/uImg.y)*uZoom;
  float glass=1.-uFrame;
  if(rr>2.45){gl_FragColor=vec4(0.);return;}
  vec2 dir=d/max(r,1.);
  float ang=atan(d.y,d.x+.0001);
  // Subtle optical barrel refraction + gentle liquid rim ripple
  float rimRipple=sin(ang*3.-uTime*.75)*glass*smoothstep(.74,1.,rr)*.008;
  vec2 dd=d*(1.-glass*.095*pow(clamp(rr,0.,1.),3.)+rimRipple);
  vec2 base=(dd-uPan)/s+uFocus;
  float ab=glass*smoothstep(.48,1.,rr)*3.2*uDpr/s;
  vec3 col=vec3(texture2D(uTex,(base+dir*ab)/uImg).r,texture2D(uTex,base/uImg).g,texture2D(uTex,(base-dir*ab)/uImg).b)*uExposure;
  float lum=dot(col,vec3(.299,.587,.114));
  vec3 nite=col*vec3(.96,1.,1.06)+vec3(0.,.008,.026);
  vec3 day=mix(col,vec3(lum),.06)*vec3(.99,1.,1.03)+vec3(.006,.01,.02);
  col=mix(nite,day,uTheme);
  // Intentional lower-arc optical depth inside the lens so the bottom crescent feels sculpted
  float lowerArc=smoothstep(.12,.98,d.y/max(uRad,1.))*smoothstep(.28,1.02,rr)*glass;
  vec3 lowerTint=mix(vec3(.028,.034,.085),vec3(.88,.91,.98),uTheme);
  col=mix(col,lowerTint,lowerArc*mix(.52,.22,uTheme));
  vec3 accent=mix(vec3(.13,.83,.93),vec3(.39,.40,.95),uTheme);
  vec2 g=abs(fract(sp/(56.*uDpr))-.5);
  col+=accent*(1.-smoothstep(0.,.012,min(g.x,g.y)))*.09*uReveal;
  float on=step(0.,uScan);float dy=sp.y/uRes.y-uScan;
  col+=accent*(exp(-dy*dy/.003025)*.30+exp(-dy*dy/.00000256)*.9)*on;
  float v=length((sp/uRes-.5)*vec2(1.,.9));
  col*=1.-.42*smoothstep(.36,.9,v)*(1.-.5*uTheme);
  col+=(hash(sp+uTime*60.)-.5)*.024;
  float aa=1.-smoothstep(uRad-1.2*uDpr,uRad+1.2*uDpr,r);
  float edge=(r-uRad)/uDpr; float rim=exp(-edge*edge/4.2);
  vec3 indigo=vec3(.39,.40,.95);
  vec3 cyan=vec3(.13,.83,.93);
  vec3 violet=vec3(.65,.55,.98);
  vec3 darkPurple=vec3(.26,.07,.52);
  vec3 neonPurple=vec3(.62,.22,.98);
  float sweep=.5+.5*sin(ang*2.+uTime*.55);
  vec3 rimCol=mix(neonPurple,mix(indigo,cyan,.45),sweep);
  // Top-left glass dome meniscus highlight + bottom-right counter-caustic
  float spec=smoothstep(.82,.99,dot(dir,normalize(vec2(-.52,-.85))))*smoothstep(.82,.99,rr)*(1.-smoothstep(.99,1.015,rr));
  float bottomCaustic=smoothstep(.76,.99,dot(dir,normalize(vec2(.42,.91))))*smoothstep(.80,.99,rr)*glass;
  float coating=pow(smoothstep(.76,1.,rr),2.)*glass;
  vec3 iridescence=.5+.5*cos(ang*3.+vec3(.4,2.,3.8)+rr*18.+uTime*.32);
  float fringe=exp(-abs(edge+6.5)*.45);
  vec3 inC=col+rimCol*rim*1.0+spec*.44+mix(neonPurple,cyan,.35)*bottomCaustic*.24+coating*(iridescence*.14+.2*fringe);
  // Soft-triangular dark neon purple jelly / liquid elastic halo surrounding the lens
  float w1=sin(ang*2.+uTime*.78);
  float w2=sin(ang*5.-uTime*.48+1.2);
  float breathe=.5+.5*sin(uTime*.65);
  float triA=cos(ang*3.-1.5708+sin(uTime*.42)*.18);
  float triB=cos(ang*3.-1.5708-uTime*.22);
  float energy=(.85+.18*breathe+.42*uJelly)*glass;
  float pullBias=dot(dir,uPull)*.085*glass;
  float jRadA=uRad*(1.045+(.045*triA+.012*w1)*energy+pullBias*.7);
  float jRadB=uRad*(1.095+(.062*triB+.014*w2)*energy+pullBias*.95);
  float outMask=(1.-aa)*smoothstep(.15,.98,glass);
  float bodyA=(1.-smoothstep(jRadA-uRad*.025,jRadA+uRad*.038,r))*outMask;
  float ridgeA=exp(-pow((r-jRadA)/(uRad*.024),2.))*outMask;
  float bodyB=(1.-smoothstep(jRadB-uRad*.04,jRadB+uRad*.075,r))*outMask;
  float ridgeB=exp(-pow((r-jRadB)/(uRad*.048),2.))*outMask;
  vec3 jellyColA=mix(darkPurple,neonPurple,.55+.45*triA);
  vec3 jellyColB=mix(darkPurple*1.15,mix(neonPurple,indigo,.35),.5+.5*triB);
  vec3 jellyCol=mix(jellyColA,jellyColB,.48);
  float jellyStrength=mix(.74,.40,uTheme)*glass;
  float jellyA=(bodyA*.30+ridgeA*.64+bodyB*.20+ridgeB*.34)*jellyStrength;
  float glow=exp(-max(r-uRad,0.)/(uRad*.11))*outMask;
  vec3 glowC=mix(mix(darkPurple,neonPurple,.6),vec3(.38,.20,.78),uTheme);
  float glowA=glow*mix(.52,.24,uTheme);
  float outerA=clamp(glowA+jellyA,0.,1.);
  vec3 outerRGB=glowC*glowA+jellyCol*(bodyA*.38+ridgeA*.78+bodyB*.26+ridgeB*.42)*jellyStrength;
  float alpha=max(aa+outerA*(1.-aa),rim*.85);
  vec3 rgb=inC*aa+outerRGB*(1.-aa)+rimCol*rim*(1.-aa)*.78;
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
  const U = { centre:u("uCentre"), frame:u("uFrame"),tex: u("uTex"), res: u("uRes"), img: u("uImg"), pan: u("uPan"), pull: u("uPull"), jelly: u("uJelly"), focus: u("uFocus"), rad: u("uRad"), zoom: u("uZoom"),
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
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const view=framing(w,h,iw,ih,st.frame);
    const cover = Math.max(w / iw, h / ih);
    const visX = Math.min(st.rad, view.width / 2);
    const visY = Math.min(st.rad, view.height / 2);
    const availX = Math.max(1, Math.min(st.fx, iw - st.fx));
    const availY = Math.max(1, Math.min(st.fy, ih - st.fy));
    const minSafeSc = Math.max(visX / availX, visY / availY);
    const effectiveSc = Math.max(st.zoom * view.scale, st.frame < 0.99 ? minSafeSc : 0);
    gl.uniform2f(U.centre,view.cx*dpr,view.cy*dpr);
    gl.uniform1f(U.frame,st.frame);
    gl.uniform2f(U.pan, st.panX * dpr*(1-st.frame), st.panY * dpr*(1-st.frame));
    gl.uniform2f(U.pull, st.pullX * (1 - st.frame), st.pullY * (1 - st.frame));
    gl.uniform1f(U.jelly, st.jelly);
    gl.uniform2f(U.focus, st.fx, st.fy);
    gl.uniform1f(U.rad, st.rad * dpr); gl.uniform1f(U.zoom, effectiveSc / cover); gl.uniform1f(U.exposure, st.exposure);
    gl.uniform1f(U.scan, st.scan); gl.uniform1f(U.reveal, st.reveal); gl.uniform1f(U.theme, st.theme);
    gl.uniform1f(U.time, t / 1000); gl.uniform1f(U.dpr, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  resize();
  let disposed = false;
  return {
    draw,
    resize,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      if (!gl.isContextLost()) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  };
}
