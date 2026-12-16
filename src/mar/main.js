/* Portfolio de Pilar Coarasa · viaje bajo el mar
   La cámara baja desde la superficie hasta el fondo a medida que haces scroll.
   Cada parada es un apartado: perfil, Hilo (medusa), Almacén (almeja con perla)
   y contacto (botella con mensaje). */
import * as THREE from 'three';

const root = document.documentElement;
const canvas = document.querySelector('#mar');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;
const EN = document.documentElement.lang === 'en';

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}
if (!canvas || reduce || !webglOK()) {
  root.classList.add('static');
  document.querySelector('.loader')?.remove();
  setupStaticUI();
} else {
  start();
}

/* ------------------------------------------------------------------ */
function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(small ? 62 : 50, innerWidth / innerHeight, 0.1, 400);

  /* colores */
  const C = {
    skyTop: new THREE.Color('#f6dde3'), skyLow: new THREE.Color('#fbeee9'),
    shallow: new THREE.Color('#36b6c4'), deep: new THREE.Color('#0b4a78'),
    sand: new THREE.Color('#d9c7a3'), kelp: new THREE.Color('#6f7a35'), kelpTip: new THREE.Color('#b7bd6a'),
    pink: new THREE.Color('#f2a0b4'), lilac: new THREE.Color('#c9a7ff'),
  };
  scene.fog = new THREE.FogExp2(C.shallow.clone(), 0.03);
  const fogU = THREE.UniformsLib.fog;

  /* luces */
  const hemi = new THREE.HemisphereLight('#bfefff', '#3a4a3a', 1.4); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3e6', 2.2); sun.position.set(10, 40, 20); scene.add(sun);

  const time = { value: 0 };
  const jt = { value: 0 }; // tiempo propio de la medusa (late más rápido al pasar el cursor)

  /* ---------- cielo (solo se ve sobre el agua) ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C.skyTop }, low: { value: C.skyLow }, under: { value: 0 }, water: { value: C.shallow.clone() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, low, water; uniform float under; varying vec3 vP;
      void main(){ float h = clamp(vP.y*1.6+.15,0.,1.); vec3 c = mix(low, top, h);
        c = mix(c, water, step(vP.y, 0.0)*.85); c = mix(c, water, under);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);

  /* ---------- superficie del agua ---------- */
  const surfGeo = new THREE.PlaneGeometry(400, 400, small ? 90 : 160, small ? 90 : 160); surfGeo.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, fog: true,
    uniforms: THREE.UniformsUtils.merge([fogU, { t: { value: 0 }, a: { value: C.shallow }, b: { value: new THREE.Color('#e9f7f4') }, pink: { value: C.pink } }]),
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      uniform float t; varying vec3 vW; varying float vH;
      float w(vec2 p){ return sin(p.x*.18+t*.9)*.35 + sin(p.y*.23-t*.7)*.3 + sin((p.x+p.y)*.5+t*1.6)*.08; }
      void main(){ vec3 p = position; p.y += w(p.xz); vH = p.y;
        vec4 wp = modelMatrix*vec4(p,1.); vW = wp.xyz;
        vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform vec3 a,b,pink; uniform float t; varying vec3 vW; varying float vH;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float f = pow(1.-abs(V.y), 3.);
        vec3 c; float al;
        if (gl_FrontFacing) { c = mix(a, b, .35 + vH*.25); c = mix(c, pink, f*.55); al = .92; }
        else { float r = sin(vW.x*1.3+t*2.)*sin(vW.z*1.1-t*1.7); c = mix(a*1.35, vec3(1.), .25 + r*.12 + (1.-f)*.35); al = .78; }
        gl_FragColor = vec4(c, al);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  }));
  surface.material.uniforms.t = time;
  scene.add(surface);

  /* ---------- fondo marino ---------- */
  const floorY = -33;
  function heightAt(x, z) {
    return floorY + Math.sin(x * .08) * 1.6 + Math.cos(z * .06 + x * .03) * 1.8 + Math.sin(x * .31 + z * .27) * .35;
  }
  const floorGeo = new THREE.PlaneGeometry(240, 260, small ? 100 : 180, small ? 100 : 180); floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, 0, -50);
  { const p = floorGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i))); floorGeo.computeVertexNormals(); }
  const floor = new THREE.Mesh(floorGeo, new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([fogU, { t: { value: 0 }, sand: { value: C.sand }, shade: { value: new THREE.Color('#7d8a8a') } }]),
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      varying vec3 vW; varying vec3 vN;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.); vW = wp.xyz; vN = normal;
        vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float t; uniform vec3 sand, shade; varying vec3 vW; varying vec3 vN;
      float cau(vec2 p){ float c=0.; vec2 q=p;
        for(int i=0;i<3;i++){ q += vec2(sin(q.y*1.7+t*.8), cos(q.x*1.5-t*.6))*.55; c += abs(sin(q.x)*sin(q.y)); q *= 1.35; }
        return pow(1.-c/3., 6.); }
      void main(){
        float l = clamp(dot(normalize(vN), normalize(vec3(.3,1.,.4))), 0., 1.);
        vec3 c = mix(shade, sand, .45 + l*.55);
        float g = fract(sin(dot(floor(vW.xz*14.), vec2(12.9898,78.233)))*43758.5453);
        c *= .95 + g*.08;
        c += vec3(.95,1.,.9) * cau(vW.xz*.55) * 1.1;
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  }));
  floor.material.uniforms.t = time;
  scene.add(floor);

  /* rocas */
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6c7a7f', roughness: 1, flatShading: true });
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(.75 + Math.abs(Math.sin(v.x * 4.1 + v.y * 2.3 + v.z * 5.7)) * .45); p.setXYZ(i, v.x, v.y, v.z); } rockGeo.computeVertexNormals(); }
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 40);
  const tmp = new THREE.Object3D();
  const rnd = mulberry(7);
  for (let i = 0; i < 40; i++) {
    let x = (rnd() - .5) * 110; if (Math.abs(x - 2) < 12) x += Math.sign(x - 2 || 1) * 12; const z = 10 - rnd() * 130;
    tmp.position.set(x, heightAt(x, z) + .2, z); tmp.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const s = .6 + rnd() * 2.4; tmp.scale.set(s * (1 + rnd()), s * .6, s); tmp.updateMatrix(); rocks.setMatrixAt(i, tmp.matrix);
  }
  scene.add(rocks);

  /* ---------- algas (oliva) y anémonas (rosa) ---------- */
  function kelpField(count, colA, colB, hMin, hMax, width, avoid) {
    const g = new THREE.PlaneGeometry(width, 1, 1, 10); g.translate(0, .5, 0);
    const phase = new Float32Array(count), height = new Float32Array(count);
    const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([fogU, { t: { value: 0 }, ca: { value: colA }, cb: { value: colB } }]),
      vertexShader: `#include <common>
        #include <fog_pars_vertex>
        uniform float t; attribute float aPhase; attribute float aH; varying float vY; varying float vX;
        void main(){ vec3 p = position; vY = p.y; vX = uv.x;
          p.x *= (1.-p.y*.75);
          p.y *= aH;
          float k = vY*vY;
          p.x += sin(t*1.1 + aPhase + vY*2.5)*k*aH*.18;
          p.z += cos(t*.8 + aPhase*1.3 + vY*2.)*k*aH*.14;
          vec4 wp = modelMatrix*instanceMatrix*vec4(p,1.);
          vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        uniform vec3 ca, cb; varying float vY; varying float vX;
        void main(){ vec3 c = mix(ca, cb, vY); c *= .8 + .2*sin(vX*3.14159);
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`
    }), count);
    mesh.material.uniforms.t = time;
    let n = 0, guard = 0;
    while (n < count && guard++ < count * 20) {
      const x = (rnd() - .5) * 120, z = 12 - rnd() * 135;
      if (avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < a[2])) continue;
      tmp.position.set(x, heightAt(x, z) - .2, z); tmp.rotation.set(0, rnd() * Math.PI, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
      mesh.setMatrixAt(n, tmp.matrix); phase[n] = rnd() * 6.28; height[n] = hMin + rnd() * (hMax - hMin); n++;
    }
    mesh.count = n;
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    g.setAttribute('aH', new THREE.InstancedBufferAttribute(height, 1));
    mesh.frustumCulled = false;
    return mesh;
  }

  /* puntos del recorrido */
  const ST = {
    intro: { pos: [0, -5.5, 34], look: [0, -2.2, 14] },
    perfil: { pos: [0, -9, 8], look: [0, -11, -8] },
    hilo: { pos: [-3, -16, -16], look: [-7, -16.5, -30] },
    almacen: { pos: [7, -27.5, -45], look: [9, -30.5, -55] },
    contacto: { pos: [-1.5, -28.6, -72.5], look: [-1, -29.6, -84] },
  };
  const JELLY = new THREE.Vector3(-7, -16, -30);
  const CLAM = new THREE.Vector3(9, 0, -55); CLAM.y = heightAt(CLAM.x, CLAM.z) + 1.1;
  const BOTTLE = new THREE.Vector3(-1, 0, -84); BOTTLE.y = heightAt(BOTTLE.x, BOTTLE.z) + 1.0;
  const avoid = [[CLAM.x, CLAM.z, 7], [BOTTLE.x, BOTTLE.z, 6], [ST.contacto.pos[0], ST.contacto.pos[2], 5], [ST.almacen.pos[0], ST.almacen.pos[2], 5]];
  for (const k of Object.keys(ST)) { const q = ST[k].pos; avoid.push([q[0], q[2], 4.5]); const l = ST[k].look; avoid.push([(q[0] + l[0]) / 2, (q[2] + l[2]) / 2, 4]); }
  scene.add(kelpField(small ? 260 : 620, C.kelp, C.kelpTip, 4, 14, .55, avoid));

  /* ---------- tallos con flores (como en las referencias) ---------- */
  function flowerStems(count, palette, avoid) {
    const stemG = new THREE.PlaneGeometry(.08, 1, 1, 10); stemG.translate(0, .5, 0);
    const PER = 11; // flores por tallo
    const phase = new Float32Array(count), height = new Float32Array(count);
    const bPhase = new Float32Array(count * PER), bH = new Float32Array(count * PER), bV = new Float32Array(count * PER), bSize = new Float32Array(count * PER);
    const bCol = new Float32Array(count * PER * 3);
    const sway = `
      vec3 swayAt(float v, float h, float ph){ float k = v*v;
        return vec3(sin(t*1.1 + ph + v*2.5)*k*h*.16, v*h, cos(t*.8 + ph*1.3 + v*2.)*k*h*.12); }`;
    const stems = new THREE.InstancedMesh(stemG, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([fogU, { t: { value: 0 }, c: { value: new THREE.Color('#4d7a3a') } }]),
      vertexShader: `#include <common>
        #include <fog_pars_vertex>
        uniform float t; attribute float aPhase; attribute float aH; ${sway}
        void main(){ vec3 p = swayAt(position.y, aH, aPhase); p.x += position.x;
          vec4 wp = modelMatrix*instanceMatrix*vec4(p,1.); vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`
    }), count);
    const bloomG = new THREE.IcosahedronGeometry(1, 1);
    const blooms = new THREE.InstancedMesh(bloomG, new THREE.ShaderMaterial({
      fog: true,
      uniforms: THREE.UniformsUtils.merge([fogU, { t: { value: 0 } }]),
      vertexShader: `#include <common>
        #include <fog_pars_vertex>
        uniform float t; attribute float aPhase, aH, aV, aSize; attribute vec3 aCol; varying vec3 vC; varying vec3 vN; ${sway}
        void main(){ vec3 p = position*aSize*vec3(1.,.8,1.) + swayAt(aV, aH, aPhase); vC = aCol; vN = normal;
          vec4 wp = modelMatrix*instanceMatrix*vec4(p,1.); vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        varying vec3 vC; varying vec3 vN;
        void main(){ float l = .65 + .45*max(dot(normalize(vN), normalize(vec3(.2,1.,.3))),0.); gl_FragColor = vec4(vC*l,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`
    }), count * PER);
    stems.material.uniforms.t = time; blooms.material.uniforms.t = time;
    let n = 0, guard = 0; const col = new THREE.Color();
    while (n < count && guard++ < count * 30) {
      const x = (rnd() - .5) * 110, z = 12 - rnd() * 130;
      if (avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < a[2])) continue;
      tmp.position.set(x, heightAt(x, z) - .2, z); tmp.rotation.set(0, rnd() * Math.PI, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
      stems.setMatrixAt(n, tmp.matrix);
      const ph = rnd() * 6.28, h = 6 + rnd() * 16; phase[n] = ph; height[n] = h;
      col.set(palette[Math.floor(rnd() * palette.length)]);
      for (let j = 0; j < PER; j++) {
        const k = n * PER + j; blooms.setMatrixAt(k, tmp.matrix);
        bPhase[k] = ph; bH[k] = h; bV[k] = .35 + j / PER * .65 + rnd() * .03; bSize[k] = .1 + rnd() * .14 + j * .012;
        bCol[k * 3] = col.r * (.85 + rnd() * .3); bCol[k * 3 + 1] = col.g * (.85 + rnd() * .3); bCol[k * 3 + 2] = col.b * (.85 + rnd() * .3);
      }
      n++;
    }
    stems.count = n; blooms.count = n * PER;
    stemG.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    stemG.setAttribute('aH', new THREE.InstancedBufferAttribute(height, 1));
    bloomG.setAttribute('aPhase', new THREE.InstancedBufferAttribute(bPhase, 1));
    bloomG.setAttribute('aH', new THREE.InstancedBufferAttribute(bH, 1));
    bloomG.setAttribute('aV', new THREE.InstancedBufferAttribute(bV, 1));
    bloomG.setAttribute('aSize', new THREE.InstancedBufferAttribute(bSize, 1));
    bloomG.setAttribute('aCol', new THREE.InstancedBufferAttribute(bCol, 3));
    stems.frustumCulled = blooms.frustumCulled = false;
    const g = new THREE.Group(); g.add(stems, blooms); return g;
  }
  scene.add(flowerStems(small ? 90 : 220, ['#ff6f91', '#ff9ec0', '#ffb347', '#ff7a3d', '#f7e36b', '#d58cff'], avoid));

  /* ---------- corales ---------- */
  const coralCols = ['#ff7f50', '#ff9966', '#ffa64d', '#ff6f91', '#f78fb3', '#c79bff', '#a98bff', '#ffd166', '#ffb3c6'];
  function coralBall() { // coral cerebro / esponja
    const g = new THREE.IcosahedronGeometry(1, 4); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = Math.sin(v.x * 9) * Math.sin(v.y * 9) * Math.sin(v.z * 9); v.multiplyScalar(1 + n * .08); v.y = Math.max(v.y, -.2); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  }
  function coralBranch() { // coral ramificado
    const parts = [];
    const add = (pos, dir, len, r, depth) => {
      const c = new THREE.CylinderGeometry(r * .7, r, len, 6, 1); c.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); c.applyQuaternion(q); c.translate(pos.x, pos.y, pos.z);
      parts.push(c);
      const end = pos.clone().add(dir.clone().multiplyScalar(len));
      const tip = new THREE.SphereGeometry(r * .8, 6, 4); tip.translate(end.x, end.y, end.z); parts.push(tip);
      if (depth > 0) for (let k = 0; k < 3; k++) {
        const d = dir.clone().add(new THREE.Vector3((rnd() - .5) * 1.4, .3 + rnd() * .3, (rnd() - .5) * 1.4)).normalize();
        add(end, d, len * .72, r * .7, depth - 1);
      }
    };
    add(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), .9, .16, 3);
    return mergeGeos(parts);
  }
  function coralPlate() { // coral de mesa / abanico
    const g = new THREE.CylinderGeometry(1, .25, .18, 28, 2); g.translate(0, .9, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + Math.sin(Math.atan2(z, x) * 5) * .08); }
    const stem = new THREE.CylinderGeometry(.12, .2, .9, 8); stem.translate(0, .45, 0);
    return mergeGeos([g, stem]);
  }
  function coralTufts() { // anémona: muchos tentáculos cortos
    const parts = [];
    for (let k = 0; k < 26; k++) { const c = new THREE.CylinderGeometry(.04, .07, .8, 5); c.translate(0, .4, 0); c.rotateX((rnd() - .5) * 1.2); c.rotateZ((rnd() - .5) * 1.2); parts.push(c); }
    return mergeGeos(parts);
  }
  const coralMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85, emissive: '#1a0a10' });
  [[coralBall(), small ? 40 : 90, .6, 1.8], [coralBranch(), small ? 40 : 90, .8, 2.2], [coralPlate(), small ? 18 : 40, .8, 2.2], [coralTufts(), small ? 50 : 120, .6, 1.4]].forEach(([geo, count, sMin, sMax]) => {
    const m = new THREE.InstancedMesh(geo, coralMat, count); let n = 0, guard = 0;
    while (n < count && guard++ < count * 30) {
      // se agrupan en arrecifes, como en las fotos
      const cluster = Math.floor(rnd() * 9);
      const cx = Math.sin(cluster * 2.4) * 22, cz = 5 - cluster * 13;
      const x = cx + (rnd() - .5) * 18, z = cz + (rnd() - .5) * 14;
      if (avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < a[2] * .8)) continue;
      const sc = sMin + rnd() * (sMax - sMin);
      tmp.position.set(x, heightAt(x, z) - .1, z); tmp.rotation.set((rnd() - .5) * .3, rnd() * 6.28, (rnd() - .5) * .3); tmp.scale.set(sc, sc * (.7 + rnd() * .6), sc); tmp.updateMatrix();
      m.setMatrixAt(n, tmp.matrix); m.setColorAt(n, new THREE.Color(coralCols[Math.floor(rnd() * coralCols.length)])); n++;
    }
    m.count = n; scene.add(m);
  });

  /* ---------- hojas flotantes bajo la superficie ---------- */
  {
    const padG = new THREE.CircleGeometry(1, 28, .25, Math.PI * 2 - .5); padG.rotateX(-Math.PI / 2);
    const pads = new THREE.InstancedMesh(padG, new THREE.MeshStandardMaterial({ color: '#5fae3e', side: THREE.DoubleSide, roughness: .6, emissive: '#16300c' }), small ? 26 : 50);
    const stemPts = [];
    for (let i = 0; i < pads.count; i++) {
      let x = (rnd() - .5) * 60; if (Math.abs(x) < 9) x += Math.sign(x || 1) * 9; const z = 26 - rnd() * 50, s = 1 + rnd() * 1.6;
      tmp.position.set(x, -.35, z); tmp.rotation.set(0, rnd() * 6.28, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); pads.setMatrixAt(i, tmp.matrix);
      stemPts.push(x, -.4, z, x + (rnd() - .5) * 3, heightAt(x, z), z + (rnd() - .5) * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stemPts, 3));
    scene.add(pads, new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: '#3f6b2c', transparent: true, opacity: .7 })));
  }

  /* ---------- burbujas y nieve marina ---------- */
  function particles(count, area, sizeMin, sizeMax, kind) {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count), size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = area.x[0] + rnd() * (area.x[1] - area.x[0]);
      pos[i * 3 + 1] = area.y[0] + rnd() * (area.y[1] - area.y[0]);
      pos[i * 3 + 2] = area.z[0] + rnd() * (area.z[1] - area.z[0]);
      seed[i] = rnd(); size[i] = sizeMin + rnd() * (sizeMax - sizeMin);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: time, y0: { value: area.y[0] }, y1: { value: area.y[1] }, px: { value: renderer.getPixelRatio() }, kind: { value: kind } },
      vertexShader: `uniform float t, y0, y1, px, kind; attribute float aSeed, aSize; varying float vA;
        void main(){ vec3 p = position;
          if (kind < .5) { float span = y1 - y0; p.y = y0 + mod(p.y - y0 + t*(1.2 + aSeed*1.6), span); p.x += sin(t*2. + aSeed*30.)*.15; }
          else { p.y += sin(t*.3 + aSeed*20.)*.6; p.x += cos(t*.25 + aSeed*12.)*.6; }
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
          gl_PointSize = aSize * px * (90. / -mv.z);
          vA = smoothstep(80., 10., -mv.z) * (kind < .5 ? smoothstep(-.5, -2.5, p.y) : 1.);
        }`,
      fragmentShader: `uniform float kind; varying float vA;
        void main(){ vec2 d = gl_PointCoord - .5; float r = length(d); if (r > .5) discard;
          float a = kind < .5 ? (smoothstep(.5,.42,r) - smoothstep(.42,.2,r)*.75) + smoothstep(.2,.0,length(d-vec2(-.15,-.15)))*.8
                              : smoothstep(.5,.0,r)*.6;
          gl_FragColor = vec4(vec3(.92,.98,1.), a*vA); }`
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  }
  scene.add(particles(small ? 260 : 600, { x: [-40, 40], y: [-34, -.5], z: [20, -110] }, .15, .55, 0));
  scene.add(particles(small ? 500 : 1400, { x: [-50, 50], y: [-34, -1], z: [25, -115] }, .05, .16, 1));

  /* ---------- rayos de luz ---------- */
  const rays = new THREE.Group();
  const rayMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { t: time },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t; varying vec2 vUv;
      void main(){ float x = abs(vUv.x-.5)*2.; float a = (1.-x*x) * pow(vUv.y, 1.6) * .16;
        a *= .7 + .3*sin(t*.7 + vUv.x*9.); a *= 1.7;
        gl_FragColor = vec4(vec3(1.,.97,.9), a); }`
  });
  for (let i = 0; i < (small ? 14 : 26); i++) {
    const w = 2 + rnd() * 5, h = 34 + rnd() * 10;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rayMat);
    m.position.set((rnd() - .5) * 60, -h / 2 + .5, 10 - rnd() * 110);
    m.rotation.z = (rnd() - .5) * .35; m.userData.sway = rnd() * 6;
    rays.add(m);
  }
  scene.add(rays);

  /* ---------- peces ---------- */
  function school(n, center, radius, color, speed) {
    const g = new THREE.SphereGeometry(.22, 16, 12); g.scale(2.2, .9, .45);
    const tail = new THREE.ConeGeometry(.18, .35, 4); tail.rotateZ(Math.PI / 2); tail.translate(-.62, 0, 0); tail.scale(1, 1, .25);
    const fish = mergeGeos([g, tail]);
    const mesh = new THREE.InstancedMesh(fish, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, metalness: .15, emissive: '#401500' }), n);
    for (let i = 0; i < n; i++) mesh.setColorAt(i, new THREE.Color(color[Math.floor(rnd() * color.length)]));
    const data = [];
    for (let i = 0; i < n; i++) data.push({ a: rnd() * 6.28, r: radius * (.6 + rnd() * .6), y: (rnd() - .5) * 3, s: .6 + rnd() * .7, w: rnd() * 6, o: new THREE.Vector3() });
    const cp = new THREE.Vector3(), push = new THREE.Vector3();
    mesh.userData.update = (t, ray) => {
      for (let i = 0; i < n; i++) {
        const d = data[i]; const a = d.a + t * speed / d.r * 3;
        tmp.position.set(center.x + Math.cos(a) * d.r, center.y + d.y + Math.sin(t * .8 + d.w) * .4, center.z + Math.sin(a) * d.r * .7);
        /* se apartan del cursor */
        if (ray) { tmp.position.add(d.o); ray.closestPointToPoint(tmp.position, cp); const dist = cp.distanceTo(tmp.position);
          if (dist < 3.2) { push.subVectors(tmp.position, cp).normalize().multiplyScalar((3.2 - dist) * .09); d.o.add(push); } }
        d.o.multiplyScalar(.965); if (!ray) tmp.position.add(d.o);
        tmp.rotation.set(0, -a + (speed > 0 ? -Math.PI / 2 : Math.PI / 2), Math.sin(t * 9 + d.w) * .12);
        tmp.scale.setScalar(d.s); tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    mesh.frustumCulled = false;
    return mesh;
  }
  const fishes = [
    school(small ? 30 : 60, new THREE.Vector3(10, -7, -14), 7, ['#ff7a1a', '#ff9a3c', '#ffb066', '#fff1e0'], 1),
    school(small ? 22 : 40, new THREE.Vector3(-12, -21, -42), 6, ['#ff6a00', '#ff8c2a', '#ffd166'], -1.2),
    school(small ? 16 : 30, new THREE.Vector3(-12, -26, -72), 5, ['#ff7a1a', '#fff1e0', '#ffa94d'], .9),
  ];
  fishes.forEach(f => scene.add(f));

  /* ---------- Hilo: medusa (sus tentáculos son hilos) ---------- */
  const jelly = new THREE.Group(); jelly.position.copy(JELLY); scene.add(jelly);
  const bellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { t: jt, ca: { value: C.pink }, cb: { value: C.lilac } },
    vertexShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec3 p = position; vY = p.y;
        float pulse = sin(t*1.6); p.xz *= 1. + pulse*.08*(1.-p.y*.4); p.y *= 1. - pulse*.06;
        p.xz *= 1. + sin(atan(p.z,p.x)*8.)*.03*(1.-p.y*.5);
        vec4 mv = modelViewMatrix*vec4(p,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 ca, cb; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(1.-abs(dot(vN, vV)), 2.); vec3 c = mix(cb, ca, vY*.5+.5);
        gl_FragColor = vec4(c*(.12 + f*1.1), .18 + f*.55);
        #include <colorspace_fragment>
      }`
  });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(2.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), bellMat);
  jelly.add(bell);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), bellMat); inner.position.y = .3; jelly.add(inner);
  const jellyLight = new THREE.PointLight('#ffb3c8', 30, 16, 1.6); jellyLight.position.y = .5; jelly.add(jellyLight);
  // tentáculos: líneas que ondulan en el shader
  {
    const N = 22, SEG = 60; const pos = [], seed = [], v = [];
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2, r = k % 2 ? 1.9 : .9, len = k % 2 ? 9 : 6, sd = rnd() * 6;
      for (let j = 0; j < SEG; j++) {
        const y0 = -j / SEG * len, y1 = -(j + 1) / SEG * len;
        pos.push(Math.cos(a) * r, y0, Math.sin(a) * r, Math.cos(a) * r, y1, Math.sin(a) * r);
        seed.push(sd, sd); v.push(j / SEG, (j + 1) / SEG);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 1));
    const tent = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: jt, c: { value: C.pink } },
      vertexShader: `uniform float t; attribute float aSeed, aV; varying float vV;
        void main(){ vec3 p = position; vV = aV;
          float pulse = sin(t*1.6); p.xz *= 1. + pulse*.08;
          p.x += sin(t*1.3 + aSeed + aV*7.)*aV*1.1; p.z += cos(t*1.1 + aSeed*1.7 + aV*6.)*aV*1.1;
          p.y += pulse*.25*aV;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 c; varying float vV; void main(){ gl_FragColor = vec4(c*1.3, (1.-vV)*.85);
        #include <colorspace_fragment>
      }`
    }));
    tent.frustumCulled = false; jelly.add(tent);
  }
  // medusas pequeñas alrededor
  const babies = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(bell.geometry, bellMat); const s = .2 + rnd() * .25; b.scale.setScalar(s);
    b.userData = { o: new THREE.Vector3((rnd() - .5) * 14, (rnd() - .3) * 8, (rnd() - .5) * 10), w: rnd() * 6 };
    jelly.add(b); babies.push(b);
  }

  /* ---------- Almacén: almeja con perla ---------- */
  const clam = new THREE.Group(); clam.position.copy(CLAM); clam.rotation.y = Math.PI - .35; clam.scale.setScalar(1.35); scene.add(clam);
  function shellGeo(flip) {
    const g = new THREE.SphereGeometry(2.4, 72, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(x, z); const rib = 1 + Math.pow(Math.abs(Math.cos(ang * 9)), 3) * .07 * (1 - y / 2.4);
      // forma de abanico: más angosta hacia la bisagra
      const back = Math.max(0, -z) / 2.4; x *= rib * (1 - back * .45); z *= rib * (1 - back * .25);
      y *= .42;
      p.setXYZ(i, x, flip ? -y * .7 : y, z);
    }
    g.translate(0, 0, 2.0); // bisagra en el borde trasero
    g.computeVertexNormals(); return g;
  }
  const shellMat = new THREE.MeshStandardMaterial({ color: '#f4b9c2', roughness: .5, side: THREE.DoubleSide, emissive: '#3a1420' });
  const bottom = new THREE.Mesh(shellGeo(true), shellMat);
  const lid = new THREE.Group(); lid.add(new THREE.Mesh(shellGeo(false), shellMat));
  bottom.position.z = -2.0; lid.position.z = -2.0; lid.children[0].position.z = 0; clam.add(bottom, lid);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(.75, 48, 32), new THREE.MeshPhysicalMaterial({
    color: '#fff6f2', roughness: .12, metalness: .1, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, sheen: 1, sheenColor: new THREE.Color('#ffc3d3'), emissive: '#5a4048'
  }));
  pearl.position.set(0, .45, .2); clam.add(pearl);
  const pearlLight = new THREE.PointLight('#fff0e0', 0, 12, 1.5); pearlLight.position.set(0, 1.2, .5); clam.add(pearlLight);

  /* ---------- Contacto: botella con mensaje ---------- */
  const bottle = new THREE.Group(); bottle.position.copy(BOTTLE); bottle.rotation.set(0, .9, Math.PI / 2 - .12); bottle.scale.setScalar(1.5); scene.add(bottle);
  {
    const prof = [[0, -2], [.85, -2], [.95, -1.8], [.95, .6], [.85, 1.0], [.38, 1.5], [.32, 2.3], [.38, 2.45], [0, 2.45]].map(([x, y]) => new THREE.Vector2(x, y));
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshPhysicalMaterial({
      color: '#a9cfa4', roughness: .05, metalness: 0, transparent: true, opacity: .38, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false
    }));
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 2.4, 24), new THREE.MeshStandardMaterial({ color: '#f3e6cc', roughness: .9 }));
    paper.position.y = -.4;
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(.44, .05, 8, 24), new THREE.MeshStandardMaterial({ color: '#d0708a' }));
    ribbon.rotation.x = Math.PI / 2; ribbon.position.y = -.4;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(.34, .3, .5, 16), new THREE.MeshStandardMaterial({ color: '#a07850', roughness: 1 }));
    cork.position.y = 2.55;
    bottle.add(paper, ribbon, cork, glass);
  }
  const bottleLight = new THREE.PointLight('#ffe7c4', 14, 10, 1.6); bottleLight.position.copy(BOTTLE).add(new THREE.Vector3(0, 2.5, 2)); scene.add(bottleLight);


  /* ---------- copos que flotan alrededor de la cámara (como los pétalos de la referencia) ---------- */
  const FL = small ? 70 : 160;
  const flakeG = new THREE.CircleGeometry(.16, 10); flakeG.scale(1, .62, 1);
  const flakes = new THREE.InstancedMesh(flakeG, new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: .4, emissive: '#3a1018', transparent: true, opacity: .92 }), FL);
  const flakeCols = ['#ff8fab', '#ffb3c6', '#ffc2a8', '#ff9e7a', '#fff0f3', '#f7a1c4'];
  const flakeData = [];
  for (let i = 0; i < FL; i++) {
    flakes.setColorAt(i, new THREE.Color(flakeCols[Math.floor(rnd() * flakeCols.length)]));
    flakeData.push({ p: new THREE.Vector3((rnd() - .5) * 30, (rnd() - .5) * 18, (rnd() - .5) * 30), o: new THREE.Vector3(), r: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6), sp: .2 + rnd() * .5, w: rnd() * 6, s: .6 + rnd() * 1.4 });
  }
  flakes.frustumCulled = false; scene.add(flakes);

  /* ---------- burbujas que deja el cursor ---------- */
  const BB = 260; const bPos = new Float32Array(BB * 3), bLife = new Float32Array(BB), bSize = new Float32Array(BB); const bVel = [];
  for (let i = 0; i < BB; i++) { bPos[i * 3 + 1] = -999; bVel.push(new THREE.Vector3()); }
  const bubG = new THREE.BufferGeometry();
  bubG.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bubG.setAttribute('aLife', new THREE.BufferAttribute(bLife, 1));
  bubG.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
  const bubbles = new THREE.Points(bubG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { px: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float px; attribute float aLife, aSize; varying float vL;
      void main(){ vL = aLife; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = aSize*px*(110./-mv.z); }`,
    fragmentShader: `varying float vL; void main(){ vec2 d = gl_PointCoord-.5; float r = length(d); if(r>.5) discard;
      float a = (smoothstep(.5,.4,r) - smoothstep(.4,.15,r)*.8) + smoothstep(.16,.0,length(d-vec2(-.16,-.16)))*.9;
      gl_FragColor = vec4(vec3(.95,1.,1.), a*min(vL*2.,1.)); }`
  }));
  bubbles.frustumCulled = false; scene.add(bubbles);
  let bNext = 0;
  function spawnBubble(at, spread, up) {
    const i = bNext; bNext = (bNext + 1) % BB;
    bPos[i * 3] = at.x + (Math.random() - .5) * spread; bPos[i * 3 + 1] = at.y + (Math.random() - .5) * spread; bPos[i * 3 + 2] = at.z + (Math.random() - .5) * spread;
    bVel[i].set((Math.random() - .5) * .6, up + Math.random() * 1.2, (Math.random() - .5) * .6);
    bLife[i] = 1; bSize[i] = .12 + Math.random() * .38;
  }


  /* ---------- pececitos que siguen al cursor (como las mariposas de la referencia) ---------- */
  const SW = small ? 10 : 18;
  const swG = new THREE.SphereGeometry(.09, 10, 8); swG.scale(2.3, .9, .5);
  const swT = new THREE.ConeGeometry(.08, .16, 4); swT.rotateZ(Math.PI / 2); swT.translate(-.27, 0, 0); swT.scale(1, 1, .25);
  const swarm = new THREE.InstancedMesh(mergeGeos([swG, swT]), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#5a1d00', roughness: .3 }), SW);
  const swData = [];
  for (let i = 0; i < SW; i++) { swarm.setColorAt(i, new THREE.Color(['#ff7a1a', '#ff9a3c', '#ffd166', '#ff8fab'][i % 4])); swData.push({ p: new THREE.Vector3(0, -6, 20), v: new THREE.Vector3(), ph: rnd() * 6.28, r: .5 + rnd() * 1.3, sp: .8 + rnd() * 1.2 }); }
  swarm.frustumCulled = false; scene.add(swarm);
  const swTarget = new THREE.Vector3(), swTmp = new THREE.Vector3(), swQ = new THREE.Quaternion(), swM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

  /* ---------- recorrido de la cámara ---------- */
  const keys = Object.keys(ST);
  const posCurve = new THREE.CatmullRomCurve3(keys.map(k => new THREE.Vector3(...ST[k].pos)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(keys.map(k => new THREE.Vector3(...ST[k].look)), false, 'centripetal');
  const N = keys.length;

  const caseScene = document.body.dataset.scene; // páginas de proyecto: la escena queda de fondo
  const caseIdx = caseScene ? keys.indexOf(caseScene) : -1;
  let ui;
  if (caseScene) { ui = { update() {} }; setupCursor(); setTimeout(() => document.body.classList.add('drawn'), 500); }
  else ui = setupUI(N, (i) => goTo(i));
  let target = 0, current = 0;
  function readScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    if (caseIdx >= 0) { target = (caseIdx - .12 + p * .3) / (N - 1); return; }
    const s = p * (N - 1), i = Math.min(Math.floor(s), N - 2), t = s - i;
    /* cada parada se queda quieta un rato antes de seguir bajando */
    const tt = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((t - .18) / .64, 0, 1), 0, 1);
    target = (i + tt) / (N - 1);
  }
  function goTo(i) {
    i = Math.max(0, Math.min(N - 1, i));
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: i / (N - 1) * max, behavior: 'smooth' });
  }
  addEventListener('scroll', readScroll, { passive: true });
  readScroll(); current = target;
  /* llegar desde otra página: index.html#sobre abre el panel, #trabajos va a esa parada */
  if (!caseScene && location.hash) {
    const id = location.hash.slice(1);
    if (id === 'sobre') setTimeout(() => document.querySelector('[data-panel="sobre"]')?.click(), 600);
    else { const st = [...document.querySelectorAll('.station')].findIndex(el => el.id === id);
      if (st > 0) { const max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, st / (N - 1) * max); readScroll(); current = target; } }
  }

  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2(), ndc = new THREE.Vector2(9, 9);
  const raycaster = new THREE.Raycaster(); let hasPointer = false, moved = 0, burst = 0;
  addEventListener('pointermove', e => {
    mouse.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5);
    const nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight) * 2 + 1;
    moved += Math.hypot(nx - ndc.x, ny - ndc.y) * 40; ndc.set(nx, ny); hasPointer = true;
  });
  addEventListener('pointerleave', () => { hasPointer = false; });
  /* tocar los objetos: medusa → Hilo, almeja → Almacén, botella → email */
  const hotspots = [
    { obj: bell, href: 'hilo.html', label: 'Hilo' },
    { obj: clam, href: 'almacen.html', label: 'Almacén' },
    { obj: bottle, href: 'mailto:coarasapilar@gmail.com', label: EN ? 'Write to me' : 'Escribime' },
  ];
  let hot = null;
  canvas.addEventListener('click', () => {
    burst = 1;
    if (hot) { if (hot.href.startsWith('mailto')) location.href = hot.href; else location.href = hot.href; }
  });
  const stationTint = [
    { fog: '#2aa7bb', sun: '#fff1e2', accent: '#ffc9d6' },
    { fog: '#2aa3bf', sun: '#fff1e2', accent: '#ffc2d1' },
    { fog: '#4f7fc9', sun: '#f2c9ff', accent: '#e4b5ff' },
    { fog: '#2c9888', sun: '#ffd79a', accent: '#ffd166' },
    { fog: '#1d7a96', sun: '#e8f7ff', accent: '#ffc2d1' },
  ].map(o => ({ fog: new THREE.Color(o.fog), sun: new THREE.Color(o.sun), accent: o.accent }));
  const tintA = new THREE.Color(), tintB = new THREE.Color();
  let lastAccent = '';

  const lookAt = new THREE.Vector3(), tmpV = new THREE.Vector3(), lookTmp = new THREE.Vector3();
  const wrap = (v, c, h) => c - h + ((((v - c + h) % (2 * h)) + 2 * h) % (2 * h));
  const fogCol = new THREE.Color();
  const clock = new THREE.Clock();
  let lidOpen = 0;

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function frame() {
    const dt = Math.min(clock.getDelta(), .05);
    time.value += dt;
    const t = time.value;

    current += (target - current) * Math.min(1, dt * 3.2);
    mouseS.lerp(mouse, Math.min(1, dt * 2.5));
    posCurve.getPoint(current, camera.position);
    lookCurve.getPoint(current, lookAt);
    camera.position.x += mouseS.x * 1.2 + Math.sin(t * .4) * .15;
    camera.position.y += -mouseS.y * .7 + Math.sin(t * .55) * .12;
    camera.lookAt(lookAt);

    /* agua: más oscura cuanto más profundo */
    const depth = Math.max(0, -camera.position.y);
    const under = 1;
    const k = THREE.MathUtils.clamp(depth / 32, 0, 1);
    /* cada apartado tiene su propia luz */
    const sf = current * (N - 1), si = Math.min(Math.floor(sf), N - 2), st = THREE.MathUtils.smoothstep(sf - si, 0, 1);
    fogCol.copy(stationTint[si].fog).lerp(stationTint[si + 1].fog, st).lerp(C.deep, k * .25);
    scene.fog.color.copy(fogCol);
    scene.fog.density = .026 + k * .01;
    sky.material.uniforms.under.value = 1;
    sky.material.uniforms.water.value.copy(fogCol);
    sun.color.copy(stationTint[si].sun).lerp(stationTint[si + 1].sun, st);
    renderer.toneMappingExposure = 1.08 - k * .15;
    hemi.intensity = 1.4 - k * .5;
    const acc = (st < .5 ? stationTint[si] : stationTint[si + 1]).accent;
    if (acc !== lastAccent) { root.style.setProperty('--accent', acc); lastAccent = acc; }
    rays.children.forEach((r, i) => { r.lookAt(tmpV.set(camera.position.x, r.position.y, camera.position.z)); r.rotation.z += Math.sin(t * .3 + r.userData.sway) * .0006; });

    /* cursor en la escena */
    raycaster.setFromCamera(ndc, camera);
    const ray = hasPointer ? raycaster.ray : null;
    let nowHot = null;
    if (hasPointer) for (const h of hotspots) { if (raycaster.intersectObject(h.obj, true).length) { nowHot = h; break; } }
    if (nowHot !== hot) { hot = nowHot; canvas.style.cursor = hot ? 'pointer' : ''; root.classList.toggle('cursor-hot', !!hot); const l = document.querySelector('.cursor__label'); if (l) l.textContent = hot ? hot.label : ''; }
    const jHover = hot && hot.obj === bell ? 1 : 0;
    jt.value += dt * (1 + jHover * 1.8);
    /* burbujas al mover el cursor y al hacer clic */
    if (ray) {
      const at = tmpV.copy(ray.direction).multiplyScalar(7 + Math.random() * 3).add(ray.origin);
      while (moved > 1) { spawnBubble(at, .3, .6); moved -= 1.6; }
      if (burst) { for (let i = 0; i < 26; i++) spawnBubble(at, .9, 1.2); burst = 0; }
    }
    for (let i = 0; i < BB; i++) {
      if (bLife[i] <= 0) continue;
      bLife[i] -= dt * .45; bVel[i].y += dt * 1.4; bVel[i].x += Math.sin(t * 6 + i) * dt * .8;
      bPos[i * 3] += bVel[i].x * dt; bPos[i * 3 + 1] += bVel[i].y * dt; bPos[i * 3 + 2] += bVel[i].z * dt;
      if (bLife[i] <= 0) bPos[i * 3 + 1] = -999;
    }
    bubG.attributes.position.needsUpdate = true; bubG.attributes.aLife.needsUpdate = true; bubG.attributes.aSize.needsUpdate = true;
    /* copos alrededor de la cámara */
    const fwd = camera.getWorldDirection(tmpV).multiplyScalar(11).add(camera.position);
    for (let i = 0; i < FL; i++) {
      const f = flakeData[i];
      f.p.y -= f.sp * dt; f.p.x += Math.sin(t * .5 + f.w) * dt * .25;
      tmp.position.set(wrap(f.p.x, fwd.x, 15), wrap(f.p.y, fwd.y, 9), wrap(f.p.z, fwd.z, 15));
      if (ray) { ray.closestPointToPoint(tmp.position, lookTmp); const dd = lookTmp.distanceTo(tmp.position);
        if (dd < 2.2) f.o.add(lookTmp.sub(tmp.position).normalize().multiplyScalar(-(2.2 - dd) * .06)); }
      f.o.multiplyScalar(.97); tmp.position.add(f.o);
      tmp.rotation.set(f.r.x + t * .6 * f.sp, f.r.y + t * .4, f.r.z + Math.sin(t + f.w) * .6);
      tmp.scale.setScalar(f.s); tmp.updateMatrix(); flakes.setMatrixAt(i, tmp.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;


    /* pececitos: siguen el punto del cursor, o nadan delante de la cámara */
    if (ray) swTarget.copy(ray.direction).multiplyScalar(8).add(ray.origin);
    else camera.getWorldDirection(swTarget).multiplyScalar(9).add(camera.position).add(swTmp.set(Math.sin(t * .4) * 3, Math.cos(t * .3) * 1.5, 0));
    for (let i = 0; i < SW; i++) {
      const f = swData[i];
      swTmp.set(Math.cos(t * f.sp + f.ph) * f.r, Math.sin(t * f.sp * 1.3 + f.ph) * f.r * .6, Math.sin(t * f.sp + f.ph) * f.r).add(swTarget).sub(f.p);
      f.v.addScaledVector(swTmp, dt * 2.2).multiplyScalar(.95);
      f.p.addScaledVector(f.v, dt * 2);
      const len = f.v.length();
      if (len > .001) { swTmp.copy(f.v).normalize(); swM.lookAt(new THREE.Vector3(), swTmp, UP); swQ.setFromRotationMatrix(swM); swQ.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2)); }
      tmp.position.copy(f.p); tmp.quaternion.copy(swQ); tmp.rotateY(Math.sin(t * 14 + f.ph) * .25); tmp.scale.setScalar(1); tmp.updateMatrix(); swarm.setMatrixAt(i, tmp.matrix);
    }
    swarm.instanceMatrix.needsUpdate = true;

    /* medusa */
    jelly.position.y = JELLY.y + Math.sin(t * .8) * .6;
    jelly.rotation.y = t * .1;
    babies.forEach(b => { const o = b.userData.o; b.position.set(o.x + Math.sin(t * .3 + b.userData.w) * 1.5, o.y + Math.sin(t * .9 + b.userData.w) * 1.2, o.z); });
    /* almeja: se abre al llegar */
    const near = Math.max(1 - THREE.MathUtils.clamp(Math.abs(current * (N - 1) - 3) * 1.6, 0, 1), hot && hot.obj === clam ? 1.25 : 0);
    lidOpen += (near - lidOpen) * Math.min(1, dt * 2);
    lid.rotation.x = -(.06 + lidOpen * .85);
    pearl.position.y = .45 + lidOpen * .25 + Math.sin(t * 1.3) * .05;
    pearlLight.intensity = 10 + lidOpen * 40;
    /* botella: balanceo suave */
    bottle.rotation.x = Math.sin(t * .6) * .05 + (hot && hot.obj === bottle ? Math.sin(t * 9) * .06 : 0);

    fishes.forEach(f => f.userData.update(t, ray));

    ui.update(current * (N - 1), depth, under);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function surfaceHeight(x, z, t) { return Math.sin(x * .18 + t * .9) * .35 + Math.sin(z * .23 - t * .7) * .3; }

  /* primer cuadro y fin de la carga */
  renderer.compile(scene, camera);
  requestAnimationFrame(() => {
    frame();
    setTimeout(() => { root.classList.add('ready'); document.querySelector('.loader')?.classList.add('out'); }, 400);
  });
}

/* ------------------------------------------------------------------ */
/* textos encima de la escena, menú y flechas */
function setupUI(N, goTo) {
  const stations = [...document.querySelectorAll('.station')];
  const meter = document.querySelector('.depth b');
  const pill = document.querySelector('.chapter b');
  const prev = document.querySelector('.arrow--prev'), next = document.querySelector('.arrow--next');
  let cur = 0;
  prev?.addEventListener('click', () => goTo(Math.round(cur) - 1));
  next?.addEventListener('click', () => goTo(Math.round(cur) + 1));
  document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closePanels(); goTo(+a.dataset.go); }));
  addEventListener('keydown', e => {
    if (document.querySelector('.panel.open')) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(Math.round(cur) + 1); }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(Math.round(cur) - 1); }
  });
  setupPanels();
  setupCursor();
  let lastOn = -1;
  return {
    update(s, depth, under) {
      cur = s;
      stations.forEach((el, i) => {
        const d = s - i; const a = 1 - Math.min(1, Math.abs(d) * 2.6);
        el.style.opacity = a.toFixed(3);
        el.style.transform = `translate3d(0, ${(-d * 60).toFixed(1)}px, 0)`;
        el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
        el.classList.toggle('live', a > .5);
      });
      const on = Math.round(s);
      if (on !== lastOn && Math.abs(s - on) < .2) {
        lastOn = on; stations[on]?.classList.add('drawn');
        if (pill) pill.textContent = stations[on]?.dataset.name || '';
      }
      if (meter) meter.textContent = '−' + (EN ? depth.toFixed(1) : depth.toFixed(1).replace('.', ',')) + ' m';
      prev?.toggleAttribute('disabled', s < .3); next?.toggleAttribute('disabled', s > N - 1.3);
    }
  };
}


/* cursor: un aro que sigue al mouse con retraso y crece sobre los enlaces */
function setupCursor() {
  const el = document.querySelector('.cursor'); if (!el || matchMedia('(hover: none)').matches) return;
  const ring = el.querySelector('.cursor__ring'), dot = el.querySelector('.cursor__dot'), label = el.querySelector('.cursor__label');
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; root.classList.add('cursor-on'); });
  document.addEventListener('pointerleave', () => root.classList.remove('cursor-on'));
  addEventListener('pointerdown', () => root.classList.add('cursor-down'));
  addEventListener('pointerup', () => root.classList.remove('cursor-down'));
  document.addEventListener('pointerover', e => { root.classList.toggle('cursor-link', !!e.target.closest('a,button')); });
  (function loop() {
    rx += (x - rx) * .16; ry += (y - ry) * .16;
    ring.style.translate = rx + 'px ' + ry + 'px'; label.style.translate = rx + 'px ' + ry + 'px'; dot.style.translate = x + 'px ' + y + 'px';
    requestAnimationFrame(loop);
  })();
}

function setupPanels() {
  document.querySelectorAll('[data-panel]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); const p = document.getElementById(b.dataset.panel); if (!p) return;
    closePanels(); p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.querySelector('.panel__close')?.focus();
  }));
  document.querySelectorAll('.panel__close, .panel__bg').forEach(b => b.addEventListener('click', closePanels));
  addEventListener('keydown', e => { if (e.key === 'Escape') closePanels(); });
}
function closePanels() {
  document.querySelectorAll('.panel.open').forEach(p => { p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); });
}
function setupStaticUI() {
  document.body.classList.add('drawn');
  document.querySelectorAll('.station').forEach(s => s.classList.add('drawn', 'live'));
  setupPanels();
  document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => {
    const s = document.querySelectorAll('.station')[+a.dataset.go]; if (s) { e.preventDefault(); closePanels(); s.scrollIntoView({ behavior: 'smooth' }); }
  }));
}

/* utilidades */
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mergeGeos(list) {
  const geos = list.map(g => g.index ? g.toNonIndexed() : g);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const arrs = geos.map(g => g.attributes[name].array); const total = arrs.reduce((s, a) => s + a.length, 0);
    const merged = new Float32Array(total); let o = 0; arrs.forEach(a => { merged.set(a, o); o += a.length; });
    out.setAttribute(name, new THREE.BufferAttribute(merged, 3));
  }
  return out;
}
