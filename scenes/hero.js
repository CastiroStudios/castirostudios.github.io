/* Hero background (Claude): grainy liquid field in the logo palette, drawn in WebGL, copied to a 2D
   canvas, then the wordmark is cut out of it so the footage shows through the letters.
   Scroll moves the field (via --p); a mouse swirls it under the cursor. Touch gets a slow drift. */
(() => {
  const section = document.querySelector('[data-scene="hero"]');
  const stage = section?.querySelector('.stage');
  const word = section?.querySelector('.hero-word');
  const out = section?.querySelector('.hero-bg');
  if (!stage || !word || !out) return;
  // static layout (reduced motion, or phones via engine.js lite mode): CSS shows the plain wordmark over the footage
  if (document.documentElement.classList.contains('rm')) return;

  const gl2 = document.createElement('canvas');
  const gl = gl2.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  const ctx = out.getContext('2d');
  if (!gl || !ctx) return; // CSS keeps the original black mask

  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = `precision mediump float;
uniform vec2 R;uniform float T,S,P;uniform vec2 M;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/R;float as=R.x/R.y;
  vec2 p=vec2(uv.x*as,uv.y),m=vec2(M.x*as,M.y),d=p-m;
  float k=exp(-dot(d,d)*5.)*P;
  float an=k*2.4;p=m+mat2(cos(an),-sin(an),sin(an),cos(an))*d+d*k*.12;
  float f=fract(uv.x*34.+k*1.5);
  p.x+=(f-.5)*.03*(1.+k*3.);
  float t=T*.045+S*1.8;
  vec2 q=vec2(fb(p*.8+vec2(0.,t)),fb(p*.8+vec2(5.2,1.3)-t*.7));
  vec2 w=vec2(fb(p*.7+2.2*q+vec2(1.7,9.2)+t*.4),fb(p*.7+2.2*q+vec2(8.3,2.8)));
  float v=fb(p*.6+2.6*w);
  v+=.03*sin(v*22.+t*2.);
  v=smoothstep(.3,.85,v);
  vec3 bk=vec3(.055),rd=vec3(1.,.165,.07),gy=vec3(.851);
  vec3 c=mix(bk,rd*.35,smoothstep(.15,.6,v));
  c=mix(c,rd,smoothstep(.55,.85,v));
  c=mix(c,mix(rd,gy,.6),smoothstep(.88,.98,v));
  c=mix(c,vec3(1.),smoothstep(.95,1.,v)*.5);
  c*=.9+.12*f;
  c+=(h(gl_FragCoord.xy+fract(T*7.)*91.)-.5)*.07;
  gl_FragColor=vec4(c,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name);
  const uR = u('R'), uT = u('T'), uS = u('S'), uP = u('P'), uM = u('M');

  stage.classList.add('hero-gl');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // phones and touch devices: lower resolution and 30fps so the hero videos keep decoding smoothly
  const lite = matchMedia('(max-width: 700px), (pointer: coarse)');
  let w = 0, h = 0, dpr = 1, inView = true, raf = 0, last = performance.now(), time = 0;
  const mouse = { x: .5, y: .45, tx: .5, ty: .45, power: 0, target: 0, live: false };
  // wordmark font and unscaled box, read once per resize/font load instead of every frame (forced style recalc)
  let font = null;
  const measureWord = () => {
    const cs = getComputedStyle(word);
    font = { style: cs.fontStyle, weight: cs.fontWeight, size: parseFloat(cs.fontSize), family: cs.fontFamily,
      spacing: parseFloat(cs.letterSpacing) || 0, left: word.offsetLeft, top: word.offsetTop, w: word.offsetWidth, h: word.offsetHeight };
  };

  const resize = () => {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, lite.matches ? 1 : 1.5);
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    out.width = Math.round(w * dpr); out.height = Math.round(h * dpr);
    // the field is soft, so it renders at a reduced size and is scaled up
    const fs = lite.matches ? .4 : .6;
    gl2.width = Math.max(1, Math.round(w * fs)); gl2.height = Math.max(1, Math.round(h * fs));
    gl.viewport(0, 0, gl2.width, gl2.height);
    measureWord();
  };

  const draw = now => {
    if (lite.matches && now - last < 30) return;
    const dt = Math.min(64, now - last); last = now;
    const p = parseFloat(section.style.getPropertyValue('--p')) || 0;
    const b = Math.min(1, Math.max(0, (p - .45) / .4));
    if (b >= 1) return false; // fully faded: footage owns the screen, stop until scroll restarts it
    if (!motion.matches) time += dt / 1000;
    if (!mouse.live) { mouse.tx = .5 + .28 * Math.cos(time * .23); mouse.ty = .5 + .2 * Math.sin(time * .31); mouse.target = .45; }
    mouse.x += (mouse.tx - mouse.x) * .08; mouse.y += (mouse.ty - mouse.y) * .08;
    mouse.power += (mouse.target - mouse.power) * .06;
    if (mouse.live) mouse.target = Math.max(.35, mouse.target * .96);

    gl.uniform2f(uR, gl2.width, gl2.height);
    gl.uniform1f(uT, time); gl.uniform1f(uS, p);
    gl.uniform1f(uP, mouse.power); gl.uniform2f(uM, mouse.x, 1 - mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(gl2, 0, 0, out.width, out.height);
    // cut the wordmark out, matching the h1's live position and scroll zoom
    // scale mirrors hero.css: --a = clamp((p - .05) / .7), scale(1 + a*a*5), origin 50% 52%
    const a = Math.min(1, Math.max(0, (p - .05) / .7)), scale = 1 + a * a * 5;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${font.style} ${font.weight} ${font.size * scale}px ${font.family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${font.spacing * scale}px`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const text = word.textContent.trim().toUpperCase();
    const m = ctx.measureText(text);
    const oy = font.top + font.h * .52;
    const cx = font.left + font.w / 2, cy = oy + (font.h / 2 - font.h * .52) * scale;
    ctx.fillText(text, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };

  const loop = now => {
    raf = 0;
    if (!inView || document.hidden) return;
    if (draw(now) !== false && !motion.matches) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(loop); };

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const speed = Math.hypot(x - mouse.tx, y - mouse.ty);
    mouse.tx = x; mouse.ty = y; mouse.live = true;
    mouse.target = Math.min(1.2, Math.max(mouse.target, .35 + speed * 14));
    if (motion.matches) kick();
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { mouse.live = false; });

  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; kick(); }).observe(section);
  new ResizeObserver(() => { resize(); kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('scenes:frame', kick);
  document.fonts?.addEventListener?.('loadingdone', () => { measureWord(); kick(); });
  resize(); kick();
})();
