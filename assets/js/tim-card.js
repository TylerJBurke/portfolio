// The TIM card: one card, one dither ground, the film composited on top.
// - The ground is the Tie Dither engine drawing config TD-VUYSCX at the card's device-pixel size, so every
//   dot is a whole pixel at any width.
// - The film is a "stacked alpha" mp4: colour (premultiplied over black) in the top half, its mask in the
//   bottom half. WebGL puts the two back together, so the UI stays solid and the dither shows around it.
// - Phones get the portrait cut. The choice follows the window, so resizing across 600px swaps the cut
//   instead of stretching the wrong one.
import { renderDitherSliced } from './dither-engine.js';

const DITHER = {"id":"TD-VUYSCX","v":1,"seed":42219,"style":"mix","layers":3,"scale":1,"focus":"any","mode":"blue","dot":1,"density":1,"contrast":1.25,"cover":0.5,"bright":2,"grain":0,"jitter":0.6,"haze":0.1,"palette":"signal","grad":"edges","gradAngle":90,"gradAmt":0.85,"gradReach":0.95,"gradX":0.5,"gradY":0.5,"glowX":1,"glowY":0,"glowInk":"signal","glow":0.26,"shapes":[{"kind":"ribbon","rad":1.16,"tube":0.86,"arc":2.1208,"twist":1,"cx":0.073,"cy":-0.0114,"pushX":0,"pushY":0,"rx":-0.8357,"ry":-0.0787,"rz":3.638,"sqA":1,"sqB":0.6906,"mAmp":0.0243,"mK":1,"mPh":5.7525,"alongK":2,"alongPh":0.4166,"v0":5.0021,"twPh":2.7247,"ripPh":0.4433,"gain":2.45,"slot":0,"sway":-0.7481,"scatter":0.82,"scatDir":0,"fx":0,"fy":0,"H":[{"k":2,"a":[0.0735,-0.0096,-0.0635],"b":[0.0116,0.0821,-0.0825]},{"k":3,"a":[0.0083,-0.0334,0.0466],"b":[-0.0228,-0.0041,-0.0113]}],"warps":[],"marks":[]},{"kind":"ribbon","rad":1.5622,"tube":0.6698,"arc":2.5758,"twist":0.5,"cx":-1.2349,"cy":0.1291,"pushX":0,"pushY":0,"rx":-1.1391,"ry":0.1234,"rz":3.4132,"sqA":1,"sqB":0.5923,"mAmp":0.0773,"mK":1,"mPh":0.3594,"alongK":2,"alongPh":4.6356,"v0":0.1797,"twPh":1.7551,"ripPh":3.8629,"gain":0.7274,"slot":1,"sway":0.9972,"scatter":0.67,"scatDir":0,"fx":0,"fy":0,"H":[{"k":2,"a":[0.0945,0.0026,-0.1591],"b":[-0.012,0.0208,-0.1115]},{"k":3,"a":[0.0797,-0.0975,-0.0001],"b":[0.0629,0.0123,0.032]}],"warps":[],"marks":[]},{"kind":"ribbon","rad":3.55,"tube":0.16,"arc":2.5758,"twist":0.5,"cx":-1.1149,"cy":0.2491,"pushX":0,"pushY":0,"rx":-1.1391,"ry":0.1234,"rz":3.6303,"sqA":1,"sqB":0.5923,"mAmp":0.0773,"mK":1,"mPh":0.3594,"alongK":2,"alongPh":4.6356,"v0":0.1797,"twPh":1.7551,"ripPh":3.8629,"gain":0.7274,"slot":1,"sway":0.9972,"scatter":0.67,"scatDir":0.2171,"fx":0,"fy":0,"H":[{"k":2,"a":[0.2147,0.006,-0.3615],"b":[-0.0273,0.0474,-0.2535]},{"k":3,"a":[0.1811,-0.2216,-0.0002],"b":[0.143,0.028,0.0726]}],"warps":[],"marks":[]}]};

const card = document.querySelector('.tim-card');
if (card) {
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);

  // ---------- dither ground ----------
  const dc = card.querySelector('.tim-dither');
  let job = null, drawn = '';
  function paintDither() {
    const r = card.getBoundingClientRect(), d = dpr();
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (!w || !h || `${w}x${h}` === drawn) return;
    drawn = `${w}x${h}`;
    if (job) job.cancel();
    // draw off screen, then swap in whole, so a resize never shows a half-drawn ground
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    job = renderDitherSliced(off, DITHER, { width: w, height: h });
    job.done.then((res) => {
      if (!res) return;
      dc.width = w; dc.height = h; dc.getContext('2d').drawImage(off, 0, 0);
      dc.classList.add('ready');
    });
  }
  let rz = 0;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(paintDither, 150); }).observe(card);
  paintDither();

  // ---------- film ----------
  const v = card.querySelector('video'), fc = card.querySelector('.tim-film'), poster = card.querySelector('.tim-film-poster');
  const phone = window.matchMedia('(max-width: 600px)');
  const landPoster = poster.getAttribute('src');
  const src = () => v.getAttribute(phone.matches ? 'data-src-portrait' : 'data-src');
  const setPoster = () => { poster.src = phone.matches ? poster.getAttribute('data-src-portrait') : landPoster; };
  setPoster();

  const gl = fc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) card.classList.add('nogl');
  let tex = null, ready = false;
  if (gl) {
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 uv;uniform sampler2D t;void main(){' +
      'vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).r;' +
      'a=clamp((a-.02)/.96,0.,1.);float e=smoothstep(0.,.03,uv.x)*smoothstep(1.,.97,uv.x)*smoothstep(0.,.03,uv.y)*smoothstep(1.,.97,uv.y);gl_FragColor=vec4(min(c,vec3(a)),a)*e;}'));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  function sizeFilm() {
    const r = fc.getBoundingClientRect(), d = dpr();
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (w && h && (fc.width !== w || fc.height !== h)) { fc.width = w; fc.height = h; }
  }
  function draw() {
    if (!gl || v.readyState < 2) return;
    sizeFilm();
    gl.viewport(0, 0, fc.width, fc.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!ready) { ready = true; card.classList.add('live'); }
  }
  const rvfc = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
  function pump() {
    draw();
    if (rvfc) v.requestVideoFrameCallback(pump);
    else if (!v.paused) requestAnimationFrame(pump);
  }
  v.addEventListener('playing', () => { if (!rvfc) requestAnimationFrame(pump); });
  if (rvfc) v.requestVideoFrameCallback(pump);
  window.addEventListener('resize', ((function(){var w=innerWidth;return function(f){return function(){if(innerWidth===w)return;w=innerWidth;f.apply(this,arguments)}}})())(() => { sizeFilm(); if (v.paused) draw(); }));

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let onScreen = false, loaded = '';
  function load() { const s = src(); if (loaded !== s) { loaded = s; ready = false; card.classList.remove('live'); v.src = s; } }
  function play() { if (reduce) return; load(); const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; if (onScreen) play(); else v.pause(); }, { threshold: 0.35 }).observe(card);
  phone.addEventListener('change', () => {
    setPoster();
    if (!loaded) return;
    const t = v.currentTime; load();
    v.addEventListener('loadedmetadata', () => { try { v.currentTime = t % (v.duration || 18.5); } catch (e) {} }, { once: true });
    if (onScreen) play();
  });
}
