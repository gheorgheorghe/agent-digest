/**
 * Real-time 3D Lagrangian Smeared Vortex-Particle Rotor-Airframe Simulator
 * Faithful browser port of the Georgia Tech 1990 geometry (Schreiber & Komerath):
 *   AR = 5.31, tilt = 6 deg, mu = 0.10, fuselage r_f = 0.779c, hub z = 1.595c
 * Includes 1-click physics presets and live velocity-vector / nose-upwash overlay.
 */

(function () {
  const R = 1.0;
  const AR = 5.31;
  const CHORD = R / AR;
  const FUS_RADIUS = 0.779 * CHORD;
  const FUS_LEN = 15.77 * CHORD;
  const HUB_Z = 1.595 * CHORD;
  const NOSE_X = -1.0 * R;
  const HEMI_CX = NOSE_X + FUS_RADIUS;
  const FUS_END_X = NOSE_X + FUS_LEN;
  const GAMMA_TIP = 0.055;
  const SIGMA_GROWTH = 1.012;
  const DPSI_DEG = 9.0;
  const DPSI = (DPSI_DEG * Math.PI) / 180;
  const MAX_PARTICLES = 136;

  const PRESETS = {
    baseline: { mu: 0.10, sigmaRatio: 0.50, tiltDeg: 6, useImage: true, warmup: 77 },
    sharp:    { mu: 0.10, sigmaRatio: 0.15, tiltDeg: 6, useImage: true, warmup: 77 },
    hover:    { mu: 0.00, sigmaRatio: 0.40, tiltDeg: 0, useImage: true, warmup: 64 },
    fast:     { mu: 0.20, sigmaRatio: 0.40, tiltDeg: 8, useImage: true, warmup: 64 }
  };

  const state = {
    mu: 0.10,
    sigmaRatio: 0.50,
    tiltDeg: 6.0,
    useImage: true,
    showHalos: true,
    showVectors: false,
    view: "iso",
    playing: true,
    step: 0,
    psi: 0,
    particles: [],
    camAz: -42,
    camEl: 24,
    dragging: false,
    lastX: 0,
    lastY: 0,
    frameAcc: 0
  };

  function tiltRad() {
    return (state.tiltDeg * Math.PI) / 180;
  }

  function bladePoint(psi, rFrac) {
    const r = rFrac * R;
    const xd = r * Math.cos(psi);
    const yd = r * Math.sin(psi);
    const t = tiltRad();
    return [xd * Math.cos(t), yd, HUB_Z + xd * Math.sin(t)];
  }

  function bladeTangent(psi) {
    const t = tiltRad();
    const tx = -Math.sin(psi) * Math.cos(t);
    const ty = Math.cos(psi);
    const tz = -Math.sin(psi) * Math.sin(t);
    const n = Math.hypot(tx, ty, tz) || 1;
    return [tx / n, ty / n, tz / n];
  }

  function fuselagePotentialVel(x, y, z) {
    const dx = x - HEMI_CX;
    const r2 = dx * dx + y * y + z * z;
    const rMin2 = (0.35 * FUS_RADIUS) ** 2;
    const rEff = Math.sqrt(Math.max(r2, rMin2));
    const coeff = (FUS_RADIUS * FUS_RADIUS * state.mu) / (4 * rEff * rEff * rEff);
    return [coeff * dx, coeff * y, coeff * z];
  }

  function fusDistNormal(x, y, z) {
    if (x < HEMI_CX) {
      const dx = x - HEMI_CX;
      const r = Math.hypot(dx, y, z);
      if (r < 1e-8) return [-FUS_RADIUS, -1, 0, 0];
      return [r - FUS_RADIUS, dx / r, y / r, z / r];
    } else if (x <= FUS_END_X) {
      const rho = Math.hypot(y, z);
      if (rho < 1e-8) return [-FUS_RADIUS, 0, 0, 1];
      return [rho - FUS_RADIUS, 0, y / rho, z / rho];
    } else {
      const dx = x - FUS_END_X;
      const rho = Math.hypot(y, z);
      if (rho <= FUS_RADIUS) return [dx, 1, 0, 0];
      const dr = rho - FUS_RADIUS;
      const d = Math.hypot(dx, dr);
      return [d, dx / d, (dr / d) * (y / rho), (dr / d) * (z / rho)];
    }
  }

  function updateImages() {
    for (const p of state.particles) {
      if (!state.useImage) {
        p.nearFus = false;
        continue;
      }
      const [d, nx, ny, nz] = fusDistNormal(p.x, p.y, p.z);
      if (d > 0 && d < 2.8 * FUS_RADIUS && p.x > NOSE_X - 0.35 && p.x < FUS_END_X) {
        p.nearFus = true;
        const mDist = Math.min(2 * d, 1.3 * FUS_RADIUS);
        p.ix = p.x - mDist * nx;
        p.iy = p.y - mDist * ny;
        p.iz = p.z - mDist * nz;
        const an = p.ax * nx + p.ay * ny + p.az * nz;
        const w = Math.max(0, 1 - d / (2.8 * FUS_RADIUS));
        p.iax = w * (2 * an * nx - p.ax);
        p.iay = w * (2 * an * ny - p.ay);
        p.iaz = w * (2 * an * nz - p.az);
      } else {
        p.nearFus = false;
      }
    }
  }

  function biotSavart(px, py, pz, skipIdx) {
    let ux = 0, uy = 0, uz = 0;
    const inv4pi = 1 / (4 * Math.PI);
    const pts = state.particles;
    for (let j = 0; j < pts.length; j++) {
      if (j === skipIdx) continue;
      const p = pts[j];
      const rx = px - p.x, ry = py - p.y, rz = pz - p.z;
      const sig2 = p.sigma * p.sigma;
      const r2 = rx * rx + ry * ry + rz * rz + sig2;
      const c = -inv4pi / (r2 * Math.sqrt(r2));
      ux += c * (ry * p.az - rz * p.ay);
      uy += c * (rz * p.ax - rx * p.az);
      uz += c * (rx * p.ay - ry * p.ax);

      if (p.nearFus) {
        const irx = px - p.ix, iry = py - p.iy, irz = pz - p.iz;
        const ir2 = irx * irx + iry * iry + irz * irz + sig2 * 1.25;
        const ic = -inv4pi / (ir2 * Math.sqrt(ir2));
        ux += ic * (iry * p.iaz - irz * p.iay);
        uy += ic * (irz * p.iax - irx * p.iaz);
        uz += ic * (irx * p.iay - iry * p.iax);
      }
    }
    return [ux, uy, uz];
  }

  function boundVel(px, py, pz, psiRotor) {
    let ux = 0, uy = 0, uz = 0;
    const inv4pi = 1 / (4 * Math.PI);
    const sigB2 = (0.28 * CHORD) ** 2;
    const nSeg = 5;
    for (let b = 0; b < 2; b++) {
      const psi = psiRotor + b * Math.PI;
      const gammaB = GAMMA_TIP * (1 + 0.18 * Math.sin(psi));
      for (let k = 0; k < nSeg; k++) {
        const r0 = 0.2 + 0.8 * (k / nSeg);
        const r1 = 0.2 + 0.8 * ((k + 1) / nSeg);
        const p0 = bladePoint(psi, r0);
        const p1 = bladePoint(psi, r1);
        const mx = 0.5 * (p0[0] + p1[0]);
        const my = 0.5 * (p0[1] + p1[1]);
        const mz = 0.5 * (p0[2] + p1[2]);
        const lf = Math.sin((Math.PI * (0.5 * (r0 + r1) - 0.15)) / 0.9);
        const ax = gammaB * lf * (p1[0] - p0[0]);
        const ay = gammaB * lf * (p1[1] - p0[1]);
        const az = gammaB * lf * (p1[2] - p0[2]);
        const rx = px - mx, ry = py - my, rz = pz - mz;
        const r2 = rx * rx + ry * ry + rz * rz + sigB2;
        const c = -inv4pi / (r2 * Math.sqrt(r2));
        ux += c * (ry * az - rz * ay);
        uy += c * (rz * ax - rx * az);
        uz += c * (rx * ay - ry * ax);
      }
    }
    return [ux, uy, uz];
  }

  function totalVel(x, y, z, psiRotor, skipIdx) {
    const vf = fuselagePotentialVel(x, y, z);
    const vw = biotSavart(x, y, z, skipIdx);
    const vb = boundVel(x, y, z, psiRotor);
    const r2 = x * x + y * y;
    const inflow = r2 < 1.25 ? -0.045 : -0.015;
    return [
      state.mu + vf[0] + vw[0] + vb[0],
      vf[1] + vw[1] + vb[1],
      inflow + vf[2] + vw[2] + vb[2]
    ];
  }

  function clampFuselage(p) {
    const [d, nx, ny, nz] = fusDistNormal(p.x, p.y, p.z);
    const minClear = 0.18 * CHORD;
    if (d < minClear) {
      const push = minClear - d;
      p.x += push * nx;
      p.y += push * ny;
      p.z += push * nz;
    }
  }

  function advanceStep() {
    const dt = DPSI;
    const psiNow = state.psi;
    updateImages();

    const pts = state.particles;
    const saved = pts.map((p) => [p.x, p.y, p.z]);
    const v1 = pts.map((p, i) => totalVel(p.x, p.y, p.z, psiNow, i));

    for (let i = 0; i < pts.length; i++) {
      pts[i].x = saved[i][0] + 0.5 * dt * v1[i][0];
      pts[i].y = saved[i][1] + 0.5 * dt * v1[i][1];
      pts[i].z = saved[i][2] + 0.5 * dt * v1[i][2];
      clampFuselage(pts[i]);
    }

    updateImages();
    const psiMid = psiNow + 0.5 * DPSI;
    const v2 = pts.map((p, i) => totalVel(p.x, p.y, p.z, psiMid, i));

    for (let i = 0; i < pts.length; i++) {
      pts[i].x = saved[i][0] + dt * v2[i][0];
      pts[i].y = saved[i][1] + dt * v2[i][1];
      pts[i].z = saved[i][2] + dt * v2[i][2];
      clampFuselage(pts[i]);
      pts[i].sigma *= SIGMA_GROWTH;
      pts[i].age += 1;
    }

    const psiNext = psiNow + DPSI;
    for (let b = 0; b < 2; b++) {
      const psiB = psiNext + b * Math.PI;
      const tp0 = bladePoint(psiNow + b * Math.PI, 0.985);
      const tp1 = bladePoint(psiB, 0.985);
      const dlx = tp1[0] - tp0[0] - state.mu * dt;
      const dly = tp1[1] - tp0[1];
      const dlz = tp1[2] - tp0[2];
      const gamma = GAMMA_TIP * (1 + 0.16 * Math.sin(psiB));
      pts.push({
        x: 0.5 * (tp0[0] + tp1[0]),
        y: 0.5 * (tp0[1] + tp1[1]),
        z: 0.5 * (tp0[2] + tp1[2]),
        ax: -gamma * dlx,
        ay: -gamma * dly,
        az: -gamma * dlz,
        sigma: state.sigmaRatio * CHORD,
        blade: b,
        age: 0,
        nearFus: false,
        ix: 0, iy: 0, iz: 0,
        iax: 0, iay: 0, iaz: 0
      });
    }

    if (pts.length > MAX_PARTICLES) {
      state.particles = pts.slice(pts.length - MAX_PARTICLES);
    }
    state.psi = psiNext;
    state.step += 1;
  }

  function resetSim(warmupSteps) {
    state.particles = [];
    state.psi = 0;
    state.step = 0;
    for (let i = 0; i < warmupSteps; i++) advanceStep();
  }

  // ---- Projection & Canvas Drawing ----
  function projectIso(x, y, z, cx, cy, scale) {
    const az = (state.camAz * Math.PI) / 180;
    const el = (state.camEl * Math.PI) / 180;
    const xr = x * Math.cos(az) - y * Math.sin(az);
    const yr = x * Math.sin(az) + y * Math.cos(az);
    const sx = cx + scale * xr;
    const sy = cy - scale * (z * Math.cos(el) - yr * Math.sin(el));
    const depth = yr * Math.cos(el) + z * Math.sin(el);
    return [sx, sy, depth];
  }

  function drawArrow(ctx, x0, y0, x1, y1, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 5 * Math.cos(ang - 0.45), y1 - 5 * Math.sin(ang - 0.45));
    ctx.lineTo(x1 - 5 * Math.cos(ang + 0.45), y1 - 5 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }

  function drawMainCanvas(canvas) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = "#0b1324";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 0; gy < H; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    if (state.view === "iso") {
      drawIso(ctx, W, H);
    } else if (state.view === "top") {
      drawPlanform(ctx, W, H);
    } else {
      drawSide(ctx, W, H);
    }
  }

  function drawIso(ctx, W, H) {
    const cx = W * 0.43;
    const cy = H * 0.56;
    const scale = Math.min(W, H) * 0.36;

    ctx.strokeStyle = "rgba(96, 165, 250, 0.14)";
    ctx.lineWidth = 1;
    for (let gx = -1.2; gx <= 1.81; gx += 0.6) {
      const p0 = projectIso(gx, -1.2, -0.34, cx, cy, scale);
      const p1 = projectIso(gx, 1.2, -0.34, cx, cy, scale);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    for (let gy = -1.2; gy <= 1.21; gy += 0.6) {
      const p0 = projectIso(-1.2, gy, -0.34, cx, cy, scale);
      const p1 = projectIso(1.8, gy, -0.34, cx, cy, scale);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }

    const rings = [];
    for (let i = 0; i <= 6; i++) {
      const th = (Math.PI / 2) * (i / 6);
      rings.push([HEMI_CX - FUS_RADIUS * Math.cos(th), FUS_RADIUS * Math.sin(th)]);
    }
    for (let i = 1; i <= 11; i++) {
      rings.push([HEMI_CX + ((FUS_END_X - HEMI_CX) * i) / 11, FUS_RADIUS]);
    }
    const nTh = 14;
    const quads = [];
    for (let i = 0; i < rings.length - 1; i++) {
      const [x0, r0] = rings[i];
      const [x1, r1] = rings[i + 1];
      for (let j = 0; j < nTh; j++) {
        const t0 = (2 * Math.PI * j) / nTh;
        const t1 = (2 * Math.PI * (j + 1)) / nTh;
        const proj = [
          projectIso(x0, r0 * Math.cos(t0), r0 * Math.sin(t0), cx, cy, scale),
          projectIso(x1, r1 * Math.cos(t0), r1 * Math.sin(t0), cx, cy, scale),
          projectIso(x1, r1 * Math.cos(t1), r1 * Math.sin(t1), cx, cy, scale),
          projectIso(x0, r0 * Math.cos(t1), r0 * Math.sin(t1), cx, cy, scale)
        ];
        const depth = (proj[0][2] + proj[1][2] + proj[2][2] + proj[3][2]) / 4;
        const tm = 0.5 * (t0 + t1);
        const shade = 0.58 + 0.32 * (0.65 * Math.sin(tm) + 0.35 * Math.cos(tm));
        quads.push({ depth, proj, shade });
      }
    }
    quads.sort((a, b) => a.depth - b.depth);
    for (const q of quads) {
      ctx.beginPath();
      ctx.moveTo(q.proj[0][0], q.proj[0][1]);
      for (let k = 1; k < 4; k++) ctx.lineTo(q.proj[k][0], q.proj[k][1]);
      ctx.closePath();
      const v = Math.round(165 * q.shade);
      ctx.fillStyle = `rgb(${v - 18}, ${v}, ${v + 24})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    const m0 = projectIso(0, 0, 0, cx, cy, scale);
    const m1 = projectIso(0, 0, HUB_Z, cx, cy, scale);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.38)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const p = bladePoint((2 * Math.PI * i) / 64, 1.0);
      const pr = projectIso(p[0], p[1], p[2], cx, cy, scale);
      if (i === 0) ctx.moveTo(pr[0], pr[1]);
      else ctx.lineTo(pr[0], pr[1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const colors = [[56, 189, 248], [251, 113, 66]];
    for (let b = 0; b < 2; b++) {
      const col = colors[b];
      const bPts = state.particles.filter((p) => p.blade === b).sort((a, c) => a.age - c.age);
      for (let k = 0; k < bPts.length - 1; k++) {
        const p0 = projectIso(bPts[k].x, bPts[k].y, bPts[k].z, cx, cy, scale);
        const p1 = projectIso(bPts[k + 1].x, bPts[k + 1].y, bPts[k + 1].z, cx, cy, scale);
        const fade = Math.max(0.15, 1 - bPts[k].age / 75);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.8 * fade})`;
        ctx.lineWidth = 2.0 * fade + 0.5;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      for (const pt of bPts) {
        const pr = projectIso(pt.x, pt.y, pt.z, cx, cy, scale);
        const fade = Math.max(0.14, 1 - pt.age / 75);
        if (state.showHalos) {
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.16 * fade})`;
          ctx.beginPath();
          ctx.arc(pr[0], pr[1], Math.max(2.5, pt.sigma * scale * 0.44), 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.95 * fade})`;
        ctx.beginPath();
        ctx.arc(pr[0], pr[1], 2.5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    for (let b = 0; b < 2; b++) {
      const psiB = state.psi + b * Math.PI;
      const root = bladePoint(psiB, 0.12);
      const tip = bladePoint(psiB, 1.0);
      const tang = bladeTangent(psiB);
      const hc = [tang[0] * 0.5 * CHORD, tang[1] * 0.5 * CHORD, tang[2] * 0.5 * CHORD];
      const corners = [
        [root[0] + hc[0], root[1] + hc[1], root[2] + hc[2]],
        [tip[0] + hc[0], tip[1] + hc[1], tip[2] + hc[2]],
        [tip[0] - hc[0], tip[1] - hc[1], tip[2] - hc[2]],
        [root[0] - hc[0], root[1] - hc[1], root[2] - hc[2]]
      ].map((c) => projectIso(c[0], c[1], c[2], cx, cy, scale));

      ctx.beginPath();
      ctx.moveTo(corners[0][0], corners[0][1]);
      for (let k = 1; k < 4; k++) ctx.lineTo(corners[k][0], corners[k][1]);
      ctx.closePath();
      ctx.fillStyle = b === 0 ? "#38bdf8" : "#fb7142";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    const hub = projectIso(0, 0, HUB_Z, cx, cy, scale);
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath(); ctx.arc(hub[0], hub[1], 4.5, 0, 2 * Math.PI); ctx.fill();

    if (state.mu > 0.005) {
      const a0 = projectIso(-1.65, 0.9, 0.05, cx, cy, scale);
      const a1 = projectIso(-1.18, 0.9, 0.05, cx, cy, scale);
      drawArrow(ctx, a0[0], a0[1], a1[0], a1[1], "#2dd4bf");
      ctx.fillStyle = "#2dd4bf";
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      ctx.fillText(`V_inf (mu=${state.mu.toFixed(2)})`, a0[0] - 8, a0[1] - 10);
    } else {
      ctx.fillStyle = "#2dd4bf";
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      ctx.fillText("HOVER MODE (mu = 0.00)", 18, 26);
    }

    if (state.showVectors) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px 'Inter', sans-serif";
      ctx.fillText("Switch to Side View or Top View to inspect the 2D velocity-vector field.", 18, H - 14);
    }
  }

  function drawPlanform(ctx, W, H) {
    const xMin = -1.35, xMax = 2.35, yMin = -1.25, yMax = 1.25;
    const sc = Math.min((W - 90) / (xMax - xMin), (H - 70) / (yMax - yMin));
    const ox = (W - sc * (xMax - xMin)) / 2;
    const oy = (H - sc * (yMax - yMin)) / 2;
    const toPx = (x, y) => [ox + (x - xMin) * sc, oy + (yMax - y) * sc];

    // Optional Velocity Vector Field on tip-path plane (z = HUB_Z - 0.1476*c, cf. Figs. 9-10)
    if (state.showVectors) {
      const zPlane = HUB_Z - 0.1476 * CHORD;
      for (let gx = -1.2; gx <= 2.1; gx += 0.24) {
        for (let gy = -1.1; gy <= 1.1; gy += 0.24) {
          const [vx, vy, vz] = totalVel(gx, gy, zPlane, state.psi, -1);
          const [px, py] = toPx(gx, gy);
          const mag = Math.hypot(vx, vy);
          const len = Math.min(20, mag * 95);
          const dx = (vx / (mag + 1e-6)) * len;
          const dy = -(vy / (mag + 1e-6)) * len;
          // Color-code by vertical outflow: teal = upwash (vz > 0), amber = downwash (vz < 0)
          const col = vz > 0 ? "rgba(45, 212, 191, 0.72)" : "rgba(251, 191, 36, 0.62)";
          drawArrow(ctx, px, py, px + dx, py + dy, col);
        }
      }
    }

    const [hx, hy] = toPx(HEMI_CX, 0);
    const [ex] = toPx(FUS_END_X, 0);
    const rf = FUS_RADIUS * sc;
    ctx.beginPath();
    ctx.arc(hx, hy, rf, Math.PI / 2, (3 * Math.PI) / 2);
    ctx.lineTo(ex, hy - rf);
    ctx.lineTo(ex, hy + rf);
    ctx.closePath();
    ctx.fillStyle = "#334155";
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const [rcx, rcy] = toPx(0, 0);
    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(rcx, rcy, R * sc, 0, 2 * Math.PI); ctx.stroke();
    ctx.setLineDash([]);

    const cols = [[56, 189, 248], [251, 113, 66]];
    for (let b = 0; b < 2; b++) {
      const col = cols[b];
      const bPts = state.particles.filter((p) => p.blade === b).sort((a, c) => a.age - c.age);
      for (let k = 0; k < bPts.length - 1; k++) {
        const p0 = toPx(bPts[k].x, bPts[k].y);
        const p1 = toPx(bPts[k + 1].x, bPts[k + 1].y);
        const fade = Math.max(0.18, 1 - bPts[k].age / 75);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.85 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      for (const pt of bPts) {
        const [px, py] = toPx(pt.x, pt.y);
        const fade = Math.max(0.18, 1 - pt.age / 75);
        if (state.showHalos) {
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.13 * fade})`;
          ctx.beginPath(); ctx.arc(px, py, pt.sigma * sc * 0.45, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.92 * fade})`;
        ctx.beginPath(); ctx.arc(px, py, 2.4, 0, 2 * Math.PI); ctx.fill();
      }
    }

    for (let b = 0; b < 2; b++) {
      const bp = bladePoint(state.psi + b * Math.PI, 1.0);
      const p0 = toPx(0, 0);
      const p1 = toPx(bp[0], bp[1]);
      ctx.strokeStyle = b === 0 ? "#38bdf8" : "#fb7142";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 12px 'Inter', sans-serif";
    ctx.fillText("Advancing side (+y)", W - 150, 28);
    ctx.fillStyle = "#fb7142";
    ctx.fillText("Retreating side (-y)", W - 150, H - 18);
    if (state.showVectors) {
      ctx.fillStyle = "#2dd4bf";
      ctx.fillText("Vectors: Teal = Upwash • Amber = Downwash (z = -0.15c below disk)", 18, 28);
    }
  }

  function drawSide(ctx, W, H) {
    const xMin = -1.35, xMax = 2.35, zMin = -0.68, zMax = 0.68;
    const sc = Math.min((W - 90) / (xMax - xMin), (H - 70) / (zMax - zMin));
    const ox = (W - sc * (xMax - xMin)) / 2;
    const oy = (H - sc * (zMax - zMin)) / 2;
    const toPx = (x, z) => [ox + (x - xMin) * sc, oy + (zMax - z) * sc];

    // Optional Velocity Vector Field on Centerline Symmetry Plane (y = 0, cf. Fig. 11!)
    if (state.showVectors) {
      for (let gx = -1.25; gx <= 2.15; gx += 0.21) {
        for (let gz = -0.56; gz <= 0.56; gz += 0.16) {
          const [d] = fusDistNormal(gx, 0, gz);
          if (d < 0.03) continue; // skip inside solid fuselage
          const [vx, , vz] = totalVel(gx, 0, gz, state.psi, -1);
          const [px, pz] = toPx(gx, gz);
          const mag = Math.hypot(vx, vz);
          const len = Math.min(22, mag * 105);
          const dx = (vx / (mag + 1e-6)) * len;
          const dz = -(vz / (mag + 1e-6)) * len;
          const col = vz > 0.004 ? "rgba(45, 212, 191, 0.82)" : "rgba(251, 191, 36, 0.68)";
          drawArrow(ctx, px, pz, px + dx, pz + dz, col);
        }
      }
    }

    const [hx, hz] = toPx(HEMI_CX, 0);
    const [ex] = toPx(FUS_END_X, 0);
    const rf = FUS_RADIUS * sc;
    ctx.beginPath();
    ctx.arc(hx, hz, rf, Math.PI / 2, (3 * Math.PI) / 2);
    ctx.lineTo(ex, hz - rf);
    ctx.lineTo(ex, hz + rf);
    ctx.closePath();
    ctx.fillStyle = "#334155";
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const m0 = toPx(0, FUS_RADIUS);
    const m1 = toPx(0, HUB_Z);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();

    const pf = bladePoint(Math.PI, 1.0);
    const pa = bladePoint(0, 1.0);
    const p0 = toPx(pf[0], pf[2]);
    const p1 = toPx(pa[0], pa[2]);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();

    const cols = [[56, 189, 248], [251, 113, 66]];
    for (let b = 0; b < 2; b++) {
      const col = cols[b];
      const bPts = state.particles.filter((p) => p.blade === b).sort((a, c) => a.age - c.age);
      for (let k = 0; k < bPts.length - 1; k++) {
        const q0 = toPx(bPts[k].x, bPts[k].z);
        const q1 = toPx(bPts[k + 1].x, bPts[k + 1].z);
        const fade = Math.max(0.18, 1 - bPts[k].age / 75);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.8 * fade})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke();
      }
      for (const pt of bPts) {
        const [px, pz] = toPx(pt.x, pt.z);
        const fade = Math.max(0.16, 1 - pt.age / 75);
        if (state.showHalos) {
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.15 * fade})`;
          ctx.beginPath(); ctx.arc(px, pz, pt.sigma * sc * 0.48, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.95 * fade})`;
        ctx.beginPath(); ctx.arc(px, pz, 2.5, 0, 2 * Math.PI); ctx.fill();
      }
    }

    ctx.fillStyle = "#2dd4bf";
    ctx.font = "600 12px 'Inter', sans-serif";
    ctx.fillText(
      state.showVectors
        ? "Centerline Velocity Field (Fig. 11): Teal = Nose Upwash • Amber = Downwash"
        : `Shaft tilt: ${state.tiltDeg}° forward • Wake wraps over fuselage`,
      18,
      28
    );
  }

  // ---- Live Top-Centerline Fuselage Cp Mini-Oscilloscope ----
  function drawCpMini(canvas) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0b1324";
    ctx.fillRect(0, 0, W, H);

    const padL = 28, padR = 10, padT = 14, padB = 20;
    const pw = W - padL - padR, ph = H - padT - padB;
    const cpMin = -3.6, cpMax = 3.0;
    const toY = (cp) => padT + ((cpMax - Math.max(cpMin, Math.min(cpMax, cp))) / (cpMax - cpMin)) * ph;

    const y0 = toY(0);
    ctx.strokeStyle = "rgba(148,163,184,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(W - padR, y0); ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillText("+3", 4, padT + 6);
    ctx.fillText(" 0", 4, y0 + 3);
    ctx.fillText("-3", 4, H - padB);
    ctx.fillText("Nose", padL, H - 5);
    ctx.fillText("Aft (1.8R)", W - 62, H - 5);

    const psiMod = ((state.psi * 180) / Math.PI) % 180;
    const distFromBladePass = Math.min(psiMod, 180 - psiMod);
    const bladePulseAmp = 2.4 * Math.exp(-((distFromBladePass / 16) ** 2));

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const nPts = 64;
    for (let i = 0; i <= nPts; i++) {
      const xr = (1.8 * i) / nPts;
      const xWorld = NOSE_X + xr;
      const zSurf = FUS_RADIUS + 0.02;

      let cp = 0.75 * Math.exp(-xr / 0.14) - 0.12;
      cp += bladePulseAmp * Math.exp(-(((xr - 0.55) / 0.34) ** 2));

      let vortexDip = 0;
      for (const p of state.particles) {
        if (Math.abs(p.y) > 0.35) continue;
        const dx = xWorld - p.x;
        const dz = zSurf - p.z;
        const d2 = dx * dx + p.y * p.y + dz * dz;
        const sig = Math.max(0.02, p.sigma * 0.7);
        vortexDip += -0.022 / (d2 + sig * sig);
      }
      cp += Math.max(-3.3, vortexDip);

      const px = padL + (i / nPts) * pw;
      const py = toY(cp);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  function updateHud() {
    const psiDeg = Math.round(((state.psi * 180) / Math.PI) % 360);
    document.getElementById("hud-psi").textContent = `${psiDeg}°`;
    document.getElementById("hud-count").textContent = `${state.particles.length}`;
    document.getElementById("hud-step").textContent = `${state.step}`;

    const ev = document.getElementById("hud-event");
    const mod180 = psiDeg % 180;
    if (mod180 <= 12 || mod180 >= 168) {
      ev.textContent = "⚡ Blade-passage pressure pulse over fuselage!";
      ev.style.color = "#fbbf24";
    } else if (Math.abs(psiDeg - 333) <= 5) {
      ev.textContent = "★ Matching Figs. 4 & 7 (ψ = 333°)";
      ev.style.color = "#34d399";
    } else if (state.mu < 0.005) {
      ev.textContent = "Hover helical wake (1990 AHS hover study)";
      ev.style.color = "#2dd4bf";
    } else {
      ev.textContent = state.useImage
        ? "Image-vortex slowdown active near fuselage"
        : "Image-vortex wall effect disabled";
      ev.style.color = "#38bdf8";
    }
  }

  function initSimulator() {
    const mainCanvas = document.getElementById("vpm-canvas");
    const cpCanvas = document.getElementById("cp-canvas");
    if (!mainCanvas || !cpCanvas) return;

    const slMu = document.getElementById("sl-mu");
    const slSig = document.getElementById("sl-sigma");
    const slTilt = document.getElementById("sl-tilt");
    const chkImage = document.getElementById("chk-image");
    const chkHalos = document.getElementById("chk-halos");
    const chkVectors = document.getElementById("chk-vectors");
    const toggleBtn = document.getElementById("sim-toggle");

    function syncControlsUI() {
      slMu.value = state.mu;
      document.getElementById("val-mu").textContent = state.mu.toFixed(2);
      slSig.value = state.sigmaRatio;
      document.getElementById("val-sigma").textContent = `${state.sigmaRatio.toFixed(2)}c`;
      slTilt.value = state.tiltDeg;
      document.getElementById("val-tilt").textContent = `${state.tiltDeg}°`;
      chkImage.checked = state.useImage;
    }

    function renderAll() {
      drawMainCanvas(mainCanvas);
      drawCpMini(cpCanvas);
      updateHud();
    }

    resetSim(77);
    syncControlsUI();

    // 1-Click Physics Presets
    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = PRESETS[btn.dataset.preset];
        if (!p) return;
        document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.mu = p.mu;
        state.sigmaRatio = p.sigmaRatio;
        state.tiltDeg = p.tiltDeg;
        state.useImage = p.useImage;
        syncControlsUI();
        resetSim(p.warmup);
        renderAll();
      });
    });

    // View buttons
    document.querySelectorAll(".view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.view = btn.dataset.view;
        drawMainCanvas(mainCanvas);
      });
    });

    // Playback controls
    toggleBtn.addEventListener("click", () => {
      state.playing = !state.playing;
      toggleBtn.textContent = state.playing ? "Pause" : "Play";
    });

    document.getElementById("sim-step").addEventListener("click", () => {
      state.playing = false;
      toggleBtn.textContent = "Play";
      advanceStep();
      renderAll();
    });

    document.getElementById("sim-333").addEventListener("click", () => {
      state.playing = false;
      toggleBtn.textContent = "Play";
      resetSim(77);
      renderAll();
    });

    document.getElementById("sim-reset").addEventListener("click", () => {
      resetSim(8);
      state.playing = true;
      toggleBtn.textContent = "Pause";
      renderAll();
    });

    // Sliders
    function clearPresetHighlight() {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
    }

    slMu.addEventListener("input", () => {
      clearPresetHighlight();
      state.mu = parseFloat(slMu.value);
      document.getElementById("val-mu").textContent = state.mu.toFixed(2);
    });

    slSig.addEventListener("input", () => {
      clearPresetHighlight();
      state.sigmaRatio = parseFloat(slSig.value);
      document.getElementById("val-sigma").textContent = `${state.sigmaRatio.toFixed(2)}c`;
      for (const p of state.particles) {
        p.sigma = state.sigmaRatio * CHORD * Math.pow(SIGMA_GROWTH, p.age);
      }
      renderAll();
    });

    slTilt.addEventListener("input", () => {
      clearPresetHighlight();
      state.tiltDeg = parseFloat(slTilt.value);
      document.getElementById("val-tilt").textContent = `${state.tiltDeg}°`;
    });

    chkImage.addEventListener("change", (e) => {
      state.useImage = e.target.checked;
      updateHud();
    });

    chkHalos.addEventListener("change", (e) => {
      state.showHalos = e.target.checked;
      drawMainCanvas(mainCanvas);
    });

    chkVectors.addEventListener("change", (e) => {
      state.showVectors = e.target.checked;
      // If user enables vectors while in 3D view, automatically jump to Side View so they see Fig. 11 immediately!
      if (state.showVectors && state.view === "iso") {
        state.view = "side";
        document.querySelectorAll(".view-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.view === "side");
        });
      }
      drawMainCanvas(mainCanvas);
    });

    // Drag to orbit 3D view
    mainCanvas.addEventListener("pointerdown", (e) => {
      if (state.view !== "iso") return;
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      mainCanvas.setPointerCapture(e.pointerId);
    });
    mainCanvas.addEventListener("pointermove", (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.camAz += dx * 0.45;
      state.camEl = Math.max(-10, Math.min(78, state.camEl + dy * 0.35));
      drawMainCanvas(mainCanvas);
    });
    mainCanvas.addEventListener("pointerup", () => { state.dragging = false; });

    function loop() {
      if (state.playing) {
        state.frameAcc += 1;
        if (state.frameAcc >= 4) {
          state.frameAcc = 0;
          advanceStep();
          renderAll();
        }
      }
      requestAnimationFrame(loop);
    }

    renderAll();
    requestAnimationFrame(loop);
  }

  window.addEventListener("DOMContentLoaded", initSimulator);
})();
