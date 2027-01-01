// The characters. One small WebGL canvas draws every teammate, then the picture is copied to its place on the page.
const FS = `precision highp float;
uniform vec3 C;uniform float S,kind,top,eyes,open,wide,smile,lx,ly,blink,tilt,squash,px;
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
mat2 rt(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float body(vec3 p){
 if(kind<.5)return length(p*vec3(1.,1.04,1.05))-1.;
 if(kind<1.5){vec3 q=abs(p)-vec3(.56,.5,.42);return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.42;}
 if(kind<2.5){vec3 q=p;q.y-=clamp(q.y,-.45,.3);return length(q)-.78;}
 if(kind<3.5){float a=atan(p.x,p.y),r=length(p.xy);vec3 q=vec3(p.xy*(1.-.13*cos(a*5.)*smoothstep(.2,.9,r)),p.z*1.25);return(length(q)-.98)*.7;}
 if(kind<4.5){float d=length(p-vec3(0.,-.16,0.))-.86;return sm(d,length(p-vec3(0.,.62,0.))-.26,.62);}
 float d=length(p-vec3(0.,.14,0.))-.74;d=sm(d,length(p-vec3(-.62,-.2,0.))-.5,.16);d=sm(d,length(p-vec3(.62,-.2,0.))-.5,.16);return sm(d,length(p-vec3(0.,-.34,.04))-.52,.2);}
float map(vec3 p){float d=body(p);
 float u=kind>4.5?.86:kind>3.5?.84:kind>2.5?1.04:kind>1.5?1.04:kind>.5?.9:.94;
 if(top>.5&&top<1.5){vec3 q=p-vec3(0.,u+.06,0.);q.x-=.12*q.y*q.y*3.;d=sm(d,max(length(q.xz)-.035,abs(q.y-.14)-.2),.1);d=min(d,length(p-vec3(.06,u+.46,0.))-.13);}
 else if(top>1.5&&top<2.5){vec3 q=vec3(abs(p.x)-.54,p.y-u+.12,p.z);d=sm(d,length(q*vec3(1.,.9,1.3))-.27,.1);}
 else if(top>2.5&&top<3.5){for(int i=0;i<3;i++){float t=float(i)-1.;d=sm(d,length(p-vec3(t*.25,u+.05-abs(t)*.09,0.))-.2,.1);}}
 else if(top>3.5&&top<4.5){vec3 q=p-vec3(0.,u+.02,0.);d=sm(d,max(length(q.xz)-.03,abs(q.y-.08)-.12),.06);q-=vec3(.17,.26,0.);q.xy*=rt(-.6);d=min(d,(length(q*vec3(.62,1.25,1.5))-.15)*.7);}
 else if(top>4.5){vec3 q=vec3(abs(p.x)-.5,p.y-u+.12,p.z);q.x-=q.y*.35;d=sm(d,(length(vec3(q.x,q.y-clamp(q.y,0.,.34),q.z))-.15+.32*clamp(q.y,0.,.34))*.85,.08);}
 return d;}
vec3 nor(vec3 p){vec2 e=vec2(.003,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float el(vec2 p,vec2 r){return(length(p/r)-1.)*min(r.x,r.y);}
float in_(float d){return smoothstep(px,-px,d);}
void main(){
 vec2 uv=(gl_FragCoord.xy/S*2.-1.)*1.72;uv.y+=.2;
 uv*=rt(tilt);uv.y+=1.;uv*=vec2(1.+squash,1.-squash);uv.y-=1.;
 vec3 ro=vec3(uv,4.),rd=normalize(vec3(uv*.06,-1.));float t=2.4,d,near=1.;vec3 p;bool hit=false;
 mat2 a=rt(lx*.38),b=rt(-ly*.22);
 for(int i=0;i<56;i++){p=ro+rd*t;p.xz*=a;p.yz*=b;d=map(p);near=min(near,d);if(d<.003){hit=true;break;}t+=d*.9;if(t>5.8)break;}
 if(!hit){float e=1.-smoothstep(0.,px*1.6,near);if(e<.01){gl_FragColor=vec4(0.);return;}gl_FragColor=vec4(mix(C*C*.75,C,.45)+mix(C,vec3(1.),.72)*.2,1.)*e;return;}
 vec3 n=nor(p),L=normalize(vec3(-.6,1.15,.62)),H=normalize(L+vec3(0.,0.,1.));
 vec3 N=n;N.yz*=rt(ly*.22);N.xz*=rt(-lx*.38);
 float w=.5+.5*dot(N,L);vec3 B=mix(C,vec3(1.),.72);vec3 c=mix(C*C*.75,C*1.06,smoothstep(.1,.95,w));
 c+=B*.28*pow(1.-max(N.z,0.),2.5);c+=vec3(1.,.97,.92)*(.38*smoothstep(.975,.992,dot(N,H))+.14*pow(max(dot(N,H),0.),12.));
 if(p.z>0.){
  vec2 f=p.xy-vec2(lx*.06,ly*.05);
  c=mix(c,mix(C,vec3(1.,.35,.35),.45),.5*smoothstep(.1,-.1,el(vec2(abs(f.x)-.52,f.y+.1),vec2(.14,.1))));
  float big=eyes>2.5?1.28:1.;vec2 r=vec2(.105,.155)*big;r.y*=max(.07,1.-blink);float lid=eyes>1.5&&eyes<2.5?1.:0.;
  vec2 e=vec2(abs(f.x)-.28,f.y-.16);float ed=el(e,r);if(lid>.5)ed=max(ed,e.y-.02);
  c=mix(c,vec3(.07,.06,.09),in_(ed));
  vec2 g=vec2(f.x-sign(f.x)*.28,f.y-.16)-vec2(lx*.02,ly*.03);
  float lit=step(blink,.5);c=mix(c,vec3(1.),lit*in_(max(ed,length(g-vec2(-.032,lid>.5?-.03:.06))-.037*big)));c=mix(c,vec3(.75),lit*in_(length(g-vec2(.035,-.06))-.017));
  if(eyes>.5&&eyes<1.5){float q=abs(length(e*vec2(1.,.94))-.2)-.022;q=min(q,max(abs(f.y-.19)-.02,abs(f.x)-.09));c=mix(c,vec3(.11,.1,.14),in_(q));c=mix(c,vec3(1.),.10*in_(length(e*vec2(1.,.94))-.18));}
  vec2 m=f-vec2(0.,-.2);float mw=.17+.045*wide+.03*smile*(1.-open);
  if(open>.03){float md=el(m,vec2(max(.06,mw),.022+.15*open));c=mix(c,vec3(.2,.04,.08),in_(md));
   if(open>.25&&wide>-.4)c=mix(c,vec3(.97),in_(max(md+.014,-(m.y-.1*open-.005))));
   c=mix(c,vec3(.95,.42,.45),in_(max(md+.012,el(m-vec2(0.,-.13*open-.02),vec2(.11,.07)))));}
  else{float y=m.y+.05*smile-m.x*m.x*2.2*smile;c=mix(c,vec3(.1,.05,.08),in_(max(abs(y)-.018,abs(m.x)-mw*.95)));}
 }
 gl_FragColor=vec4(pow(c,vec3(.94)),1.);
}`;
export const SHAPES = ['round', 'square', 'pill', 'star', 'drop', 'cloud'], TOPS = ['none', 'antenna', 'ears', 'curls', 'leaf', 'horns'], EYES = ['round', 'glasses', 'sleepy', 'wide'];
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const tint = (h, k = .72) => `rgb(${rgb(h).map(x => Math.round((x + (1 - x) * k) * 255))})`;
/** Dark or white text, whichever is easier to read on this color. */
export const ink = h => { const [r, g, b] = rgb(h).map(x => x <= .04 ? x / 12.9 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .27 ? '#1c1a24' : '#fff'; };

const cv = document.createElement('canvas'); let gl, U = {}, scale = 1;
function setup() {
  gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;
  const P = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(h)); gl = null; return; } gl.attachShader(P, h); }
  gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['C', 'S', 'kind', 'top', 'eyes', 'open', 'wide', 'smile', 'lx', 'ly', 'blink', 'tilt', 'squash', 'px']) U[k] = gl.getUniformLocation(P, k);
}
setup();
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; }); cv.addEventListener('webglcontextrestored', setup);

function draw(target, look, p, still) {
  const box = target.clientWidth, ratio = Math.min(devicePixelRatio || 1, 2); if (!box) return;
  const fine = box < 150 ? 2 : box < 420 ? 1.4 : 1, size = Math.max(32, Math.min(1000, Math.round(box * ratio * (box > 240 ? scale : 1)))), big = Math.round(size * (scale < .8 && !still ? 1 : fine)), c = target.getContext('2d');
  if (target.width !== size) target.width = target.height = size;
  if (!gl) return flat(c, size, look, p);
  if (cv.width !== big) cv.width = cv.height = big;
  gl.viewport(0, 0, big, big); gl.uniform3fv(U.C, rgb(look.color)); gl.uniform1f(U.S, big); gl.uniform1f(U.px, 3.44 / big * .8);
  gl.uniform1f(U.kind, Math.max(0, SHAPES.indexOf(look.shape))); gl.uniform1f(U.top, Math.max(0, TOPS.indexOf(look.top))); gl.uniform1f(U.eyes, Math.max(0, EYES.indexOf(look.eyes)));
  for (const k of ['open', 'wide', 'smile', 'lx', 'ly', 'blink', 'tilt', 'squash']) gl.uniform1f(U[k], p[k]);
  gl.drawArrays(gl.TRIANGLES, 0, 3); c.clearRect(0, 0, size, size); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, size, size);
}
function flat(c, s, look, p) {                                                     // no WebGL: a simple flat face
  const u = s / 3.44, e = (x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(s / 2 + x * u, s / 2 - (y - .2) * u, Math.max(0, a * u), Math.max(0, b * u), 0, 0, 7); c.fill(); };
  c.clearRect(0, 0, s, s); e(0, 0, 1, .97, look.color); for (const i of [-.28, .28]) e(i + p.lx * .1, .16 + p.ly * .05, .1, .15 * (1 - p.blink) + .01, '#1c1a24'); e(p.lx * .1, -.2, .17 + .05 * p.wide, .03 + .15 * p.open, '#330a14');
}

const all = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)'); let mouse = null;
addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { passive: true });
const ease = (a, b, k) => a + (b - a) * k;

export class Character {
  mood = 'idle'; talk = null; p = { open: 0, wide: 0, smile: 1, lx: 0, ly: 0, blink: 0, tilt: 0, squash: 0 }; jump = 0; at = 0; gaze = [0, 0]; nextGaze = 0; nextBlink = 1; seed = Math.random() * 9;
  constructor(look, { still = false } = {}) { this.look = look; this.still = still; this.canvas = document.createElement('canvas'); this.canvas.className = 'char'; this.canvas.setAttribute('aria-hidden', 'true'); all.add(this); }
  drop() { all.delete(this); }
  cheer() { this.jump = 1; }
  step(now) {
    const dt = Math.min(.1, (now - this.at) / 1000) || .016, t = now / 1000 + this.seed, p = this.p, still = this.still || calm.matches; this.at = now;
    const m = this.talk?.() ?? [0, 0], k = 1 - Math.exp(-dt * 26); p.open = ease(p.open, m[0], k); p.wide = ease(p.wide, m[1], k); if (p.open < .015) p.open = 0;
    if (this.still) return draw(this.canvas, this.look, p, true);
    if (t > this.nextBlink) { if (t > this.nextBlink + .15) this.nextBlink = t + 1.8 + Math.random() * 3.6; p.blink = Math.sin(Math.min(1, (t - this.nextBlink) / .15) * Math.PI); if (p.blink < 0) p.blink = 0; } else p.blink = 0;
    if (t > this.nextGaze) { this.gaze = [(Math.random() - .5) * .5, (Math.random() - .5) * .3]; this.nextGaze = t + 1 + Math.random() * 2.4; }
    let [gx, gy] = this.gaze;
    if (this.mood === 'thinking') [gx, gy] = [.5 + Math.sin(t * .9) * .15, .8]; else if (this.mood === 'working') [gx, gy] = [Math.sin(t * 2.2) * .4, -.7];
    else if (mouse && now - mouse.at < 2500) { const r = this.canvas.getBoundingClientRect(); gx = Math.max(-1, Math.min(1, (mouse.x - r.x - r.width / 2) / 420)); gy = Math.max(-.8, Math.min(.8, -(mouse.y - r.y - r.height / 2) / 380)); }
    const g = 1 - Math.exp(-dt * 7); p.lx = ease(p.lx, gx, g); p.ly = ease(p.ly, gy, g); p.smile = ease(p.smile, this.mood === 'thinking' ? .15 : 1, g);
    if (!still) {
      const beat = this.talk ? p.open * .05 : 0; this.jump = Math.max(0, this.jump - dt * 1.1); const j = this.jump ? Math.abs(Math.sin(this.jump * Math.PI * 2)) * this.jump : 0;
      p.squash = Math.sin(t * 1.9) * .012 - beat * .6 + (this.jump ? (.5 - j) * .08 * this.jump : 0); p.tilt = Math.sin(t * .8) * .025 + (this.talk ? Math.sin(t * 3.1) * .03 : 0) + (this.mood === 'thinking' ? .09 : 0) + (this.mood === 'listening' ? -.07 : 0);
      this.canvas.style.translate = `0 ${(-Math.abs(Math.sin(t * 1.1)) * 1.2 - j * 14 - beat * 40).toFixed(2)}%`;
    }
    draw(this.canvas, this.look, p);
  }
}
let last = 0, slow = 0, n = 0;
function frame(now) {
  const gap = now - last; last = now; n++;
  if (gap < 400) { slow = slow * .95 + gap * .05; if (n % 40 === 0) { if (slow > 30 && scale > .35) scale *= .8; else if (slow < 18 && scale < 1) scale = Math.min(1, scale * 1.08); } }
  let i = 0;
  for (const c of all) { i++; if (!c.canvas.isConnected) continue; if (c.still) { if (!c.done || c.done !== c.canvas.clientWidth + JSON.stringify(c.look)) { c.step(now); c.done = c.canvas.clientWidth + JSON.stringify(c.look); } } else if (c.canvas.clientWidth > 240 || c.talk || (n + i) % 3 === 0) c.step(now); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
