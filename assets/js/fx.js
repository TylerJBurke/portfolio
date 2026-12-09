// Background: film light leaks, spectral colour running across the strip with scalloped edges,
// a drifting white-hot burn line and segmented bars, kept to the edges of the page.
// It drifts on its own, lags behind scroll for depth, and leans slightly toward the pointer.
(function () {
  var root = document.documentElement;
  var canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { root.classList.add('no-fx'); return; }

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 r;uniform float t,k,seed,sc;uniform vec2 ms;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.02+11.3;a*=.5;}return v;}',
    // Spectral ramp for light leaks: ember red, orange, amber, cream, cyan, blue, violet.
    'vec3 leak(float x){x=fract(x);',
    ' vec3 c=mix(vec3(.85,.12,.06),vec3(1.,.45,.08),smoothstep(0.,.18,x));',
    ' c=mix(c,vec3(1.,.82,.42),smoothstep(.16,.32,x));',
    ' c=mix(c,vec3(.55,.9,.95),smoothstep(.34,.5,x));',
    ' c=mix(c,vec3(.18,.32,1.),smoothstep(.5,.66,x));',
    ' c=mix(c,vec3(.6,.25,.85),smoothstep(.66,.82,x));',
    ' return mix(c,vec3(.85,.12,.06),smoothstep(.84,1.,x));}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;vec2 p=uv;p.x*=r.x/r.y;',
    ' float vy=1.-uv.y;',
    ' p.y+=sc*.32;p+=ms*.04;',
    // Light leaking across a strip of film: colour runs sideways, its edges scalloped by the sprockets.
    ' float rip=sin(p.y*30.+t*.3)*.006+sin(p.y*9.-t*.15)*.014;',
    ' float xs=p.x+rip+(fbm(vec2(p.y*1.4+seed,t*.03))-.5)*.16;',
    ' float L=smoothstep(.3,.85,fbm(vec2(xs*1.6+seed,p.y*.15+t*.008)));',
    ' vec3 c=leak(xs*.55+t*.008+seed*.1)*L;',
    // A white-hot burn line with a chromatic fringe, drifting slowly.
    ' float sx=(r.x/r.y)*(.86+.04*sin(t*.06))+rip*.6;',
    ' float d=xs-sx;',
    ' c+=(vec3(1.,.3,.12)*exp(-pow((d-.03)*11.,2.))*.32+vec3(1.,.93,.84)*exp(-pow(d*16.,2.))*.38+vec3(.25,.38,1.)*exp(-pow((d+.03)*11.,2.))*.32)*smoothstep(.5,1.,vy+.25);',
    // Segmented bars where the leak is strong, like a scanned edge code.
    ' float bar=step(.42,h(vec2(floor(gl_FragCoord.x/3.),floor(gl_FragCoord.y/46.)+floor(t*.5))));',
    ' float seg=smoothstep(.55,.75,fbm(vec2(p.x*.8,p.y*2.6)+seed*2.));',
    ' c*=mix(1.,.7+.4*bar,seg*.25);',
    // Keep the reading column calm; let the edges and the top carry the light.
    ' float edge=smoothstep(.35,1.,abs(uv.x-.5)*2.);',
    ' float top=smoothstep(.6,1.,vy)*.6;',
    ' c*=clamp(.03+.97*max(edge,top),0.,1.)*k*.6;',
    // A touch of soft grain on the light only.
    ' c*=1.+(h(gl_FragCoord.xy+fract(t*.7)*91.7)-.5)*.12;',
    ' gl_FragColor=vec4(max(c,0.),1.);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { root.classList.add('no-fx'); return; }
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { root.classList.add('no-fx'); return; }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uR = gl.getUniformLocation(prog, 'r');
  var uT = gl.getUniformLocation(prog, 't');
  var uK = gl.getUniformLocation(prog, 'k');
  var uS = gl.getUniformLocation(prog, 'sc');
  var uM = gl.getUniformLocation(prog, 'ms');
  // A new composition each visit, kept for the session so it carries across page transitions.
  var SEED, T0;
  try { SEED = parseFloat(sessionStorage.getItem('fx-seed')); T0 = parseFloat(sessionStorage.getItem('fx-t0')); } catch (e) {}
  if (!(SEED >= 0)) { SEED = Math.random() * 40; T0 = Math.random() * 600; try { sessionStorage.setItem('fx-seed', SEED); sessionStorage.setItem('fx-t0', T0); } catch (e) {} }
  gl.uniform1f(gl.getUniformLocation(prog, 'seed'), SEED);
  var SPEED = 2.6; // how fast the light drifts

  var SCALE = 0.5; // render at half size; the browser smooths it back up
  function resize() {
    var w = Math.max(2, Math.round(window.innerWidth * SCALE));
    var hgt = Math.max(2, Math.round(window.innerHeight * SCALE));
    if (canvas.width !== w || canvas.height !== hgt) {
      canvas.width = w;
      canvas.height = hgt;
      gl.viewport(0, 0, w, hgt);
    }
    gl.uniform2f(uR, w, hgt);
    // Narrow screens have no quiet margins, so the whole field is turned down.
    gl.uniform1f(uK, window.innerWidth < 700 ? 0.52 : 0.82);
  }

  var scroll = 0, scrollTo = 0, mx = 0, my = 0, mxTo = 0, myTo = 0;
  function draw(ms) {
    scrollTo = window.scrollY / Math.max(1, window.innerHeight);
    scroll += (scrollTo - scroll) * 0.08;
    mx += (mxTo - mx) * 0.04;
    my += (myTo - my) * 0.04;
    // Each visit starts somewhere new in the drift, and the drift runs faster than real time.
    gl.uniform1f(uT, (ms / 1000) * SPEED + T0);
    gl.uniform1f(uS, scroll);
    gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  document.body.prepend(canvas);
  resize();

  // On phones the field is painted once and held: a full-screen shader every frame costs scrolling.
  var LITE = window.matchMedia('(hover: none), (pointer: coarse), (max-width: 760px)').matches;
  var still = LITE ? { matches: true } : window.matchMedia('(prefers-reduced-motion: reduce)');
  var raf = 0, last = 0;
  function loop(ms) {
    raf = requestAnimationFrame(loop);
    if (ms - last < 30) return;
    last = ms;
    draw(ms);
  }
  function start() {
    cancelAnimationFrame(raf);
    if (still.matches || document.hidden) { scroll = 0; draw(0); return; }
    raf = requestAnimationFrame(loop);
  }

  // Mobile browsers resize the viewport as the toolbar shows and hides: only a width change repaints.
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (LITE && window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    resize(); if (still.matches) draw(0);
  });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    mxTo = e.clientX / window.innerWidth - 0.5;
    myTo = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  document.addEventListener('visibilitychange', start);
  if (!LITE && still.addEventListener) still.addEventListener('change', start);
  start();
  requestAnimationFrame(function () { canvas.classList.add('on'); });
})();
