// TIM's welcome-screen dither on the TIM showcase cards: two oversized loops of cloth drawn only
// as fine blue-noise grain, one dot per device pixel, swaying slowly and leaning toward the
// pointer. The loop geometry and the noise tile are the ones TIM draws behind its welcome and
// sign-in screens. One scene is rendered for the whole block and each card shows its own slice.
(function () {
  // Every board on the page gets its own scene (the home gallery, and each case study figure).
  Array.prototype.forEach.call(document.querySelectorAll('.showcase[data-dither]'), function (show) {
  var cards = Array.prototype.slice.call(show.querySelectorAll('.shot-card'));
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SCALE = Math.min(window.devicePixelRatio || 1, 2);

  var glc = document.createElement('canvas');
  var gl = glc.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform vec3 mouse;uniform sampler2D tNoise;',
    'const float SWAY=1.5;const float SPIN=0.05;',
    'mat3 rotX(float a){float c=cos(a);float s=sin(a);return mat3(1.,0.,0.,0.,c,-s,0.,s,c);}',
    'mat3 rotY(float a){float c=cos(a);float s=sin(a);return mat3(c,0.,s,0.,1.,0.,-s,0.,c);}',
    'vec4 band(vec2 p,mat3 M,float R,float W,float wave,float phase,float spin,vec3 L,float t){',
    ' vec3 o=M*vec3(p,-4.);vec3 d=M*vec3(0.,0.,1.);',
    ' float a=dot(d.xy,d.xy);float b=2.*dot(o.xy,d.xy);float c=dot(o.xy,o.xy)-R*R;',
    ' float disc=b*b-4.*a*c;',
    ' if(disc<0.||a<1e-4)return vec4(1e9,0.,0.,0.);',
    ' float sq=sqrt(disc);float tone=0.;float cov=0.;float hit=1e9;float nearest=0.;',
    ' float tr=(197.25+(t-8.)*SWAY)*.09;',
    ' for(int i=0;i<2;i++){',
    '  float tt=(-b+(i==0?-sq:sq))/(2.*a);',
    '  vec3 q=o+d*tt;',
    '  float ang=atan(q.y,q.x)+spin;',
    '  float zc=W*(.22*sin(ang*wave+phase)+.08*sin(ang*3.*wave+phase*2.));',
    '  float w=W*(.8+.2*sin(ang*(wave+1.)-phase));',
    '  float dz=abs(q.z-zc);',
    '  if(dz>w)continue;',
    '  float soft=1.-smoothstep(w*.25,w,dz);',
    '  vec3 nrm=vec3(q.xy/R,0.);',
    '  float facing=dot(nrm,d);',
    '  vec3 tang=vec3(-nrm.y,nrm.x,0.);',
    '  float v=(q.z-zc)/w;',
    '  float ra=.5*cos(ang*7.+v*4.+phase+tr)+.3*cos(ang*13.-v*6.+phase*3.-tr*.7);',
    '  float rz=.35*sin(ang*7.+v*4.+phase+tr)+.25*sin(ang*4.+v*9.-tr*.5);',
    '  vec3 nb=normalize(nrm+tang*ra*.5+vec3(0.,0.,.9*v+rz*.5));',
    '  vec3 nf=facing>0.?-nb:nb;',
    '  vec3 nv=vec3(dot(nf,M[0]),dot(nf,M[1]),dot(nf,M[2]));',
    '  float wrap=clamp(dot(nv,L)*.5+.5,0.,1.);',
    '  float diff=wrap*wrap*(3.-2.*wrap);',
    '  float sheen=.3*pow(max(dot(reflect(-L,nv),vec3(0.,0.,-1.)),0.),12.);',
    '  float stack=.3*pow(1.-abs(facing),2.);',
    '  float knife=smoothstep(.05,.6,abs(facing));',
    '  float side=facing>0.?.7:1.;',
    '  float near=1.-smoothstep(1.6,6.6,tt);',
    '  float along=.55+.45*smoothstep(.1,.9,.5+.5*sin(ang+phase*.7+1.1));',
    '  float depth=mix(.4,1.,near)*along;',
    '  soft*=knife;',
    '  tone+=(.08+.9*pow(diff,1.4)+sheen+stack)*side*depth*soft*(1.-cov);',
    '  if(hit>1e8){hit=tt;nearest=near;}',
    '  cov+=soft*(1.-cov);',
    ' }',
    ' return vec4(hit,tone,nearest,cov);',
    '}',
    'vec2 shade(vec2 p,float t,vec3 mouse){',
    ' vec2 s=p-vec2(.45,-.15)-mouse.xy*mouse.z*.02;',
    ' float tw=197.25+(t-8.)*SWAY;',
    ' s+=.2*vec2(sin(p.y*1.3+tw*.03)+.5*sin(p.x*2.4-tw*.02),sin(p.x*1.1-tw*.02)+.5*sin(p.y*2.7+tw*.025));',
    ' vec3 L=normalize(vec3(-.5,.6,.6));',
    ' float ts=(t-8.)*SWAY;',
    ' mat3 M1=rotX(1.199+.14*sin(ts*.05))*rotY(.621+.32*sin(ts*.031));',
    ' mat3 M2=rotX(.450-.12*sin(ts*.04))*rotY(-3.031+.26*sin(ts*.027));',
    ' float spin=(t-8.)*SPIN;',
    ' vec4 h1=band(s,M1,2.1,.6,1.,0.,spin,L,t);',
    ' vec4 h2=band(s,M2,1.55,.7,2.,1.2,-spin*.8,L,t);',
    ' if(min(h1.x,h2.x)>1e8)return vec2(0.,.55);',
    ' float tone=h1.y+.75*h2.y*(1.-h1.y);',
    ' float near=max(h1.z,h2.z);',
    ' float lum=min(pow(tone,1.15)*1.8,.72);',
    ' float ink=mix(.55,1.,smoothstep(.05,.45,lum)*mix(.85,1.,near));',
    ' return vec2(lum,ink);',
    '}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;',
    ' vec2 p=(uv*2.-1.)*vec2(asp,1.)*ZOOM+SHIFT;',
    ' vec2 dm=p-mouse.xy;',
    ' float near=exp(-dot(dm,dm)/.6)*mouse.z;',
    ' vec2 q=p-dm*.1*near;',
    ' vec2 sh=shade(q,t,mouse);',
    ' float lum=min(sh.x*(1.+.25*near)*1.35,1.);',
    ' float cov=min(lum,.5);',
    ' float glow=.7+.6*smoothstep(.35,1.,lum);',
    // One blue-noise threshold per device pixel, so every dot is a crisp pixel.
    ' float n=(texture2D(tNoise,(mod(floor(gl_FragCoord.xy),128.)+.5)/128.).r*255.+.5)/256.;',
    ' float a=step(n,cov)*.3*mix(.3,1.,sh.y)*glow;',
    ' gl_FragColor=vec4(a);',
    '}'
  ].join('\n').replace('ZOOM', '1.15').replace('SHIFT', 'vec2(-.1,.3)');

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uM = gl.getUniformLocation(prog, 'mouse');
  // Blue-noise tile (Christoph Peters, CC0). Until it loads a white texel keeps every dot off.
  var noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.uniform1i(gl.getUniformLocation(prog, 'tNoise'), 0);
  var tile = new Image();
  tile.onload = function () {
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile);
    draw((performance.now() - t0) / 1000);
  };
  tile.src = show.getAttribute('data-dither') || 'assets/img/tim/bluenoise-128.png';

  var views = cards.map(function (card) {
    var c = document.createElement('canvas');
    c.className = 'dither';
    c.setAttribute('aria-hidden', 'true');
    card.insertBefore(c, card.firstChild);
    return { card: card, canvas: c, ctx: c.getContext('2d'), ink: '#a3ec86', x: 0, y: 0 };
  });

  var W = 2, H = 2;
  function layout() {
    var base = show.getBoundingClientRect();
    W = Math.max(2, Math.round(show.scrollWidth * SCALE));
    H = Math.max(2, Math.round(show.clientHeight * SCALE));
    if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform2f(uR, W, H);
    views.forEach(function (v) {
      var r = v.card.getBoundingClientRect();
      v.x = Math.round((r.left - base.left + show.scrollLeft) * SCALE);
      v.y = Math.round((r.top - base.top) * SCALE);
      var w = Math.max(2, Math.round(r.width * SCALE)), h = Math.max(2, Math.round(r.height * SCALE));
      if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; }
      v.ink = getComputedStyle(v.card).getPropertyValue('--dither-ink').trim() || '#a3ec86';
    });
  }

  var mouse = { x: 0, y: 0, w: 0, tx: 0, ty: 0, tw: 0 };
  function draw(seconds) {
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    mouse.w += (mouse.tw - mouse.w) * 0.06;
    gl.uniform1f(uT, 8 + seconds * 1.2);
    gl.uniform3f(uM, mouse.x, mouse.y, mouse.w);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    views.forEach(function (v) {
      var c = v.ctx, w = v.canvas.width, h = v.canvas.height;
      c.globalCompositeOperation = 'copy';
      c.drawImage(glc, v.x, v.y, w, h, 0, 0, w, h);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = v.ink;
      c.fillRect(0, 0, w, h);
    });
  }

  var visible = false, last = 0, t0 = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible || now - last < 45) return;
    last = now;
    draw((now - t0) / 1000);
  }

  layout();
  draw(0);
  window.addEventListener('resize', ((function(){var w=innerWidth;return function(f){return function(){if(innerWidth===w)return;w=innerWidth;f.apply(this,arguments)}}})())(function () { layout(); draw((performance.now() - t0) / 1000); }));
  window.addEventListener('load', function () { layout(); draw(0); });
  // Phones hold the first frame: the field is texture, and scrolling matters more.
  if (reduced || window.matchMedia('(hover: none), (pointer: coarse), (max-width: 760px)').matches) return;

  show.addEventListener('pointermove', function (e) {
    var r = show.getBoundingClientRect();
    var u = (e.clientX - r.left + show.scrollLeft) / show.scrollWidth, v = 1 - (e.clientY - r.top) / r.height;
    mouse.tx = (u * 2 - 1) * (W / H) * 1.15 - 0.1;
    mouse.ty = (v * 2 - 1) * 1.15 + 0.3;
    mouse.tw = 1;
  }, { passive: true });
  show.addEventListener('pointerleave', function () { mouse.tw = 0; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { rootMargin: '10% 0px' }).observe(show);
  } else {
    visible = true;
  }
  requestAnimationFrame(loop);
  });
})();
