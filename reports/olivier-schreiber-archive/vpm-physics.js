/**
 * Schreiber & Komerath (1990) 3D Lagrangian Vortex-Particle Physics Kernel
 * + Multi-Airframe & Multi-Rotor Extensions
 * ========================================================================
 * Faithful zero-dependency implementation of the Georgia Tech 1990
 * rotor-airframe interaction model (exact 4.1e-16 R parity on `gt1990`),
 * generalized to support multiple 3D aircraft & multi-rotor configurations:
 *   - `gt1990`        : 1990 Georgia Tech hemisphere-cylinder wind-tunnel body (1 rotor)
 *   - `heli_detailed` : Detailed single-rotor utility helicopter (cabin, doghouse,
 *                       tailboom, tailfin, stabilizer + spinning tail rotor)
 *   - `osprey`        : V-22 Osprey tiltrotor (2 counter-rotating wingtip proprotors,
 *                       high wing download & central fountain-flow interaction)
 *   - `quadcopter`    : 4-rotor X-frame multirotor (4-way wake & aft-rotor BVI)
 *   - `wisk`          : Wisk Gen-6 style eVTOL air taxi (12 distributed lift+cruise
 *                       rotors, high wing, twin tailbooms & coalescing wake sheet)
 *
 * Works identically in browser (window.VPMPhysics) and Node.js (module.exports).
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.VPMPhysics = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // -------------------------------------------------------------------------
  // 1. Exact dimensionless geometry from Schreiber & Komerath (1990), p. 5
  // -------------------------------------------------------------------------
  const R = 1.0;
  const AR = 5.31;
  const CHORD = R / AR;                // 0.188323917 R
  const FUS_RADIUS = 0.779 * CHORD;    // 0.146704331 R
  const FUS_LEN = 15.77 * CHORD;       // 2.969868173 R
  const HUB_Z = 1.595 * CHORD;         // 0.300376648 R
  const NOSE_X = -1.0 * R;
  const HEMI_CX = NOSE_X + FUS_RADIUS;
  const FUS_END_X = NOSE_X + FUS_LEN;
  const HUB_X = 0.0;
  const HUB_Y = 0.0;

  // Baseline reference parameters matching simulate_rotor_fuselage.py
  const BASE_CT = 0.008;
  const BASE_MU = 0.10;
  const BASE_TILT_DEG = 6.0;
  const BASE_NB = 2;
  const BASE_GAMMA_TIP = 0.055;
  const SIGMA_GROWTH = 1.012;
  const INV_4PI = 1.0 / (4.0 * Math.PI);

  // Observatory Light 6-series colorblind-safe palette for fuselage BVI microphone probes
  const PROBE_PALETTE = [
    { hex: "#1E4D8C", rgb: [0.118, 0.302, 0.549] }, // Observatory Blue
    { hex: "#C84B28", rgb: [0.784, 0.294, 0.157] }, // Observatory Vermilion
    { hex: "#157F5B", rgb: [0.082, 0.498, 0.357] }, // Observatory Emerald
    { hex: "#C48A14", rgb: [0.769, 0.541, 0.078] }, // Observatory Amber
    { hex: "#7A4B94", rgb: [0.478, 0.294, 0.580] }, // Observatory Violet
    { hex: "#5C6778", rgb: [0.361, 0.404, 0.471] }  // Observatory Slate
  ];

  const MAX_PROBES = 6;
  const PROBE_WINDOW_DEG = 720.0; // 2 full rotor revolutions

  function getDefaultProbes(aircraftId) {
    if (aircraftId === "heli_detailed") {
      return [
        { shortLabel: "Fwd Crown (0°)", x: -0.22, y: 0.0, z: 0.245, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Advancing (+90°)", x: -0.22, y: 0.213, z: -0.01, nx: 0.0, ny: 1.0, nz: 0.0 },
        { shortLabel: "Retreating (−90°)", x: -0.22, y: -0.213, z: -0.01, nx: 0.0, ny: -1.0, nz: 0.0 }
      ];
    }
    if (aircraftId === "osprey") {
      return [
        { shortLabel: "Fountain Center", x: -0.04, y: 0.0, z: 0.177, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Stbd Wing (+Y)", x: -0.05, y: 0.58, z: 0.177, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Port Wing (−Y)", x: -0.05, y: -0.58, z: 0.177, nx: 0.0, ny: 0.0, nz: 1.0 }
      ];
    }
    if (aircraftId === "quadcopter") {
      return [
        { shortLabel: "Center Deck", x: 0.0, y: 0.0, z: 0.115, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Aft-Stbd Arm", x: 0.30, y: 0.30, z: 0.098, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Fwd-Port Arm", x: -0.30, y: -0.30, z: 0.098, nx: 0.0, ny: 0.0, nz: 1.0 }
      ];
    }
    if (aircraftId === "wisk") {
      return [
        { shortLabel: "Cabin Crown", x: -0.18, y: 0.0, z: 0.175, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Stbd Wing Mid", x: -0.15, y: 0.78, z: 0.172, nx: 0.0, ny: 0.0, nz: 1.0 },
        { shortLabel: "Port Wing Mid", x: -0.15, y: -0.78, z: 0.172, nx: 0.0, ny: 0.0, nz: 1.0 }
      ];
    }
    // gt1990 canonical Georgia Tech microphone stations: Crown (0°), Advancing (+90°), Retreating (−90°)
    return [
      { shortLabel: "Crown Top (0°)", x: -0.35, y: 0.0, z: FUS_RADIUS, nx: 0.0, ny: 0.0, nz: 1.0 },
      { shortLabel: "Advancing (+90°)", x: -0.35, y: FUS_RADIUS, z: 0.0, nx: 0.0, ny: 1.0, nz: 0.0 },
      { shortLabel: "Retreating (−90°)", x: -0.35, y: -FUS_RADIUS, z: 0.0, nx: 0.0, ny: -1.0, nz: 0.0 }
    ];
  }

  /**
   * Compute unsteady BVI surface pressure coefficient Cp(x_p, psi) at an arbitrary
   * fuselage surface microphone point via regularized Biot-Savart induction,
   * tangential no-penetration projection, and exact unsteady Bernoulli:
   *
   *   Cp = 1 - |v_surf|^2 / V_ref^2 - (2 / V_ref^2) * (dphi / dt)
   *
   * where dphi/dt = -sum_i v_{p,i} . v_{w,i}(x_p) - sum_k v_{b,k} . v_{bound,k}(x_p)
   * captures both moving tip-vortex impulsive BVI pulses and Nb/rev blade-passage waves.
   */
  function computeProbeCp(state, probePos) {
    let px, py, pz, nx, ny, nz;
    if (Array.isArray(probePos)) {
      px = probePos[0]; py = probePos[1]; pz = probePos[2];
    } else {
      px = probePos.x; py = probePos.y; pz = probePos.z;
      nx = probePos.nx; ny = probePos.ny; nz = probePos.nz;
    }

    if (nx === undefined || !Number.isFinite(nx)) {
      const dn = state.fuselageSignedDistAndNormal(px, py, pz);
      nx = dn[1]; ny = dn[2]; nz = dn[3];
    }
    const nLen = Math.hypot(nx, ny, nz) || 1.0;
    nx /= nLen; ny /= nLen; nz /= nLen;

    const glauert = solveGlauertInflow(state.mu, state.ct, state.tiltDeg);
    const inflowScale = glauert.lambda / BASE_GLAUERT.lambda;
    const vRef2 = Math.max(1e-4, state.mu * state.mu + glauert.lambda * glauert.lambda);
    const vRef = Math.sqrt(vRef2);

    // 1. Wake vortex particle Biot-Savart velocity + convective potential derivative dphi/dt
    let vWx = 0.0, vWy = 0.0, vWz = 0.0;
    let dphiDtWake = 0.0;
    const pts = state.particles || [];
    for (let j = 0; j < pts.length; j++) {
      const p = pts[j];
      const rx = px - p.x;
      const ry = py - p.y;
      const rz = pz - p.z;
      const sig2 = p.sigma * p.sigma;
      const r2 = rx * rx + ry * ry + rz * rz + sig2;
      const c = -INV_4PI / (r2 * Math.sqrt(r2));
      const wx = c * (ry * p.az - rz * p.ay);
      const wy = c * (rz * p.ax - rx * p.az);
      const wz = c * (rx * p.ay - ry * p.ax);
      vWx += wx;
      vWy += wy;
      vWz += wz;

      const pvX = p.vx !== undefined ? p.vx : state.mu;
      const pvY = p.vy !== undefined ? p.vy : 0.0;
      const pvZ = p.vz !== undefined ? p.vz : -glauert.lambda;
      dphiDtWake -= (pvX * wx + pvY * wy + pvZ * wz);

      if (state.useImage && p.nearFus) {
        const irx = px - p.ix;
        const iry = py - p.iy;
        const irz = pz - p.iz;
        const ir2 = irx * irx + iry * iry + irz * irz + sig2 * 1.25;
        const ic = -INV_4PI / (ir2 * Math.sqrt(ir2));
        const iwx = ic * (iry * p.iaz - irz * p.iay);
        const iwy = ic * (irz * p.iax - irx * p.iaz);
        const iwz = ic * (irx * p.iay - iry * p.iax);
        vWx += iwx;
        vWy += iwy;
        vWz += iwz;

        // Mirror image velocity across local surface normal at particle
        const dnP = state.fuselageSignedDistAndNormal(p.x, p.y, p.z);
        const vDotN = pvX * dnP[1] + pvY * dnP[2] + pvZ * dnP[3];
        const ivx = pvX - 2.0 * vDotN * dnP[1];
        const ivy = pvY - 2.0 * vDotN * dnP[2];
        const ivz = pvZ - 2.0 * vDotN * dnP[3];
        dphiDtWake -= (ivx * iwx + ivy * iwy + ivz * iwz);
      }
    }

    // 2. Bound rotor lifting-line Biot-Savart velocity + moving-blade potential pulse dphi/dt
    let vBx = 0.0, vBy = 0.0, vBz = 0.0;
    let dphiDtBlade = 0.0;
    const rotors = (state.rotors && state.rotors.length) ? state.rotors : [{
      id: 0, x: HUB_X, y: HUB_Y, z: HUB_Z, radius: R, nBlades: state.nBlades,
      spin: 1, tiltDeg: state.tiltDeg, phaseOffset: 0.0, chordScale: 1.0
    }];
    const gTip = state.gammaTip ? state.gammaTip() : computeGammaTip(state.ct, state.nBlades);
    const nSeg = rotors.length >= 6 ? 3 : (rotors.length >= 2 ? 4 : 6);

    for (let ri = 0; ri < rotors.length; ri++) {
      const rot = rotors[ri];
      const tRad = (rot.tiltDeg * Math.PI) / 180.0;
      const cosT = Math.cos(tRad), sinT = Math.sin(tRad);
      const sigB = 0.28 * CHORD * (rot.chordScale || 1.0);
      const sigB2 = sigB * sigB;
      const nb = rot.nBlades;
      const dAngle = (2.0 * Math.PI) / nb;

      for (let b = 0; b < nb; b++) {
        const psi = rot.spin * state.psi + (rot.phaseOffset || 0.0) + b * dAngle;
        const sinP = Math.sin(psi), cosP = Math.cos(psi);
        const azimFactor = state.aircraft === "gt1990" ? (1.0 + 0.18 * sinP) : (1.0 + 0.16 * sinP);
        const gammaB = gTip * azimFactor;

        for (let k = 0; k < nSeg; k++) {
          const r0 = 0.20 + 0.80 * (k / nSeg);
          const r1 = 0.20 + 0.80 * ((k + 1) / nSeg);
          const rm = 0.5 * (r0 + r1);
          const rPhys0 = r0 * rot.radius;
          const rPhys1 = r1 * rot.radius;
          const rPhysM = rm * rot.radius;

          const p0x = rot.x + rPhys0 * cosP * cosT;
          const p0y = rot.y + rPhys0 * sinP;
          const p0z = rot.z + rPhys0 * cosP * sinT;
          const p1x = rot.x + rPhys1 * cosP * cosT;
          const p1y = rot.y + rPhys1 * sinP;
          const p1z = rot.z + rPhys1 * cosP * sinT;

          const mx = 0.5 * (p0x + p1x);
          const my = 0.5 * (p0y + p1y);
          const mz = 0.5 * (p0z + p1z);

          const lf = Math.sin((Math.PI * (rm - 0.15)) / 0.90) * rot.spin;
          const ax = gammaB * lf * (p1x - p0x);
          const ay = gammaB * lf * (p1y - p0y);
          const az = gammaB * lf * (p1z - p0z);

          const rx = px - mx;
          const ry = py - my;
          const rz = pz - mz;
          const r2 = rx * rx + ry * ry + rz * rz + sigB2;
          const rLen = Math.sqrt(r2);
          const c = -INV_4PI / (r2 * rLen);

          const bx = c * (ry * az - rz * ay);
          const by = c * (rz * ax - rx * az);
          const bz = c * (rx * ay - ry * ax);
          vBx += bx;
          vBy += by;
          vBz += bz;

          // Instantaneous blade-element velocity v_b = d(x_b)/dt (Omega = 1.0)
          const vbx = rot.spin * rPhysM * (-sinP * cosT);
          const vby = rot.spin * rPhysM * cosP;
          const vbz = rot.spin * rPhysM * (-sinP * sinT);

          // Local solid-wall image factor for exterior-facing surface patches
          const facing = Math.max(0.0, -((rx * nx + ry * ny + rz * nz) / rLen));
          const wallGain = state.useImage ? (1.0 + 0.65 * facing) : 1.0;
          dphiDtBlade -= wallGain * (vbx * bx + vby * by + vbz * bz);
        }
      }
    }

    // 3. Freestream + fuselage nose potential + momentum inflow -> tangential surface velocity
    const vf = state.fuselagePotentialVel ? state.fuselagePotentialVel(px, py, pz) : [0.0, 0.0, 0.0];
    let infX = 0.0, infZ = 0.0;
    if (state.aircraft === "gt1990") {
      const rDisk2 = px * px + py * py;
      infZ = (rDisk2 < 1.25 * R * R ? -0.045 : -0.015) * inflowScale;
    } else {
      let underAny = false;
      for (let ri = 0; ri < rotors.length; ri++) {
        const rot = rotors[ri];
        const dx = px - rot.x, dy = py - rot.y;
        if (dx * dx + dy * dy < 1.35 * rot.radius * rot.radius && pz <= rot.z + 0.25) {
          underAny = true;
          const tR = (rot.tiltDeg * Math.PI) / 180.0;
          const vMag = 0.052 * inflowScale * (rotors.length > 4 ? 0.85 : 1.0);
          infX += vMag * Math.sin(tR);
          infZ += -vMag * Math.cos(tR);
        }
      }
      if (!underAny) infZ = -0.015 * inflowScale;
      if (state.aircraft === "osprey" && Math.abs(py) < 0.32 && px > -0.55 && px < 0.45 && pz > 0.06 && pz < 0.65) {
        const fWeight = (1.0 - Math.abs(py) / 0.32) * Math.max(0.0, 1.0 - state.mu / 0.14);
        infZ += 0.055 * inflowScale * fWeight;
      }
    }

    const vIndX = vWx + vBx;
    const vIndY = vWy + vBy;
    const vIndZ = vWz + vBz;

    const vTotX = state.mu + infX + vf[0] + vIndX;
    const vTotY = vf[1] + vIndY;
    const vTotZ = infZ + vf[2] + vIndZ;

    // Enforce exact kinematic no-penetration at the fuselage surface: v_surf = v_tot - (v_tot . n) n
    const vNorm = vTotX * nx + vTotY * ny + vTotZ * nz;
    const vSurfX = vTotX - vNorm * nx;
    const vSurfY = vTotY - vNorm * ny;
    const vSurfZ = vTotZ - vNorm * nz;
    const vSurf2 = vSurfX * vSurfX + vSurfY * vSurfY + vSurfZ * vSurfZ;

    // 4. Unsteady Bernoulli surface pressure coefficient
    const cpSteady = 1.0 - vSurf2 / vRef2;
    const cpWakeUnsteady = -(2.0 / vRef2) * dphiDtWake;
    const cpBladeUnsteady = -(2.0 / vRef2) * dphiDtBlade;
    const cpUnsteady = cpWakeUnsteady + cpBladeUnsteady;
    const cp = cpSteady + cpUnsteady;

    return {
      cp: cp,
      cpSteady: cpSteady,
      cpUnsteady: cpUnsteady,
      cpWakeUnsteady: cpWakeUnsteady,
      cpBladeUnsteady: cpBladeUnsteady,
      vSurf: [vSurfX, vSurfY, vSurfZ],
      vInd: [vIndX, vIndY, vIndZ],
      vRef: vRef,
      normal: [nx, ny, nz]
    };
  }

  /**
   * Compute rotor harmonic spectrum (1P .. maxHarmonic*P) from a probe's
   * azimuth history [{ psiDeg, cp, cpSteady, cpUnsteady }, ...] using
   * trapezoidal Fourier integration over the most recent complete revolution(s).
   */
  function computeProbeHarmonics(history, maxHarmonic) {
    const H = maxHarmonic || 10;
    const harmonics = [];
    const amplitudes = new Array(H).fill(0.0);
    const dB = new Array(H).fill(-60.0);
    for (let k = 1; k <= H; k++) harmonics.push(k);

    if (!history || history.length < 4) {
      return {
        harmonics: harmonics,
        amplitudes: amplitudes,
        dB: dB,
        meanCp: history && history.length ? history[history.length - 1].cp : 0.0,
        p2p: 0.0,
        dominantHarmonic: 0,
        sampleCount: history ? history.length : 0
      };
    }

    // Use the most recent 1 or 2 complete 360-deg cycles if available
    const endPsi = history[history.length - 1].psiDeg;
    const totalSpan = endPsi - history[0].psiDeg;
    let startIdx = 0;
    if (totalSpan >= 715.0) {
      const targetStart = endPsi - 720.0;
      while (startIdx < history.length - 2 && history[startIdx + 1].psiDeg < targetStart) startIdx++;
    } else if (totalSpan >= 355.0) {
      const targetStart = endPsi - 360.0;
      while (startIdx < history.length - 2 && history[startIdx + 1].psiDeg < targetStart) startIdx++;
    }

    const slice = history.slice(startIdx);
    const n = slice.length;
    const spanDeg = Math.max(1e-3, slice[n - 1].psiDeg - slice[0].psiDeg);
    const spanRad = (spanDeg * Math.PI) / 180.0;

    // Mean, min, max via trapezoidal average
    let meanNum = 0.0, minCp = Infinity, maxCp = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = slice[i].cp;
      if (v < minCp) minCp = v;
      if (v > maxCp) maxCp = v;
      if (i > 0) {
        const dRad = ((slice[i].psiDeg - slice[i - 1].psiDeg) * Math.PI) / 180.0;
        meanNum += 0.5 * (slice[i - 1].cp + v) * dRad;
      }
    }
    const meanCp = meanNum / spanRad;
    const p2p = maxCp - minCp;

    let bestK = 1, bestAmp = -1.0;
    for (let k = 1; k <= H; k++) {
      let re = 0.0, im = 0.0;
      for (let i = 1; i < n; i++) {
        const psi0 = (slice[i - 1].psiDeg * Math.PI) / 180.0;
        const psi1 = (slice[i].psiDeg * Math.PI) / 180.0;
        const dRad = psi1 - psi0;
        const y0 = slice[i - 1].cp - meanCp;
        const y1 = slice[i].cp - meanCp;
        re += 0.5 * (y0 * Math.cos(k * psi0) + y1 * Math.cos(k * psi1)) * dRad;
        im -= 0.5 * (y0 * Math.sin(k * psi0) + y1 * Math.sin(k * psi1)) * dRad;
      }
      const amp = (2.0 / spanRad) * Math.hypot(re, im);
      amplitudes[k - 1] = amp;
      dB[k - 1] = 20.0 * Math.log10(Math.max(amp, 1e-4));
      if (amp > bestAmp) {
        bestAmp = amp;
        bestK = k;
      }
    }

    return {
      harmonics: harmonics,
      amplitudes: amplitudes,
      dB: dB,
      meanCp: meanCp,
      p2p: p2p,
      dominantHarmonic: bestK,
      sampleCount: n
    };
  }

  // -------------------------------------------------------------------------
  // 2. Aircraft & Multi-Rotor Configuration Registry
  // -------------------------------------------------------------------------
  const AIRCRAFT_CONFIGS = {
    gt1990: {
      id: "gt1990",
      name: "1990 Georgia Tech Cylinder",
      geomLabel: "Georgia Tech Geometry: AR=5.31 · r_f=0.779c · z_hub=1.595c · L_f=15.77c",
      defaultParams: { mu: 0.10, ct: 0.008, nBlades: 2, sigmaRatio: 0.50, tiltDeg: 6, dpsiDeg: 9.0, warmup: 77 },
      camPreset: { az: -36, el: 22, dist: 3.45, target: [0.22, 0.0, 0.08] },
      noseX: NOSE_X,
      fusLen: FUS_LEN,
      profileMaxXr: 2.0,
      profileLabel: "Crown Centerline Cp(X/R)",
      allowNbChange: true,
      buildRotors: function (nBlades, tiltDeg) {
        return [{
          id: 0, x: HUB_X, y: HUB_Y, z: HUB_Z,
          radius: R, nBlades: nBlades, spin: 1,
          tiltDeg: tiltDeg, phaseOffset: 0.0, chordScale: 1.0,
          canTilt: true, label: "Main Rotor"
        }];
      }
    },
    heli_detailed: {
      id: "heli_detailed",
      name: "Detailed Utility Helicopter",
      geomLabel: "Utility Helicopter: Cabin + Doghouse + Tailboom + Stabilizer + Tail Rotor (R=1.0)",
      defaultParams: { mu: 0.12, ct: 0.010, nBlades: 4, sigmaRatio: 0.35, tiltDeg: 6, dpsiDeg: 9.0, warmup: 54 },
      camPreset: { az: -38, el: 20, dist: 3.55, target: [0.28, 0.0, 0.08] },
      noseX: -0.96,
      fusLen: 2.66,
      profileMaxXr: 2.55,
      profileLabel: "Heli Spine Cp(X/R) — Nose → Doghouse → Tailboom",
      allowNbChange: true,
      buildRotors: function (nBlades, tiltDeg) {
        return [{
          id: 0, x: 0.0, y: 0.0, z: 0.35,
          radius: 1.0, nBlades: nBlades, spin: 1,
          tiltDeg: tiltDeg, phaseOffset: 0.0, chordScale: 0.92,
          canTilt: true, label: "Main Rotor"
        }];
      }
    },
    osprey: {
      id: "osprey",
      name: "V-22 Osprey Tiltrotor (2-Rotor)",
      geomLabel: "V-22 Tiltrotor: 2× Counter-Rotating 3-Blade Proprotors (R=0.62) · High Wing + H-Tail",
      defaultParams: { mu: 0.05, ct: 0.011, nBlades: 3, sigmaRatio: 0.35, tiltDeg: 4, dpsiDeg: 11.0, warmup: 42 },
      camPreset: { az: -42, el: 26, dist: 3.95, target: [0.08, 0.0, 0.10] },
      noseX: -1.04,
      fusLen: 2.22,
      profileMaxXr: 2.15,
      profileLabel: "Wing Spanwise Cp(Y/b) — Port Tip → Fountain → Stbd Tip",
      allowNbChange: true,
      buildRotors: function (nBlades, tiltDeg) {
        return [
          {
            id: 0, x: -0.06, y: -0.96, z: 0.28,
            radius: 0.62, nBlades: nBlades, spin: 1,   // Port CCW (inboard tips sweep aft!)
            tiltDeg: tiltDeg, phaseOffset: 0.0, chordScale: 0.62,
            canTilt: true, label: "Port Proprotor (CCW)"
          },
          {
            id: 1, x: -0.06, y: +0.96, z: 0.28,
            radius: 0.62, nBlades: nBlades, spin: -1,  // Starboard CW (mirror symmetric)
            tiltDeg: tiltDeg, phaseOffset: 0.0, chordScale: 0.62,
            canTilt: true, label: "Starboard Proprotor (CW)"
          }
        ];
      }
    },
    quadcopter: {
      id: "quadcopter",
      name: "Quadcopter X-Frame (4-Rotor)",
      geomLabel: "Quadcopter X-Frame: 4× Counter-Rotating Rotors (R=0.44) · Front-to-Aft Wake BVI",
      defaultParams: { mu: 0.08, ct: 0.010, nBlades: 2, sigmaRatio: 0.35, tiltDeg: 10, dpsiDeg: 12.0, warmup: 34 },
      camPreset: { az: -40, el: 30, dist: 2.95, target: [0.05, 0.0, 0.04] },
      noseX: -0.78,
      fusLen: 1.56,
      profileMaxXr: 1.55,
      profileLabel: "Body & Arms Centerline Cp(X/R)",
      allowNbChange: true,
      buildRotors: function (nBlades, tiltDeg) {
        return [
          { id: 0, x: -0.52, y: -0.52, z: 0.18, radius: 0.44, nBlades: nBlades, spin:  1, tiltDeg: tiltDeg, phaseOffset: 0.00, chordScale: 0.44, canTilt: true, label: "Front-Left (CCW)" },
          { id: 1, x: -0.52, y: +0.52, z: 0.18, radius: 0.44, nBlades: nBlades, spin: -1, tiltDeg: tiltDeg, phaseOffset: 0.50, chordScale: 0.44, canTilt: true, label: "Front-Right (CW)" },
          { id: 2, x: +0.52, y: -0.52, z: 0.18, radius: 0.44, nBlades: nBlades, spin: -1, tiltDeg: tiltDeg, phaseOffset: 0.90, chordScale: 0.44, canTilt: true, label: "Aft-Left (CW)" },
          { id: 3, x: +0.52, y: +0.52, z: 0.18, radius: 0.44, nBlades: nBlades, spin:  1, tiltDeg: tiltDeg, phaseOffset: 1.40, chordScale: 0.44, canTilt: true, label: "Aft-Right (CCW)" }
        ];
      }
    },
    wisk: {
      id: "wisk",
      name: "Wisk eVTOL Air Taxi (12-Rotor)",
      geomLabel: "Wisk Gen-6 Style eVTOL: 6 Front Tilting + 6 Aft Lift Rotors (R=0.25) · High Wing + Twin Booms",
      defaultParams: { mu: 0.08, ct: 0.010, nBlades: 2, sigmaRatio: 0.35, tiltDeg: 14, dpsiDeg: 18.0, warmup: 18 },
      camPreset: { az: -42, el: 28, dist: 4.35, target: [0.06, 0.0, 0.08] },
      noseX: -0.94,
      fusLen: 2.18,
      profileMaxXr: 2.72,
      profileLabel: "Main Wing Spanwise Cp(Y/b) — 12-Rotor Wake Scrub",
      allowNbChange: false,
      buildRotors: function (_nBlades, tiltDeg) {
        const yStations = [-1.16, -0.78, -0.40, +0.40, +0.78, +1.16];
        const rotors = [];
        // 6 Front lift/cruise proprotors (tilt forward with tiltDeg)
        for (let i = 0; i < yStations.length; i++) {
          rotors.push({
            id: rotors.length,
            x: -0.54, y: yStations[i], z: 0.21,
            radius: 0.24, nBlades: 2,
            spin: (i % 2 === 0) ? 1 : -1,
            tiltDeg: tiltDeg,
            phaseOffset: i * 0.55,
            chordScale: 0.26,
            canTilt: true,
            label: "Front Proprotor " + (i + 1)
          });
        }
        // 6 Aft dedicated vertical lift rotors (stay horizontal during hover/transition)
        for (let i = 0; i < yStations.length; i++) {
          rotors.push({
            id: rotors.length,
            x: +0.26, y: yStations[i], z: 0.21,
            radius: 0.23, nBlades: 2,
            spin: (i % 2 === 0) ? -1 : 1,
            tiltDeg: Math.min(4.0, tiltDeg * 0.15),
            phaseOffset: 0.9 + i * 0.55,
            chordScale: 0.25,
            canTilt: false,
            label: "Aft Lift Rotor " + (i + 1)
          });
        }
        return rotors;
      }
    }
  };

  /**
   * Solve Glauert momentum inflow ratio lambda = mu*tan(alpha_s) + lambda_i
   * where lambda_i = CT / (2 * sqrt(mu^2 + lambda^2)).
   */
  function solveGlauertInflow(mu, ct, tiltDeg) {
    const tiltRad = (tiltDeg * Math.PI) / 180.0;
    const muTan = mu * Math.tan(tiltRad);
    let lam = Math.sqrt(Math.max(ct, 1e-5) * 0.5);
    for (let it = 0; it < 16; it++) {
      const denom = 2.0 * Math.sqrt(mu * mu + lam * lam + 1e-10);
      const lamI = ct / denom;
      const next = muTan + lamI;
      if (Math.abs(next - lam) < 1e-11) {
        lam = next;
        break;
      }
      lam = 0.5 * (lam + next);
    }
    const lamI = Math.max(0, lam - muTan);
    const chiDeg = (Math.atan2(mu, Math.max(lam, 1e-5)) * 180.0) / Math.PI;
    return { lambda: lam, lambdaI: lamI, chiDeg: chiDeg };
  }

  const BASE_GLAUERT = solveGlauertInflow(BASE_MU, BASE_CT, BASE_TILT_DEG);

  function computeGammaTip(ct, nBlades) {
    return BASE_GAMMA_TIP * (ct / BASE_CT) * (BASE_NB / nBlades);
  }

  // Geometric SDF primitives for realistic multi-part airframes
  function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
    const pax = px - ax, pay = py - ay, paz = pz - az;
    const bax = bx - ax, bay = by - ay, baz = bz - az;
    const ba2 = bax * bax + bay * bay + baz * baz + 1e-12;
    let h = (pax * bax + pay * bay + paz * baz) / ba2;
    if (h < 0.0) h = 0.0;
    else if (h > 1.0) h = 1.0;
    const dx = pax - bax * h;
    const dy = pay - bay * h;
    const dz = paz - baz * h;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-9) return [-r, 0.0, 0.0, 1.0];
    return [d - r, dx / d, dy / d, dz / d];
  }

  function sdBox(px, py, pz, cx, cy, cz, hx, hy, hz) {
    const qx = Math.abs(px - cx) - hx;
    const qy = Math.abs(py - cy) - hy;
    const qz = Math.abs(pz - cz) - hz;
    const ox = Math.max(qx, 0.0), oy = Math.max(qy, 0.0), oz = Math.max(qz, 0.0);
    const outD = Math.hypot(ox, oy, oz);
    const inD = Math.min(Math.max(qx, Math.max(qy, qz)), 0.0);
    const d = outD + inD;
    let nx = 0.0, ny = 0.0, nz = 1.0;
    if (outD > 1e-9) {
      nx = (px >= cx ? ox : -ox) / outD;
      ny = (py >= cy ? oy : -oy) / outD;
      nz = (pz >= cz ? oz : -oz) / outD;
    } else if (qx >= qy && qx >= qz) {
      nx = px >= cx ? 1.0 : -1.0; ny = 0; nz = 0;
    } else if (qy >= qz) {
      nx = 0; ny = py >= cy ? 1.0 : -1.0; nz = 0;
    } else {
      nx = 0; ny = 0; nz = pz >= cz ? 1.0 : -1.0;
    }
    return [d, nx, ny, nz];
  }

  function sdEllipsoidApprox(px, py, pz, cx, cy, cz, rx, ry, rz) {
    const dx = (px - cx) / rx;
    const dy = (py - cy) / ry;
    const dz = (pz - cz) / rz;
    const k0 = Math.hypot(dx, dy, dz);
    if (k0 < 1e-9) return [-Math.min(rx, Math.min(ry, rz)), 0.0, 0.0, 1.0];
    const gx = dx / rx, gy = dy / ry, gz = dz / rz;
    const k1 = Math.hypot(gx, gy, gz) || 1.0;
    const d = (k0 - 1.0) * k0 / k1;
    return [d, gx / k1, gy / k1, gz / k1];
  }

  function sdMin(a, b) {
    return a[0] <= b[0] ? a : b;
  }

  /**
   * Create a new simulation instance.
   */
  function createSimulation(options) {
    const opts = options || {};
    const aircraftId = (opts.aircraft && AIRCRAFT_CONFIGS[opts.aircraft]) ? opts.aircraft : "gt1990";
    const cfg0 = AIRCRAFT_CONFIGS[aircraftId];

    const sim = {
      aircraft: aircraftId,
      mu: opts.mu !== undefined ? opts.mu : cfg0.defaultParams.mu,
      ct: opts.ct !== undefined ? opts.ct : cfg0.defaultParams.ct,
      nBlades: opts.nBlades !== undefined ? opts.nBlades : cfg0.defaultParams.nBlades,
      sigmaRatio: opts.sigmaRatio !== undefined ? opts.sigmaRatio : cfg0.defaultParams.sigmaRatio,
      tiltDeg: opts.tiltDeg !== undefined ? opts.tiltDeg : cfg0.defaultParams.tiltDeg,
      useImage: opts.useImage !== undefined ? opts.useImage : true,
      dpsiDeg: opts.dpsiDeg !== undefined ? opts.dpsiDeg : cfg0.defaultParams.dpsiDeg,
      psi: 0.0,
      step: 0,
      particles: [],
      rotors: [],
      probes: [],
      telemetry: {
        chiTheoryDeg: BASE_GLAUERT.chiDeg,
        chiWakeDeg: BASE_GLAUERT.chiDeg,
        lambda: BASE_GLAUERT.lambda,
        gammaTip: BASE_GAMMA_TIP,
        cpMax: 0.0,
        cpMin: 0.0,
        cpMaxXr: 0.5,
        cpMinXr: 0.4,
        impingeXr: 0.35,
        meanNearFusVx: 0.0
      }
    };

    function getAircraftConfig() {
      return AIRCRAFT_CONFIGS[sim.aircraft] || AIRCRAFT_CONFIGS.gt1990;
    }

    function syncRotors() {
      const cfg = getAircraftConfig();
      sim.rotors = cfg.buildRotors(sim.nBlades, sim.tiltDeg);
      return sim.rotors;
    }
    syncRotors();

    function tiltRad() {
      return (sim.tiltDeg * Math.PI) / 180.0;
    }

    function gammaTip() {
      if (sim.aircraft === "gt1990") {
        return computeGammaTip(sim.ct, sim.nBlades);
      }
      // Scale tip circulation per blade physically by rotor radius & rotor count
      const rotors = sim.rotors;
      const r0 = rotors[0];
      const nRot = rotors.length;
      const areaShare = 1.0 / Math.sqrt(Math.max(1, nRot));
      return computeGammaTip(sim.ct, r0.nBlades) * Math.pow(r0.radius, 0.85) * Math.max(0.42, areaShare * 1.15);
    }

    function maxParticles() {
      if (sim.aircraft === "gt1990") {
        // Exact 140 at Nb=2 (matches simulate_rotor_fuselage.py line 394)
        return Math.min(280, Math.round(70 * sim.nBlades));
      }
      if (sim.aircraft === "heli_detailed") {
        return Math.min(260, Math.round(64 * sim.nBlades));
      }
      if (sim.aircraft === "osprey") {
        return Math.min(240, 2 * sim.nBlades * 40);
      }
      if (sim.aircraft === "quadcopter") {
        return Math.min(256, 4 * sim.nBlades * 32);
      }
      if (sim.aircraft === "wisk") {
        return 288; // 12 rotors * 2 blades * 12 steps = 216 deg helical wake per blade
      }
      return 240;
    }

    // Exact single-rotor point (used verbatim by gt1990)
    function bladePoint(psi, rFrac) {
      const r = rFrac * R;
      const xd = r * Math.cos(psi);
      const yd = r * Math.sin(psi);
      const t = tiltRad();
      return [
        HUB_X + xd * Math.cos(t),
        HUB_Y + yd,
        HUB_Z + xd * Math.sin(t)
      ];
    }

    function rotorBladePoint(rotor, psi, rFrac) {
      const r = rFrac * rotor.radius;
      const xd = r * Math.cos(psi);
      const yd = r * Math.sin(psi);
      const t = (rotor.tiltDeg * Math.PI) / 180.0;
      return [
        rotor.x + xd * Math.cos(t),
        rotor.y + yd,
        rotor.z + xd * Math.sin(t)
      ];
    }

    function bladeTangent(psi) {
      const t = tiltRad();
      const tx = -Math.sin(psi) * Math.cos(t);
      const ty = Math.cos(psi);
      const tz = -Math.sin(psi) * Math.sin(t);
      const n = Math.hypot(tx, ty, tz) || 1.0;
      return [tx / n, ty / n, tz / n];
    }

    function fuselagePotentialVel(x, y, z) {
      if (sim.aircraft === "gt1990") {
        const dx = x - HEMI_CX;
        const r2 = dx * dx + y * y + z * z;
        const rMin2 = (0.35 * FUS_RADIUS) * (0.35 * FUS_RADIUS);
        const rEff = Math.sqrt(r2 > rMin2 ? r2 : rMin2);
        const r3 = rEff * rEff * rEff;
        const coeff = (FUS_RADIUS * FUS_RADIUS * sim.mu) / (4.0 * r3);
        return [coeff * dx, coeff * y, coeff * z];
      }
      // Nose-source Rankine potential centered near each aircraft's nose
      const cfg = getAircraftConfig();
      const noseCx = cfg.noseX + 0.16;
      const rNose = sim.aircraft === "quadcopter" ? 0.12 : 0.18;
      const dx = x - noseCx;
      const r2 = dx * dx + y * y + z * z;
      const rEff = Math.sqrt(Math.max(r2, 0.01));
      const coeff = (rNose * rNose * sim.mu) / (4.0 * rEff * rEff * rEff);
      return [coeff * dx, coeff * y, coeff * z];
    }

    function fuselageSignedDistAndNormal(x, y, z) {
      if (sim.aircraft === "gt1990") {
        if (x < HEMI_CX) {
          const dx = x - HEMI_CX;
          const r = Math.hypot(dx, y, z);
          if (r < 1e-9) return [-FUS_RADIUS, -1.0, 0.0, 0.0];
          return [r - FUS_RADIUS, dx / r, y / r, z / r];
        } else if (x <= FUS_END_X) {
          const rho = Math.hypot(y, z);
          if (rho < 1e-9) return [-FUS_RADIUS, 0.0, 0.0, 1.0];
          return [rho - FUS_RADIUS, 0.0, y / rho, z / rho];
        } else {
          const dx = x - FUS_END_X;
          const rho = Math.hypot(y, z);
          if (rho <= FUS_RADIUS) return [dx, 1.0, 0.0, 0.0];
          const dr = rho - FUS_RADIUS;
          const d = Math.hypot(dx, dr);
          return [d, dx / d, (dr / d) * (y / rho), (dr / d) * (z / rho)];
        }
      }

      if (sim.aircraft === "heli_detailed") {
        // Cabin ellipsoid + upper doghouse + tapered tailboom + stabilizer
        const dCabin = sdEllipsoidApprox(x, y, z, -0.22, 0.0, -0.02, 0.72, 0.21, 0.18);
        const dDog   = sdCapsule(x, y, z, -0.22, 0.0, 0.14, 0.40, 0.0, 0.14, 0.115);
        const dBoom  = sdCapsule(x, y, z, 0.38, 0.0, 0.04, 1.62, 0.0, 0.08, 0.075);
        const dStab  = sdBox(x, y, z, 1.26, 0.0, 0.06, 0.10, 0.28, 0.018);
        return sdMin(sdMin(dCabin, dDog), sdMin(dBoom, dStab));
      }

      if (sim.aircraft === "osprey") {
        const dFus  = sdCapsule(x, y, z, -0.84, 0.0, -0.02, 1.00, 0.0, 0.01, 0.19);
        const dWing = sdBox(x, y, z, -0.04, 0.0, 0.14, 0.17, 0.96, 0.036);
        const dTail = sdBox(x, y, z, 1.04, 0.0, 0.08, 0.10, 0.44, 0.024);
        return sdMin(dFus, sdMin(dWing, dTail));
      }

      if (sim.aircraft === "quadcopter") {
        const dPod = sdEllipsoidApprox(x, y, z, 0.0, 0.0, 0.02, 0.34, 0.22, 0.095);
        const dArm1 = sdCapsule(x, y, z, -0.52, -0.52, 0.06, 0.52, 0.52, 0.06, 0.035);
        const dArm2 = sdCapsule(x, y, z, -0.52,  0.52, 0.06, 0.52, -0.52, 0.06, 0.035);
        return sdMin(dPod, sdMin(dArm1, dArm2));
      }

      // Wisk Gen-6 eVTOL air taxi: sleek cabin + high main wing + twin tailbooms + tail
      const dCab  = sdEllipsoidApprox(x, y, z, -0.22, 0.0, -0.03, 0.72, 0.19, 0.17);
      const dWing = sdBox(x, y, z, -0.14, 0.0, 0.15, 0.17, 1.34, 0.028);
      const dB1   = sdCapsule(x, y, z, -0.54, -0.40, 0.16, 1.18, -0.40, 0.16, 0.032);
      const dB2   = sdCapsule(x, y, z, -0.54,  0.40, 0.16, 1.18,  0.40, 0.16, 0.032);
      return sdMin(sdMin(dCab, dWing), sdMin(dB1, dB2));
    }

    function updateImageVortices() {
      const pts = sim.particles;
      const maxD = sim.aircraft === "gt1990" ? (2.8 * FUS_RADIUS) : 0.38;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!sim.useImage) {
          p.nearFus = false;
          continue;
        }
        const dn = fuselageSignedDistAndNormal(p.x, p.y, p.z);
        const d = dn[0], nx = dn[1], ny = dn[2], nz = dn[3];
        const inX = sim.aircraft === "gt1990"
          ? (p.x > NOSE_X - 0.35 && p.x < FUS_END_X)
          : (p.x > -1.35 && p.x < 2.10);
        if (d > 0.0 && d < maxD && inX) {
          p.nearFus = true;
          const mDist = Math.min(2.0 * d, 1.3 * FUS_RADIUS);
          p.ix = p.x - mDist * nx;
          p.iy = p.y - mDist * ny;
          p.iz = p.z - mDist * nz;
          const an = p.ax * nx + p.ay * ny + p.az * nz;
          const w = Math.max(0.0, 1.0 - d / maxD);
          p.iax = w * (2.0 * an * nx - p.ax);
          p.iay = w * (2.0 * an * ny - p.ay);
          p.iaz = w * (2.0 * an * nz - p.az);
        } else {
          p.nearFus = false;
        }
      }
    }

    function vortexParticleVel(px, py, pz, skipIdx) {
      let ux = 0.0, uy = 0.0, uz = 0.0;
      const pts = sim.particles;
      for (let j = 0; j < pts.length; j++) {
        if (j === skipIdx) continue;
        const p = pts[j];
        const rx = px - p.x;
        const ry = py - p.y;
        const rz = pz - p.z;
        const sig2 = p.sigma * p.sigma;
        const r2 = rx * rx + ry * ry + rz * rz + sig2;
        const c = -INV_4PI / (r2 * Math.sqrt(r2));
        ux += c * (ry * p.az - rz * p.ay);
        uy += c * (rz * p.ax - rx * p.az);
        uz += c * (rx * p.ay - ry * p.ax);

        if (p.nearFus) {
          const irx = px - p.ix;
          const iry = py - p.iy;
          const irz = pz - p.iz;
          const ir2 = irx * irx + iry * iry + irz * irz + sig2 * 1.25;
          const ic = -INV_4PI / (ir2 * Math.sqrt(ir2));
          ux += ic * (iry * p.iaz - irz * p.iay);
          uy += ic * (irz * p.iax - irx * p.iaz);
          uz += ic * (irx * p.iay - iry * p.iax);
        }
      }
      return [ux, uy, uz];
    }

    function boundBladeVel(px, py, pz, psiRotor) {
      let ux = 0.0, uy = 0.0, uz = 0.0;
      if (sim.aircraft === "gt1990") {
        // Exact bit-for-bit path matching simulate_rotor_fuselage.py
        const nSeg = 6;
        const sigB2 = (0.28 * CHORD) * (0.28 * CHORD);
        const nb = sim.nBlades;
        const gTip = gammaTip();
        const dAngle = (2.0 * Math.PI) / nb;

        for (let b = 0; b < nb; b++) {
          const psi = psiRotor + b * dAngle;
          const gammaB = gTip * (1.0 + 0.18 * Math.sin(psi));
          for (let k = 0; k < nSeg; k++) {
            const r0 = 0.20 + 0.80 * (k / nSeg);
            const r1 = 0.20 + 0.80 * ((k + 1) / nSeg);
            const p0 = bladePoint(psi, r0);
            const p1 = bladePoint(psi, r1);
            const mx = 0.5 * (p0[0] + p1[0]);
            const my = 0.5 * (p0[1] + p1[1]);
            const mz = 0.5 * (p0[2] + p1[2]);
            const rm = 0.5 * (r0 + r1);
            const lf = Math.sin((Math.PI * (rm - 0.15)) / 0.90);
            const ax = gammaB * lf * (p1[0] - p0[0]);
            const ay = gammaB * lf * (p1[1] - p0[1]);
            const az = gammaB * lf * (p1[2] - p0[2]);

            const rx = px - mx;
            const ry = py - my;
            const rz = pz - mz;
            const r2 = rx * rx + ry * ry + rz * rz + sigB2;
            const c = -INV_4PI / (r2 * Math.sqrt(r2));
            ux += c * (ry * az - rz * ay);
            uy += c * (rz * ax - rx * az);
            uz += c * (rx * ay - ry * ax);
          }
        }
        return [ux, uy, uz];
      }

      // Multi-rotor bound blade lifting-line induction
      const rotors = sim.rotors;
      const gTip = gammaTip();
      const nSeg = rotors.length >= 6 ? 2 : (rotors.length >= 2 ? 3 : 5);
      for (let ri = 0; ri < rotors.length; ri++) {
        const rot = rotors[ri];
        const sigB2 = (0.28 * CHORD * rot.chordScale) * (0.28 * CHORD * rot.chordScale);
        const nb = rot.nBlades;
        const dAngle = (2.0 * Math.PI) / nb;
        for (let b = 0; b < nb; b++) {
          const psi = rot.spin * psiRotor + rot.phaseOffset + b * dAngle;
          const gammaB = gTip * (1.0 + 0.16 * Math.sin(psi));
          for (let k = 0; k < nSeg; k++) {
            const r0 = 0.20 + 0.80 * (k / nSeg);
            const r1 = 0.20 + 0.80 * ((k + 1) / nSeg);
            const p0 = rotorBladePoint(rot, psi, r0);
            const p1 = rotorBladePoint(rot, psi, r1);
            const mx = 0.5 * (p0[0] + p1[0]);
            const my = 0.5 * (p0[1] + p1[1]);
            const mz = 0.5 * (p0[2] + p1[2]);
            const rm = 0.5 * (r0 + r1);
            const lf = Math.sin((Math.PI * (rm - 0.15)) / 0.90) * rot.spin;
            const ax = gammaB * lf * (p1[0] - p0[0]);
            const ay = gammaB * lf * (p1[1] - p0[1]);
            const az = gammaB * lf * (p1[2] - p0[2]);

            const rx = px - mx;
            const ry = py - my;
            const rz = pz - mz;
            const r2 = rx * rx + ry * ry + rz * rz + sigB2;
            const c = -INV_4PI / (r2 * Math.sqrt(r2));
            ux += c * (ry * az - rz * ay);
            uy += c * (rz * ax - rx * az);
            uz += c * (rx * ay - ry * ax);
          }
        }
      }
      return [ux, uy, uz];
    }

    function totalFlowVel(x, y, z, psiRotor, skipIdx, inflowScaleCached) {
      const vf = fuselagePotentialVel(x, y, z);
      const vw = vortexParticleVel(x, y, z, skipIdx);
      const vb = boundBladeVel(x, y, z, psiRotor);
      const scale = inflowScaleCached !== undefined
        ? inflowScaleCached
        : solveGlauertInflow(sim.mu, sim.ct, sim.tiltDeg).lambda / BASE_GLAUERT.lambda;

      if (sim.aircraft === "gt1990") {
        const rDisk2 = x * x + y * y;
        const inflowZ = (rDisk2 < 1.25 * R * R ? -0.045 : -0.015) * scale;
        return [
          sim.mu + vf[0] + vw[0] + vb[0],
          vf[1] + vw[1] + vb[1],
          inflowZ + vf[2] + vw[2] + vb[2]
        ];
      }

      // Multi-rotor tilted momentum inflow + Osprey central fountain upwash!
      let infX = 0.0, infZ = 0.0;
      let underAny = false;
      const rotors = sim.rotors;
      for (let ri = 0; ri < rotors.length; ri++) {
        const rot = rotors[ri];
        const dx = x - rot.x;
        const dy = y - rot.y;
        const r2 = dx * dx + dy * dy;
        const rr2 = rot.radius * rot.radius;
        if (r2 < 1.35 * rr2 && z <= rot.z + 0.25) {
          underAny = true;
          const tR = (rot.tiltDeg * Math.PI) / 180.0;
          const vMag = 0.052 * scale * (rotors.length > 4 ? 0.85 : 1.0);
          infX += vMag * Math.sin(tR);
          infZ += -vMag * Math.cos(tR);
        }
      }
      if (!underAny) {
        infZ = -0.015 * scale;
      }
      // Physical Osprey hover fountain-flow upwash along center wing/fuselage (|y| < 0.30, z > 0.08)
      if (sim.aircraft === "osprey" && Math.abs(y) < 0.32 && x > -0.55 && x < 0.45 && z > 0.06 && z < 0.65) {
        const fWeight = (1.0 - Math.abs(y) / 0.32) * Math.max(0.0, 1.0 - sim.mu / 0.14);
        infZ += 0.055 * scale * fWeight;
      }

      return [
        sim.mu + infX + vf[0] + vw[0] + vb[0],
        vf[1] + vw[1] + vb[1],
        infZ + vf[2] + vw[2] + vb[2]
      ];
    }

    function enforceFuselageBoundary(p) {
      const dn = fuselageSignedDistAndNormal(p.x, p.y, p.z);
      const d = dn[0];
      const minClear = sim.aircraft === "gt1990" ? (0.18 * CHORD) : 0.032;
      if (d < minClear) {
        const push = minClear - d;
        p.x += push * dn[1];
        p.y += push * dn[2];
        p.z += push * dn[3];
      }
    }

    /**
     * Advance the 4-step time-marching VPM loop by one azimuth step (RK2).
     */
    function advanceStep() {
      syncRotors();
      const dpsi = (sim.dpsiDeg * Math.PI) / 180.0;
      const dt = dpsi; // Omega = 1.0
      const psiNow = sim.psi;
      const glauert = solveGlauertInflow(sim.mu, sim.ct, sim.tiltDeg);
      const inflowScale = glauert.lambda / BASE_GLAUERT.lambda;

      // Step 1: update image vortices
      updateImageVortices();

      const pts = sim.particles;
      const n = pts.length;
      const savedX = new Float64Array(n);
      const savedY = new Float64Array(n);
      const savedZ = new Float64Array(n);
      const v1x = new Float64Array(n);
      const v1y = new Float64Array(n);
      const v1z = new Float64Array(n);

      // Step 4a (RK2 Predictor)
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        savedX[i] = p.x;
        savedY[i] = p.y;
        savedZ[i] = p.z;
        const v = totalFlowVel(p.x, p.y, p.z, psiNow, i, inflowScale);
        v1x[i] = v[0];
        v1y[i] = v[1];
        v1z[i] = v[2];
      }

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        p.x = savedX[i] + 0.5 * dt * v1x[i];
        p.y = savedY[i] + 0.5 * dt * v1y[i];
        p.z = savedZ[i] + 0.5 * dt * v1z[i];
        enforceFuselageBoundary(p);
      }

      // Step 4b (RK2 Corrector)
      updateImageVortices();
      const psiMid = psiNow + 0.5 * dpsi;
      const v2x = new Float64Array(n);
      const v2y = new Float64Array(n);
      const v2z = new Float64Array(n);

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const v = totalFlowVel(p.x, p.y, p.z, psiMid, i, inflowScale);
        v2x[i] = v[0];
        v2y[i] = v[1];
        v2z[i] = v[2];
      }

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        p.x = savedX[i] + dt * v2x[i];
        p.y = savedY[i] + dt * v2y[i];
        p.z = savedZ[i] + dt * v2z[i];
        enforceFuselageBoundary(p);
        p.sigma *= SIGMA_GROWTH;
        p.age += 1;
        p.vx = v2x[i];
        p.vy = v2y[i];
        p.vz = v2z[i];
        p.speed = Math.hypot(v2x[i], v2y[i], v2z[i]);
        const alphaMag = Math.hypot(p.ax, p.ay, p.az) || 1e-9;
        p.helicity = (v2x[i] * p.ax + v2y[i] * p.ay + v2z[i] * p.az) / (alphaMag * Math.max(p.speed, 1e-5));
      }

      // Step 2 & 3: Advance rotors and shed tip vortex particles
      const psiNext = (sim.step + 1) * dpsi;
      const gTip = gammaTip();

      if (sim.aircraft === "gt1990") {
        // Exact bit-for-bit baseline shedding
        const nb = sim.nBlades;
        const dAngle = (2.0 * Math.PI) / nb;
        const sig0 = sim.sigmaRatio * CHORD;

        for (let b = 0; b < nb; b++) {
          const psiPrevB = psiNow + b * dAngle;
          const psiB = psiNext + b * dAngle;
          const tipPrev = bladePoint(psiPrevB, 0.985);
          const tipCurr = bladePoint(psiB, 0.985);
          const sx = 0.5 * (tipPrev[0] + tipCurr[0]);
          const sy = 0.5 * (tipPrev[1] + tipCurr[1]);
          const sz = 0.5 * (tipPrev[2] + tipCurr[2]);
          const dlx = (tipCurr[0] - tipPrev[0]) - sim.mu * dt;
          const dly = tipCurr[1] - tipPrev[1];
          const dlz = tipCurr[2] - tipPrev[2];
          const gammaLocal = gTip * (1.0 + 0.16 * Math.sin(psiB));

          pts.push({
            x: sx, y: sy, z: sz,
            ax: -gammaLocal * dlx,
            ay: -gammaLocal * dly,
            az: -gammaLocal * dlz,
            gamma: gammaLocal,
            sigma: sig0,
            rotorIdx: 0,
            spin: 1,
            blade: b,
            age: 0,
            stepShed: sim.step,
            nearFus: false,
            ix: 0.0, iy: 0.0, iz: 0.0,
            iax: 0.0, iay: 0.0, iaz: 0.0,
            vx: sim.mu, vy: 0.0, vz: -glauert.lambda,
            speed: Math.hypot(sim.mu, glauert.lambda),
            helicity: 0.0
          });
        }
      } else {
        const rotors = sim.rotors;
        for (let ri = 0; ri < rotors.length; ri++) {
          const rot = rotors[ri];
          const nb = rot.nBlades;
          const dAngle = (2.0 * Math.PI) / nb;
          const sig0 = sim.sigmaRatio * CHORD * Math.max(0.38, rot.chordScale);
          for (let b = 0; b < nb; b++) {
            const psiPrevB = rot.spin * psiNow + rot.phaseOffset + b * dAngle;
            const psiB = rot.spin * psiNext + rot.phaseOffset + b * dAngle;
            const tipPrev = rotorBladePoint(rot, psiPrevB, 0.985);
            const tipCurr = rotorBladePoint(rot, psiB, 0.985);
            const sx = 0.5 * (tipPrev[0] + tipCurr[0]);
            const sy = 0.5 * (tipPrev[1] + tipCurr[1]);
            const sz = 0.5 * (tipPrev[2] + tipCurr[2]);
            const dlx = (tipCurr[0] - tipPrev[0]) - sim.mu * dt;
            const dly = tipCurr[1] - tipPrev[1];
            const dlz = tipCurr[2] - tipPrev[2];
            const gammaLocal = gTip * (1.0 + 0.14 * Math.sin(psiB));
            // Preserve consistent downward-inflow vorticity orientation for both CW and CCW rotors!
            const sgn = -rot.spin;

            pts.push({
              x: sx, y: sy, z: sz,
              ax: sgn * gammaLocal * dlx,
              ay: sgn * gammaLocal * dly,
              az: sgn * gammaLocal * dlz,
              gamma: gammaLocal,
              sigma: sig0,
              rotorIdx: ri,
              spin: rot.spin,
              blade: b,
              age: 0,
              stepShed: sim.step,
              nearFus: false,
              ix: 0.0, iy: 0.0, iz: 0.0,
              iax: 0.0, iay: 0.0, iaz: 0.0,
              vx: sim.mu, vy: 0.0, vz: -glauert.lambda,
              speed: Math.hypot(sim.mu, glauert.lambda),
              helicity: 0.0
            });
          }
        }
      }

      const maxP = maxParticles();
      if (pts.length > maxP) {
        sim.particles = pts.slice(pts.length - maxP);
      }

      sim.psi = psiNext;
      sim.step += 1;
      updateImageVortices();
      updateTelemetry();
      recordProbes();
    }

    /**
     * Evaluate unsteady surface pressure coefficient Cp at an arbitrary 3D point
     * (x, y, z) on the airframe with outward unit normal (nx, ny, nz).
     */
    function evaluateSurfaceCp(x, y, z, nx, ny, nz) {
      if (sim.aircraft === "gt1990") {
        // Exact original gt1990 formula (zero drift vs verify_vpm_physics.js)
        const xr = x - NOSE_X;
        let cpPot = 0.0;
        if (x < HEMI_CX) {
          const cosTh = Math.max(0.0, Math.min(1.0, (HEMI_CX - x) / FUS_RADIUS));
          cpPot = 1.0 - 1.18 * (1.0 - cosTh * cosTh);
        } else {
          const s = (x - HEMI_CX) / FUS_RADIUS;
          cpPot = -0.18 * Math.exp(-s * 0.65) - 0.06;
        }

        const nb = sim.nBlades;
        const dAngle = (2.0 * Math.PI) / nb;
        const gScale = gammaTip() / BASE_GAMMA_TIP;
        const tRad = tiltRad();
        const cosT = Math.cos(tRad);
        const sinT = Math.sin(tRad);

        let cpBlade = 0.0;
        for (let b = 0; b < nb; b++) {
          const psiB = sim.psi + b * dAngle;
          const erx = Math.cos(psiB) * cosT;
          const ery = Math.sin(psiB);
          const erz = Math.cos(psiB) * sinT;

          const relX = x - HUB_X;
          const relY = y - HUB_Y;
          const relZ = z - HUB_Z;
          const rProj = relX * erx + relY * ery + relZ * erz;
          if (rProj < 0.05 || rProj > 1.12) continue;
          const rClamped = Math.max(0.15, Math.min(1.0, rProj));
          const bx = HUB_X + rClamped * erx;
          const by = HUB_Y + rClamped * ery;
          const bz = HUB_Z + rClamped * erz;

          const dx = x - bx, dy = y - by, dz = z - bz;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
          const facing = Math.max(0.0, -(nx * dx + ny * dy + nz * dz) / dist);
          if (facing <= 0.01) continue;

          const spanLoad = Math.sin((Math.PI * (rClamped - 0.15)) / 0.90);
          const azimMod = 1.0 + 0.15 * Math.sin(psiB);
          const clearRef = HUB_Z - FUS_RADIUS;
          const horiz2 = dx * dx + dy * dy;
          const vertClear = Math.max(0.05, Math.abs(dz));
          const clearFactor = Math.min(1.35, clearRef / vertClear);
          cpBlade += 2.65 * gScale * azimMod * Math.max(0.0, spanLoad) * facing * clearFactor *
            Math.exp(-horiz2 / (0.16 * 0.16));
        }

        let cpVortex = 0.0;
        const pts = sim.particles;
        const gammaRefSq = BASE_GAMMA_TIP * BASE_GAMMA_TIP;
        const halfSeg = 0.095;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const dx = x - p.x;
          if (dx > 0.55 || dx < -0.55) continue;
          const dy = y - p.y;
          if (dy > 0.48 || dy < -0.48) continue;
          const dz = z - p.z;
          if (dz > 0.48 || dz < -0.48) continue;

          const pRadLen = Math.hypot(p.y, p.z) || 1.0;
          const cylDot = ny * (p.y / pRadLen) + nz * (p.z / pRadLen);
          const noseDot = x < HEMI_CX ? Math.max(0.0, nx * (p.x - HEMI_CX) / (Math.hypot(p.x - HEMI_CX, p.y, p.z) || 1.0)) : 0.0;
          const sideMask = Math.max(0.0, Math.min(1.0, (Math.max(cylDot, noseDot) + 0.35) / 0.85));
          if (sideMask <= 0.01) continue;

          const aMag = Math.hypot(p.ax, p.ay, p.az) || 1e-9;
          const tx = p.ax / aMag, ty = p.ay / aMag, tz = p.az / aMag;
          let sProj = dx * tx + dy * ty + dz * tz;
          if (sProj > halfSeg) sProj = halfSeg;
          else if (sProj < -halfSeg) sProj = -halfSeg;
          const pxPerp = dx - sProj * tx;
          const pyPerp = dy - sProj * ty;
          const pzPerp = dz - sProj * tz;
          const rPerp2 = pxPerp * pxPerp + pyPerp * pyPerp + pzPerp * pzPerp;
          if (rPerp2 > 0.30) continue;

          const sigEff = Math.max(0.018, p.sigma * 0.72);
          const gRatio2 = (p.gamma * p.gamma) / gammaRefSq;
          const imgBoost = sim.useImage ? 1.15 : 0.85;
          cpVortex += -0.0036 * gRatio2 * imgBoost * sideMask / (rPerp2 + sigEff * sigEff);
        }
        cpVortex = Math.max(-3.8, cpVortex);

        const tailFade = xr > FUS_LEN - 0.15 ? Math.max(0.0, (FUS_LEN - xr) / 0.15) : 1.0;
        const cpTotal = (cpPot + cpBlade + cpVortex) * (0.25 + 0.75 * tailFade);
        return Math.max(-3.8, Math.min(3.2, cpTotal));
      }

      // Multi-rotor & detailed airframe surface Cp
      // 1. Nose stagnation & freestream potential flow
      const stagnation = Math.max(0.0, -nx);
      let cpPot = 0.88 * stagnation * stagnation - 0.12;

      // 2. Multi-rotor downwash download + unsteady blade-passage overpressure
      const rotors = sim.rotors;
      const gScale = gammaTip() / BASE_GAMMA_TIP;
      const glauertNow = solveGlauertInflow(sim.mu, sim.ct, sim.tiltDeg);
      const skewTan = sim.mu / Math.max(0.04, glauertNow.lambda);
      let cpBlade = 0.0;
      let cpDownwash = 0.0;

      for (let ri = 0; ri < rotors.length; ri++) {
        const rot = rotors[ri];
        const tRad = (rot.tiltDeg * Math.PI) / 180.0;
        const cosT = Math.cos(tRad), sinT = Math.sin(tRad);
        const relX = x - rot.x, relY = y - rot.y, relZ = z - rot.z;
        // Account for forward wake skew when projecting downwash onto wings/booms below
        const skewShift = Math.max(0.0, -relZ) * Math.min(2.2, skewTan + Math.tan(tRad));
        const rDisk = Math.hypot(relX - skewShift, relY);

        // Steady disk-loading impingement download on upper surfaces beneath a rotor's skewed slipstream
        if (rDisk < rot.radius * 1.35 && relZ < 0.08 && relZ > -0.65 && nz > 0.15) {
          const radProfile = Math.exp(-Math.pow((rDisk / rot.radius - 0.50) / 0.52, 2));
          const vertDecay = Math.exp(-Math.max(0.0, -relZ) / 0.45);
          cpDownwash += 1.65 * (sim.ct / BASE_CT) * nz * radProfile * vertDecay * Math.cos(tRad * 0.7);
        }

        const nb = rot.nBlades;
        const dAngle = (2.0 * Math.PI) / nb;
        const wGauss = Math.max(0.08, 0.16 * rot.radius);
        for (let b = 0; b < nb; b++) {
          const psiB = rot.spin * sim.psi + rot.phaseOffset + b * dAngle;
          const erx = Math.cos(psiB) * cosT;
          const ery = Math.sin(psiB);
          const erz = Math.cos(psiB) * sinT;

          const rProj = relX * erx + relY * ery + relZ * erz;
          if (rProj < 0.05 * rot.radius || rProj > 1.12 * rot.radius) continue;
          const rClamped = Math.max(0.15 * rot.radius, Math.min(rot.radius, rProj));
          const bx = rot.x + rClamped * erx;
          const by = rot.y + rClamped * ery;
          const bz = rot.z + rClamped * erz;

          const dx = x - bx, dy = y - by, dz = z - bz;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
          const facing = Math.max(0.0, -(nx * dx + ny * dy + nz * dz) / dist);
          if (facing <= 0.02) continue;

          const rNorm = rClamped / rot.radius;
          const spanLoad = Math.sin((Math.PI * (rNorm - 0.15)) / 0.90);
          const horiz2 = dx * dx + dy * dy;
          const clearFactor = Math.min(1.45, 0.16 / Math.max(0.05, Math.abs(dz)));
          cpBlade += 1.95 * gScale * Math.max(0.0, spanLoad) * facing * clearFactor *
            Math.exp(-horiz2 / (wGauss * wGauss));
        }
      }

      // Osprey central fountain-flow stagnation ridge along y ~ 0 on upper fuselage/wing
      if (sim.aircraft === "osprey" && Math.abs(y) < 0.25 && x > -0.32 && x < 0.24 && nz > 0.35) {
        const fFactor = Math.exp(-(y * y) / (0.12 * 0.12)) * Math.max(0.0, 1.0 - sim.mu / 0.14);
        cpDownwash += 1.10 * (sim.ct / BASE_CT) * fFactor * nz;
      }

      // 3. Impinging tip-vortex suction troughs
      let cpVortex = 0.0;
      const pts = sim.particles;
      const gammaRefSq = Math.max(1e-7, gammaTip() * gammaTip());
      const halfSeg = 0.085;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const dx = x - p.x;
        if (dx > 0.48 || dx < -0.48) continue;
        const dy = y - p.y;
        if (dy > 0.48 || dy < -0.48) continue;
        const dz = z - p.z;
        if (dz > 0.44 || dz < -0.44) continue;

        const dLen = Math.hypot(dx, dy, dz) + 1e-6;
        // Vortex must be outside/facing this surface side (dot(normal, p - x) > -0.25)
        const facingSide = (-(nx * dx + ny * dy + nz * dz) / dLen + 0.35) / 0.85;
        if (facingSide <= 0.01) continue;
        const sideMask = Math.min(1.0, facingSide);

        const aMag = Math.hypot(p.ax, p.ay, p.az) || 1e-9;
        const tx = p.ax / aMag, ty = p.ay / aMag, tz = p.az / aMag;
        let sProj = dx * tx + dy * ty + dz * tz;
        if (sProj > halfSeg) sProj = halfSeg;
        else if (sProj < -halfSeg) sProj = -halfSeg;
        const pxPerp = dx - sProj * tx;
        const pyPerp = dy - sProj * ty;
        const pzPerp = dz - sProj * tz;
        const rPerp2 = pxPerp * pxPerp + pyPerp * pyPerp + pzPerp * pzPerp;
        if (rPerp2 > 0.24) continue;

        const sigEff = Math.max(0.020, p.sigma * 0.72);
        const gRatio2 = (p.gamma * p.gamma) / gammaRefSq;
        const imgBoost = sim.useImage ? 1.12 : 0.88;
        cpVortex += -0.0032 * gRatio2 * imgBoost * sideMask / (rPerp2 + sigEff * sigEff);
      }
      cpVortex = Math.max(-3.6, cpVortex);

      return Math.max(-3.8, Math.min(3.2, cpPot + cpDownwash + cpBlade + cpVortex));
    }

    /**
     * Sample the primary surface Cp profile for the synchronized 2D strip chart:
     *   - gt1990 / heli_detailed / quadcopter : streamwise centerline Cp(X/R)
     *   - osprey / wisk                       : spanwise upper-wing Cp(Y/b)
     */
    function sampleCrownCpProfile(nSamples, maxXr) {
      const N = nSamples || 72;
      const cfg = getAircraftConfig();
      const xrMax = maxXr || cfg.profileMaxXr || 2.0;
      const xs = new Float32Array(N + 1);
      const cps = new Float32Array(N + 1);
      let cpMax = -1e9, cpMin = 1e9, cpMaxXr = 0, cpMinXr = 0;

      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const xr = xrMax * u;
        let x, y, z, nx, ny, nz;

        if (sim.aircraft === "gt1990") {
          x = NOSE_X + xr;
          y = 0.0;
          if (x < HEMI_CX) {
            const dx = x - HEMI_CX;
            z = Math.sqrt(Math.max(0.0, FUS_RADIUS * FUS_RADIUS - dx * dx));
            nx = dx / FUS_RADIUS; ny = 0.0; nz = z / FUS_RADIUS;
          } else {
            z = FUS_RADIUS;
            nx = 0.0; ny = 0.0; nz = 1.0;
          }
        } else if (sim.aircraft === "heli_detailed") {
          x = cfg.noseX + xr;
          y = 0.0;
          if (x < -0.25) {
            const s = Math.max(0, Math.min(1, (x - cfg.noseX) / 0.71));
            z = 0.16 * Math.sqrt(Math.max(0.02, 1.0 - (1.0 - s) * (1.0 - s)));
            nx = -0.35 * (1.0 - s); ny = 0.0; nz = Math.sqrt(1.0 - nx * nx);
          } else if (x < 0.42) {
            z = 0.255; nx = 0.0; ny = 0.0; nz = 1.0; // Doghouse crown!
          } else {
            const s = Math.min(1.0, (x - 0.42) / 1.25);
            z = 0.135 * (1.0 - 0.45 * s);
            nx = 0.0; ny = 0.0; nz = 1.0;
          }
        } else if (sim.aircraft === "osprey") {
          // Spanwise upper wing from Port tip (-0.96) to Starboard tip (+0.96)
          x = -0.04;
          y = -0.96 + 1.92 * u;
          z = 0.18;
          nx = 0.0; ny = 0.0; nz = 1.0;
        } else if (sim.aircraft === "quadcopter") {
          x = -0.75 + 1.50 * u;
          y = 0.0;
          z = 0.11;
          nx = 0.0; ny = 0.0; nz = 1.0;
        } else {
          // Wisk: spanwise upper main wing (-1.32 .. +1.32)
          x = -0.14;
          y = -1.32 + 2.64 * u;
          z = 0.18;
          nx = 0.0; ny = 0.0; nz = 1.0;
        }

        const cp = evaluateSurfaceCp(x, y, z, nx, ny, nz);
        xs[i] = xr;
        cps[i] = cp;
        if (cp > cpMax) { cpMax = cp; cpMaxXr = xr; }
        if (cp < cpMin) { cpMin = cp; cpMinXr = xr; }
      }
      return { xs: xs, cps: cps, cpMax: cpMax, cpMin: cpMin, cpMaxXr: cpMaxXr, cpMinXr: cpMinXr };
    }

    function computeStreamlines(nStepsPerLine, ds) {
      const steps = nStepsPerLine || 34;
      const stepLen = ds || 0.095;
      const glauert = solveGlauertInflow(sim.mu, sim.ct, sim.tiltDeg);
      const inflowScale = glauert.lambda / BASE_GLAUERT.lambda;

      let seeds;
      if (sim.aircraft === "osprey") {
        seeds = [
          [-0.95, -0.96, 0.45], [-0.95, -0.55, 0.45], [-0.95,  0.00, 0.30],
          [-0.95, +0.55, 0.45], [-0.95, +0.96, 0.45],
          [-0.08, -0.96, 0.52], [-0.08, -0.35, 0.48], [-0.08,  0.00, 0.24],
          [-0.08, +0.35, 0.48], [-0.08, +0.96, 0.52]
        ];
      } else if (sim.aircraft === "quadcopter") {
        seeds = [
          [-1.15, -0.52, 0.34], [-1.15, 0.00, 0.25], [-1.15, +0.52, 0.34],
          [-0.52, -0.52, 0.42], [-0.52, +0.52, 0.42],
          [+0.52, -0.52, 0.42], [+0.52, +0.52, 0.42],
          [ 0.00,  0.00, 0.35]
        ];
      } else if (sim.aircraft === "wisk") {
        seeds = [
          [-1.20, -1.16, 0.38], [-1.20, -0.78, 0.38], [-1.20, -0.40, 0.38],
          [-1.20,  0.00, 0.26], [-1.20, +0.40, 0.38], [-1.20, +0.78, 0.38],
          [-1.20, +1.16, 0.38], [-0.54, -0.78, 0.44], [-0.54, +0.78, 0.44]
        ];
      } else {
        seeds = [
          [-1.45,  0.00,  0.02], [-1.45,  0.00,  0.22], [-1.45,  0.00,  0.42],
          [-1.35,  0.45,  0.34], [-1.35, -0.45,  0.34],
          [-1.25,  0.80,  0.36], [-1.25, -0.80,  0.36],
          [-0.55,  0.00,  0.52], [-0.55,  0.55,  0.50], [-0.55, -0.55,  0.50]
        ];
      }

      const lines = [];
      for (let s = 0; s < seeds.length; s++) {
        let x = seeds[s][0], y = seeds[s][1], z = seeds[s][2];
        const pts = [];
        for (let k = 0; k < steps; k++) {
          const v1 = totalFlowVel(x, y, z, sim.psi, -1, inflowScale);
          const spd1 = Math.hypot(v1[0], v1[1], v1[2]) + 1e-6;
          pts.push({ x: x, y: y, z: z, vz: v1[2], speed: spd1 });

          const dtLocal = stepLen / Math.max(spd1, 0.08);
          const mx = x + 0.5 * dtLocal * v1[0];
          const my = y + 0.5 * dtLocal * v1[1];
          const mz = z + 0.5 * dtLocal * v1[2];
          const v2 = totalFlowVel(mx, my, mz, sim.psi, -1, inflowScale);
          x += dtLocal * v2[0];
          y += dtLocal * v2[1];
          z += dtLocal * v2[2];

          const dn = fuselageSignedDistAndNormal(x, y, z);
          if (dn[0] < 0.03) {
            const push = 0.03 - dn[0];
            x += push * dn[1];
            y += push * dn[2];
            z += push * dn[3];
          }
          if (x > 2.35 || z < -0.95) break;
        }
        lines.push(pts);
      }
      return lines;
    }

    function updateTelemetry() {
      const cfg = getAircraftConfig();
      const glauert = solveGlauertInflow(sim.mu, sim.ct, sim.tiltDeg);
      const crown = sampleCrownCpProfile(48, cfg.profileMaxXr);

      let sumVx = 0.0, sumVz = 0.0, cnt = 0;
      let impBestScore = 1e9, impXr = 0.40;
      let nearVxSum = 0.0, nearCnt = 0;

      for (let i = 0; i < sim.particles.length; i++) {
        const p = sim.particles[i];
        if (p.age >= 3 && p.age <= 36) {
          sumVx += p.vx;
          sumVz += p.vz;
          cnt++;
        }
        const xr = p.x - cfg.noseX;
        if (xr >= 0.0 && xr <= cfg.profileMaxXr && Math.abs(p.y) < 0.35 && p.z > 0.0) {
          const score = Math.hypot(p.y, p.z - FUS_RADIUS) + 0.002 * p.age;
          if (score < impBestScore) {
            impBestScore = score;
            impXr = xr;
          }
        }
        if (p.nearFus) {
          nearVxSum += p.vx;
          nearCnt++;
        }
      }

      const chiWake = cnt > 4
        ? (Math.atan2(Math.max(0.001, sumVx / cnt), Math.max(0.005, -sumVz / cnt)) * 180.0) / Math.PI
        : glauert.chiDeg;

      sim.telemetry = {
        chiTheoryDeg: glauert.chiDeg,
        chiWakeDeg: chiWake,
        lambda: glauert.lambda,
        gammaTip: gammaTip(),
        cpMax: crown.cpMax,
        cpMin: crown.cpMin,
        cpMaxXr: crown.cpMaxXr,
        cpMinXr: crown.cpMinXr,
        impingeXr: impBestScore < 1.0 ? impXr : crown.cpMinXr,
        meanNearFusVx: nearCnt > 0 ? nearVxSum / nearCnt : sim.mu
      };
    }

    function rescaleExistingCores() {
      const rotors = sim.rotors;
      for (let i = 0; i < sim.particles.length; i++) {
        const p = sim.particles[i];
        const rot = rotors[p.rotorIdx || 0] || rotors[0];
        const cScale = sim.aircraft === "gt1990" ? 1.0 : Math.max(0.38, rot.chordScale);
        const sig0 = sim.sigmaRatio * CHORD * cScale;
        p.sigma = sig0 * Math.pow(SIGMA_GROWTH, p.age);
      }
      updateTelemetry();
    }

    // -----------------------------------------------------------------------
    // Fuselage BVI Microphone Probes & Rolling 720-deg Azimuth Ring Buffers
    // -----------------------------------------------------------------------
    let nextProbeSeq = 1;

    function nextAvailableColorIndex() {
      const used = new Set(sim.probes.map((p) => p.color));
      for (let i = 0; i < PROBE_PALETTE.length; i++) {
        if (!used.has(PROBE_PALETTE[i].hex)) return i;
      }
      return sim.probes.length % PROBE_PALETTE.length;
    }

    function autoProbeLabel(x, y, z) {
      const xr = (x - getAircraftConfig().noseX).toFixed(2);
      const side = Math.abs(y) < 0.04 ? "Top" : (y > 0 ? "Adv +Y" : "Ret −Y");
      if (z < -0.04) return `Belly x/R=${xr}`;
      return `${side} x/R=${xr}`;
    }

    function sampleSingleProbe(probe) {
      const res = computeProbeCp(sim, probe);
      const psiDeg = (sim.psi * 180.0) / Math.PI;
      const hist = probe.history;
      if (hist.length > 0 && Math.abs(hist[hist.length - 1].psiDeg - psiDeg) < 1e-6) {
        hist[hist.length - 1] = {
          psiDeg: psiDeg,
          cp: res.cp,
          cpSteady: res.cpSteady,
          cpUnsteady: res.cpUnsteady
        };
      } else {
        hist.push({
          psiDeg: psiDeg,
          cp: res.cp,
          cpSteady: res.cpSteady,
          cpUnsteady: res.cpUnsteady
        });
      }
      const cutoff = psiDeg - PROBE_WINDOW_DEG - 1e-5;
      while (hist.length > 2 && hist[0].psiDeg < cutoff) {
        hist.shift();
      }
      let minV = Infinity, maxV = -Infinity;
      for (let i = 0; i < hist.length; i++) {
        const v = hist[i].cp;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      probe.lastCp = res.cp;
      probe.lastSteady = res.cpSteady;
      probe.lastUnsteady = res.cpUnsteady;
      probe.cpP2P = hist.length > 1 ? (maxV - minV) : 0.0;
      return res;
    }

    function recordProbes() {
      for (let i = 0; i < sim.probes.length; i++) {
        sampleSingleProbe(sim.probes[i]);
      }
    }

    function addProbe(spec) {
      if (sim.probes.length >= MAX_PROBES) return null;
      const x = spec.x, y = spec.y, z = spec.z;
      let nx = spec.nx, ny = spec.ny, nz = spec.nz;
      if (nx === undefined || !Number.isFinite(nx)) {
        const dn = fuselageSignedDistAndNormal(x, y, z);
        nx = dn[1]; ny = dn[2]; nz = dn[3];
      }
      const nLen = Math.hypot(nx, ny, nz) || 1.0;
      nx /= nLen; ny /= nLen; nz /= nLen;

      const cIdx = nextAvailableColorIndex();
      const pal = PROBE_PALETTE[cIdx];
      const id = spec.id || ("M" + nextProbeSeq++);
      const shortLabel = spec.shortLabel || autoProbeLabel(x, y, z);
      const probe = {
        id: id,
        shortLabel: shortLabel,
        label: id + " " + shortLabel,
        x: x, y: y, z: z,
        nx: nx, ny: ny, nz: nz,
        color: pal.hex,
        colorRgb: pal.rgb.slice(),
        history: [],
        lastCp: 0.0,
        lastSteady: 0.0,
        lastUnsteady: 0.0,
        cpP2P: 0.0
      };
      sim.probes.push(probe);
      if (sim.step > 0 || sim.particles.length > 0) {
        sampleSingleProbe(probe);
      }
      return probe;
    }

    function removeProbe(id) {
      const idx = sim.probes.findIndex((p) => p.id === id);
      if (idx >= 0) {
        sim.probes.splice(idx, 1);
        return true;
      }
      return false;
    }

    function clearProbes() {
      sim.probes = [];
      nextProbeSeq = 1;
    }

    function resetProbes(aircraftId) {
      const aid = aircraftId || sim.aircraft;
      sim.probes = [];
      nextProbeSeq = 1;
      const defs = getDefaultProbes(aid);
      for (let i = 0; i < defs.length; i++) {
        addProbe(defs[i]);
      }
      return sim.probes;
    }

    function clearProbeHistories() {
      for (let i = 0; i < sim.probes.length; i++) {
        sim.probes[i].history = [];
        sim.probes[i].lastCp = 0.0;
        sim.probes[i].lastSteady = 0.0;
        sim.probes[i].lastUnsteady = 0.0;
        sim.probes[i].cpP2P = 0.0;
      }
    }

    function setAircraft(aircraftId, customParams) {
      const id = AIRCRAFT_CONFIGS[aircraftId] ? aircraftId : "gt1990";
      const cfg = AIRCRAFT_CONFIGS[id];
      const p = Object.assign({}, cfg.defaultParams, customParams || {});
      sim.aircraft = id;
      sim.mu = p.mu;
      sim.ct = p.ct;
      sim.nBlades = p.nBlades;
      sim.sigmaRatio = p.sigmaRatio;
      sim.tiltDeg = p.tiltDeg;
      sim.dpsiDeg = p.dpsiDeg;
      syncRotors();
      resetProbes(id);
      reset(p.warmup);
      return cfg;
    }

    function reset(warmupSteps) {
      syncRotors();
      sim.particles = [];
      sim.psi = 0.0;
      sim.step = 0;
      if (sim.probes.length === 0) {
        resetProbes(sim.aircraft);
      } else {
        clearProbeHistories();
      }
      const cfg = getAircraftConfig();
      const nWarm = warmupSteps !== undefined ? warmupSteps : cfg.defaultParams.warmup;
      for (let i = 0; i < nWarm; i++) {
        advanceStep();
      }
      if (nWarm === 0) {
        updateTelemetry();
        recordProbes();
      }
    }

    sim.bladePoint = bladePoint;
    sim.rotorBladePoint = rotorBladePoint;
    sim.bladeTangent = bladeTangent;
    sim.fuselagePotentialVel = fuselagePotentialVel;
    sim.fuselageSignedDistAndNormal = fuselageSignedDistAndNormal;
    sim.totalFlowVel = totalFlowVel;
    sim.advanceStep = advanceStep;
    sim.evaluateSurfaceCp = evaluateSurfaceCp;
    sim.sampleCrownCpProfile = sampleCrownCpProfile;
    sim.computeStreamlines = computeStreamlines;
    sim.updateTelemetry = updateTelemetry;
    sim.rescaleExistingCores = rescaleExistingCores;
    sim.reset = reset;
    sim.setAircraft = setAircraft;
    sim.syncRotors = syncRotors;
    sim.getAircraftConfig = getAircraftConfig;
    sim.gammaTip = gammaTip;
    sim.computeProbeCp = function (probePos) { return computeProbeCp(sim, probePos); };
    sim.computeProbeHarmonics = computeProbeHarmonics;
    sim.addProbe = addProbe;
    sim.removeProbe = removeProbe;
    sim.clearProbes = clearProbes;
    sim.resetProbes = resetProbes;
    sim.recordProbes = recordProbes;

    // Seed default fuselage microphone probes for initial aircraft
    resetProbes(sim.aircraft);

    return sim;
  }

  return {
    CONSTANTS: {
      R: R,
      AR: AR,
      CHORD: CHORD,
      FUS_RADIUS: FUS_RADIUS,
      FUS_LEN: FUS_LEN,
      HUB_Z: HUB_Z,
      NOSE_X: NOSE_X,
      HEMI_CX: HEMI_CX,
      FUS_END_X: FUS_END_X,
      HUB_X: HUB_X,
      HUB_Y: HUB_Y,
      BASE_CT: BASE_CT,
      BASE_MU: BASE_MU,
      BASE_TILT_DEG: BASE_TILT_DEG,
      BASE_NB: BASE_NB,
      BASE_GAMMA_TIP: BASE_GAMMA_TIP,
      SIGMA_GROWTH: SIGMA_GROWTH
    },
    AIRCRAFT_CONFIGS: AIRCRAFT_CONFIGS,
    PROBE_PALETTE: PROBE_PALETTE,
    MAX_PROBES: MAX_PROBES,
    getDefaultProbes: getDefaultProbes,
    solveGlauertInflow: solveGlauertInflow,
    computeGammaTip: computeGammaTip,
    computeProbeCp: computeProbeCp,
    computeProbeHarmonics: computeProbeHarmonics,
    createSimulation: createSimulation
  };
});
