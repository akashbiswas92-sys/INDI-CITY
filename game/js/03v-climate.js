/* =========================================================================
   LVS.Climate — 🌦 weather, seasons and gravity; LVS.Props — loose things
   - Each city has its own year (monthly highs, lows and rainy days, rounded
     long-term averages): Mumbai's June–September monsoon, Jaipur's dust and
     dry heat, Varanasi's January fog. The weather is drawn from the month
     you're in, changes every few game hours and blends over.
   - The sun follows the real sky for the city's latitude, month and hour.
   - Rain, storms with thunder, fog, haze and dust; streets get wet, dry out
     after, and are slippery to drive on; the wind moves the rain and props.
   - A month passes every 3 game days, or pick month and weather yourself.
   - Gravity is Earth's 9.81 m/s² (the jump keeps the height it had); the
     old, snappier 18 and the Moon are there to choose.
   Called by daylight() in js/06d-population.js, which sets the light first.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Climate = (function () {
  var MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var CITY = {
    mumbai: { name: "Mumbai", lat: 18.9, hi: [31, 31, 33, 33, 34, 32, 30, 30, 31, 34, 34, 32], lo: [17, 18, 21, 24, 27, 26, 25, 25, 24, 23, 21, 18], rain: [0, 0, 0, 0, 1, 14, 23, 21, 14, 3, 1, 0], fog: 0, dust: 0, wind: 4 },
    jaipur: { name: "Jaipur", lat: 26.9, hi: [22, 26, 32, 37, 40, 40, 35, 33, 34, 34, 29, 24], lo: [8, 11, 16, 22, 26, 27, 26, 25, 23, 19, 13, 9], rain: [1, 1, 1, 1, 2, 4, 11, 11, 5, 1, 0, 0], fog: 0.08, dust: 0.3, wind: 3 },
    varanasi: { name: "Varanasi", lat: 25.3, hi: [23, 27, 33, 39, 40, 39, 34, 33, 33, 33, 29, 25], lo: [9, 12, 17, 22, 26, 28, 26, 26, 25, 21, 14, 10], rain: [1, 1, 1, 1, 2, 6, 14, 13, 9, 2, 0, 0], fog: 0.45, dust: 0.08, wind: 2 },
    amritsar: { name: "Amritsar", lat: 31.6, hi: [18, 22, 27, 34, 39, 39, 35, 34, 34, 32, 27, 21], lo: [4, 7, 11, 17, 22, 25, 26, 25, 23, 16, 9, 5], rain: [2, 3, 3, 2, 2, 5, 9, 8, 4, 1, 1, 1], fog: 0.5, dust: 0.12, wind: 2 }
  };
  // cloud cover, rain, fog (added density), dust, wind ×
  var KINDS = {
    clear: { icon: "☀️", name: "Clear", c: 0.05, r: 0, f: 0, d: 0, w: 0.7 }, cloudy: { icon: "⛅", name: "Cloudy", c: 0.55, r: 0, f: 0.0003, d: 0, w: 1 },
    haze: { icon: "🌫", name: "Haze", c: 0.25, r: 0, f: 0.0022, d: 0.25, w: 0.4 }, fog: { icon: "🌁", name: "Fog", c: 0.75, r: 0, f: 0.02, d: 0, w: 0.2 },
    rain: { icon: "🌧", name: "Rain", c: 0.92, r: 0.55, f: 0.0028, d: 0, w: 1.6 }, storm: { icon: "⛈", name: "Thunderstorm", c: 1, r: 1, f: 0.006, d: 0, w: 3 }, dust: { icon: "🌪", name: "Dust storm", c: 0.6, r: 0, f: 0.011, d: 1, w: 3.4 }
  };
  var GRAV = { earth: { n: "Earth 9.81", g: 9.81 }, arcade: { n: "Arcade 18", g: 18 }, moon: { n: "Moon 1.62", g: 1.62 } };
  var set = { month: -1, kind: "auto", grav: "earth", on: true };
  try { var sv = JSON.parse(localStorage.getItem("lvs-climate") || "{}"); if (sv.month >= -1 && sv.month < 12) set.month = sv.month; if (KINDS[sv.kind]) set.kind = sv.kind; if (GRAV[sv.grav]) set.grav = sv.grav; if (sv.on === false) set.on = false; } catch (e) {}
  function save() { try { localStorage.setItem("lvs-climate", JSON.stringify(set)); } catch (e) {} }

  var st = null, city = "mumbai", kind = "clear", now = { c: 0.05, r: 0, f: 0, d: 0, w: 0.7 }, wet = 0, night = 0, nextH = -1, flash = 0, boltT = 6, windA = 0.6, dome = null, bits = null, envI = null, sunV = null, rain = null, pill = null, m0 = new Date().getMonth(), hourF = 12, wetCache = new Map(), BASE_FOG = 0.0012;
  function clock() { return LVS.Population && LVS.Population.clock || { min: 720, day: 1 }; }
  function month() { return set.month >= 0 ? set.month : (m0 + Math.floor((clock().day - 1) / 3)) % 12; }
  function pick(rnd) {
    var C = CITY[city], m = month(), x = rnd === undefined ? Math.random() : rnd, h = clock().min / 60, wetP = C.rain[m] / 30, winter = m === 11 || m <= 1, dry = m >= 3 && m <= 5;
    if (x < wetP) return x < wetP * 0.3 ? "storm" : "rain"; x = (x - wetP) / (1 - wetP);
    if (winter && x < C.fog) return h < 10.5 || h > 21 ? "fog" : "haze";
    if (dry && x < C.dust) return x < C.dust * 0.4 ? "dust" : "haze";
    return x > 1 - (0.12 + wetP * 0.8) ? "cloudy" : x > 0.8 ? "haze" : "clear";
  }
  function temp() { var C = CITY[city], m = month(), h = clock().min / 60, k = 0.5 + 0.5 * Math.cos((h - 14.5) / 24 * 2 * Math.PI); return Math.round(C.lo[m] + (C.hi[m] - C.lo[m]) * k - now.r * 4 - now.c); }
  function gravity() { return GRAV[set.grav].g; }
  function jump() { return Math.sqrt(2 * gravity() * (set.grav === "moon" ? 3.2 : 1.36)) * (LVS.Sand ? LVS.Sand.spring() : 1); }
  function wind() { var s = set.on ? CITY[city].wind * now.w * (1 + 0.35 * Math.sin((st ? st.elapsed : 0) * 0.7) * Math.sin((st ? st.elapsed : 0) * 0.23)) : 0; return { x: Math.cos(windA) * s, z: Math.sin(windA) * s, s: s }; }
  function grip() { return set.on ? 1 - 0.38 * wet : 1; }

  /* ---------------- the sky: blue by the sun's height, drifting clouds lit from the sun's side, stars, lightning ---------------- */
  function makeSky() {
    var low = LVS.Quality && LVS.Quality.effective() === "low";
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, defines: { OCT: low ? 3 : 5 },
      uniforms: { t: { value: 0 }, cover: { value: 0 }, lit: { value: 1 }, haze: { value: 0 }, dark: { value: 0 }, real: { value: 0 }, flash: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, wnd: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying vec3 d; uniform float t, cover, lit, haze, dark, flash, real; uniform vec3 tint, sun; uniform vec2 wnd;" +
        "float h(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }" +
        "float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }" +
        "float fb(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<OCT;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=0.5; } return s; }" +
        "void main(){ vec3 v=normalize(d); float up=max(v.y,0.0), day=lit, sd=max(dot(v,sun),0.0), low=(1.0-smoothstep(0.1,0.5,sun.y))*smoothstep(0.02,0.3,day);" +
        // clear air
        " vec3 zen=mix(vec3(0.006,0.010,0.030),vec3(0.055,0.170,0.500),day), hor=mix(vec3(0.020,0.028,0.060),vec3(0.420,0.600,0.820),day);" +
        " zen=mix(zen,mix(vec3(0.004,0.007,0.022),vec3(0.115,0.265,0.560),day),real); hor=mix(hor,mix(tint,vec3(0.40,0.56,0.74)*day,0.35),real);" +      // (the real places: a softer blue, milky towards the horizon)
        " hor=mix(hor,vec3(0.95,0.50,0.24),low*(0.25+0.75*pow(sd,3.0))); vec3 c=mix(hor,zen,pow(up,0.45));" +
        " c+=vec3(1.0,0.90,0.70)*(pow(sd,8.0)*0.10+pow(sd,90.0)*0.35)*day; float disc=smoothstep(0.99965,0.9998,sd)*step(0.05,day); c+=vec3(6.0,5.4,4.4)*disc*day;" +
        " vec2 sp=vec2(atan(v.z,v.x)*90.0,asin(v.y)*90.0), g=floor(sp); c+=step(0.985,h(g+3.7))*smoothstep(0.14,0.02,length(fract(sp)-0.5))*(1.0-day)*(1.0-day)*step(0.05,v.y)*(0.6+0.4*sin(t*3.0+h(g)*40.0));" +
        // clouds: a layer that drifts with the wind and slowly changes shape
        " vec2 p=v.xz/(up+0.14)*1.5+wnd; vec2 q=p+0.5*vec2(fb(p*0.6+t*0.006),fb(p*0.6+5.2-t*0.005)); float f=fb(q), th=mix(0.60,0.14,cover), k=smoothstep(th,th+0.20,f);" +
        " float fs=fb(q+sun.xz*0.22+vec2(0.03)); float shade=clamp((f-fs)*2.6+0.62,0.0,1.0), thick=smoothstep(th+0.05,th+0.5,f);" +
        " vec3 lc=mix(vec3(1.0,0.98,0.95),vec3(1.0,0.66,0.42),low), cl=mix(vec3(0.40,0.45,0.54),lc,shade)*mix(1.0,0.62,thick*cover); cl*=mix(0.035,1.0,day);" +
        // rain cloud: slate, darker underneath, rolling
        " vec3 st=mix(vec3(0.085,0.098,0.120),vec3(0.27,0.30,0.34),clamp(fb(q*1.7+wnd*0.6)*1.5-0.25,0.0,1.0))*mix(0.06,1.0,day); cl=mix(cl,st,dark);" +
        " c=mix(c,cl,k*smoothstep(0.0,0.10,v.y)*0.96); c=mix(c,cl,dark*0.85*smoothstep(0.0,0.1,v.y));" +
        " float ed=1.0-smoothstep(-0.01,0.16,v.y); c=mix(c,mix(tint,hor*mix(1.0,0.45,dark),0.35),ed*0.8*(1.0-0.3*low)); c=mix(c,tint,clamp(haze*(1.35-v.y*1.1),0.0,1.0)); c=mix(c,tint,real*(1.0-smoothstep(0.012,0.24,v.y)*(1.0-0.45*exp(-max(v.y,0.0)*5.0))));" +
        " c+=flash*vec3(0.55,0.6,0.75)*(0.35+0.65*f); gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}"
    });
    dome = new THREE.Mesh(new THREE.SphereGeometry(2700, 32, 18), m); dome.renderOrder = -10; dome.frustumCulled = false; dome.name = "climate-sky"; dome.userData.noEdit = true; dome.raycast = function () {}; st.scene.add(dome);
  }
  /* what the wind carries: leaves and bits of paper on a breezy day, sand in a dust storm */
  function makeBits() {
    var N = LVS.Quality && LVS.Quality.effective() === "low" ? 60 : 160, a = new Float32Array(N * 3), k = new Float32Array(N); for (var i = 0; i < N; i++) { a.set([Math.random(), Math.random(), Math.random()], i * 3); k[i] = Math.random(); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.setAttribute("k", new THREE.BufferAttribute(k, 1));
    var m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, gy: { value: 0 }, t: { value: 0 }, o: { value: 0 }, dust: { value: 0 }, day: { value: 1 }, px: { value: 600 } },
      vertexShader: "attribute float k; uniform vec3 cam, off; uniform float gy, t, o, px; varying float f, kk; void main(){ vec3 b=vec3(36.0,1.0,36.0); vec3 p=mod(position*b+off*(0.6+0.8*k)-cam,b)-b*0.5+cam; p.y=gy+0.1+position.y*position.y*4.5+0.5*sin(t*(1.5+k*2.0)+k*40.0)*position.y; vec4 mv=viewMatrix*vec4(p,1.0); kk=k; f=step(k,o)*smoothstep(0.6,2.0,-mv.z)*(1.0-smoothstep(12.0,18.0,distance(p.xz,cam.xz))); gl_Position=projectionMatrix*mv; gl_PointSize=px*(0.05+0.05*k)*(0.55+0.45*sin(t*9.0+k*60.0))/max(0.5,-mv.z); }",
      fragmentShader: "varying float f, kk; uniform float dust, day; void main(){ vec2 q=gl_PointCoord-0.5; if(abs(q.x)+abs(q.y)*1.7>0.5) discard; vec3 c=kk<0.45?vec3(0.24,0.20,0.06):kk<0.8?vec3(0.13,0.20,0.05):vec3(0.62,0.60,0.54); c=mix(c,vec3(0.50,0.33,0.17),dust); gl_FragColor=vec4(c*(0.08+0.92*day),f);\n#include <colorspace_fragment>\n}" });
    bits = new THREE.Points(g, m); bits.frustumCulled = false; bits.visible = false; bits.renderOrder = 19; bits.name = "climate-bits"; bits.userData.noEdit = true; bits.raycast = function () {}; st.scene.add(bits);
  }
  // how much the clouds hide the sun just now (0..1): it comes and goes as they pass
  function veil() { var a = st.elapsed * (0.05 + 0.012 * wind().s), v = 0.5 + 0.3 * Math.sin(a) + 0.2 * Math.sin(a * 2.3 + 1.7) + 0.15 * Math.sin(a * 0.41 + 4); return Math.max(0, Math.min(1, (v - 0.75 + now.c * 0.9) * 2.2)) * Math.min(1, 0.35 + now.c); }
  // how dark the day has gone under rain cloud (0..1)
  function gloom() { return Math.min(1, now.r * 1.15 + Math.max(0, now.c - 0.8) * 0.6) * (now.f > 0.012 ? 0.3 : 1); }
  function makeRain() {
    var N = LVS.Quality && LVS.Quality.effective() === "low" ? 900 : 2600, a = new Float32Array(N * 6), e = new Float32Array(N * 2);
    for (var i = 0; i < N; i++) { var x = Math.random(), y = Math.random(), z = Math.random(); a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.setAttribute("e", new THREE.BufferAttribute(e, 1));
    var m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { cam: { value: new THREE.Vector3() }, fall: { value: new THREE.Vector3() }, w: { value: new THREE.Vector2() }, o: { value: 0 }, col: { value: new THREE.Color(0.75, 0.8, 0.88) } },
      vertexShader: "attribute float e; uniform vec3 cam, fall; uniform vec2 w; varying float f; void main(){ vec3 b=vec3(26.0,15.0,26.0); vec3 p=mod(position*b+fall-cam,b)-b*0.5; p+=cam; p.xz-=w*e*0.045; p.y+=e*0.5; f=(1.0-e*0.8)*(1.0-smoothstep(8.0,13.0,distance(p.xz,cam.xz))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }",
      fragmentShader: "varying float f; uniform float o; uniform vec3 col; void main(){ gl_FragColor=vec4(col,o*f);\n#include <colorspace_fragment>\n}" });
    rain = new THREE.LineSegments(g, m); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 20; rain.name = "climate-rain"; rain.userData.noEdit = true; rain.raycast = function () {}; st.scene.add(rain);
  }

  /* ---------------- sound ---------------- */
  var au = null;
  function sound() {
    if (!au) { if (now.r < 0.05 && wind().s < 3 || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : true)) return; try { var AC = window.AudioContext || window.webkitAudioContext, c = new AC(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = "bandpass"; f.frequency.value = 1400; f.Q.value = 0.35; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); var s2 = c.createBufferSource(), f2 = c.createBiquadFilter(), g2 = c.createGain(); s2.buffer = b; s2.loop = true; s2.playbackRate.value = 0.7; f2.type = "bandpass"; f2.frequency.value = 320; f2.Q.value = 0.9; g2.gain.value = 0; s2.connect(f2); f2.connect(g2); g2.connect(c.destination); s2.start(); au = { c: c, b: b, g: g, wg: g2, wf: f2 }; } catch (e) { au = { dead: true }; } }
    if (au.dead) return; var v = document.hidden || st.appMode !== "game" || !set.on ? 0 : now.r * (indoors() ? 0.025 : 0.07); au.g.gain.setTargetAtTime(v, au.c.currentTime, 0.4); var ws = wind().s; au.wg.gain.setTargetAtTime(document.hidden || st.appMode !== "game" || !set.on ? 0 : Math.max(0, Math.min(0.14, (ws - 2) * 0.013)) * (indoors() ? 0.3 : 1), au.c.currentTime, 0.6); au.wf.frequency.setTargetAtTime(220 + ws * 30, au.c.currentTime, 0.8);      // the wind moans higher as it rises
  }
  function thunder(delay) { if (!au || au.dead) return; try { var c = au.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay; s.buffer = au.b; s.loop = true; f.type = "lowpass"; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(50, t + 3); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 3.4); s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + 3.6); } catch (e) {} }
  // (🎬 a studio's stage counts as indoors: no rain or blown dust on it, js/01d-studioplace.js)
  function indoors() { return !!((LVS.StudioPlace && LVS.StudioPlace.active()) || (LVS.Interiors && LVS.Interiors.where()) || (LVS.City && LVS.City.indoor && LVS.City.indoor()) || (LVS.Civic && LVS.Civic.indoor && LVS.Civic.indoor()) || (LVS.Blocks && LVS.Blocks.indoor && LVS.Blocks.indoor())); }

  /* ---------------- light: after daylight() has set the hour's ---------------- */
  function light(f, sun, sc, ren) {
    if (!st) return; night = 1 - f; if (!set.on) { if (envI !== null) sc.environmentIntensity = envI; if (sc.fog && sc.fog.density !== 0.09) sc.fog.density = BASE_FOG; return; }
    var dim = 1 - 0.86 * Math.min(1, now.c * now.c + now.d * 0.5 + Math.min(0.5, now.f * 25));
    if (sun) {
      sun.intensity *= Math.max(0.05, dim * (1 - 0.55 * veil()) * (1 - 0.55 * gloom())); if (now.d > 0.1) sun.color.lerp(new THREE.Color(1, 0.72, 0.42), now.d * 0.6);
      var h = clock().min / 60, dec = -23.44 * Math.cos((month() + 0.85) / 12 * 2 * Math.PI) * Math.PI / 180, lat = CITY[city].lat * Math.PI / 180, H = (h - 12.3) * Math.PI / 12, sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), sx = -Math.cos(dec) * Math.sin(H), sz = Math.sin(lat) * Math.cos(dec) * Math.cos(H) - Math.cos(lat) * Math.sin(dec);
      if (f < 0.12) { sx = 0.35; sy = 0.8; sz = 0.45; }                    // the moon
      sy = Math.max(0.2, sy); var l = 107 / Math.hypot(sx, sy, sz); (sunV || (sunV = new THREE.Vector3())).set(sx, sy, sz).normalize(); LVS.World.setSunOffset(sx * l, sy * l, sz * l);
    }
    // under rain cloud the whole day goes dark, not only the sun; what little light there is is grey
    var gl = gloom(); ren.toneMappingExposure *= (1 + 0.06 * now.c) * (1 - 0.2 * gl); if (envI === null) envI = sc.environmentIntensity === undefined ? 1 : sc.environmentIntensity; sc.environmentIntensity = envI * (1 - 0.1 * now.c) * (1 - 0.5 * gl) * (1 - 0.35 * now.d);
    if (sc.fog && sc.fog.density !== 0.09) {                                // (0.09: under water, js/03o-swim.js)
      sc.fog.density = BASE_FOG + now.f + (LVS.Bharat && LVS.Bharat.current() ? 0.0011 : 0);
      var k = (0.12 + 0.88 * f) * (1 - 0.52 * gl), g = new THREE.Color(0.62 * k, 0.65 * k, 0.69 * k).lerp(new THREE.Color(0.72 * k, 0.5 * k, 0.3 * k), Math.min(1, now.d)); sc.fog.color.lerp(g, Math.min(1, now.c * 0.55 + now.f * 60 + now.d));
    }
    if (LVS.Streets) LVS.Streets.light(f, sun, sc, ren, now, gl, sunV ? sunV.y : 1);      // the real places' own air (js/03yc-streets.js)
  }
  function wetten() {
    var refs = st.worldRefs || {}, L = [refs.road && refs.road.material, refs.paverMat].concat(LVS.Bharat ? LVS.Bharat.wetMaterials() : []);
    L.forEach(function (m) { if (!m || m.roughness === undefined) return; var o = wetCache.get(m); if (!o) { o = { r: m.roughness, c: m.color.clone() }; wetCache.set(m, o); } if (LVS.Gloss) LVS.Gloss.add(m, "wet"); m.roughness = o.r * (1 - 0.72 * wet); m.color.copy(o.c).multiplyScalar(1 - 0.42 * wet); });
  }
  var slow = 0;
  function update(dt) {
    if (!st) return; var c = clock(), abs = c.day * 24 + c.min / 60;
    if (nextH < 0 || abs >= nextH || abs < nextH - 12) { nextH = abs + 2 + Math.random() * 3; if (set.kind === "auto") kind = pick(); windA += (Math.random() - 0.5) * 0.9; }
    if (set.kind !== "auto") kind = set.kind;
    var K = set.on ? KINDS[kind] : KINDS.clear, a = 1 - Math.exp(-dt / 7); ["c", "r", "f", "d", "w"].forEach(function (k) { now[k] += (K[k] - now[k]) * a; });
    if (!set.on) now.c = now.r = now.f = now.d = 0;
    wet = Math.max(0, Math.min(1, wet + (now.r > 0.08 ? now.r * dt / 14 : -dt / (60 + 60 * now.c))));
    flash = Math.max(0, flash - dt * 4.5);
    if (kind === "storm" && now.r > 0.5 && set.on && (boltT -= dt) < 0) { boltT = 5 + Math.random() * 14; flash = 1; thunder(0.4 + Math.random() * 2.5); }
    var cp = st.camera.position, W = wind(), u = dome.material.uniforms; dome.visible = set.on && !(st.scene.fog && st.scene.fog.density === 0.09); dome.position.copy(cp);
    u.t.value = st.elapsed; u.cover.value = now.c; u.dark.value = gloom(); u.real.value = LVS.Streets && LVS.Streets.here() ? 1 : 0; if (sunV) u.sun.value.copy(sunV); u.lit.value = 1 - night; u.flash.value = flash; u.haze.value = Math.min(1, now.f * 45 + now.d * 0.7); if (st.scene.fog) { u.tint.value.copy(st.scene.fog.color); if (u.real.value) u.tint.value.convertSRGBToLinear(); } u.wnd.value.x -= (W.x + Math.cos(windA) * 2.5) * dt * 0.0045; u.wnd.value.y -= (W.z + Math.sin(windA) * 2.5) * dt * 0.0045;
    rain.visible = now.r > 0.03 && !indoors() && cp.y > 0;
    if (rain.visible) { u = rain.material.uniforms; u.cam.value.copy(cp); u.fall.value.x += W.x * dt; u.fall.value.z += W.z * dt; u.fall.value.y -= 9 * dt; ["x", "y", "z"].forEach(function (k, i) { u.fall.value[k] %= [26, 15, 26][i]; }); u.w.value.set(W.x, W.z); u.o.value = (0.16 + 0.3 * now.r) * (0.35 + 0.65 * (1 - night)); }
    var bl = Math.max(0, Math.min(1, (W.s - 3) / 6)) * (1 - 0.7 * now.r) + now.d; bits.visible = set.on && bl > 0.02 && !indoors() && cp.y > 0;
    if (bits.visible) { u = bits.material.uniforms; var gy = LVS.Physics.groundY(st.player.x, st.player.z, 0, st.player.y); u.cam.value.copy(cp); u.gy.value += (gy - u.gy.value) * Math.min(1, dt * 3); u.off.value.x += W.x * dt * 0.8; u.off.value.z += W.z * dt * 0.8; u.t.value = st.elapsed; u.o.value = Math.min(1, bl); u.dust.value = now.d; u.day.value = (1 - night) * (1 - 0.5 * gloom()); u.px.value = st.renderer.domElement.height; }
    var wm = LVS.Bharat && LVS.Bharat.waterMat(); if (wm && wm.uniforms) { if (wm.userData.chop === undefined) wm.userData.chop = wm.uniforms.uChop.value; wm.uniforms.uChop.value = wm.userData.chop * (0.6 + 0.09 * W.s); }      // the wind on the water
    if ((slow -= dt) < 0) { slow = 0.4; wetten(); sound(); showPill(); }
  }
  function showPill() {
    if (!pill) { var row = document.querySelector("#hud-top .hud-row"); if (!row) return; pill = document.createElement("div"); pill.id = "weather-pill"; pill.className = "pill-stat"; pill.style.color = "#fff"; pill.style.cursor = "pointer"; pill.onclick = function () { if (LVS.Bharat) LVS.Bharat.toggle(true); }; row.insertBefore(pill, row.firstChild); }
    pill.style.display = set.on ? "" : "none"; pill.textContent = KINDS[kind].icon + " " + temp() + "°C · " + MON[month()].slice(0, 3);
  }
  function controls(box) {
    function sel(id, label, opts, v) { return "<label style='display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0;font:500 13px system-ui'>" + label + "<select data-k='" + id + "' style='flex:0 0 58%;padding:7px;border-radius:9px;background:#2a2640;color:#fff;border:1px solid rgba(255,255,255,.25);font:500 13px system-ui'>" + opts.map(function (o) { return "<option value='" + o[0] + "'" + (String(o[0]) === String(v) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>"; }
    box.innerHTML = "<div style='font:700 14px system-ui;margin:12px 0 4px'>Weather and gravity</div>" +
      sel("kind", "Weather", [["auto", "By season"]].concat(Object.keys(KINDS).map(function (k) { return [k, KINDS[k].icon + " " + KINDS[k].name]; }), [["off", "Off (always fair)"]]), set.on ? set.kind : "off") +
      sel("month", "Month", [[-1, "Passes with time"]].concat(MON.map(function (m, i) { return [i, m]; })), set.month) + sel("grav", "Gravity", Object.keys(GRAV).map(function (k) { return [k, GRAV[k].n + " m/s²"]; }), set.grav);
    box.insertAdjacentHTML("beforeend", sel("gloss", "Reflections", [["on", "On"], ["off", "Off"]], LVS.Gloss.on() ? "on" : "off") + (LVS.Quality.effective() === "low" ? "<div style='font:400 12px system-ui;opacity:.75'>Shadows and street reflections need Medium or High in ⚙ Graphics.</div>" : ""));
    Array.prototype.forEach.call(box.querySelectorAll("select"), function (s) { s.onchange = function () { if (s.dataset.k === "gloss") return LVS.Gloss.set(s.value === "on"); choose(s.dataset.k, s.value); }; });
  }
  function choose(k, v) { if (k === "kind") { set.on = v !== "off"; set.kind = v === "off" ? "auto" : v; } else set[k] = k === "month" ? +v : v; if (k !== "grav") { kind = set.kind === "auto" ? pick() : set.kind; nextH = clock().day * 24 + clock().min / 60 + 3; } save(); }
  function snap() { var K = KINDS[kind]; ["c", "r", "f", "d", "w"].forEach(function (k) { now[k] = K[k]; }); wet = now.r > 0.1 ? 1 : 0; }
  function arrive(key) { city = CITY[key] ? key : "mumbai"; if (set.kind === "auto") kind = pick(); snap(); nextH = clock().day * 24 + clock().min / 60 + 3; }
  function init(state) { st = state; makeSky(); makeBits(); makeRain(); kind = set.kind === "auto" ? pick() : set.kind; }
  return { indoors: indoors, init: init, update: update, light: light, gravity: gravity, jump: jump, wind: wind, grip: grip, wet: function () { return wet; }, night: function () { return Math.max(night, set.on ? 0.5 * gloom() : 0); }, gloom: gloom, month: month, temp: temp, arrive: arrive, controls: controls, choose: choose, snap: snap, pick: pick, kind: function () { return kind; }, CITY: CITY, KINDS: KINDS,
    describe: function () { return KINDS[kind].name.toLowerCase() + ", about " + temp() + " °C, " + MON[month()] + " in " + CITY[city].name; } };
})();

/* Loose things that obey gravity, wind, walls and water: footballs, clay pots, crates, buckets. Walk or drive into them. */
LVS.Props = (function () {
  var st = null, L = [], G = {}, V = null, Q = null;
  var KIND = [{ k: "ball", r: 0.12, m: 0.43, e: 0.72, roll: 0.35, drag: 0.09, float: 0.9 }, { k: "pot", r: 0.24, m: 3, e: 0.2, roll: 1.6, drag: 0.02, float: 0.4 }, { k: "crate", r: 0.28, m: 6, e: 0.12, roll: 5, drag: 0.02, float: 0.6 }, { k: "bucket", r: 0.2, m: 0.8, e: 0.35, roll: 2, drag: 0.07, float: 0.8 }];
  function make(kd) {
    if (!G.ball) { G.ball = [new THREE.IcosahedronGeometry(0.12, 2), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 })]; G.pot = [new THREE.LatheGeometry([[0, -0.24], [0.14, -0.23], [0.24, -0.04], [0.2, 0.12], [0.1, 0.18], [0.13, 0.24]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 14), new THREE.MeshStandardMaterial({ color: 0xb5603a, roughness: 0.9, side: THREE.DoubleSide })]; G.crate = [new THREE.BoxGeometry(0.56, 0.56, 0.56), new THREE.MeshStandardMaterial({ color: 0x9a7244, roughness: 0.9 })]; G.bucket = [new THREE.CylinderGeometry(0.2, 0.15, 0.38, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f6fb0, roughness: 0.5, side: THREE.DoubleSide })]; }
    var m = new THREE.Mesh(G[kd.k][0], G[kd.k][1]); m.castShadow = true; m.userData.noEdit = true; return m;
  }
  function clear() { L.forEach(function (o) { st.scene.remove(o.mesh); }); L.length = 0; }
  function add(k, x, y, z) { var kd = KIND.filter(function (q) { return q.k === k; })[0]; var o = { d: kd, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, mesh: make(kd), still: 0 }; o.mesh.position.set(x, y, z); st.scene.add(o.mesh); L.push(o); return o; }
  function place(c) { if (!st) return; clear(); if (c && LVS.Streets && LVS.Streets.here()) { LVS.Streets.loose().forEach(function (q) { add(q[0], q[1], LVS.Physics.groundY(q[1], q[2]) + 0.4, q[2]); }); return; } if (!c) c = { x: -12.3, z: 6 }; var home = !c.y && c.x === -12.3 && LVS.Bayfront; for (var i = 0; i < 14; i++) { var a = i * 2.4, r = 3 + i * 0.75, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (home) { var hs = LVS.Bayfront.loose(i); x = hs.x; z = hs.z; } if (LVS.Islands && !LVS.Islands.stand(x, z)) continue; var q = LVS.Physics.resolveCircle(x, z, 0.3); add(KIND[i % 4].k, q.x, LVS.Physics.groundY(q.x, q.z) + 1, q.z); } }
  function hit(o, x, z, r, vx, vz, m) {
    var dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), R = r + o.d.r; if (d >= R || d < 1e-4) return; dx /= d; dz /= d; o.x = x + dx * R; o.z = z + dz * R;
    var rel = (vx - o.vx) * dx + (vz - o.vz) * dz; if (rel <= 0) return; var j = rel * (1 + o.d.e) * m / (m + o.d.m); o.vx += dx * j; o.vz += dz * j; o.vy += Math.min(3, j * 0.22); o.still = 0;
  }
  var lp = null;
  function step(o, dt, g, W) {
    var gy = LVS.Physics.groundY(o.x, o.z, 0, o.y), sea = LVS.Islands && LVS.Islands.sea && LVS.Islands.sea(o.x, o.z), k = o.d; o.vy -= g * dt;
    if (sea) { gy = -8; var sub = Math.max(0, Math.min(1, (0 - (o.y - k.r)) / (2 * k.r))); o.vy += g * sub * (1 + k.float) * dt; var wd = Math.pow(0.12, dt * sub); o.vx *= wd; o.vy *= wd; o.vz *= wd; }
    var ax = W.x - o.vx, az = W.z - o.vz, s = Math.hypot(ax, az), f = k.drag * s / k.m * 0.12 * dt; if (o.still < 1 || W.s > 6) { o.vx += ax * f; o.vz += az * f; }
    var nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, r = LVS.Physics.resolveCircle(nx, nz, k.r, Math.max(0, o.y - k.r - gy));
    if (r.hit) { var px = r.x - nx, pz = r.z - nz, pl = Math.hypot(px, pz); if (pl > 1e-5) { px /= pl; pz /= pl; var vn = o.vx * px + o.vz * pz; if (vn < 0) { o.vx -= px * vn * (1 + k.e); o.vz -= pz * vn * (1 + k.e); } } nx = r.x; nz = r.z; }
    var g2 = LVS.Physics.groundY(nx, nz, 0, o.y); if (!sea && g2 - (o.y - k.r) > 0.3 && g2 > gy + 0.3) { o.vx *= -k.e; o.vz *= -k.e; nx = o.x; nz = o.z; }
    var mx = nx - o.x, mz = nz - o.z; o.x = nx; o.z = nz; o.y += o.vy * dt; gy = sea ? -8 : LVS.Physics.groundY(o.x, o.z, 0, o.y);
    if (o.y - k.r <= gy) {
      var sd = LVS.Sand ? LVS.Sand.loose(o, k.r, o.vy) : null;            // sand stops things dead (js/03zf-sand.js)
      o.y = gy + k.r - (sd ? sd.sink : 0); if (o.vy < 0) o.vy = o.vy < -0.6 ? -o.vy * k.e * (sd ? sd.e : 1) : 0; var sp = Math.hypot(o.vx, o.vz), dec = (k.roll + (sd ? sd.roll : 0)) * g / 9.81 * dt; if (sp > dec) { o.vx -= o.vx / sp * dec; o.vz -= o.vz / sp * dec; } else o.vx = o.vz = 0;
    }
    var ml = Math.hypot(mx, mz); if (ml > 1e-4 && k.k !== "crate") { V.set(mz / ml, 0, -mx / ml); Q.setFromAxisAngle(V, ml / k.r); o.mesh.quaternion.premultiply(Q); }
    o.still = Math.abs(o.vx) + Math.abs(o.vy) + Math.abs(o.vz) < 0.05 ? o.still + dt : 0;
  }
  function update(dt) {
    if (!st || !L.length) return; V = V || new THREE.Vector3(); Q = Q || new THREE.Quaternion(); var p = st.player, g = LVS.Climate.gravity(), W = LVS.Climate.wind(), c = p.inVehicle, x = c ? c.mesh.position.x : p.x, z = c ? c.mesh.position.z : p.z, vx = 0, vz = 0;
    if (lp && dt > 0 && Math.hypot(x - lp.x, z - lp.z) < 4) { vx = (x - lp.x) / dt; vz = (z - lp.z) / dt; } lp = { x: x, z: z };
    L.forEach(function (o) {
      if (Math.hypot(o.x - x, o.z - z) > 90) return;
      if (Math.abs(o.y - (c ? c.mesh.position.y : p.y)) < 1.8) hit(o, x, z, c ? 1.3 : 0.32, vx, vz, c ? 900 : 70);
      if (o.still > 1 && W.s < 6) return; var n = Math.max(1, Math.ceil(dt / 0.017)); for (var i = 0; i < n; i++) step(o, dt / n, g, W); o.mesh.position.set(o.x, o.y, o.z);
    });
  }
  return { init: function (s) { st = s; setTimeout(function () { if (!L.length && LVS.Bharat && !LVS.Bharat.current()) place(null); }, 4000); }, place: place, add: add, update: update, clear: clear, list: function () { return L; } };
})();
