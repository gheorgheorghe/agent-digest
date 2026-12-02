# Engineering Agent Digest

- **Updated:** 2026-12-02 01:12 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 1 recently finished
- **Workspace Output:** 7 projects touched (136 files updated · 16 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Agent Streams

### Recently Finished / Idle (24h)
- **Radar Startup Ideas And Projects** — `IDLE` *(updated just now, 2026-12-02 01:11)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.

## Allowlisted Project Activity (24h)

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 85 files updated · latest just now

**Next Steps:**
- [ ] Review and publish the new HTML run/flash and build-from-scratch guides in studies/.
- [ ] Run live-silicon R5F Gauss-Newton self-calibration against the generated HIL IMU datasets.
- [ ] Begin Stage 2 FMCW / Pulse-Doppler radar RTL pipeline and resource closure on XCZU1CG.

**Plots & Figures:**
- [R5F Selfcal GN Comparison](media/zub1cg-dsp-lab/r5f-selfcal-gn-comparison.webp) *(27 KB WebP)*
- [FPGA Vivado Utilization Timing](media/zub1cg-dsp-lab/fpga-vivado-utilization-timing.webp) *(20 KB WebP)*
- [ZUB1CG Board Annotated](media/zub1cg-dsp-lab/zub1cg-board-annotated.webp) *(40 KB WebP)*

**Recent Files:**
- `zub1cg-dsp-lab/studies/r5f_selfcal_gn_bench.json` *(just now)*
- `zub1cg-dsp-lab/sw/r5f_realtime/test_selfcal_gn.c` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/r5f_selfcal_gn.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/bug03_split_reg_tear.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/bug01_ddr.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/bug02_rgmii.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/quad_vacuum.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/pi_vs_pid.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/cvg_crash.png` *(just now)*
- `zub1cg-dsp-lab/studies/thumbs/fpga_build_guide.png` *(just now)*
- _…and 75 more files_

### GPU DSP & ML Radar Lab — *Radar & ML*
KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070.  
**Status:** 36 files updated · latest 2m ago

**Next Steps:**
- [ ] Finish evaluation plots and ROC curves for 02_radar_rdm_tbd_3dcnn.py (checkpoint 02_rdm_tbd.pt saved).
- [ ] Train and benchmark 03_gyro_thermal_hysteresis_tcn.py against classical polynomial thermal compensation.
- [ ] Export best Split-KalmanNet weights to fixed-point C/HLS for ZUBoard 1CG latency testing.

**Plots & Figures:**
- [Kalmannet](media/gpu-dsp-ml-lab/01-kalmannet.webp) *(33 KB WebP)*
- [RDM TBD](media/gpu-dsp-ml-lab/02-rdm-tbd.webp) *(40 KB WebP)*
- [Gyro TCN](media/gpu-dsp-ml-lab/03-gyro-tcn.webp) *(33 KB WebP)*

**Recent Files:**
- `gpu-dsp-ml-lab/out/gpu_dsp_ml_dashboard.html` *(2m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.json` *(2m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.png` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_resource_budget.json` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet.c` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_vectors.h` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.c` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet_weights.h` *(2m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.h` *(2m ago)*
- _…and 26 more files_

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** 2 files updated · latest 3m ago

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Generate a clean HTML/Markdown summary report from audit_results.json using the Observatory theme.

**Recent Files:**
- `gravity_papers/derivation_audit_explorer.html` *(3m ago)*
- `gravity_papers/AGENTS.md` *(20m ago)*

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** 7 files updated · latest 4m ago

**Next Steps:**
- [ ] Synthesize exported zu1cg_neural_tracker.c in Vitis HLS and verify DSP48E2 / BRAM estimates against real Vivado reports.
- [ ] Validate crossing multi-target track maintenance under low-SNR clutter masking.
- [ ] Compare INT8 vs. FP16 quantization error on the compiled C inference test vectors.

**Plots & Figures:**
- [Showdown Scenarios RMSE NEES](media/tracking-harness/showdown-scenarios-rmse-nees.webp) *(19 KB WebP)*
- [Showdown ZU1CG Resources](media/tracking-harness/showdown-zu1cg-resources.webp) *(12 KB WebP)*
- [Showdown Trajectories](media/tracking-harness/showdown-trajectories.webp) *(29 KB WebP)*

**Recent Files:**
- `tracking_harness/out/explainer.html` *(4m ago)*
- `tracking_harness/make_explainer.py` *(6m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference` *(14m ago)*
- `tracking_harness/out/neural_vs_classical_showdown.html` *(15m ago)*
- `tracking_harness/test_zu1cg_export.py` *(16m ago)*
- `tracking_harness/neural/showdown.py` *(16m ago)*
- `tracking_harness/AGENTS.md` *(20m ago)*

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** 1 file updated · latest 20m ago

**Next Steps:**
- [ ] Couple subarray beamforming AoA NLS estimator outputs directly into tracking_harness benchmarks.
- [ ] Add realistic multipath / clutter ridge profiles shared with gpu-dsp-ml-lab.

**Plots & Figures:**
- [RDM](media/vibes/rdm.webp) *(37 KB WebP)*
- [Birdseye](media/vibes/birdseye.webp) *(10 KB WebP)*
- [SNR Vs Range](media/vibes/snr-vs-range.webp) *(13 KB WebP)*

**Recent Files:**
- `vibes/AGENTS.md` *(20m ago)*

### Scientific Editorial Report Theme — *Tooling*
Standardized light/dark editorial palettes (Observatory, Quanta) and typography templates for engineering reports.  
**Status:** 1 file updated · latest 21m ago

**Next Steps:**
- [ ] Extract the Observatory CSS tokens into a reusable stylesheet shared across FPGA, radar, and digest HTML reports.
- [ ] Add matching Matplotlib rcParams preset so PNG plots inherit the same palette automatically.

**Recent Files:**
- `report-theme/observatory_light.py` *(21m ago)*

### Aerospace & Vortex-Particle Archive — *Aerospace & Sim*
Static editorial aerospace archive and interactive 3D WebGL vortex-particle wake simulator.  
**Status:** 4 files updated · latest 30m ago

**Next Steps:**
- [ ] Run verify_vpm_physics.js checks across rotor-airframe wake regimes and verify browser frame rates.
- [ ] Spot-check mobile layout and chapter navigation in index.html and vpm-3d-lab.html.
- [ ] Publish static archive to a dedicated GitHub Pages site when editorial review is complete.

**Plots & Figures:**
- [3D Wake Views](media/olivier-schreiber-archive/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/olivier-schreiber-archive/fig2-physics-deep-dive.webp) *(16 KB WebP)*

**Recent Files:**
- `olivier-schreiber-archive/verify_vpm_physics.js` *(30m ago)*
- `olivier-schreiber-archive/vpm-physics.js` *(30m ago)*
- `olivier-schreiber-archive/vpm-3d-lab.html` *(31m ago)*
- `olivier-schreiber-archive/vpm-3d-webgl.js` *(32m ago)*

### 3D Lagrangian Vortex-Particle Solver — *Aerospace & Sim*
Standalone Python recreation of the 1990 3D rotor-airframe vortex-particle wake solver and report.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Cross-validate Python reference wake trajectories against the browser WebGL solver in olivier-schreiber-archive.
- [ ] Archive final rendered HTML report and figures alongside the thesis notes.

**Plots & Figures:**
- [3D Wake Views](media/schreiber-1990-vpm/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/schreiber-1990-vpm/fig2-physics-deep-dive.webp) *(16 KB WebP)*

### Antigravity CLI Status Bar — *Tooling*
Custom 2-line terminal statusline reporting session cost, CPU/RAM/disk, context window, and quota.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Activate via `/statusline /gemini/agy_statusline.py` and verify live quota countdown & cost formatting.
- [ ] Add optional badge showing last agent-digest publish status.
