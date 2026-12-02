/**
 * Zero-Dependency Pure WebGL 3D Rotor-Airframe Vortex-Particle Renderer
 * =====================================================================
 * Renders the Schreiber & Komerath (1990) VPM simulation in real-time 3D WebGL
 * (with automatic Canvas 2D fallback if WebGL is unavailable):
 *   - Interactive orbital camera (mouse/touch drag orbit, right/shift pan,
 *     wheel/pinch zoom, smooth preset transitions: Iso, Side, Top, Rotor, Nose)
 *   - High-resolution 3D hemisphere-cylinder fuselage with live per-vertex Cp
 *     aerodynamic heatmap & optional BEM panel grid overlay
 *   - Rotating NACA0015 3D multi-blade rotor (Nb = 2..5), tilted mast & hub
 *   - 3D helical tip-vortex filaments & GPU point-sprite smeared cores
 *     colored by Blade / Age / Circulation / Velocity / Helicity
 *   - Live 3D RK2 streamlines & optional fuselage mirror-image ghost vortices
 *   - Synchronized high-DPI 2D Crown Cp(X/R) strip chart
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./vpm-physics.js"));
  } else {
    root.VPMWebGL = factory(root.VPMPhysics);
  }
})(typeof self !== "undefined" ? self : this, function (VPMPhysics) {
  "use strict";

  const C = VPMPhysics.CONSTANTS;

  // -------------------------------------------------------------------------
  // 1. Minimal 3D Matrix & Vector Math (Column-major Float32Array for WebGL)
  // -------------------------------------------------------------------------
  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1.0 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xLen = Math.hypot(xx, xy, xz);
    if (xLen < 1e-6) {
      // Degenerate when looking straight along z
      xx = 1; xy = 0; xz = 0;
    } else {
      xx /= xLen; xy /= xLen; xz /= xLen;
    }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const out = new Float32Array(16);
    out[0] = xx; out[4] = xy; out[8]  = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[1] = yx; out[5] = yy; out[9]  = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[3] = 0;  out[7] = 0;  out[11] = 0;  out[15] = 1;
    return out;
  }

  function mat4Invert(m) {
    const out = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < 1e-12) return null;
    det = 1.0 / det;

    out[0]  = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1]  = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2]  = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3]  = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4]  = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5]  = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6]  = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7]  = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8]  = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9]  = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function mat4OrientOnNormal(px, py, pz, nx, ny, nz, sx, sy, sz) {
    const nLen = Math.hypot(nx, ny, nz) || 1.0;
    const zx = nx / nLen, zy = ny / nLen, zz = nz / nLen;
    const ref = Math.abs(zz) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let xx = ref[1] * zz - ref[2] * zy;
    let xy = ref[2] * zx - ref[0] * zz;
    let xz = ref[0] * zy - ref[1] * zx;
    const xLen = Math.hypot(xx, xy, xz) || 1.0;
    xx /= xLen; xy /= xLen; xz /= xLen;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const m = new Float32Array(16);
    m[0] = xx * sx; m[1] = xy * sx; m[2]  = xz * sx; m[3]  = 0;
    m[4] = yx * sy; m[5] = yy * sy; m[6]  = yz * sy; m[7]  = 0;
    m[8] = zx * sz; m[9] = zy * sz; m[10] = zz * sz; m[11] = 0;
    m[12] = px;     m[13] = py;     m[14] = pz;      m[15] = 1;
    return m;
  }

  function mat4TransformBlade(psi, tiltRad) {
    // Rotor hub at (0, 0, HUB_Z), tilted forward by tiltRad around Y, rotated by psi around tilted shaft
    // Matches bladePoint(psi, r): x = r*cos(psi)*cos(t), y = r*sin(psi), z = HUB_Z + r*cos(psi)*sin(t)
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const ct = Math.cos(tiltRad), st = Math.sin(tiltRad);

    // Local X = radial span, Local Y = chord tangent, Local Z = shaft normal
    const ex = [cp * ct, sp, cp * st];
    const ey = [-sp * ct, cp, -sp * st];
    const ez = [-st, 0, ct];

    const m = new Float32Array(16);
    m[0] = ex[0]; m[1] = ex[1]; m[2]  = ex[2]; m[3]  = 0;
    m[4] = ey[0]; m[5] = ey[1]; m[6]  = ey[2]; m[7]  = 0;
    m[8] = ez[0]; m[9] = ez[1]; m[10] = ez[2]; m[11] = 0;
    m[12] = 0;    m[13] = 0;    m[14] = C.HUB_Z; m[15] = 1;
    return m;
  }

  function mat4TranslateRotateY(tx, ty, tz, angY) {
    const c = Math.cos(angY), s = Math.sin(angY);
    const m = new Float32Array(16);
    m[0] = c;  m[1] = 0; m[2]  = s;  m[3] = 0;
    m[4] = 0;  m[5] = 1; m[6]  = 0;  m[7] = 0;
    m[8] = -s; m[9] = 0; m[10] = c;  m[11] = 0;
    m[12] = tx; m[13] = ty; m[14] = tz; m[15] = 1;
    return m;
  }

  function mat4TransformRotorBlade(rotor, psi) {
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const tiltRad = (rotor.tiltDeg * Math.PI) / 180.0;
    const ct = Math.cos(tiltRad), st = Math.sin(tiltRad);
    const rScale = rotor.radius / C.R;
    const cScale = (rotor.chordScale || rScale) * (rotor.spin < 0 ? -1.0 : 1.0);
    const zScale = Math.max(0.35, rotor.chordScale || rScale);

    const ex = [cp * ct, sp, cp * st];
    const ey = [-sp * ct, cp, -sp * st];
    const ez = [-st, 0, ct];

    const m = new Float32Array(16);
    m[0] = ex[0] * rScale; m[1] = ex[1] * rScale; m[2]  = ex[2] * rScale; m[3]  = 0;
    m[4] = ey[0] * cScale; m[5] = ey[1] * cScale; m[6]  = ey[2] * cScale; m[7]  = 0;
    m[8] = ez[0] * zScale; m[9] = ez[1] * zScale; m[10] = ez[2] * zScale; m[11] = 0;
    m[12] = rotor.x;       m[13] = rotor.y;       m[14] = rotor.z;        m[15] = 1;
    return m;
  }

  function mat4RotorHub(rotor) {
    const tiltRad = (rotor.tiltDeg * Math.PI) / 180.0;
    const c = Math.cos(tiltRad), s = Math.sin(tiltRad);
    const sc = Math.max(0.45, rotor.radius);
    const m = new Float32Array(16);
    m[0] = c * sc;  m[1] = 0;  m[2]  = s * sc;  m[3] = 0;
    m[4] = 0;       m[5] = sc; m[6]  = 0;       m[7] = 0;
    m[8] = -s * sc; m[9] = 0;  m[10] = c * sc;  m[11] = 0;
    m[12] = rotor.x; m[13] = rotor.y; m[14] = rotor.z; m[15] = 1;
    return m;
  }

  function mat4TailRotorBlade(psi) {
    // Vertical 4-blade tail rotor on port side of heli_detailed fin at (1.56, -0.075, 0.27)
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const rScale = 0.20, cScale = 0.24, zScale = 0.24;
    const m = new Float32Array(16);
    // Spins in X-Z plane around -Y axis
    m[0] = cp * rScale;  m[1] = 0;       m[2]  = sp * rScale;  m[3] = 0;
    m[4] = -sp * cScale; m[5] = 0;       m[6]  = cp * cScale;  m[7] = 0;
    m[8] = 0;            m[9] = -zScale; m[10] = 0;            m[11] = 0;
    m[12] = 1.56;        m[13] = -0.075; m[14] = 0.27;         m[15] = 1;
    return m;
  }

  // -------------------------------------------------------------------------
  // 2. Scientific Colormaps (JS side for particles / streamlines / fallback)
  // -------------------------------------------------------------------------
  const BLADE_PALETTE = [
    [0.22, 0.74, 0.97], // Blade 1: aerospace cyan-blue
    [0.98, 0.44, 0.26], // Blade 2: coral-orange
    [0.20, 0.83, 0.60], // Blade 3: emerald-teal
    [0.98, 0.75, 0.14], // Blade 4: amber-gold
    [0.75, 0.52, 0.99]  // Blade 5: violet
  ];

  function lerp3(a, b, t) {
    const u = Math.max(0, Math.min(1, t));
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  }

  function colormapCp(cp) {
    // Diverging aerodynamic Cp colormap: [-3.0 -> +2.4]
    if (cp < -1.5) return lerp3([0.05, 0.20, 0.85], [0.06, 0.68, 0.95], (cp + 3.0) / 1.5);
    if (cp < -0.2) return lerp3([0.06, 0.68, 0.95], [0.58, 0.72, 0.84], (cp + 1.5) / 1.3);
    if (cp < 0.2)  return lerp3([0.58, 0.72, 0.84], [0.78, 0.80, 0.83], (cp + 0.2) / 0.4);
    if (cp < 1.1)  return lerp3([0.78, 0.80, 0.83], [0.98, 0.72, 0.22], (cp - 0.2) / 0.9);
    return lerp3([0.98, 0.72, 0.22], [0.94, 0.22, 0.16], (cp - 1.1) / 1.4);
  }

  function colormapPlasma(t) {
    const u = Math.max(0, Math.min(1, t));
    if (u < 0.33) return lerp3([0.14, 0.08, 0.48], [0.58, 0.14, 0.66], u / 0.33);
    if (u < 0.67) return lerp3([0.58, 0.14, 0.66], [0.95, 0.46, 0.24], (u - 0.33) / 0.34);
    return lerp3([0.95, 0.46, 0.24], [0.99, 0.93, 0.38], (u - 0.67) / 0.33);
  }

  function colormapViridisLike(t) {
    const u = Math.max(0, Math.min(1, t));
    if (u < 0.35) return lerp3([0.12, 0.25, 0.62], [0.08, 0.62, 0.68], u / 0.35);
    if (u < 0.70) return lerp3([0.08, 0.62, 0.68], [0.34, 0.86, 0.54], (u - 0.35) / 0.35);
    return lerp3([0.34, 0.86, 0.54], [0.98, 0.91, 0.32], (u - 0.70) / 0.30);
  }

  function colormapHelicity(h) {
    // h in [-1, 1]
    if (h < 0) return lerp3([0.10, 0.45, 0.96], [0.85, 0.90, 0.96], 1.0 + Math.max(-1, h));
    return lerp3([0.85, 0.90, 0.96], [0.96, 0.32, 0.28], Math.min(1, h));
  }

  function getParticleColor(p, mode, gammaTip, mu, nRotors) {
    if (mode === "age") {
      const t = 1.0 - Math.min(1.0, p.age / 72.0);
      return lerp3([0.22, 0.26, 0.58], [0.32, 0.92, 1.0], t);
    }
    if (mode === "circulation") {
      const norm = (p.gamma / Math.max(gammaTip, 1e-4) - 0.80) / 0.40;
      return colormapPlasma(norm);
    }
    if (mode === "velocity") {
      const ref = Math.max(0.14, mu * 1.8);
      return colormapViridisLike(p.speed / ref);
    }
    if (mode === "helicity") {
      return colormapHelicity(p.helicity * 1.4);
    }
    // Multi-rotor: color distinctly by rotor spin / position so counter-rotating wakes pop!
    if (nRotors && nRotors > 1) {
      if (nRotors === 2) {
        return p.rotorIdx === 0 ? [0.22, 0.78, 0.98] : [0.98, 0.46, 0.26];
      }
      if (nRotors === 4) {
        return BLADE_PALETTE[p.rotorIdx % 4];
      }
      // 12-rotor Wisk: Front tilting rotors (cyan/teal) vs Aft lift rotors (coral/amber)
      if (p.rotorIdx < 6) {
        return p.spin > 0 ? [0.22, 0.78, 0.98] : [0.20, 0.86, 0.64];
      }
      return p.spin > 0 ? [0.98, 0.50, 0.28] : [0.98, 0.78, 0.20];
    }
    return BLADE_PALETTE[p.blade % BLADE_PALETTE.length];
  }

  // -------------------------------------------------------------------------
  // 3. Camera Presets (Aerospace CAD + Wind Tunnel angles)
  // -------------------------------------------------------------------------
  const CAMERA_PRESETS = {
    iso:   { az: -36, el: 22,   dist: 3.45, target: [0.22, 0.0, 0.08], label: "3D Isometric" },
    side:  { az: 0,   el: 2,    dist: 3.35, target: [0.32, 0.0, 0.05], label: "Side Profile (Fig. 6)" },
    top:   { az: 0,   el: 87.5, dist: 3.65, target: [0.25, 0.0, 0.00], label: "Top-Down (Figs. 4-5)" },
    rotor: { az: -52, el: 44,   dist: 2.05, target: [0.02, 0.0, 0.24], label: "Rotor Disk Close-Up" },
    nose:  { az: -90, el: 10,   dist: 2.45, target: [-0.20, 0.0, 0.10], label: "Nose-On Wrap View" }
  };

  // -------------------------------------------------------------------------
  // 4. WebGL Shader Sources (GLSL ES 1.00 — 100% WebGL1 & WebGL2 compatible)
  // -------------------------------------------------------------------------
  const MESH_VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute float aCp;
    attribute vec2 aUv;
    uniform mat4 uMVP;
    uniform mat4 uModel;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying float vCp;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNorm = normalize((uModel * vec4(aNorm, 0.0)).xyz);
      vCp = aCp;
      vUv = aUv;
      gl_Position = uMVP * vec4(aPos, 1.0);
    }
  `;

  const MESH_FS = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying float vCp;
    varying vec2 vUv;
    uniform vec3 uBaseColor;
    uniform vec3 uEyePos;
    uniform float uColorMode; // 0.0 = solid metallic, 1.0 = Cp heatmap
    uniform float uShowGrid;
    uniform float uAlpha;

    vec3 cpToColor(float cp) {
      vec3 cNegDeep = vec3(0.05, 0.20, 0.85);
      vec3 cNegMid  = vec3(0.06, 0.68, 0.95);
      vec3 cNegSoft = vec3(0.56, 0.72, 0.85);
      vec3 cZero    = vec3(0.75, 0.79, 0.84);
      vec3 cPosMid  = vec3(0.98, 0.72, 0.22);
      vec3 cPosHigh = vec3(0.94, 0.22, 0.16);
      if (cp < -1.5) return mix(cNegDeep, cNegMid, clamp((cp + 3.0) / 1.5, 0.0, 1.0));
      if (cp < -0.2) return mix(cNegMid, cNegSoft, clamp((cp + 1.5) / 1.3, 0.0, 1.0));
      if (cp < 0.2)  return mix(cNegSoft, cZero, clamp((cp + 0.2) / 0.4, 0.0, 1.0));
      if (cp < 1.1)  return mix(cZero, cPosMid, clamp((cp - 0.2) / 0.9, 0.0, 1.0));
      return mix(cPosMid, cPosHigh, clamp((cp - 1.1) / 1.4, 0.0, 1.0));
    }

    void main() {
      vec3 N = normalize(vNorm);
      vec3 V = normalize(uEyePos - vWorldPos);
      vec3 L1 = normalize(vec3(-0.55, -0.45, 0.85)); // Warm key light
      vec3 L2 = normalize(vec3(0.70, 0.65, 0.35));   // Cool rim light
      vec3 L3 = normalize(vec3(0.0, 0.0, -1.0));     // Soft bounce fill

      float d1 = max(dot(N, L1), 0.0);
      float d2 = max(dot(N, L2), 0.0);
      float d3 = max(dot(N, L3), 0.0);

      vec3 H1 = normalize(L1 + V);
      float spec = pow(max(dot(N, H1), 0.0), 36.0);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

      vec3 albedo = uColorMode > 0.5 ? cpToColor(vCp) : uBaseColor;

      // Subtle BEM panel grid lines (Schreiber's 384-panel fuselage discretization)
      if (uShowGrid > 0.5) {
        vec2 g = abs(fract(vUv * vec2(24.0, 16.0) - 0.5) - 0.5);
        float line = min(g.x, g.y);
        float gridMask = 1.0 - smoothstep(0.025, 0.065, line);
        albedo = mix(albedo, albedo * 0.62, gridMask * 0.42);
      }

      vec3 lit = albedo * (0.36 + 0.58 * d1 + 0.22 * d2 + 0.10 * d3)
               + vec3(0.32, 0.36, 0.42) * spec * (uColorMode > 0.5 ? 0.45 : 0.75)
               + vec3(0.18, 0.36, 0.58) * fresnel * 0.22;

      gl_FragColor = vec4(lit, uAlpha);
    }
  `;

  const LINE_VS = `
    attribute vec3 aPos;
    attribute vec4 aColor;
    uniform mat4 uMVP;
    varying vec4 vColor;
    void main() {
      vColor = aColor;
      gl_Position = uMVP * vec4(aPos, 1.0);
    }
  `;

  const LINE_FS = `
    precision mediump float;
    varying vec4 vColor;
    void main() {
      gl_FragColor = vColor;
    }
  `;

  const PARTICLE_VS = `
    attribute vec3 aPos;
    attribute vec4 aColor;
    attribute float aSize;
    uniform mat4 uMV;
    uniform mat4 uProj;
    uniform float uPointScale;
    varying vec4 vColor;
    void main() {
      vec4 viewPos = uMV * vec4(aPos, 1.0);
      vColor = aColor;
      gl_Position = uProj * viewPos;
      float dist = max(0.35, -viewPos.z);
      gl_PointSize = clamp((aSize * uPointScale) / dist, 2.5, 84.0);
    }
  `;

  const PARTICLE_FS = `
    precision mediump float;
    varying vec4 vColor;
    uniform float uHaloMode; // 0.0 = crisp core dot, 1.0 = smeared Rosenhead halo
    void main() {
      vec2 d = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(d, d);
      if (r2 > 1.0) discard;
      if (uHaloMode > 0.5) {
        // Soft algebraic Rosenhead-Moore core profile windowed smoothly to 0
        float win = (1.0 - r2) * (1.0 - r2);
        float core = 1.0 / (1.0 + 4.5 * r2);
        float alpha = vColor.a * win * core;
        gl_FragColor = vec4(vColor.rgb, alpha);
      } else {
        float edge = 1.0 - smoothstep(0.45, 1.0, r2);
        float hot = exp(-r2 * 4.0) * 0.35;
        gl_FragColor = vec4(vColor.rgb + vec3(hot), vColor.a * edge);
      }
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("WebGL shader compile error: " + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("WebGL program link error: " + log);
    }
    return prog;
  }

  // -------------------------------------------------------------------------
  // 5. Procedural 3D Aerospace Meshes (Fuselage, NACA0015 Blade, Mast, Hub)
  // -------------------------------------------------------------------------
  function buildFuselageGeometry() {
    const nHemi = 14;
    const nCyl = 36;
    const nTheta = 36;
    const rings = [];

    // Hemisphere nose rings: th from 0 (nose tip) to pi/2 (hemisphere-cylinder junction)
    for (let i = 0; i <= nHemi; i++) {
      const th = (Math.PI * 0.5) * (i / nHemi);
      const x = C.HEMI_CX - C.FUS_RADIUS * Math.cos(th);
      const r = C.FUS_RADIUS * Math.sin(th);
      const nx = -Math.cos(th);
      const nr = Math.sin(th);
      const u = (x - C.NOSE_X) / C.FUS_LEN;
      rings.push({ x: x, r: r, nx: nx, nr: nr, u: u });
    }
    // Cylinder rings from HEMI_CX to FUS_END_X
    for (let i = 1; i <= nCyl; i++) {
      const f = i / nCyl;
      const x = C.HEMI_CX + (C.FUS_END_X - C.HEMI_CX) * f;
      const u = (x - C.NOSE_X) / C.FUS_LEN;
      rings.push({ x: x, r: C.FUS_RADIUS, nx: 0.0, nr: 1.0, u: u });
    }
    // Tapered aft cap ring to close the cylinder cleanly
    rings.push({ x: C.FUS_END_X, r: C.FUS_RADIUS, nx: 1.0, nr: 0.0, u: 1.0 });
    rings.push({ x: C.FUS_END_X, r: 0.0, nx: 1.0, nr: 0.0, u: 1.0 });

    const nRings = rings.length;
    const cols = nTheta + 1;
    const vertCount = nRings * cols;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const cps = new Float32Array(vertCount);

    let vi = 0;
    for (let i = 0; i < nRings; i++) {
      const ring = rings[i];
      for (let j = 0; j <= nTheta; j++) {
        const phi = (2.0 * Math.PI * j) / nTheta;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        positions[vi * 3]     = ring.x;
        positions[vi * 3 + 1] = ring.r * cp;
        positions[vi * 3 + 2] = ring.r * sp;

        normals[vi * 3]     = ring.nx;
        normals[vi * 3 + 1] = ring.nr * cp;
        normals[vi * 3 + 2] = ring.nr * sp;

        uvs[vi * 2]     = ring.u;
        uvs[vi * 2 + 1] = j / nTheta;
        vi++;
      }
    }

    const indices = [];
    for (let i = 0; i < nRings - 1; i++) {
      // Skip zero-area seam between cylinder end and aft cap
      if (i === nRings - 3) continue;
      for (let j = 0; j < nTheta; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + (j + 1);
        const d = i * cols + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    return {
      positions: positions,
      normals: normals,
      uvs: uvs,
      cps: cps,
      indices: new Uint16Array(indices),
      vertCount: vertCount
    };
  }

  /**
   * Build a 3D NACA0015 rectangular rotor blade mesh in local coordinates:
   *   x in [0.12*R, 1.0*R] (span), y along chord (pitched ~10 deg collective), z thickness.
   */
  function buildNaca0015BladeGeometry() {
    const rStart = 0.13 * C.R;
    const rEnd = 1.00 * C.R;
    const nSpan = 8;
    const nProf = 18; // around airfoil contour (TE -> upper -> LE -> lower -> TE)
    const pitchRad = (10.0 * Math.PI) / 180.0;
    const cosP = Math.cos(pitchRad), sinP = Math.sin(pitchRad);

    // Generate NACA0015 profile (y_chord in [-0.5c, +0.5c], z_thick)
    const profile = [];
    for (let i = 0; i <= nProf; i++) {
      const ang = (2.0 * Math.PI * i) / nProf;
      // Cosine clustering near LE and TE: s in [0, 1] (0 = LE, 1 = TE)
      const s = 0.5 * (1.0 + Math.cos(ang));
      const yt = 5.0 * 0.15 * C.CHORD * (
        0.2969 * Math.sqrt(Math.max(0, s)) - 0.1260 * s - 0.3516 * s * s + 0.2843 * s * s * s - 0.1015 * s * s * s * s
      );
      const sign = Math.sin(ang) >= 0 ? 1.0 : -1.0;
      // Leading edge points in +y (direction of blade rotation), quarter-chord at y=0
      const yc = (0.25 - s) * C.CHORD;
      const zc = sign * yt;
      // Collective pitch: LE pitches UP (+z)
      const yp = yc * cosP - zc * sinP;
      const zp = yc * sinP + zc * cosP;
      profile.push([yp, zp]);
    }

    const pos = [];
    const norm = [];
    const uv = [];
    const cpArr = [];
    const idx = [];
    const cols = nProf + 1;

    for (let is = 0; is <= nSpan; is++) {
      const x = rStart + (rEnd - rStart) * (is / nSpan);
      for (let ip = 0; ip <= nProf; ip++) {
        const pt = profile[ip];
        const prev = profile[(ip - 1 + nProf) % nProf];
        const next = profile[(ip + 1) % nProf];
        const ty = next[0] - prev[0];
        const tz = next[1] - prev[1];
        const len = Math.hypot(ty, tz) || 1;
        // Outward normal in y-z plane
        const ny = tz / len;
        const nz = -ty / len;
        pos.push(x, pt[0], pt[1]);
        norm.push(0, ny, nz);
        uv.push(is / nSpan, ip / nProf);
        cpArr.push(0);
      }
    }

    for (let is = 0; is < nSpan; is++) {
      for (let ip = 0; ip < nProf; ip++) {
        const a = is * cols + ip;
        const b = (is + 1) * cols + ip;
        const c = (is + 1) * cols + (ip + 1);
        const d = is * cols + (ip + 1);
        idx.push(a, d, b, b, d, c);
      }
    }

    // Tip cap at rEnd
    const tipCenterIdx = pos.length / 3;
    pos.push(rEnd, 0, 0);
    norm.push(1, 0, 0);
    uv.push(1, 0.5);
    cpArr.push(0);
    const tipRingBase = nSpan * cols;
    for (let ip = 0; ip < nProf; ip++) {
      idx.push(tipCenterIdx, tipRingBase + ip, tipRingBase + ip + 1);
    }

    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  /**
   * Build a 3D cylinder / tapered cone along Z (for rotor mast & hub cap).
   */
  function buildCylinderGeometry(rBot, rTop, zBot, zTop, nSeg) {
    const pos = [], norm = [], uv = [], cpArr = [], idx = [];
    const cols = nSeg + 1;
    const slope = (rBot - rTop) / Math.max(1e-5, zTop - zBot);
    const nLen = Math.hypot(1, slope);

    for (let row = 0; row < 2; row++) {
      const z = row === 0 ? zBot : zTop;
      const r = row === 0 ? rBot : rTop;
      for (let j = 0; j <= nSeg; j++) {
        const phi = (2 * Math.PI * j) / nSeg;
        const c = Math.cos(phi), s = Math.sin(phi);
        pos.push(r * c, r * s, z);
        norm.push(c / nLen, s / nLen, slope / nLen);
        uv.push(row, j / nSeg);
        cpArr.push(0);
      }
    }
    for (let j = 0; j < nSeg; j++) {
      const a = j, b = cols + j, c = cols + j + 1, d = j + 1;
      idx.push(a, d, b, b, d, c);
    }
    // Top cap
    const topC = pos.length / 3;
    pos.push(0, 0, zTop); norm.push(0, 0, 1); uv.push(0.5, 0.5); cpArr.push(0);
    for (let j = 0; j < nSeg; j++) {
      idx.push(topC, cols + j, cols + j + 1);
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  /**
   * Build a UV sphere mesh of given radius centered at (0, 0, 0) for 3D acoustic microphone heads.
   */
  function buildSphereGeometry(radius, nLon, nLat) {
    const lon = nLon || 14;
    const lat = nLat || 10;
    const pos = [], norm = [], uv = [], cpArr = [], idx = [];
    const cols = lon + 1;
    for (let il = 0; il <= lat; il++) {
      const th = (Math.PI * il) / lat;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lon; j++) {
        const ph = (2 * Math.PI * j) / lon;
        const cp = Math.cos(ph), sp = Math.sin(ph);
        const nx = st * cp, ny = st * sp, nz = ct;
        pos.push(radius * nx, radius * ny, radius * nz);
        norm.push(nx, ny, nz);
        uv.push(j / lon, il / lat);
        cpArr.push(0);
      }
    }
    for (let il = 0; il < lat; il++) {
      for (let j = 0; j < lon; j++) {
        const a = il * cols + j;
        const b = (il + 1) * cols + j;
        const c = (il + 1) * cols + (j + 1);
        const d = il * cols + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  // -------------------------------------------------------------------------
  // 5b. Procedural Multi-Airframe Mesh Builders (Heli, Osprey, Quad, Wisk)
  // -------------------------------------------------------------------------
  function mergeGeometries(parts) {
    let totalV = 0, totalI = 0;
    for (let k = 0; k < parts.length; k++) {
      totalV += parts[k].positions.length / 3;
      totalI += parts[k].indices.length;
    }
    const positions = new Float32Array(totalV * 3);
    const normals   = new Float32Array(totalV * 3);
    const uvs       = new Float32Array(totalV * 2);
    const cps       = new Float32Array(totalV);
    const indices   = new Uint16Array(totalI);
    let vOff = 0, iOff = 0;
    for (let k = 0; k < parts.length; k++) {
      const g = parts[k];
      const nv = g.positions.length / 3;
      positions.set(g.positions, vOff * 3);
      normals.set(g.normals, vOff * 3);
      uvs.set(g.uvs, vOff * 2);
      cps.set(g.cps, vOff);
      for (let i = 0; i < g.indices.length; i++) {
        indices[iOff + i] = g.indices[i] + vOff;
      }
      vOff += nv;
      iOff += g.indices.length;
    }
    return { positions, normals, uvs, cps, indices, vertCount: totalV };
  }

  /**
   * Loft a smooth 3D fuselage from station definitions:
   *   stations: [{ x, y0, z0, ry, rz, flatBottom? }, ...]
   */
  function buildLoftedBody(stations, nTheta) {
    const nS = stations.length;
    const cols = nTheta + 1;
    const pos = [], norm = [], uv = [], cpArr = [], idx = [];

    for (let i = 0; i < nS; i++) {
      const st = stations[i];
      const prev = stations[Math.max(0, i - 1)];
      const next = stations[Math.min(nS - 1, i + 1)];
      const dxSpan = Math.max(1e-4, next.x - prev.x);
      const drydx = (next.ry - prev.ry) / dxSpan;
      const drzdx = (next.rz - prev.rz) / dxSpan;
      const dz0dx = (next.z0 - prev.z0) / dxSpan;

      for (let j = 0; j <= nTheta; j++) {
        const phi = (2.0 * Math.PI * j) / nTheta;
        const c = Math.cos(phi), s = Math.sin(phi);
        const y = (st.y0 || 0) + st.ry * c;
        let zLocal = st.rz * s;
        if (st.flatBottom && s < 0) zLocal *= st.flatBottom;
        const z = st.z0 + zLocal;

        let nx = -(drydx * c * c + drzdx * s * s + dz0dx * s);
        let ny = c / Math.max(0.015, st.ry);
        let nz = s / Math.max(0.015, st.rz);
        if (st.ry < 0.005 && st.rz < 0.005) {
          nx = i === 0 ? -1 : 1; ny = 0; nz = 0;
        }
        const nLen = Math.hypot(nx, ny, nz) || 1;
        pos.push(st.x, y, z);
        norm.push(nx / nLen, ny / nLen, nz / nLen);
        uv.push(i / (nS - 1), j / nTheta);
        cpArr.push(0);
      }
    }

    for (let i = 0; i < nS - 1; i++) {
      for (let j = 0; j < nTheta; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + (j + 1);
        const d = i * cols + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  /**
   * Build a subdivided airfoil wing / horizontal stabilizer spanning y0..y1
   * with linear chord/sweep/z interpolation (high vertex density for smooth Cp!).
   */
  function buildWingMesh(opts) {
    const {
      xLE0, xLE1, chord0, chord1, y0, y1, z0, z1,
      thickRatio = 0.14, nSpan = 22, nProf = 14
    } = opts;
    const pos = [], norm = [], uv = [], cpArr = [], idx = [];
    const cols = nProf + 1;

    for (let is = 0; is <= nSpan; is++) {
      const f = is / nSpan;
      const y = y0 + (y1 - y0) * f;
      const xLE = xLE0 + (xLE1 - xLE0) * f;
      const ch = chord0 + (chord1 - chord0) * f;
      const zc = z0 + (z1 - z0) * f;

      for (let ip = 0; ip <= nProf; ip++) {
        const ang = (2.0 * Math.PI * ip) / nProf;
        const s = 0.5 * (1.0 + Math.cos(ang)); // 0 = TE, 1 = LE? Wait: cos(pi)=-1 -> s=0 LE, s=1 TE
        const yt = 5.0 * thickRatio * ch * (
          0.2969 * Math.sqrt(Math.max(0, s)) - 0.1260 * s - 0.3516 * s * s + 0.2843 * s * s * s - 0.1015 * s * s * s * s
        );
        const sgn = Math.sin(ang) >= 0 ? 1.0 : -1.0;
        const x = xLE + s * ch;
        const z = zc + sgn * yt;
        const nx = s < 0.08 ? -0.8 : (s > 0.92 ? 0.6 : 0.0);
        const nz = sgn * (s < 0.08 ? 0.6 : 1.0);
        const nLen = Math.hypot(nx, nz) || 1;
        pos.push(x, y, z);
        norm.push(nx / nLen, 0, nz / nLen);
        uv.push(f, ip / nProf);
        cpArr.push(0);
      }
    }

    for (let is = 0; is < nSpan; is++) {
      for (let ip = 0; ip < nProf; ip++) {
        const a = is * cols + ip;
        const b = (is + 1) * cols + ip;
        const c = (is + 1) * cols + (ip + 1);
        const d = is * cols + (ip + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  /**
   * Build a vertical fin spanning z0..z1 at lateral offset yPos.
   */
  function buildVerticalFin(opts) {
    const { xLE0, xLE1, chord0, chord1, yPos, z0, z1, thick = 0.018, nSpan = 8, nProf = 12 } = opts;
    const pos = [], norm = [], uv = [], cpArr = [], idx = [];
    const cols = nProf + 1;

    for (let is = 0; is <= nSpan; is++) {
      const f = is / nSpan;
      const z = z0 + (z1 - z0) * f;
      const xLE = xLE0 + (xLE1 - xLE0) * f;
      const ch = chord0 + (chord1 - chord0) * f;
      for (let ip = 0; ip <= nProf; ip++) {
        const ang = (2.0 * Math.PI * ip) / nProf;
        const s = 0.5 * (1.0 + Math.cos(ang));
        const yt = thick * Math.sin(Math.PI * Math.sqrt(Math.max(0, s)));
        const sgn = Math.sin(ang) >= 0 ? 1.0 : -1.0;
        const x = xLE + s * ch;
        const y = yPos + sgn * yt;
        pos.push(x, y, z);
        norm.push(s < 0.1 ? -0.5 : 0, sgn, 0);
        uv.push(f, ip / nProf);
        cpArr.push(0);
      }
    }
    for (let is = 0; is < nSpan; is++) {
      for (let ip = 0; ip < nProf; ip++) {
        const a = is * cols + ip;
        const b = (is + 1) * cols + ip;
        const c = (is + 1) * cols + (ip + 1);
        const d = is * cols + (ip + 1);
        idx.push(a, d, b, b, d, c);
      }
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  /**
   * Build a cylindrical tube / strut / boom between two 3D points p0 and p1.
   */
  function buildTubeMesh(p0, p1, r0, r1, nSeg = 12, nLenSeg = 6) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const ax = dx / len, ay = dy / len, az = dz / len;
    // Construct orthonormal basis (u, v) perpendicular to axis a
    const ref = Math.abs(az) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let ux = ay * ref[2] - az * ref[1];
    let uy = az * ref[0] - ax * ref[2];
    let uz = ax * ref[1] - ay * ref[0];
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen; uy /= uLen; uz /= uLen;
    const vx = ay * uz - az * uy;
    const vy = az * ux - ax * uz;
    const vz = ax * uy - ay * ux;

    const pos = [], norm = [], uv = [], cpArr = [], idx = [];
    const cols = nSeg + 1;
    for (let il = 0; il <= nLenSeg; il++) {
      const f = il / nLenSeg;
      const cx = p0[0] + dx * f, cy = p0[1] + dy * f, cz = p0[2] + dz * f;
      const r = r0 + (r1 - r0) * f;
      for (let j = 0; j <= nSeg; j++) {
        const phi = (2 * Math.PI * j) / nSeg;
        const c = Math.cos(phi), s = Math.sin(phi);
        const nx = ux * c + vx * s;
        const ny = uy * c + vy * s;
        const nz = uz * c + vz * s;
        pos.push(cx + r * nx, cy + r * ny, cz + r * nz);
        norm.push(nx, ny, nz);
        uv.push(f, j / nSeg);
        cpArr.push(0);
      }
    }
    for (let il = 0; il < nLenSeg; il++) {
      for (let j = 0; j < nSeg; j++) {
        const a = il * cols + j;
        const b = (il + 1) * cols + j;
        const c = (il + 1) * cols + (j + 1);
        const d = il * cols + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(norm),
      uvs: new Float32Array(uv),
      cps: new Float32Array(cpArr),
      indices: new Uint16Array(idx),
      vertCount: pos.length / 3
    };
  }

  function buildAircraftGeometry(aircraftId) {
    if (aircraftId === "gt1990") {
      return { aeroGeo: buildFuselageGeometry(), trimGeo: null };
    }

    if (aircraftId === "heli_detailed") {
      // Sculpted helicopter cabin + nose + tapered tailboom
      const cabin = buildLoftedBody([
        { x: -0.96, z0: -0.06, ry: 0.002, rz: 0.002, flatBottom: 0.85 },
        { x: -0.88, z0: -0.05, ry: 0.11,  rz: 0.09,  flatBottom: 0.85 },
        { x: -0.70, z0: -0.03, ry: 0.18,  rz: 0.14,  flatBottom: 0.80 },
        { x: -0.48, z0: -0.01, ry: 0.21,  rz: 0.175, flatBottom: 0.78 },
        { x: -0.15, z0: -0.01, ry: 0.215, rz: 0.185, flatBottom: 0.76 },
        { x:  0.18, z0:  0.00, ry: 0.20,  rz: 0.175, flatBottom: 0.78 },
        { x:  0.42, z0:  0.03, ry: 0.145, rz: 0.125, flatBottom: 0.88 },
        { x:  0.65, z0:  0.05, ry: 0.095, rz: 0.090, flatBottom: 1.0 },
        { x:  1.15, z0:  0.07, ry: 0.064, rz: 0.064, flatBottom: 1.0 },
        { x:  1.62, z0:  0.09, ry: 0.042, rz: 0.042, flatBottom: 1.0 },
        { x:  1.68, z0:  0.09, ry: 0.002, rz: 0.002, flatBottom: 1.0 }
      ], 26);

      // Upper transmission/engine doghouse fairing directly beneath rotor mast!
      const doghouse = buildLoftedBody([
        { x: -0.34, z0: 0.15, ry: 0.004, rz: 0.004 },
        { x: -0.22, z0: 0.17, ry: 0.105, rz: 0.075 },
        { x:  0.02, z0: 0.18, ry: 0.125, rz: 0.088 },
        { x:  0.28, z0: 0.17, ry: 0.115, rz: 0.080 },
        { x:  0.50, z0: 0.13, ry: 0.075, rz: 0.052 },
        { x:  0.62, z0: 0.10, ry: 0.004, rz: 0.004 }
      ], 18);

      // Swept vertical tailfin & horizontal stabilizer
      const fin = buildVerticalFin({
        xLE0: 1.38, xLE1: 1.56, chord0: 0.28, chord1: 0.16,
        yPos: 0.0, z0: 0.06, z1: 0.42, thick: 0.024, nSpan: 8, nProf: 10
      });
      const hStab = buildWingMesh({
        xLE0: 1.18, xLE1: 1.24, chord0: 0.18, chord1: 0.14,
        y0: -0.30, y1: 0.30, z0: 0.07, z1: 0.07, thickRatio: 0.13, nSpan: 12, nProf: 10
      });

      // Dark metallic landing skids + cross struts + cockpit glass canopy
      const trim = mergeGeometries([
        buildTubeMesh([-0.68, -0.22, -0.26], [0.36, -0.22, -0.26], 0.015, 0.015, 10, 4),
        buildTubeMesh([-0.68,  0.22, -0.26], [0.36,  0.22, -0.26], 0.015, 0.015, 10, 4),
        buildTubeMesh([-0.68, -0.22, -0.26], [-0.76, -0.22, -0.20], 0.014, 0.012, 8, 2),
        buildTubeMesh([-0.68,  0.22, -0.26], [-0.76,  0.22, -0.20], 0.014, 0.012, 8, 2),
        buildTubeMesh([-0.34, -0.14, -0.12], [-0.34, -0.22, -0.26], 0.012, 0.012, 8, 2),
        buildTubeMesh([-0.34,  0.14, -0.12], [-0.34,  0.22, -0.26], 0.012, 0.012, 8, 2),
        buildTubeMesh([ 0.14, -0.14, -0.11], [ 0.14, -0.22, -0.26], 0.012, 0.012, 8, 2),
        buildTubeMesh([ 0.14,  0.14, -0.11], [ 0.14,  0.22, -0.26], 0.012, 0.012, 8, 2),
        buildTubeMesh([ 1.56,  0.00,  0.27], [ 1.56, -0.08,  0.27], 0.018, 0.016, 10, 2)
      ]);
      return { aeroGeo: mergeGeometries([cabin, doghouse, fin, hStab]), trimGeo: trim };
    }

    if (aircraftId === "osprey") {
      // Wide rounded V-22 fuselage + upswept aft cargo ramp
      const fus = buildLoftedBody([
        { x: -1.04, z0: -0.02, ry: 0.003, rz: 0.003, flatBottom: 0.85 },
        { x: -0.92, z0: -0.02, ry: 0.12,  rz: 0.10,  flatBottom: 0.82 },
        { x: -0.72, z0: -0.01, ry: 0.175, rz: 0.155, flatBottom: 0.78 },
        { x: -0.40, z0:  0.00, ry: 0.195, rz: 0.175, flatBottom: 0.78 },
        { x:  0.30, z0:  0.00, ry: 0.195, rz: 0.175, flatBottom: 0.78 },
        { x:  0.70, z0:  0.03, ry: 0.15,  rz: 0.12,  flatBottom: 0.88 },
        { x:  1.10, z0:  0.08, ry: 0.08,  rz: 0.065, flatBottom: 1.0 },
        { x:  1.18, z0:  0.09, ry: 0.003, rz: 0.003, flatBottom: 1.0 }
      ], 24);

      // High main wing spanning y = -0.96 .. +0.96
      const wing = buildWingMesh({
        xLE0: -0.22, xLE1: -0.22, chord0: 0.34, chord1: 0.34,
        y0: -0.96, y1: 0.96, z0: 0.15, z1: 0.15, thickRatio: 0.16, nSpan: 28, nProf: 14
      });
      // H-tail: horizontal stabilizer + twin vertical fins
      const hTail = buildWingMesh({
        xLE0: 0.94, xLE1: 0.94, chord0: 0.20, chord1: 0.20,
        y0: -0.44, y1: 0.44, z0: 0.10, z1: 0.10, thickRatio: 0.14, nSpan: 14, nProf: 10
      });
      const finL = buildVerticalFin({
        xLE0: 0.92, xLE1: 1.04, chord0: 0.26, chord1: 0.18,
        yPos: -0.44, z0: 0.02, z1: 0.38, thick: 0.022, nSpan: 6, nProf: 10
      });
      const finR = buildVerticalFin({
        xLE0: 0.92, xLE1: 1.04, chord0: 0.26, chord1: 0.18,
        yPos: +0.44, z0: 0.02, z1: 0.38, thick: 0.022, nSpan: 6, nProf: 10
      });
      // Sponsons along lower fuselage sides
      const sponL = buildTubeMesh([-0.36, -0.21, -0.10], [0.32, -0.21, -0.10], 0.055, 0.048, 10, 4);
      const sponR = buildTubeMesh([-0.36,  0.21, -0.10], [0.32,  0.21, -0.10], 0.055, 0.048, 10, 4);

      return {
        aeroGeo: mergeGeometries([fus, wing, hTail, finL, finR]),
        trimGeo: mergeGeometries([sponL, sponR])
      };
    }

    if (aircraftId === "quadcopter") {
      // Streamlined central drone body + 4 diagonal X-arms
      const pod = buildLoftedBody([
        { x: -0.36, z0: 0.02, ry: 0.004, rz: 0.004 },
        { x: -0.28, z0: 0.02, ry: 0.14,  rz: 0.065 },
        { x: -0.12, z0: 0.02, ry: 0.22,  rz: 0.095 },
        { x:  0.12, z0: 0.02, ry: 0.22,  rz: 0.095 },
        { x:  0.28, z0: 0.02, ry: 0.15,  rz: 0.068 },
        { x:  0.36, z0: 0.02, ry: 0.004, rz: 0.004 }
      ], 22);
      const armFL = buildTubeMesh([-0.10, -0.10, 0.05], [-0.52, -0.52, 0.09], 0.032, 0.028, 12, 8);
      const armFR = buildTubeMesh([-0.10,  0.10, 0.05], [-0.52,  0.52, 0.09], 0.032, 0.028, 12, 8);
      const armAL = buildTubeMesh([ 0.10, -0.10, 0.05], [ 0.52, -0.52, 0.09], 0.032, 0.028, 12, 8);
      const armAR = buildTubeMesh([ 0.10,  0.10, 0.05], [ 0.52,  0.52, 0.09], 0.032, 0.028, 12, 8);

      // Landing gear skids + 4 motor cans + camera gimbal
      const trim = mergeGeometries([
        buildTubeMesh([-0.52, -0.52, 0.06], [-0.52, -0.52, 0.17], 0.048, 0.044, 12, 2),
        buildTubeMesh([-0.52,  0.52, 0.06], [-0.52,  0.52, 0.17], 0.048, 0.044, 12, 2),
        buildTubeMesh([ 0.52, -0.52, 0.06], [ 0.52, -0.52, 0.17], 0.048, 0.044, 12, 2),
        buildTubeMesh([ 0.52,  0.52, 0.06], [ 0.52,  0.52, 0.17], 0.048, 0.044, 12, 2),
        buildTubeMesh([-0.24, -0.22, -0.18], [0.24, -0.22, -0.18], 0.014, 0.014, 8, 3),
        buildTubeMesh([-0.24,  0.22, -0.18], [0.24,  0.22, -0.18], 0.014, 0.014, 8, 3),
        buildTubeMesh([-0.12, -0.14, -0.04], [-0.14, -0.22, -0.18], 0.012, 0.012, 8, 2),
        buildTubeMesh([-0.12,  0.14, -0.04], [-0.14,  0.22, -0.18], 0.012, 0.012, 8, 2),
        buildTubeMesh([ 0.12, -0.14, -0.04], [ 0.14, -0.22, -0.18], 0.012, 0.012, 8, 2),
        buildTubeMesh([ 0.12,  0.14, -0.04], [ 0.14,  0.22, -0.18], 0.012, 0.012, 8, 2),
        buildTubeMesh([-0.34,  0.00, -0.04], [-0.42,  0.00, -0.08], 0.042, 0.036, 12, 2)
      ]);
      return { aeroGeo: mergeGeometries([pod, armFL, armFR, armAL, armAR]), trimGeo: trim };
    }

    // Wisk Gen-6 Style eVTOL Air Taxi (teardrop cabin + high wing + 6 rotor booms + twin tailbooms + high tail)
    const cabin = buildLoftedBody([
      { x: -0.94, z0: -0.04, ry: 0.003, rz: 0.003, flatBottom: 0.85 },
      { x: -0.80, z0: -0.03, ry: 0.12,  rz: 0.105, flatBottom: 0.82 },
      { x: -0.54, z0: -0.01, ry: 0.185, rz: 0.165, flatBottom: 0.80 },
      { x: -0.18, z0:  0.00, ry: 0.195, rz: 0.175, flatBottom: 0.80 },
      { x:  0.16, z0:  0.01, ry: 0.16,  rz: 0.14,  flatBottom: 0.85 },
      { x:  0.46, z0:  0.03, ry: 0.085, rz: 0.075, flatBottom: 0.95 },
      { x:  0.60, z0:  0.04, ry: 0.003, rz: 0.003, flatBottom: 1.0 }
    ], 24);

    const wing = buildWingMesh({
      xLE0: -0.32, xLE1: -0.30, chord0: 0.34, chord1: 0.24,
      y0: -1.36, y1: 1.36, z0: 0.15, z1: 0.15, thickRatio: 0.14, nSpan: 32, nProf: 14
    });

    // 6 rotor-mount booms (inner 2 extend aft as twin tailbooms!)
    const yBo = [-1.16, -0.78, -0.40, +0.40, +0.78, +1.16];
    const boomParts = [];
    for (let i = 0; i < yBo.length; i++) {
      const yb = yBo[i];
      const isTailBoom = Math.abs(Math.abs(yb) - 0.40) < 0.05;
      const xEnd = isTailBoom ? 1.20 : 0.32;
      boomParts.push(buildTubeMesh([-0.58, yb, 0.155], [xEnd, yb, 0.155], 0.024, 0.022, 10, isTailBoom ? 12 : 6));
    }

    // Twin vertical tailfins + high horizontal stabilizer connecting the 2 inner booms
    const wFinL = buildVerticalFin({
      xLE0: 1.02, xLE1: 1.12, chord0: 0.20, chord1: 0.14,
      yPos: -0.40, z0: 0.15, z1: 0.40, thick: 0.018, nSpan: 6, nProf: 8
    });
    const wFinR = buildVerticalFin({
      xLE0: 1.02, xLE1: 1.12, chord0: 0.20, chord1: 0.14,
      yPos: +0.40, z0: 0.15, z1: 0.40, thick: 0.018, nSpan: 6, nProf: 8
    });
    const wHStab = buildWingMesh({
      xLE0: 1.06, xLE1: 1.06, chord0: 0.16, chord1: 0.16,
      y0: -0.44, y1: 0.44, z0: 0.38, z1: 0.38, thickRatio: 0.13, nSpan: 12, nProf: 10
    });

    // Landing skids + 12 compact electric motor pods
    const trimParts = [
      buildTubeMesh([-0.55, -0.22, -0.24], [0.22, -0.22, -0.24], 0.013, 0.013, 8, 3),
      buildTubeMesh([-0.55,  0.22, -0.24], [0.22,  0.22, -0.24], 0.013, 0.013, 8, 3),
      buildTubeMesh([-0.32, -0.14, -0.12], [-0.32, -0.22, -0.24], 0.011, 0.011, 8, 2),
      buildTubeMesh([-0.32,  0.14, -0.12], [-0.32,  0.22, -0.24], 0.011, 0.011, 8, 2),
      buildTubeMesh([ 0.08, -0.12, -0.11], [ 0.08, -0.22, -0.24], 0.011, 0.011, 8, 2),
      buildTubeMesh([ 0.08,  0.12, -0.11], [ 0.08,  0.22, -0.24], 0.011, 0.011, 8, 2)
    ];
    for (let i = 0; i < yBo.length; i++) {
      trimParts.push(buildTubeMesh([-0.54, yBo[i], 0.155], [-0.54, yBo[i], 0.215], 0.026, 0.024, 10, 2));
      trimParts.push(buildTubeMesh([ 0.26, yBo[i], 0.155], [ 0.26, yBo[i], 0.215], 0.026, 0.024, 10, 2));
    }

    return {
      aeroGeo: mergeGeometries([cabin, wing, wFinL, wFinR, wHStab].concat(boomParts)),
      trimGeo: mergeGeometries(trimParts)
    };
  }

  // -------------------------------------------------------------------------
  // 6. Static Reference Lines (Blueprint Floor Grid + Freestream Arrows)
  // -------------------------------------------------------------------------
  function buildFloorGridLines() {
    const pos = [];
    const col = [];
    const zGrid = -0.38;
    const pushSeg = (x0, y0, z0, x1, y1, z1, r, g, b, a) => {
      pos.push(x0, y0, z0, x1, y1, z1);
      col.push(r, g, b, a, r, g, b, a);
    };

    // Grid lines x in [-1.5, 2.5], y in [-1.5, 1.5]
    for (let ix = -3; ix <= 5; ix++) {
      const x = ix * 0.5;
      const major = (ix === 0 || ix === -2);
      const a = major ? 0.24 : 0.11;
      pushSeg(x, -1.5, zGrid, x, 1.5, zGrid, 0.42, 0.64, 0.96, a);
    }
    for (let iy = -3; iy <= 3; iy++) {
      const y = iy * 0.5;
      const major = (iy === 0);
      const a = major ? 0.24 : 0.11;
      pushSeg(-1.5, y, zGrid, 2.5, y, zGrid, 0.42, 0.64, 0.96, a);
    }

    // Freestream velocity arrow ahead of nose
    const ax0 = -1.78, ax1 = -1.24, ay = 0.78, az = 0.08;
    pushSeg(ax0, ay, az, ax1, ay, az, 0.18, 0.85, 0.76, 0.92);
    pushSeg(ax1, ay, az, ax1 - 0.11, ay + 0.06, az, 0.18, 0.85, 0.76, 0.92);
    pushSeg(ax1, ay, az, ax1 - 0.11, ay - 0.06, az, 0.18, 0.85, 0.76, 0.92);
    pushSeg(ax1, ay, az, ax1 - 0.11, ay, az + 0.05, 0.18, 0.85, 0.76, 0.92);
    pushSeg(ax1, ay, az, ax1 - 0.11, ay, az - 0.05, 0.18, 0.85, 0.76, 0.92);

    // Subtle 3D axes triad at corner (-1.5, -1.35, -0.36)
    const ox = -1.5, oy = -1.35, oz = -0.36, L = 0.28;
    pushSeg(ox, oy, oz, ox + L, oy, oz, 0.95, 0.38, 0.35, 0.80); // +X
    pushSeg(ox, oy, oz, ox, oy + L, oz, 0.24, 0.85, 0.55, 0.80); // +Y
    pushSeg(ox, oy, oz, ox, oy, oz + L, 0.36, 0.72, 1.00, 0.80); // +Z

    return { positions: new Float32Array(pos), colors: new Float32Array(col), count: pos.length / 3 };
  }

  // -------------------------------------------------------------------------
  // 7. Synchronized 2D Crown Cp(X/R) Strip Chart Renderer
  // -------------------------------------------------------------------------
  function drawCrownCpChart(canvas, sim) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width || canvas.width || 320));
    const cssH = Math.max(120, Math.round(rect.height || canvas.height || 150));
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);

    const W = cssW, H = cssH;
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, W, H);

    const padL = 34, padR = 12, padT = 16, padB = 24;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const cfg = sim.getAircraftConfig ? sim.getAircraftConfig() : { profileMaxXr: 2.0 };
    const xrMax = cfg.profileMaxXr || 2.0;
    const isSpanwise = (sim.aircraft === "osprey" || sim.aircraft === "wisk");
    const cpMinAxis = -3.8, cpMaxAxis = 3.2;

    const toX = (xr) => padL + (xr / xrMax) * pw;
    const toY = (cp) => padT + ((cpMaxAxis - Math.max(cpMinAxis, Math.min(cpMaxAxis, cp))) / (cpMaxAxis - cpMinAxis)) * ph;

    // Horizontal grid lines
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    for (const g of [-3, -2, -1, 0, 1, 2, 3]) {
      const y = toY(g);
      ctx.strokeStyle = g === 0 ? "rgba(148,163,184,0.48)" : "rgba(148,163,184,0.12)";
      ctx.lineWidth = g === 0 ? 1.1 : 0.7;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      if (g === -3 || g === 0 || g === 3) {
        ctx.fillStyle = "#64748b";
        ctx.textAlign = "right";
        ctx.fillText(g > 0 ? `+${g}` : `${g}`, padL - 5, y + 3);
      }
    }

    // Vertical station markers (Hub at X/R = 1.0 or Centerline at mid-span)
    const xHub = isSpanwise ? toX(xrMax * 0.5) : toX(1.0);
    ctx.strokeStyle = "rgba(148,163,184,0.28)";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xHub, padT); ctx.lineTo(xHub, H - padB); ctx.stroke();
    ctx.setLineDash([]);

    // Impingement station marker
    const impXr = sim.telemetry.impingeXr;
    if (!isSpanwise && impXr >= 0 && impXr <= xrMax) {
      const xImp = toX(impXr);
      ctx.strokeStyle = "rgba(56,189,248,0.40)";
      ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.moveTo(xImp, padT); ctx.lineTo(xImp, H - padB); ctx.stroke();
      ctx.setLineDash([]);
    }

    const crown = sim.sampleCrownCpProfile(72, xrMax);
    const y0 = toY(0);

    // Positive overpressure fill (warm coral) & negative suction fill (electric blue)
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, pw, y0 - padT);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(toX(crown.xs[0]), y0);
    for (let i = 0; i < crown.xs.length; i++) ctx.lineTo(toX(crown.xs[i]), toY(crown.cps[i]));
    ctx.lineTo(toX(crown.xs[crown.xs.length - 1]), y0);
    ctx.closePath();
    ctx.fillStyle = "rgba(251, 113, 66, 0.28)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, y0, pw, H - padB - y0);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(toX(crown.xs[0]), y0);
    for (let i = 0; i < crown.xs.length; i++) ctx.lineTo(toX(crown.xs[i]), toY(crown.cps[i]));
    ctx.lineTo(toX(crown.xs[crown.xs.length - 1]), y0);
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
    ctx.fill();
    ctx.restore();

    // Main Cp curve
    ctx.strokeStyle = "#161B22";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < crown.xs.length; i++) {
      const px = toX(crown.xs[i]);
      const py = toY(crown.cps[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Peak & trough dots
    const maxPx = toX(crown.cpMaxXr), maxPy = toY(crown.cpMax);
    ctx.fillStyle = "#C84B28";
    ctx.beginPath(); ctx.arc(maxPx, maxPy, 3.5, 0, Math.PI * 2); ctx.fill();

    const minPx = toX(crown.cpMinXr), minPy = toY(crown.cpMin);
    ctx.fillStyle = "#1E4D8C";
    ctx.beginPath(); ctx.arc(minPx, minPy, 3.5, 0, Math.PI * 2); ctx.fill();

    // Axis labels
    ctx.fillStyle = "#5C6778";
    ctx.textAlign = "left";
    ctx.fillText(isSpanwise ? "Port Tip" : "Nose 0R", padL, H - 7);
    ctx.textAlign = "center";
    ctx.fillText(isSpanwise ? "Centerline" : (sim.aircraft === "quadcopter" ? "Center" : "Hub 1R"), xHub, H - 7);
    ctx.textAlign = "right";
    ctx.fillText(isSpanwise ? "Stbd Tip" : `Aft ${xrMax.toFixed(1)}R`, W - padR, H - 7);

    // Compact live peak readout top-right
    ctx.fillStyle = "#B45309";
    ctx.textAlign = "right";
    ctx.fillText(`+${crown.cpMax.toFixed(2)}`, W - padR, padT + 2);
    ctx.fillStyle = "#1E4D8C";
    ctx.fillText(`${crown.cpMin.toFixed(2)}`, W - padR - 46, padT + 2);

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 8. Main 3D WebGL Scene Controller (with Canvas2D fallback)
  // -------------------------------------------------------------------------
  function createScene(canvas, sim, options) {
    const opts = options || {};
    const viewOpts = {
      showCpHeatmap: opts.showCpHeatmap !== undefined ? opts.showCpHeatmap : true,
      showBemGrid: opts.showBemGrid !== undefined ? opts.showBemGrid : true,
      showFilaments: opts.showFilaments !== undefined ? opts.showFilaments : true,
      showParticles: opts.showParticles !== undefined ? opts.showParticles : true,
      showHalos: opts.showHalos !== undefined ? opts.showHalos : true,
      showStreamlines: opts.showStreamlines !== undefined ? opts.showStreamlines : false,
      showImageGhosts: opts.showImageGhosts !== undefined ? opts.showImageGhosts : false,
      showProbes: opts.showProbes !== undefined ? opts.showProbes : true,
      colorMode: opts.colorMode || "blade" // "blade" | "age" | "circulation" | "velocity" | "helicity"
    };

    // Camera state (current + smooth target)
    const p0 = CAMERA_PRESETS.iso;
    const cam = {
      az: p0.az, el: p0.el, dist: p0.dist, target: p0.target.slice(),
      tAz: p0.az, tEl: p0.el, tDist: p0.dist, tTarget: p0.target.slice(),
      preset: "iso"
    };

    let gl = null;
    let useWebGL = false;
    try {
      gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
           canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
      if (gl) useWebGL = true;
    } catch (_) {
      useWebGL = false;
    }

    // WebGL resources
    let meshProg, lineProg, partProg;
    let currentAircraftId = null;
    let fusGeo, fusVboPos, fusVboNorm, fusVboUv, fusVboCp, fusIbo;
    let trimGeo = null, trimBuf = null;
    let nacelleGeo = null, nacelleBuf = null;
    let probeCollarGeo = null, probeCollarBuf = null;
    let probeStemGeo = null, probeStemBuf = null;
    let probeBallGeo = null, probeBallBuf = null;
    let bladeGeo, bladeVboPos, bladeVboNorm, bladeVboUv, bladeVboCp, bladeIbo;
    let mastGeo, mastVboPos, mastVboNorm, mastVboUv, mastVboCp, mastIbo;
    let hubGeo, hubVboPos, hubVboNorm, hubVboUv, hubVboCp, hubIbo;
    let gridData, gridVboPos, gridVboCol;
    let dynLineVboPos, dynLineVboCol;
    let partVboPos, partVboCol, partVboSize;

    // Last frame camera matrices for exact raycasting and 2D screen-space label projection
    let lastVP = null;
    let lastCssW = 900, lastCssH = 520;
    let selectedProbeId = null;

    // Cache streamlines so they recompute only when sim.step changes
    let cachedStreamStep = -1;
    let cachedStreamlines = [];
    let cachedCpStep = -1;
    let cpDirty = true;

    function makeStaticMeshBuffers(geo) {
      const bPos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
      gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);

      const bNorm = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bNorm);
      gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);

      const bUv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
      gl.bufferData(gl.ARRAY_BUFFER, geo.uvs, gl.STATIC_DRAW);

      const bCp = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bCp);
      gl.bufferData(gl.ARRAY_BUFFER, geo.cps, gl.DYNAMIC_DRAW);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

      return { bPos, bNorm, bUv, bCp, ibo, count: geo.indices.length };
    }

    function deleteMeshBuffers(buf) {
      if (!buf || !gl) return;
      gl.deleteBuffer(buf.bPos);
      gl.deleteBuffer(buf.bNorm);
      gl.deleteBuffer(buf.bUv);
      gl.deleteBuffer(buf.bCp);
      gl.deleteBuffer(buf.ibo);
    }

    function syncAircraftMeshes() {
      const aid = sim.aircraft || "gt1990";
      if (aid === currentAircraftId) return;
      currentAircraftId = aid;
      const built = buildAircraftGeometry(aid);
      fusGeo = built.aeroGeo;
      trimGeo = built.trimGeo;
      if (useWebGL) {
        if (fusVboPos) {
          gl.deleteBuffer(fusVboPos); gl.deleteBuffer(fusVboNorm);
          gl.deleteBuffer(fusVboUv);  gl.deleteBuffer(fusVboCp);
          gl.deleteBuffer(fusIbo);
        }
        const fb = makeStaticMeshBuffers(fusGeo);
        fusVboPos = fb.bPos; fusVboNorm = fb.bNorm; fusVboUv = fb.bUv; fusVboCp = fb.bCp; fusIbo = fb.ibo;

        deleteMeshBuffers(trimBuf);
        trimBuf = trimGeo ? makeStaticMeshBuffers(trimGeo) : null;
      }
      cpDirty = true;
      cachedCpStep = -1;
      cachedStreamStep = -1;
    }

    if (useWebGL) {
      try {
        meshProg = createProgram(gl, MESH_VS, MESH_FS);
        lineProg = createProgram(gl, LINE_VS, LINE_FS);
        partProg = createProgram(gl, PARTICLE_VS, PARTICLE_FS);

        syncAircraftMeshes();

        bladeGeo = buildNaca0015BladeGeometry();
        const bb = makeStaticMeshBuffers(bladeGeo);
        bladeVboPos = bb.bPos; bladeVboNorm = bb.bNorm; bladeVboUv = bb.bUv; bladeVboCp = bb.bCp; bladeIbo = bb.ibo;

        mastGeo = buildCylinderGeometry(0.022, 0.018, C.FUS_RADIUS * 0.72, C.HUB_Z, 18);
        const mb = makeStaticMeshBuffers(mastGeo);
        mastVboPos = mb.bPos; mastVboNorm = mb.bNorm; mastVboUv = mb.bUv; mastVboCp = mb.bCp; mastIbo = mb.ibo;

        hubGeo = buildCylinderGeometry(0.052, 0.036, -0.028, 0.032, 20);
        const hb = makeStaticMeshBuffers(hubGeo);
        hubVboPos = hb.bPos; hubVboNorm = hb.bNorm; hubVboUv = hb.bUv; hubVboCp = hb.bCp; hubIbo = hb.ibo;

        // Tilting Osprey wingtip nacelle cylinder (local origin at rotor hub, extending down along -Z)
        nacelleGeo = buildCylinderGeometry(0.088, 0.068, -0.26, -0.02, 18);
        nacelleBuf = makeStaticMeshBuffers(nacelleGeo);

        // 3D Fuselage BVI Microphone Probe meshes (mounting collar + stalk + pulsing acoustic sphere)
        probeCollarGeo = buildCylinderGeometry(0.020, 0.014, -0.004, 0.009, 14);
        probeCollarBuf = makeStaticMeshBuffers(probeCollarGeo);
        probeStemGeo = buildCylinderGeometry(0.0075, 0.0052, 0.006, 0.068, 12);
        probeStemBuf = makeStaticMeshBuffers(probeStemGeo);
        probeBallGeo = buildSphereGeometry(1.0, 14, 10);
        probeBallBuf = makeStaticMeshBuffers(probeBallGeo);

        gridData = buildFloorGridLines();
        gridVboPos = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gridVboPos);
        gl.bufferData(gl.ARRAY_BUFFER, gridData.positions, gl.STATIC_DRAW);
        gridVboCol = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gridVboCol);
        gl.bufferData(gl.ARRAY_BUFFER, gridData.colors, gl.STATIC_DRAW);

        dynLineVboPos = gl.createBuffer();
        dynLineVboCol = gl.createBuffer();
        partVboPos = gl.createBuffer();
        partVboCol = gl.createBuffer();
        partVboSize = gl.createBuffer();
      } catch (err) {
        console.warn("WebGL init fallback to Canvas2D:", err);
        useWebGL = false;
      }
    }

    function markCpDirty() {
      cpDirty = true;
      cachedStreamStep = -1;
    }

    function updateFuselageCpBuffer() {
      if (!fusGeo) return;
      if (!cpDirty && cachedCpStep === sim.step) return;
      const pos = fusGeo.positions;
      const norm = fusGeo.normals;
      const cps = fusGeo.cps;
      const n = fusGeo.vertCount;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        cps[i] = sim.evaluateSurfaceCp(pos[i3], pos[i3 + 1], pos[i3 + 2], norm[i3], norm[i3 + 1], norm[i3 + 2]);
      }
      if (useWebGL) {
        gl.bindBuffer(gl.ARRAY_BUFFER, fusVboCp);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, cps);
      }
      cachedCpStep = sim.step;
      cpDirty = false;
    }

    function bindMeshAttribs(bPos, bNorm, bUv, bCp, ibo) {
      const aPos = gl.getAttribLocation(meshProg, "aPos");
      const aNorm = gl.getAttribLocation(meshProg, "aNorm");
      const aUv = gl.getAttribLocation(meshProg, "aUv");
      const aCp = gl.getAttribLocation(meshProg, "aCp");

      gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bNorm);
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);

      if (aUv >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
        gl.enableVertexAttribArray(aUv);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
      }
      if (aCp >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bCp);
        gl.enableVertexAttribArray(aCp);
        gl.vertexAttribPointer(aCp, 1, gl.FLOAT, false, 0, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    }

    function drawDynamicLines(vp, posArr, colArr, mode) {
      if (posArr.length === 0) return;
      gl.useProgram(lineProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(lineProg, "uMVP"), false, vp);

      const aPos = gl.getAttribLocation(lineProg, "aPos");
      const aCol = gl.getAttribLocation(lineProg, "aColor");

      gl.bindBuffer(gl.ARRAY_BUFFER, dynLineVboPos);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posArr), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, dynLineVboCol);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colArr), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aCol);
      gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);

      gl.drawArrays(mode || gl.LINES, 0, posArr.length / 3);
    }

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round((rect.width || canvas.width || 900) * dpr));
      const h = Math.max(200, Math.round((rect.height || canvas.height || 520) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return { w, h, dpr };
    }

    function stepCameraSmoothing() {
      const k = 0.16;
      cam.az += (cam.tAz - cam.az) * k;
      cam.el += (cam.tEl - cam.el) * k;
      cam.dist += (cam.tDist - cam.dist) * k;
      cam.target[0] += (cam.tTarget[0] - cam.target[0]) * k;
      cam.target[1] += (cam.tTarget[1] - cam.target[1]) * k;
      cam.target[2] += (cam.tTarget[2] - cam.target[2]) * k;
    }

    function getEyePosition() {
      const az = (cam.az * Math.PI) / 180;
      const el = (cam.el * Math.PI) / 180;
      const ce = Math.cos(el), se = Math.sin(el);
      return [
        cam.target[0] + cam.dist * ce * Math.sin(az),
        cam.target[1] - cam.dist * ce * Math.cos(az),
        cam.target[2] + cam.dist * se
      ];
    }

    function renderWebGL() {
      syncAircraftMeshes();
      const { w, h, dpr } = resizeCanvas();
      stepCameraSmoothing();
      updateFuselageCpBuffer();

      gl.viewport(0, 0, w, h);
      gl.clearColor(0.980, 0.976, 0.965, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const eye = getEyePosition();
      const proj = mat4Perspective((38 * Math.PI) / 180, w / h, 0.08, 30.0);
      const view = mat4LookAt(eye, cam.target, [0, 0, 1]);
      const vp = mat4Multiply(proj, view);
      lastVP = vp;
      lastCssW = w / dpr;
      lastCssH = h / dpr;

      // 1. Static Blueprint Floor Grid + Freestream Arrow
      gl.useProgram(lineProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(lineProg, "uMVP"), false, vp);
      const lPos = gl.getAttribLocation(lineProg, "aPos");
      const lCol = gl.getAttribLocation(lineProg, "aColor");
      gl.bindBuffer(gl.ARRAY_BUFFER, gridVboPos);
      gl.enableVertexAttribArray(lPos);
      gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gridVboCol);
      gl.enableVertexAttribArray(lCol);
      gl.vertexAttribPointer(lCol, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, gridData.count);

      // 2. Rotor Tip-Path Rings + Azimuth Crosshairs (all active rotors)
      const rotors = sim.rotors && sim.rotors.length ? sim.rotors : [{
        id: 0, x: C.HUB_X, y: C.HUB_Y, z: C.HUB_Z, radius: C.R, nBlades: sim.nBlades, spin: 1,
        tiltDeg: sim.tiltDeg, phaseOffset: 0.0, chordScale: 1.0
      }];
      const nRotors = rotors.length;
      const ringPos = [], ringCol = [];
      const nRing = nRotors > 4 ? 36 : 72;
      for (let ri = 0; ri < nRotors; ri++) {
        const rot = rotors[ri];
        const rAlpha = nRotors > 4 ? 0.36 : 0.45;
        for (let i = 0; i < nRing; i++) {
          if (i % 2 === 1) continue;
          const a0 = (2 * Math.PI * i) / nRing;
          const a1 = (2 * Math.PI * (i + 1)) / nRing;
          const p0 = sim.rotorBladePoint ? sim.rotorBladePoint(rot, a0, 1.0) : sim.bladePoint(a0, 1.0);
          const p1 = sim.rotorBladePoint ? sim.rotorBladePoint(rot, a1, 1.0) : sim.bladePoint(a1, 1.0);
          ringPos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
          ringCol.push(0.58, 0.70, 0.86, rAlpha, 0.58, 0.70, 0.86, rAlpha);
        }
        if (nRotors <= 2) {
          for (let q = 0; q < 4; q++) {
            const ang = (q * Math.PI) / 2;
            const pIn = sim.rotorBladePoint ? sim.rotorBladePoint(rot, ang, 0.94) : sim.bladePoint(ang, 0.94);
            const pOut = sim.rotorBladePoint ? sim.rotorBladePoint(rot, ang, 1.06) : sim.bladePoint(ang, 1.06);
            const c = q === 1 ? [0.22, 0.78, 0.98, 0.7] : q === 3 ? [0.98, 0.48, 0.28, 0.7] : [0.75, 0.82, 0.92, 0.55];
            ringPos.push(pIn[0], pIn[1], pIn[2], pOut[0], pOut[1], pOut[2]);
            ringCol.push(c[0], c[1], c[2], c[3], c[0], c[1], c[2], c[3]);
          }
        }
      }
      drawDynamicLines(vp, ringPos, ringCol, gl.LINES);

      // 3. Solid 3D Meshes: Airframe (live Cp), Structural Trim, Hubs/Nacelles, Rotating Blades
      gl.useProgram(meshProg);
      const uMVP = gl.getUniformLocation(meshProg, "uMVP");
      const uModel = gl.getUniformLocation(meshProg, "uModel");
      const uBaseColor = gl.getUniformLocation(meshProg, "uBaseColor");
      const uEyePos = gl.getUniformLocation(meshProg, "uEyePos");
      const uColorMode = gl.getUniformLocation(meshProg, "uColorMode");
      const uShowGrid = gl.getUniformLocation(meshProg, "uShowGrid");
      const uAlpha = gl.getUniformLocation(meshProg, "uAlpha");
      gl.uniform3fv(uEyePos, eye);
      gl.uniform1f(uAlpha, 1.0);

      // 3a. Wetted Airframe Mesh (with live Cp heatmap)
      const idMat = mat4Identity();
      gl.uniformMatrix4fv(uMVP, false, vp);
      gl.uniformMatrix4fv(uModel, false, idMat);
      gl.uniform3f(uBaseColor, 0.62, 0.69, 0.78);
      gl.uniform1f(uColorMode, viewOpts.showCpHeatmap ? 1.0 : 0.0);
      gl.uniform1f(uShowGrid, viewOpts.showBemGrid ? 1.0 : 0.0);
      bindMeshAttribs(fusVboPos, fusVboNorm, fusVboUv, fusVboCp, fusIbo);
      gl.drawElements(gl.TRIANGLES, fusGeo.indices.length, gl.UNSIGNED_SHORT, 0);

      // 3a2. Metallic Structural Trim (skids, motor pods, sponsons, struts)
      gl.uniform1f(uColorMode, 0.0);
      gl.uniform1f(uShowGrid, 0.0);
      if (trimBuf) {
        gl.uniformMatrix4fv(uMVP, false, vp);
        gl.uniformMatrix4fv(uModel, false, idMat);
        gl.uniform3f(uBaseColor, 0.28, 0.34, 0.44);
        bindMeshAttribs(trimBuf.bPos, trimBuf.bNorm, trimBuf.bUv, trimBuf.bCp, trimBuf.ibo);
        gl.drawElements(gl.TRIANGLES, trimBuf.count, gl.UNSIGNED_SHORT, 0);
      }

      // 3b. Rotor Mast (single-rotor craft) or Osprey Tilting Wingtip Nacelles
      if (sim.aircraft === "gt1990" || sim.aircraft === "heli_detailed") {
        gl.uniformMatrix4fv(uMVP, false, vp);
        gl.uniformMatrix4fv(uModel, false, idMat);
        gl.uniform3f(uBaseColor, 0.74, 0.80, 0.88);
        bindMeshAttribs(mastVboPos, mastVboNorm, mastVboUv, mastVboCp, mastIbo);
        gl.drawElements(gl.TRIANGLES, mastGeo.indices.length, gl.UNSIGNED_SHORT, 0);
      } else if (sim.aircraft === "osprey" && nacelleBuf) {
        bindMeshAttribs(nacelleBuf.bPos, nacelleBuf.bNorm, nacelleBuf.bUv, nacelleBuf.bCp, nacelleBuf.ibo);
        gl.uniform3f(uBaseColor, 0.40, 0.47, 0.56);
        for (let ri = 0; ri < nRotors; ri++) {
          const rot = rotors[ri];
          const nModel = mat4TranslateRotateY(rot.x, rot.y, rot.z, (rot.tiltDeg * Math.PI) / 180.0);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, nModel));
          gl.uniformMatrix4fv(uModel, false, nModel);
          gl.drawElements(gl.TRIANGLES, nacelleBuf.count, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 3c. Rotor Hub Caps (all rotors)
      bindMeshAttribs(hubVboPos, hubVboNorm, hubVboUv, hubVboCp, hubIbo);
      gl.uniform3f(uBaseColor, 0.88, 0.91, 0.96);
      for (let ri = 0; ri < nRotors; ri++) {
        const hModel = mat4RotorHub(rotors[ri]);
        gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, hModel));
        gl.uniformMatrix4fv(uModel, false, hModel);
        gl.drawElements(gl.TRIANGLES, hubGeo.indices.length, gl.UNSIGNED_SHORT, 0);
      }

      // 3d. Rotating Multi-Rotor NACA0015 Blades
      bindMeshAttribs(bladeVboPos, bladeVboNorm, bladeVboUv, bladeVboCp, bladeIbo);
      for (let ri = 0; ri < nRotors; ri++) {
        const rot = rotors[ri];
        const nbR = rot.nBlades;
        const dAng = (2 * Math.PI) / nbR;
        for (let b = 0; b < nbR; b++) {
          const psiB = rot.spin * sim.psi + rot.phaseOffset + b * dAng;
          const bModel = mat4TransformRotorBlade(rot, psiB);
          let bCol;
          if (nRotors === 1) bCol = BLADE_PALETTE[b % BLADE_PALETTE.length];
          else if (nRotors === 2) bCol = ri === 0 ? [0.22, 0.78, 0.98] : [0.98, 0.46, 0.26];
          else if (nRotors === 4) bCol = BLADE_PALETTE[ri % 4];
          else bCol = ri < 6 ? (rot.spin > 0 ? [0.22, 0.78, 0.98] : [0.20, 0.86, 0.64])
                             : (rot.spin > 0 ? [0.98, 0.50, 0.28] : [0.98, 0.78, 0.20]);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, bModel));
          gl.uniformMatrix4fv(uModel, false, bModel);
          gl.uniform3f(uBaseColor, bCol[0], bCol[1], bCol[2]);
          gl.drawElements(gl.TRIANGLES, bladeGeo.indices.length, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 3e. Spinning 4-blade anti-torque tail rotor on Detailed Utility Helicopter
      if (sim.aircraft === "heli_detailed") {
        gl.uniform3f(uBaseColor, 0.98, 0.75, 0.18);
        for (let b = 0; b < 4; b++) {
          const psiT = sim.psi * 4.5 + (b * Math.PI) / 2;
          const tModel = mat4TailRotorBlade(psiT);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, tModel));
          gl.uniformMatrix4fv(uModel, false, tModel);
          gl.drawElements(gl.TRIANGLES, bladeGeo.indices.length, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 3f. 3D Fuselage BVI Microphone Probes (mounting collar + stalk + pulsing acoustic head)
      if (viewOpts.showProbes && sim.probes && sim.probes.length > 0 && probeCollarBuf && probeStemBuf && probeBallBuf) {
        gl.uniform1f(uColorMode, 0.0);
        gl.uniform1f(uShowGrid, 0.0);
        for (let pi = 0; pi < sim.probes.length; pi++) {
          const pr = sim.probes[pi];
          const rgb = pr.colorRgb || [0.12, 0.30, 0.55];
          const isSel = selectedProbeId === pr.id;
          const cpPulse = Math.min(1.0, Math.abs(pr.lastCp || 0.0) / 3.0);
          const headScale = (isSel ? 0.026 : 0.021) * (1.0 + 0.32 * cpPulse);

          // Base collar flush on fuselage
          const collarMat = mat4OrientOnNormal(pr.x, pr.y, pr.z, pr.nx, pr.ny, pr.nz, 1.0, 1.0, 1.0);
          bindMeshAttribs(probeCollarBuf.bPos, probeCollarBuf.bNorm, probeCollarBuf.bUv, probeCollarBuf.bCp, probeCollarBuf.ibo);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, collarMat));
          gl.uniformMatrix4fv(uModel, false, collarMat);
          gl.uniform3f(uBaseColor, 0.16, 0.20, 0.26);
          gl.drawElements(gl.TRIANGLES, probeCollarBuf.count, gl.UNSIGNED_SHORT, 0);

          // Probe stem along outward surface normal
          bindMeshAttribs(probeStemBuf.bPos, probeStemBuf.bNorm, probeStemBuf.bUv, probeStemBuf.bCp, probeStemBuf.ibo);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, collarMat));
          gl.uniformMatrix4fv(uModel, false, collarMat);
          gl.uniform3f(uBaseColor, 0.26 + rgb[0] * 0.45, 0.28 + rgb[1] * 0.45, 0.32 + rgb[2] * 0.45);
          gl.drawElements(gl.TRIANGLES, probeStemBuf.count, gl.UNSIGNED_SHORT, 0);

          // Pulsing acoustic microphone sphere at stem tip
          const tipX = pr.x + pr.nx * 0.072;
          const tipY = pr.y + pr.ny * 0.072;
          const tipZ = pr.z + pr.nz * 0.072;
          const ballMat = mat4OrientOnNormal(tipX, tipY, tipZ, pr.nx, pr.ny, pr.nz, headScale, headScale, headScale);
          bindMeshAttribs(probeBallBuf.bPos, probeBallBuf.bNorm, probeBallBuf.bUv, probeBallBuf.bCp, probeBallBuf.ibo);
          gl.uniformMatrix4fv(uMVP, false, mat4Multiply(vp, ballMat));
          gl.uniformMatrix4fv(uModel, false, ballMat);
          const boost = isSel ? 0.16 : 0.08 * cpPulse;
          gl.uniform3f(
            uBaseColor,
            Math.min(1.0, rgb[0] + boost),
            Math.min(1.0, rgb[1] + boost),
            Math.min(1.0, rgb[2] + boost)
          );
          gl.drawElements(gl.TRIANGLES, probeBallBuf.count, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 4. 3D Streamlines (if enabled)
      if (viewOpts.showStreamlines) {
        if (cachedStreamStep !== sim.step) {
          cachedStreamlines = sim.computeStreamlines(34, 0.095);
          cachedStreamStep = sim.step;
        }
        const slPos = [], slCol = [];
        for (let s = 0; s < cachedStreamlines.length; s++) {
          const line = cachedStreamlines[s];
          for (let k = 0; k < line.length - 1; k++) {
            const p0 = line[k], p1 = line[k + 1];
            const c0 = p0.vz < -0.03 ? [0.16, 0.84, 0.96] : p0.vz > 0.01 ? [0.98, 0.72, 0.26] : [0.46, 0.76, 0.92];
            const alpha = 0.52 * (1.0 - 0.55 * (k / line.length));
            slPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
            slCol.push(c0[0], c0[1], c0[2], alpha, c0[0], c0[1], c0[2], alpha * 0.9);
          }
        }
        drawDynamicLines(vp, slPos, slCol, gl.LINES);
      }

      // 5. 3D Helical Tip-Vortex Filaments (grouped cleanly by rotorIdx + blade)
      const gTip = sim.gammaTip();
      if (viewOpts.showFilaments && sim.particles.length > 0) {
        const filPos = [], filCol = [];
        const groups = new Map();
        for (let i = 0; i < sim.particles.length; i++) {
          const p = sim.particles[i];
          const key = ((p.rotorIdx || 0) << 4) | (p.blade & 15);
          let arr = groups.get(key);
          if (!arr) { arr = []; groups.set(key, arr); }
          arr.push(p);
        }
        const maxJump = nRotors > 4 ? 0.28 : 0.45;
        groups.forEach((arr) => {
          arr.sort((a, c) => a.age - c.age);
          for (let k = 0; k < arr.length - 1; k++) {
            const p0 = arr[k], p1 = arr[k + 1];
            if (Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) > maxJump) continue;
            const c0 = getParticleColor(p0, viewOpts.colorMode, gTip, sim.mu, nRotors);
            const c1 = getParticleColor(p1, viewOpts.colorMode, gTip, sim.mu, nRotors);
            const a0 = Math.max(0.14, 0.90 * (1.0 - p0.age / 76.0));
            const a1 = Math.max(0.14, 0.90 * (1.0 - p1.age / 76.0));
            filPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
            filCol.push(c0[0], c0[1], c0[2], a0, c1[0], c1[1], c1[2], a1);
          }
        });
        drawDynamicLines(vp, filPos, filCol, gl.LINES);
      }

      // 6. GPU Point-Sprite Smeared Vortex Particles (Halo pass + Crisp core pass)
      if ((viewOpts.showParticles || viewOpts.showHalos) && sim.particles.length > 0) {
        const pts = sim.particles;
        const n = pts.length;
        const pPos = new Float32Array(n * 3);
        const pColHalo = new Float32Array(n * 4);
        const pColCore = new Float32Array(n * 4);
        const pSizeHalo = new Float32Array(n);
        const pSizeCore = new Float32Array(n);

        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const c = getParticleColor(p, viewOpts.colorMode, gTip, sim.mu, nRotors);
          const fade = Math.max(0.16, 1.0 - p.age / 78.0);
          pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;

          pColHalo[i * 4] = c[0]; pColHalo[i * 4 + 1] = c[1]; pColHalo[i * 4 + 2] = c[2];
          pColHalo[i * 4 + 3] = 0.28 * fade;

          pColCore[i * 4] = c[0]; pColCore[i * 4 + 1] = c[1]; pColCore[i * 4 + 2] = c[2];
          pColCore[i * 4 + 3] = 0.96 * fade;

          pSizeHalo[i] = p.sigma * 2.4;
          pSizeCore[i] = nRotors > 4 ? 0.022 : 0.028;
        }

        gl.useProgram(partProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(partProg, "uMV"), false, view);
        gl.uniformMatrix4fv(gl.getUniformLocation(partProg, "uProj"), false, proj);
        const focalPx = (h * 0.5) / Math.tan((19 * Math.PI) / 180);
        gl.uniform1f(gl.getUniformLocation(partProg, "uPointScale"), focalPx);

        const aPos = gl.getAttribLocation(partProg, "aPos");
        const aCol = gl.getAttribLocation(partProg, "aColor");
        const aSize = gl.getAttribLocation(partProg, "aSize");
        const uHalo = gl.getUniformLocation(partProg, "uHaloMode");

        gl.bindBuffer(gl.ARRAY_BUFFER, partVboPos);
        gl.bufferData(gl.ARRAY_BUFFER, pPos, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

        gl.depthMask(false);

        // 6a. Additive smeared core halos
        if (viewOpts.showHalos) {
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.uniform1f(uHalo, 1.0);
          gl.bindBuffer(gl.ARRAY_BUFFER, partVboCol);
          gl.bufferData(gl.ARRAY_BUFFER, pColHalo, gl.DYNAMIC_DRAW);
          gl.enableVertexAttribArray(aCol);
          gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ARRAY_BUFFER, partVboSize);
          gl.bufferData(gl.ARRAY_BUFFER, pSizeHalo, gl.DYNAMIC_DRAW);
          gl.enableVertexAttribArray(aSize);
          gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.POINTS, 0, n);
        }

        // 6b. Crisp luminous particle cores
        if (viewOpts.showParticles) {
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform1f(uHalo, 0.0);
          gl.bindBuffer(gl.ARRAY_BUFFER, partVboCol);
          gl.bufferData(gl.ARRAY_BUFFER, pColCore, gl.DYNAMIC_DRAW);
          gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ARRAY_BUFFER, partVboSize);
          gl.bufferData(gl.ARRAY_BUFFER, pSizeCore, gl.DYNAMIC_DRAW);
          gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.POINTS, 0, n);
        }

        // 6c. Optional Kelvin mirror image-vortex ghost markers inside fuselage
        if (viewOpts.showImageGhosts && sim.useImage) {
          const ghosts = pts.filter((p) => p.nearFus);
          if (ghosts.length > 0) {
            const gPos = new Float32Array(ghosts.length * 3);
            const gCol = new Float32Array(ghosts.length * 4);
            const gSz = new Float32Array(ghosts.length);
            for (let i = 0; i < ghosts.length; i++) {
              gPos[i * 3] = ghosts[i].ix; gPos[i * 3 + 1] = ghosts[i].iy; gPos[i * 3 + 2] = ghosts[i].iz;
              gCol[i * 4] = 0.72; gCol[i * 4 + 1] = 0.42; gCol[i * 4 + 2] = 0.98; gCol[i * 4 + 3] = 0.75;
              gSz[i] = 0.032;
            }
            gl.disable(gl.DEPTH_TEST);
            gl.uniform1f(uHalo, 0.0);
            gl.bindBuffer(gl.ARRAY_BUFFER, partVboPos);
            gl.bufferData(gl.ARRAY_BUFFER, gPos, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, partVboCol);
            gl.bufferData(gl.ARRAY_BUFFER, gCol, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, partVboSize);
            gl.bufferData(gl.ARRAY_BUFFER, gSz, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.POINTS, 0, ghosts.length);
            gl.enable(gl.DEPTH_TEST);
          }
        }

        gl.depthMask(true);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }

      // 7. Subtle Glowing Acoustic Pulse Halos around 3D Microphone Probe Heads
      if (viewOpts.showProbes && sim.probes && sim.probes.length > 0) {
        const np = sim.probes.length;
        const prPos = new Float32Array(np * 3);
        const prCol = new Float32Array(np * 4);
        const prSz = new Float32Array(np);
        for (let i = 0; i < np; i++) {
          const pr = sim.probes[i];
          const rgb = pr.colorRgb || [0.12, 0.30, 0.55];
          const pulse = Math.min(1.0, Math.abs(pr.lastCp || 0.0) / 2.8);
          const isSel = selectedProbeId === pr.id;
          prPos[i * 3]     = pr.x + pr.nx * 0.072;
          prPos[i * 3 + 1] = pr.y + pr.ny * 0.072;
          prPos[i * 3 + 2] = pr.z + pr.nz * 0.072;
          prCol[i * 4]     = rgb[0];
          prCol[i * 4 + 1] = rgb[1];
          prCol[i * 4 + 2] = rgb[2];
          prCol[i * 4 + 3] = isSel ? 0.62 : (0.28 + 0.32 * pulse);
          prSz[i]          = (isSel ? 0.13 : 0.095) * (1.0 + 0.55 * pulse);
        }
        gl.useProgram(partProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(partProg, "uMV"), false, view);
        gl.uniformMatrix4fv(gl.getUniformLocation(partProg, "uProj"), false, proj);
        const focalPx = (h * 0.5) / Math.tan((19 * Math.PI) / 180);
        gl.uniform1f(gl.getUniformLocation(partProg, "uPointScale"), focalPx);
        gl.uniform1f(gl.getUniformLocation(partProg, "uHaloMode"), 1.0);

        const aPos = gl.getAttribLocation(partProg, "aPos");
        const aCol = gl.getAttribLocation(partProg, "aColor");
        const aSize = gl.getAttribLocation(partProg, "aSize");
        gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindBuffer(gl.ARRAY_BUFFER, partVboPos);
        gl.bufferData(gl.ARRAY_BUFFER, prPos, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, partVboCol);
        gl.bufferData(gl.ARRAY_BUFFER, prCol, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aCol);
        gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, partVboSize);
        gl.bufferData(gl.ARRAY_BUFFER, prSz, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aSize);
        gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, np);
        gl.depthMask(true);
      }

      emitOverlayUpdate();
    }

    // -----------------------------------------------------------------------
    // Exact Ray-Fuselage Intersection & 2D Screen-Space Probe Projection
    // -----------------------------------------------------------------------
    function getCurrentVP() {
      if (lastVP) return lastVP;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, rect.width || 900);
      const h = Math.max(200, rect.height || 520);
      lastCssW = w;
      lastCssH = h;
      const eye = getEyePosition();
      const proj = mat4Perspective((38 * Math.PI) / 180, w / h, 0.08, 30.0);
      const view = mat4LookAt(eye, cam.target, [0, 0, 1]);
      return mat4Multiply(proj, view);
    }

    function projectWorldToScreen(x, y, z) {
      const vp = getCurrentVP();
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.05) return null;
      const ndcX = cx / cw, ndcY = cy / cw, ndcZ = cz / cw;
      return {
        x: (ndcX * 0.5 + 0.5) * lastCssW,
        y: (0.5 - ndcY * 0.5) * lastCssH,
        z: ndcZ,
        visible: ndcX >= -1.05 && ndcX <= 1.05 && ndcY >= -1.05 && ndcY <= 1.05 && ndcZ >= -1.0 && ndcZ <= 1.0
      };
    }

    function emitOverlayUpdate() {
      if (typeof opts.onOverlayUpdate !== "function") return;
      if (!viewOpts.showProbes || !sim.probes || sim.probes.length === 0) {
        opts.onOverlayUpdate([]);
        return;
      }
      const out = [];
      for (let i = 0; i < sim.probes.length; i++) {
        const pr = sim.probes[i];
        const scr = projectWorldToScreen(
          pr.x + pr.nx * 0.092,
          pr.y + pr.ny * 0.092,
          pr.z + pr.nz * 0.092
        );
        if (scr && scr.visible) {
          out.push({
            id: pr.id,
            shortLabel: pr.shortLabel,
            color: pr.color,
            cp: pr.lastCp || 0.0,
            x: scr.x,
            y: scr.y,
            selected: selectedProbeId === pr.id
          });
        }
      }
      opts.onOverlayUpdate(out);
    }

    function transformPt(m, x, y, z) {
      return [
        m[0] * x + m[4] * y + m[8]  * z + m[12],
        m[1] * x + m[5] * y + m[9]  * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14]
      ];
    }

    function transformDir(m, x, y, z) {
      return [
        m[0] * x + m[4] * y + m[8]  * z,
        m[1] * x + m[5] * y + m[9]  * z,
        m[2] * x + m[6] * y + m[10] * z
      ];
    }

    /**
     * Exact Moller-Trumbore ray-triangle intersection against any mesh geometry
     * (optionally transformed by a 4x4 model matrix, e.g. Osprey tilting nacelles).
     */
    function intersectMeshRay(geo, modelMat, orig, dir, bestHit) {
      if (!geo || !geo.positions || !geo.indices) return bestHit;
      const pos = geo.positions;
      const norm = geo.normals;
      const idx = geo.indices;
      const ox = orig[0], oy = orig[1], oz = orig[2];
      const dx = dir[0], dy = dir[1], dz = dir[2];
      let best = bestHit;

      for (let i = 0; i < idx.length; i += 3) {
        const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
        let v0x = pos[i0], v0y = pos[i0 + 1], v0z = pos[i0 + 2];
        let v1x = pos[i1], v1y = pos[i1 + 1], v1z = pos[i1 + 2];
        let v2x = pos[i2], v2y = pos[i2 + 1], v2z = pos[i2 + 2];
        if (modelMat) {
          const p0 = transformPt(modelMat, v0x, v0y, v0z);
          const p1 = transformPt(modelMat, v1x, v1y, v1z);
          const p2 = transformPt(modelMat, v2x, v2y, v2z);
          v0x = p0[0]; v0y = p0[1]; v0z = p0[2];
          v1x = p1[0]; v1y = p1[1]; v1z = p1[2];
          v2x = p2[0]; v2y = p2[1]; v2z = p2[2];
        }

        const e1x = v1x - v0x, e1y = v1y - v0y, e1z = v1z - v0z;
        const e2x = v2x - v0x, e2y = v2y - v0y, e2z = v2z - v0z;

        const px = dy * e2z - dz * e2y;
        const py = dz * e2x - dx * e2z;
        const pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-8) continue;

        const invDet = 1.0 / det;
        const tx = ox - v0x, ty = oy - v0y, tz = oz - v0z;
        const u = (tx * px + ty * py + tz * pz) * invDet;
        if (u < 0.0 || u > 1.0) continue;

        const qx = ty * e1z - tz * e1y;
        const qy = tz * e1x - tx * e1z;
        const qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * invDet;
        if (v < 0.0 || u + v > 1.0) continue;

        const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
        if (t > 0.05 && (!best || t < best.t)) {
          const w0 = 1.0 - u - v;
          let nx = w0 * norm[i0]     + u * norm[i1]     + v * norm[i2];
          let ny = w0 * norm[i0 + 1] + u * norm[i1 + 1] + v * norm[i2 + 1];
          let nz = w0 * norm[i0 + 2] + u * norm[i1 + 2] + v * norm[i2 + 2];
          if (modelMat) {
            const dn = transformDir(modelMat, nx, ny, nz);
            nx = dn[0]; ny = dn[1]; nz = dn[2];
          }
          const nLen = Math.hypot(nx, ny, nz) || 1.0;
          nx /= nLen; ny /= nLen; nz /= nLen;
          // Ensure normal points outward toward the incoming ray
          if (nx * dx + ny * dy + nz * dz > 0.0) {
            nx = -nx; ny = -ny; nz = -nz;
          }
          best = {
            x: ox + t * dx,
            y: oy + t * dy,
            z: oz + t * dz,
            nx: nx,
            ny: ny,
            nz: nz,
            t: t
          };
        }
      }
      return best;
    }

    function raycastFuselage(clientX, clientY) {
      syncAircraftMeshes();
      if (!fusGeo) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const ndcX = ((clientX - rect.left) / rect.width) * 2.0 - 1.0;
      const ndcY = 1.0 - ((clientY - rect.top) / rect.height) * 2.0;

      const invVP = mat4Invert(getCurrentVP());
      if (!invVP) return null;

      function unproject(nx, ny, nz) {
        const x = invVP[0] * nx + invVP[4] * ny + invVP[8]  * nz + invVP[12];
        const y = invVP[1] * nx + invVP[5] * ny + invVP[9]  * nz + invVP[13];
        const z = invVP[2] * nx + invVP[6] * ny + invVP[10] * nz + invVP[14];
        const w = invVP[3] * nx + invVP[7] * ny + invVP[11] * nz + invVP[15];
        const iw = Math.abs(w) > 1e-9 ? 1.0 / w : 1.0;
        return [x * iw, y * iw, z * iw];
      }

      const pNear = unproject(ndcX, ndcY, -1.0);
      const pFar  = unproject(ndcX, ndcY,  1.0);
      const rdx = pFar[0] - pNear[0], rdy = pFar[1] - pNear[1], rdz = pFar[2] - pNear[2];
      const rLen = Math.hypot(rdx, rdy, rdz) || 1.0;
      const dir = [rdx / rLen, rdy / rLen, rdz / rLen];

      let hit = intersectMeshRay(fusGeo, null, pNear, dir, null);

      // For V-22 Osprey, also allow placing microphone probes on the tilting wingtip nacelles
      if (sim.aircraft === "osprey" && nacelleGeo && sim.rotors) {
        for (let ri = 0; ri < sim.rotors.length; ri++) {
          const rot = sim.rotors[ri];
          const nModel = mat4TranslateRotateY(rot.x, rot.y, rot.z, (rot.tiltDeg * Math.PI) / 180.0);
          hit = intersectMeshRay(nacelleGeo, nModel, pNear, dir, hit);
        }
      }
      return hit;
    }

    // -----------------------------------------------------------------------
    // Graceful Canvas 2D Fallback (if WebGL is unavailable)
    // -----------------------------------------------------------------------
    function renderFallback2D() {
      syncAircraftMeshes();
      const { w, h, dpr } = resizeCanvas();
      stepCameraSmoothing();
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#FAF9F6";
      ctx.fillRect(0, 0, w, h);

      const eye = getEyePosition();
      const proj = mat4Perspective((38 * Math.PI) / 180, w / h, 0.08, 30.0);
      const view = mat4LookAt(eye, cam.target, [0, 0, 1]);
      const vp = mat4Multiply(proj, view);
      lastVP = vp;
      lastCssW = w / dpr;
      lastCssH = h / dpr;

      function project3D(x, y, z) {
        const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
        const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
        const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
        const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
        if (cw <= 0.05) return null;
        return [(cx / cw * 0.5 + 0.5) * w, (0.5 - cy / cw * 0.5) * h, cz / cw, cw];
      }

      // Draw fuselage centerline silhouette with Cp color bands
      const nSeg = 36;
      for (let i = 0; i < nSeg; i++) {
        const x0 = C.NOSE_X + (C.FUS_LEN * i) / nSeg;
        const x1 = C.NOSE_X + (C.FUS_LEN * (i + 1)) / nSeg;
        const xm = 0.5 * (x0 + x1);
        const r = xm < C.HEMI_CX ? Math.sqrt(Math.max(0, C.FUS_RADIUS * C.FUS_RADIUS - (xm - C.HEMI_CX) ** 2)) : C.FUS_RADIUS;
        const cp = viewOpts.showCpHeatmap ? sim.evaluateSurfaceCp(xm, 0, r, 0, 0, 1) : 0;
        const rgb = viewOpts.showCpHeatmap ? colormapCp(cp) : [0.62, 0.69, 0.78];
        const p0 = project3D(x0, 0, 0);
        const p1 = project3D(x1, 0, 0);
        if (!p0 || !p1) continue;
        ctx.strokeStyle = `rgb(${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)})`;
        ctx.lineWidth = Math.max(6, (r * h * 1.6) / p0[3]);
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }

      // Draw particles & filaments
      const gTip = sim.gammaTip();
      for (const p of sim.particles) {
        const pr = project3D(p.x, p.y, p.z);
        if (!pr) continue;
        const c = getParticleColor(p, viewOpts.colorMode, gTip, sim.mu);
        const fade = Math.max(0.18, 1 - p.age / 75);
        if (viewOpts.showHalos) {
          ctx.fillStyle = `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${0.18 * fade})`;
          ctx.beginPath(); ctx.arc(pr[0], pr[1], Math.max(3, (p.sigma * h * 0.7) / pr[3]), 0, Math.PI * 2); ctx.fill();
        }
        if (viewOpts.showParticles) {
          ctx.fillStyle = `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${0.95 * fade})`;
          ctx.beginPath(); ctx.arc(pr[0], pr[1], 3, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Draw rotor blades
      const nb = sim.nBlades;
      for (let b = 0; b < nb; b++) {
        const psiB = sim.psi + (b * 2 * Math.PI) / nb;
        const p0 = project3D(...sim.bladePoint(psiB, 0.1));
        const p1 = project3D(...sim.bladePoint(psiB, 1.0));
        if (!p0 || !p1) continue;
        const c = BLADE_PALETTE[b % BLADE_PALETTE.length];
        ctx.strokeStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }

      // Draw 2D fallback microphone probe pins
      if (viewOpts.showProbes && sim.probes) {
        for (const pr of sim.probes) {
          const pBase = project3D(pr.x, pr.y, pr.z);
          const pTip = project3D(pr.x + pr.nx * 0.072, pr.y + pr.ny * 0.072, pr.z + pr.nz * 0.072);
          if (!pBase || !pTip) continue;
          ctx.strokeStyle = pr.color || "#1E4D8C";
          ctx.lineWidth = 2.5 * dpr;
          ctx.beginPath(); ctx.moveTo(pBase[0], pBase[1]); ctx.lineTo(pTip[0], pTip[1]); ctx.stroke();
          ctx.fillStyle = pr.color || "#1E4D8C";
          ctx.beginPath(); ctx.arc(pTip[0], pTip[1], 5.5 * dpr, 0, Math.PI * 2); ctx.fill();
        }
      }

      emitOverlayUpdate();
    }

    // -----------------------------------------------------------------------
    // Interactive Pointer & Touch Orbit / Pan / Zoom + Fuselage Probe Picking
    // -----------------------------------------------------------------------
    const pointers = new Map();
    let prevPinchDist = 0;
    let dragMode = "orbit"; // "orbit" | "pan"
    let downInfo = null;
    let lastHoverTime = 0;

    function onPointerDown(e) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragMode = (e.button === 2 || e.shiftKey) ? "pan" : "orbit";
      if (pointers.size === 1) {
        downInfo = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          button: e.button,
          moved: false,
          multiTouch: false
        };
      } else {
        if (downInfo) downInfo.multiTouch = true;
        const pts = Array.from(pointers.values());
        prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    }

    function onPointerMove(e) {
      if (!pointers.has(e.pointerId)) {
        // Hover affordance: show crosshair when hovering directly over clickable fuselage
        if (viewOpts.showProbes && typeof opts.onFuselageClick === "function") {
          const now = performance.now();
          if (now - lastHoverTime > 45) {
            lastHoverTime = now;
            const hoverHit = raycastFuselage(e.clientX, e.clientY);
            canvas.style.cursor = hoverHit ? "crosshair" : "grab";
          }
        }
        return;
      }

      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (downInfo && downInfo.id === e.pointerId && !downInfo.moved) {
        if (Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) >= 5.0) {
          downInfo.moved = true;
        }
      }

      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (prevPinchDist > 0) {
          cam.tDist = Math.max(1.25, Math.min(7.5, cam.tDist * (prevPinchDist / Math.max(10, d))));
        }
        prevPinchDist = d;
        return;
      }

      if (dragMode === "pan") {
        const azRad = (cam.az * Math.PI) / 180;
        const scale = cam.dist * 0.0018;
        // Screen right = (cos(az), sin(az), 0)
        cam.tTarget[0] -= dx * Math.cos(azRad) * scale;
        cam.tTarget[1] -= dx * Math.sin(azRad) * scale;
        cam.tTarget[2] += dy * scale;
      } else {
        cam.tAz -= dx * 0.42;
        cam.tEl = Math.max(-20, Math.min(88.5, cam.tEl + dy * 0.36));
        cam.preset = "custom";
      }
    }

    function onPointerUp(e) {
      const wasQuickLeftClick = downInfo &&
        downInfo.id === e.pointerId &&
        downInfo.button === 0 &&
        !downInfo.moved &&
        !downInfo.multiTouch &&
        pointers.size === 1;

      pointers.delete(e.pointerId);
      if (pointers.size < 2) prevPinchDist = 0;
      if (pointers.size === 0) downInfo = null;

      if (wasQuickLeftClick && viewOpts.showProbes) {
        const hit = raycastFuselage(e.clientX, e.clientY);
        if (hit) {
          // If user clicked directly on an existing probe, highlight it rather than duplicating
          const nearExisting = (sim.probes || []).find((pr) =>
            Math.hypot(pr.x - hit.x, pr.y - hit.y, pr.z - hit.z) < 0.055
          );
          if (nearExisting) {
            selectedProbeId = nearExisting.id;
            if (typeof opts.onProbeSelect === "function") opts.onProbeSelect(nearExisting);
          } else if (typeof opts.onFuselageClick === "function") {
            opts.onFuselageClick(hit);
          }
        }
      }
    }

    function onWheel(e) {
      e.preventDefault();
      const factor = Math.exp(e.deltaY * 0.0011);
      cam.tDist = Math.max(1.25, Math.min(7.5, cam.tDist * factor));
    }

    function onDblClick(e) {
      // Only reset camera when double-clicking empty background (avoid fighting fuselage clicks)
      if (!raycastFuselage(e.clientX, e.clientY)) {
        setPreset("iso");
      }
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("dblclick", onDblClick);
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.style.touchAction = "none";

    function setPreset(name) {
      const p = CAMERA_PRESETS[name];
      if (!p) return;
      cam.preset = name;
      cam.tAz = p.az;
      cam.tEl = p.el;
      cam.tDist = p.dist;
      cam.tTarget = p.target.slice();
    }

    function frameAircraft(aircraftId) {
      const cfgs = VPMPhysics.AIRCRAFT_CONFIGS;
      const cp = (cfgs && cfgs[aircraftId] && cfgs[aircraftId].camPreset) ? cfgs[aircraftId].camPreset : CAMERA_PRESETS.iso;
      cam.preset = "iso";
      cam.tAz = cp.az;
      cam.tEl = cp.el;
      cam.tDist = cp.dist;
      cam.tTarget = cp.target.slice();
      syncAircraftMeshes();
    }

    function setSelectedProbe(id) {
      selectedProbeId = id || null;
    }

    function render() {
      if (useWebGL) renderWebGL();
      else renderFallback2D();
    }

    return {
      isWebGL: useWebGL,
      viewOpts: viewOpts,
      camera: cam,
      setPreset: setPreset,
      frameAircraft: frameAircraft,
      syncAircraftMeshes: syncAircraftMeshes,
      markCpDirty: markCpDirty,
      raycastFuselage: raycastFuselage,
      projectWorldToScreen: projectWorldToScreen,
      setSelectedProbe: setSelectedProbe,
      render: render
    };
  }

  return {
    CAMERA_PRESETS: CAMERA_PRESETS,
    BLADE_PALETTE: BLADE_PALETTE,
    colormapCp: colormapCp,
    createScene: createScene,
    drawCrownCpChart: drawCrownCpChart
  };
});
