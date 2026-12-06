/* ============================================================
   Hero — interactive particle form (ported 1:1 from the
   version that worked, running as a plain ES module)
   ============================================================ */
import * as THREE from 'three';

const canvas = document.getElementById('hero-canvas');
if (canvas) initHero(canvas);

function initHero(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 5.2);

  const noise = `
    vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 perm(vec4 x){return mod289(((x*34.0)+1.0)*x);}
    float snoise(vec3 p){
      vec3 a=floor(p); vec3 d=p-a; d=d*d*(3.0-2.0*d);
      vec4 b=a.xxyy+vec4(0.0,1.0,0.0,1.0);
      vec4 k1=perm(b.xyxy); vec4 k2=perm(k1.xyxy+b.zzww);
      vec4 c=k2+a.zzzz; vec4 k3=perm(c); vec4 k4=perm(c+1.0);
      vec4 o1=fract(k3*(1.0/41.0)); vec4 o2=fract(k4*(1.0/41.0));
      vec4 o3=o2*d.z+o1*(1.0-d.z);
      vec2 o4=o3.yw*d.x+o3.xz*(1.0-d.x);
      return o4.y*d.y+o4.x*(1.0-d.y);
    }`;

  // Creativity as an idea taking shape: a point cloud that continuously
  // reorganizes itself between order and turbulence.
  // Built via a function so the customizer can re-seed density live.
  function buildGeo(detail) {
    const g = new THREE.IcosahedronGeometry(1.55, detail);
    const n = g.attributes.position.count;
    const rand = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) rand[i] = Math.random() * 2 - 1;
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 3));
    return g;
  }
  const geo = buildGeo(30); // tuned default — see DEFAULTS below

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uAspect: { value: 1 },
      uPointScale: { value: 1 },
      uReach: { value: 1.0 },  // flock travel distance multiplier
      uSwirl: { value: 1.65 },  // wiggle + swirl multiplier
      uSizeMul: { value: 0.65 }, // dot size multiplier
      uColorA: { value: new THREE.Color('#FFD84D') },
      uColorB: { value: new THREE.Color('#FF7A1A') },
      uColorC: { value: new THREE.Color('#B98088') },
      uColorHotA: { value: new THREE.Color('#7FE7E0') },
      uColorHotB: { value: new THREE.Color('#B98CFF') },
      uMorphT: { value: 0 },  // murmuration morph clock (frozen with reduced motion)
      uWarmOn: { value: 0 },   // Night only: Sunrise colors under the cursor
      uWarm: { value: 0 },
      uWarmPtr: { value: new THREE.Vector2(0, 0) },
      uWarmA: { value: new THREE.Color('#FFC977') },
      uWarmB: { value: new THREE.Color('#FF29B0') },
      uWarmC: { value: new THREE.Color('#9435ED') },
    },
    vertexShader: `
      uniform float uTime; uniform vec2 uPointer; uniform float uHover; uniform float uBurst; uniform float uAspect; uniform float uPointScale;
      uniform float uReach; uniform float uSwirl; uniform float uSizeMul;
      uniform float uMorphT;
      uniform vec2 uWarmPtr; uniform float uWarm; uniform float uWarmOn;
      attribute vec3 aRand;
      varying float vMix; varying float vGlow; varying float vBurst; varying float vTouch; varying float vRing; varying float vWarm; varying float vWarmD;
      ${noise}
      void main(){
        vec3 p = position;
        float n1 = snoise(p * 1.15 + vec3(0.0, 0.0, uTime * 0.18));
        float n2 = snoise(p * 2.7 + vec3(uTime * 0.12, 0.0, 0.0));
        float breathe = 0.5 + 0.5 * sin(uTime * 0.35);
        float disp = mix(n1, n2, breathe) * 0.72 + n1 * 0.28;

        p += normalize(position) * disp;

        // Murmuration morph: slow layered low-frequency motion of the whole form.
        float T = uMorphT;
        float ang0 = T * 0.33 + 0.6 * sin(T * 0.071);            // drifting heading (~19s)
        vec2 dir = vec2(cos(ang0), sin(ang0));
        float along = dot(p.xy, dir);
        vec2 perp = p.xy - dir * along;
        float stretch = 0.16 * sin(T * 0.47) + 0.08 * sin(T * 0.29 + 1.7); // ~13s / ~22s
        p.xy = dir * along * (1.0 + stretch) + perp * (1.0 - stretch * 0.6);
        // Fold: one end bends while the other lags.
        p.xy += vec2(-dir.y, dir.x) * along * along * 0.07 * sin(T * 0.38 + 0.9);
        // Lobes splitting and rejoining.
        float ang = atan(p.y, p.x);
        float lobeAmt = 0.10 * (0.5 + 0.5 * sin(T * 0.41));
        p += normalize(position) * lobeAmt * sin(2.0 * ang + T * 0.23) * snoise(vec3(T * 0.05, 3.1, 0.0));
        // Soft curl-like drift of neighbourhoods.
        vec3 q = position * 0.55 + vec3(T * 0.045, -T * 0.035, T * 0.03);
        p += vec3(snoise(q + vec3(5.2, 0.0, 0.0)), snoise(q + vec3(0.0, 9.7, 0.0)), snoise(q + vec3(0.0, 0.0, 2.3))) * 0.16;
        // Density wave rolling through the flock.
        float wave = sin(dot(position.xy, dir) * 3.2 - T * 1.1);
        p.xy += dir * wave * 0.05;
        p.xy += uPointer * 0.12 * (0.4 + disp);

        vec4 mv0 = modelViewMatrix * vec4(p, 1.0);
        vec4 clip0 = projectionMatrix * mv0;
        vec2 ndc = clip0.xy / max(clip0.w, 0.0001);
        float dTouch = length((ndc - uPointer) * vec2(uAspect, 1.0));
        float falloff = smoothstep(0.62, 0.0, dTouch);

        float ring = sin(dTouch * 14.0 - uTime * 3.4) * falloff;
        vTouch = falloff;
        float dWarm = length((ndc - uWarmPtr) * vec2(uAspect, 1.0));
        vWarmD = clamp(dWarm / 0.42, 0.0, 1.0);
        vWarm = smoothstep(0.42, 0.0, dWarm) * uWarm * uWarmOn;
        vRing = ring;

        p += normalize(position) * ring * 0.16 * uHover;

        // Flocking: on click the points lift off like a murmuration —
        // a slow wave rolls across the form, then everyone drifts
        // along the same flow field, swirling gently instead of exploding.
        float local = mix(0.5, 1.0, falloff);
        float delay = (aRand.z * 0.5 + 0.5) * 0.55 * (1.0 - falloff * 0.5);
        float esc = clamp((uBurst - delay) / max(1.0 - delay, 0.001), 0.0, 1.0);
        esc = esc * esc * (3.0 - 2.0 * esc);
        esc *= local;

        vec3 fp = position * 0.9 + vec3(0.0, 0.0, uTime * 0.06);
        vec3 flow = vec3(
          snoise(fp + vec3(11.3, 0.0, 0.0)),
          snoise(fp + vec3(0.0, 27.1, 0.0)),
          snoise(fp + vec3(0.0, 0.0, 41.7))
        ) - 0.5;
        vec3 nrm = normalize(position);
        vec3 tangent = normalize(flow - nrm * dot(flow, nrm) + aRand * 0.25);

        // Shared drift: neighbours travel together along the flow field
        // with only a small per-point offset, like birds in a flock.
        float reach = esc * (0.5 + aRand.x * 0.28) * uReach;
        vec3 heading = normalize(tangent * 1.6 + nrm * 0.22);
        p += heading * reach;
        // Slow wing-beat / shoal wiggle.
        p += tangent * sin(uTime * (0.4 + aRand.y * 0.35) + aRand.x * 6.28) * esc * 0.3 * uSwirl;
        // Murmuration swirl around the flight direction.
        vec3 swirl = normalize(cross(heading, nrm) + 0.001);
        p += swirl * sin(uTime * 0.55 + aRand.z * 6.28 + dTouch * 3.0) * esc * 0.26 * uSwirl;

        vMix = clamp(disp * 0.9 + 0.5, 0.0, 1.0);
        vBurst = esc;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vGlow = smoothstep(-2.0, 1.6, mv.z);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (7.0 + disp * 9.0 + falloff * uHover * 4.0 + vBurst * 1.2) * (1.0 / -mv.z) * 3.2 * uPointScale * uSizeMul;
      }`,
    fragmentShader: `
      uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uColorC;
      uniform vec3 uColorHotA; uniform vec3 uColorHotB;
      uniform float uHover;
      uniform vec3 uWarmA; uniform vec3 uWarmB; uniform vec3 uWarmC;
      varying float vMix; varying float vGlow; varying float vBurst; varying float vTouch; varying float vRing; varying float vWarm; varying float vWarmD;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.02, d) * (0.16 + vGlow * 0.72);
        vec3 col = mix(uColorC, uColorA, smoothstep(0.0, 0.55, vMix));
        col = mix(col, uColorB, smoothstep(0.45, 1.0, vMix));
        float wet = vTouch * uHover;
        float crest = clamp(vRing * 0.5 + 0.5, 0.0, 1.0);
        vec3 hot = mix(uColorHotA, uColorHotB, crest);
        col = mix(col, hot, wet * 0.85);
        col = mix(col, vec3(1.0), vBurst * 0.12);
        vec3 warm = mix(uWarmA, uWarmB, smoothstep(0.0, 0.45, vWarmD));
        warm = mix(warm, uWarmC, smoothstep(0.45, 1.0, vWarmD));
        col = mix(col, warm, vWarm);
        alpha *= 1.0 + vWarm * 0.35;
        alpha *= 1.0 + wet * 0.5 + vBurst * 0.1;
        gl_FragColor = vec4(col, alpha);
      }`,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const warm = { x: 0, y: 0, v: 0, last: -10, down: false };
  const onPointerMove = (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    if (e.pointerType !== 'touch' || warm.down) warm.last = performance.now();
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // Default state is a gentle murmuration (FLOCK_REST): the form always
  // drifts like a flock. Pressing/tapping pulls it into focus — the calm,
  // coherent shape — and releasing lets it drift again.
  let FLOCK_REST = 1;
  const st = { hover: 0, hoverT: 0, burst: FLOCK_REST, burstT: FLOCK_REST };
  // The form follows any pointer — mouse hover or a resting finger.
  // With `touch-action: pan-y` on the canvas, vertical swipes scroll the
  // page natively while touch position still steers the particles.
  // If the browser takes over a gesture for scrolling it fires
  // pointercancel — treat it like a release so nothing sticks.
  canvas.addEventListener('pointerenter', () => { st.hoverT = 1; });
  canvas.addEventListener('pointerleave', () => { st.hoverT = 0; st.burstT = FLOCK_REST; });
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { warm.down = true; warm.last = performance.now(); } });
  window.addEventListener('pointerup', () => { warm.down = false; });
  window.addEventListener('pointercancel', () => { warm.down = false; });
  canvas.addEventListener('pointerdown', () => { st.burstT = 0; });   // press = focus
  window.addEventListener('pointerup', () => { st.burstT = FLOCK_REST; });
  canvas.addEventListener('pointercancel', () => { st.hoverT = 0; st.burstT = FLOCK_REST; });

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    mat.uniforms.uAspect.value = camera.aspect;
    // Scale follows the smaller screen edge, so the form (and its dots)
    // shrink proportionally on small screens instead of overflowing.
    const base = Math.min(r.width, r.height) / 850;
    const sc = 0.72 * Math.min(Math.max(base, 0.6), 1.1);
    points.scale.setScalar(sc);
    mat.uniforms.uPointScale.value = sc / 0.72;
    // Portrait phones: lift the form up into the upper two-thirds, behind
    // the headline lines — that's where it reads best on mobile.
    points.position.set(0, camera.aspect < 1 ? 0.6 : 0, 0);
  };
  resize();
  new ResizeObserver(resize).observe(canvas);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(canvas);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  // Rotation is integrated frame-by-frame (rotY += speed * dt) instead of
  // multiplied by absolute time — so when the click-flock changes the spin
  // speed, it eases in and out with no visible jump or snap.
  let rotY = 0, offX = 0, offY = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    if (!visible) return;
    const dt = reduced ? 0 : Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    st.hover += (st.hoverT - st.hover) * 0.07;
    // Flock envelope: focusing on press is quick (~1.5s), drifting back
    // to the murmuration on release is a touch calmer — never snappy.
    st.burst += (st.burstT - st.burst) * (st.burst > st.burstT ? 0.01 : 0.006);

    mat.uniforms.uTime.value = t;
    mat.uniforms.uMorphT.value += dt;
    mat.uniforms.uPointer.value.set(pointer.x, pointer.y);
    // Warm (Night) highlight follows faster than the form, leaving a short trail.
    const wk = reduced ? 1 : 0.16;
    warm.x += (pointer.tx - warm.x) * wk;
    warm.y += (pointer.ty - warm.y) * wk;
    const active = warm.down || performance.now() - warm.last < 900;
    const wt = active ? 1 : 0;
    warm.v = reduced ? wt : warm.v + (wt - warm.v) * (wt > warm.v ? 0.12 : 0.03);
    mat.uniforms.uWarmPtr.value.set(warm.x, warm.y);
    mat.uniforms.uWarm.value = warm.v;
    mat.uniforms.uHover.value = st.hover;
    mat.uniforms.uBurst.value = st.burst;

    // Constant base spin; the flock adds a smooth boost that starts and
    // stops with the same gentle envelope as the particles themselves.
    rotY += (0.075 + st.burst * 0.05) * dt;
    // The form leans toward the pointer, heavily damped so it glides.
    offY += (pointer.x * 0.45 - offY) * 0.04;
    offX += (-pointer.y * 0.3 - offX) * 0.04;
    points.rotation.y = rotY + offY;
    points.rotation.x = Math.sin(t * 0.11) * 0.12 + offX;
    renderer.render(scene, camera);
  };
  tick();

  // External trigger (e.g. the "Live reel" chip): pull the drifting flock
  // into focus, hold briefly, then let it drift again.
  window.heroBurst = () => {
    st.hoverT = 1;
    st.burstT = 0;
    setTimeout(() => { st.burstT = FLOCK_REST; st.hoverT = 0; }, 2200);
  };

  /* Color modes: six palettes with a visitor switcher. Default Sunrise. */
  const MODES = {"pre-dawn": {"a": "#D91AFF", "b": "#0008FF", "c": "#C489FF", "ha": "#DAC0FF", "hb": "#486FFD", "glow": ["#486FFD", "#C489FF", "#EADCFF"], "bg": "#F5F1F9", "accent": "#4B1FA8"}, "sunrise": {"a": "#FF29B0", "b": "#9435ED", "c": "#FF90B9", "ha": "#FFC977", "hb": "#CB83FF", "glow": ["#CB83FF", "#FF90B9", "#FFC977"], "bg": "#FAF5ED", "accent": "#A3166E"}, "daytime": {"a": "#66C9FF", "b": "#0000DB", "c": "#60A8E2", "ha": "#B4D8FF", "hb": "#0071C1", "glow": ["#0071C1", "#60A8E2", "#D9EBFF"], "bg": "#F2F6FA", "accent": "#0A3FA8"}, "dusk": {"a": "#66C9FF", "b": "#0000FF", "c": "#2874AD", "ha": "#FFB451", "hb": "#B4D8FF", "glow": ["#FFB451", "#EFC680", "#B4D8FF"], "bg": "#F5F3EE", "accent": "#8A4B00"}, "sunset": {"a": "#F394FF", "b": "#5B24DB", "c": "#DDADFF", "ha": "#FFA577", "hb": "#FF90A1", "glow": ["#FFA577", "#FF90A1", "#DDADFF"], "bg": "#F7F0F6", "accent": "#7A2FB0"}, "night": {"a": "#FFFFFF", "b": "#FFFFFF", "c": "#B6ADFF", "ha": "#AFFFEA", "hb": "#6763E4", "glow": ["#6763E4", "#453BB3", "#29227D"], "bg": "#141E4B", "accent": "#AFFFEA"}};
  const MODE_KEY = 'moomHeroMode';
  const LABELS = { 'pre-dawn': 'Pre-dawn', sunrise: 'Sunrise', daytime: 'Daytime', dusk: 'Dusk', sunset: 'Sunset', night: 'Night' };
  const heroEl = document.querySelector('.hero');
  const UNI = { uColorA: 'a', uColorB: 'b', uColorC: 'c', uColorHotA: 'ha', uColorHotB: 'hb' };
  const WORD_COLORS = {
    'pre-dawn': ['#4B1FA8', '#8A1BA8', '#1F3FBF'],
    sunrise: ['#A3166E', '#6B2BB5', '#B33A12'],
    daytime: ['#0A3FA8', '#005C8F', '#3A2FB8'],
    dusk: ['#8A4B00', '#1F4FA8', '#A3361A'],
    sunset: ['#7A2FB0', '#B0306A', '#A8401A'],
    night: ['#AFFFEA', '#FF8FC8', '#CBB8FF', '#FFB070'],
  };
  let currentMode = 'sunrise', wordIdx = 0;
  const wordEl = document.getElementById('rotator-word');
  function recolorWord(keep) {
    if (!wordEl) return;
    const set = WORD_COLORS[currentMode] || WORD_COLORS.sunrise;
    if (!keep) wordIdx = (wordIdx + 1) % set.length;
    wordEl.style.setProperty('--hm-accent', set[wordIdx % set.length]);
  }
  if (wordEl) new MutationObserver(() => recolorWord(false)).observe(wordEl, { childList: true, characterData: true, subtree: true });
  function setHeroMode(key, persist) {
    const p = MODES[key];
    if (!p) return;
    for (const u in UNI) mat.uniforms[u].value.set(p[UNI[u]]);
    mat.blending = key === 'night' ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.needsUpdate = true;
    mat.uniforms.uWarmOn.value = key === 'night' ? 1 : 0;
    currentMode = key; recolorWord(true);
    if (heroEl) {
      heroEl.dataset.theme = key === 'night' ? 'dark' : 'light';
      heroEl.dataset.heroMode = key;
      heroEl.style.setProperty('--hm-bg', p.bg);
      heroEl.style.setProperty('--hm-accent', p.accent);
      heroEl.style.setProperty('--hm-glow', 'radial-gradient(ellipse at 64% 65%, ' + p.glow[0] + '55 0%, ' + p.glow[1] + '35 26%, ' + p.glow[2] + '18 45%, transparent 72%)');
    }
    document.querySelectorAll('.hero-modes [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === key)));
    const tg = document.querySelector('.hero-modes .hm-toggle');
    if (tg) {
      tg.querySelector('.hm-current-dot').style.background = 'linear-gradient(135deg,' + p.a + ',' + p.b + ')';
      tg.querySelector('.hm-current-label').textContent = LABELS[key];
      tg.setAttribute('aria-label', 'Color mode: ' + LABELS[key] + '. Show all modes');
    }
    window.dispatchEvent(new Event('resize'));
    if (persist) { try { localStorage.setItem(MODE_KEY, key); } catch (e) {} }
  }
  window.setHeroMode = setHeroMode;
  const hmWrap = document.querySelector('.hero-modes');
  const hmToggle = hmWrap && hmWrap.querySelector('.hm-toggle');
  function setOpen(open, focusToggle) {
    if (!hmWrap) return;
    hmWrap.classList.toggle('is-open', open);
    hmToggle.setAttribute('aria-expanded', String(open));
    hmWrap.querySelectorAll('.hm-options button').forEach(b => { b.tabIndex = open ? 0 : -1; });
    if (open) { const cur = hmWrap.querySelector('.hm-options [aria-pressed="true"]'); if (cur) cur.focus(); }
    else if (focusToggle) hmToggle.focus();
  }
  if (hmWrap) {
    hmToggle.addEventListener('click', () => setOpen(!hmWrap.classList.contains('is-open')));
    hmWrap.querySelectorAll('.hm-options [data-mode]').forEach(b => b.addEventListener('click', () => { setHeroMode(b.dataset.mode, true); setOpen(false, true); }));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && hmWrap.classList.contains('is-open')) setOpen(false, true); });
    document.addEventListener('click', e => { if (!hmWrap.contains(e.target)) setOpen(false); });
    setOpen(false);
  }
  let startMode = 'sunrise';
  try { const m = localStorage.getItem(MODE_KEY); if (m && MODES[m]) startMode = m; } catch (e) {}
  setHeroMode(startMode, false);

  /* ---------------------------------------------------------
     Shape customizer — live levers for tuning the hero form.
     Settings persist in localStorage; "Copy settings" gives you
     the exact JSON to hand back.
     --------------------------------------------------------- */
  const DEFAULTS = { density: 30, rest: 1, reach: 1, swirl: 1.65, size: 0.65 };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('shapeSettings_v2') || '{}'); } catch (e) {}
  const cfg = Object.assign({}, DEFAULTS, saved);

  function applyCfg(rebuild) {
    FLOCK_REST = cfg.rest;
    st.burstT = FLOCK_REST;
    mat.uniforms.uReach.value = cfg.reach;
    mat.uniforms.uSwirl.value = cfg.swirl;
    mat.uniforms.uSizeMul.value = cfg.size;
    if (rebuild) {
      const old = points.geometry;
      points.geometry = buildGeo(Math.round(cfg.density));
      old.dispose();
    }
  }
  applyCfg(true);

  const tuner = document.createElement('div');
  tuner.className = 'shape-tuner';
  tuner.innerHTML = `
    <button class="shape-tuner-btn" type="button" aria-label="Open shape settings">✦ Shape</button>
    <div class="shape-tuner-panel" hidden>
      <div class="stp-title">Hero shape</div>
      <label>Dot density <output></output><input type="range" min="24" max="48" step="2" data-k="density"></label>
      <label>Flock at rest <output></output><input type="range" min="0" max="1" step="0.05" data-k="rest"></label>
      <label>Flock spread <output></output><input type="range" min="0" max="2" step="0.05" data-k="reach"></label>
      <label>Swirl / wiggle <output></output><input type="range" min="0" max="2" step="0.05" data-k="swirl"></label>
      <label>Dot size <output></output><input type="range" min="0.5" max="1.6" step="0.05" data-k="size"></label>
      <div class="stp-actions">
        <button type="button" class="stp-copy">Copy settings</button>
        <button type="button" class="stp-reset">Reset</button>
      </div>
      <div class="stp-note" hidden>Copied — paste it in the chat</div>
    </div>`;
  document.body.appendChild(tuner);

  const panel = tuner.querySelector('.shape-tuner-panel');
  tuner.querySelector('.shape-tuner-btn').addEventListener('click', () => {
    panel.hidden = !panel.hidden;
  });

  panel.querySelectorAll('input[type="range"]').forEach((inp) => {
    const k = inp.dataset.k;
    const out = inp.parentElement.querySelector('output');
    inp.value = cfg[k];
    out.textContent = cfg[k];
    inp.addEventListener('input', () => {
      cfg[k] = parseFloat(inp.value);
      out.textContent = inp.value;
      applyCfg(k === 'density');
      localStorage.setItem('shapeSettings_v2', JSON.stringify(cfg));
    });
  });

  panel.querySelector('.stp-copy').addEventListener('click', () => {
    const note = panel.querySelector('.stp-note');
    const txt = JSON.stringify(cfg);
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 2000);
  });
  panel.querySelector('.stp-reset').addEventListener('click', () => {
    Object.assign(cfg, DEFAULTS);
    panel.querySelectorAll('input[type="range"]').forEach((inp) => {
      inp.value = cfg[inp.dataset.k];
      inp.parentElement.querySelector('output').textContent = inp.value;
    });
    applyCfg(true);
    localStorage.removeItem('shapeSettings_v2');
  });
}
