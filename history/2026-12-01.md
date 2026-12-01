# Engineering Agent Digest

- **Updated:** 2026-12-01 08:00 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 0 recently finished
- **Workspace Output:** 2 projects touched (33 files updated · 16 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Agent Streams

_No allowlisted agent conversations reported in this snapshot._

## Allowlisted Project Activity (24h)

### GPU DSP & ML Radar Lab — *Radar & ML*
KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070.  
**Status:** 23 files updated · latest 23h 36m ago

**Next Steps:**
- [ ] Finish evaluation plots and ROC curves for 02_radar_rdm_tbd_3dcnn.py (checkpoint 02_rdm_tbd.pt saved).
- [ ] Train and benchmark 03_gyro_thermal_hysteresis_tcn.py against classical polynomial thermal compensation.
- [ ] Export best Split-KalmanNet weights to fixed-point C/HLS for ZUBoard 1CG latency testing.

**Plots & Figures:**
- [Kalmannet](media/gpu-dsp-ml-lab/01-kalmannet.webp) *(32 KB WebP)*
- [RDM TBD](media/gpu-dsp-ml-lab/02-rdm-tbd.webp) *(36 KB WebP)*
- [Gyro TCN](media/gpu-dsp-ml-lab/03-gyro-tcn.webp) *(33 KB WebP)*

**Recent Files:**
- `gpu-dsp-ml-lab/test_gpu_lab.py` *(23h 36m ago)*
- `gpu-dsp-ml-lab/out/gpu_dsp_ml_dashboard.html` *(23h 37m ago)*
- `gpu-dsp-ml-lab/build_gpu_lab_report.py` *(23h 38m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.json` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.png` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_resource_budget.json` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet.c` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_vectors.h` *(23h 39m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.c` *(23h 39m ago)*
- _…and 13 more files_

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 10 files updated · latest 23h 39m ago

**Next Steps:**
- [ ] Review and publish the new HTML run/flash and build-from-scratch guides in studies/.
- [ ] Run live-silicon R5F Gauss-Newton self-calibration against the generated HIL IMU datasets.
- [ ] Begin Stage 2 FMCW / Pulse-Doppler radar RTL pipeline and resource closure on XCZU1CG.

**Plots & Figures:**
- [R5F Selfcal GN Comparison](media/zub1cg-dsp-lab/r5f-selfcal-gn-comparison.webp) *(27 KB WebP)*
- [FPGA Vivado Utilization Timing](media/zub1cg-dsp-lab/fpga-vivado-utilization-timing.webp) *(20 KB WebP)*
- [ZUB1CG Board Annotated](media/zub1cg-dsp-lab/zub1cg-board-annotated.webp) *(41 KB WebP)*

**Recent Files:**
- `zub1cg-dsp-lab/model/test_r5f_tcn_integration.py` *(23h 39m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/test_r5f_tcn_integration.c` *(23h 40m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/tcn_test_vectors.h` *(23h 40m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/main.c` *(23h 42m ago)*
- `zub1cg-dsp-lab/sw/build_vitis.py` *(23h 42m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/drg_tcn_comp.c` *(23h 43m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/drg_tcn_comp.h` *(23h 43m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/zu1cg_gyro_tcn.c` *(23h 45m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/zu1cg_gyro_tcn_weights.h` *(23h 45m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/zu1cg_gyro_tcn.h` *(23h 45m ago)*

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Synthesize exported zu1cg_neural_tracker.c in Vitis HLS and verify DSP48E2 / BRAM estimates against real Vivado reports.
- [ ] Validate crossing multi-target track maintenance under low-SNR clutter masking.
- [ ] Compare INT8 vs. FP16 quantization error on the compiled C inference test vectors.

**Plots & Figures:**
- [Showdown Scenarios RMSE NEES](media/tracking-harness/showdown-scenarios-rmse-nees.webp) *(19 KB WebP)*
- [Showdown ZU1CG Resources](media/tracking-harness/showdown-zu1cg-resources.webp) *(12 KB WebP)*
- [Showdown Trajectories](media/tracking-harness/showdown-trajectories.webp) *(29 KB WebP)*

### Aerospace & Vortex-Particle Archive — *Aerospace & Sim*
Static editorial aerospace archive and interactive 3D WebGL vortex-particle wake simulator.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Run verify_vpm_physics.js checks across rotor-airframe wake regimes and verify browser frame rates.
- [ ] Spot-check mobile layout and chapter navigation in index.html and vpm-3d-lab.html.
- [ ] Publish static archive to a dedicated GitHub Pages site when editorial review is complete.

**Plots & Figures:**
- [3D Wake Views](media/olivier-schreiber-archive/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/olivier-schreiber-archive/fig2-physics-deep-dive.webp) *(16 KB WebP)*

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Generate a clean HTML/Markdown summary report from audit_results.json using the Observatory theme.

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Couple subarray beamforming AoA NLS estimator outputs directly into tracking_harness benchmarks.
- [ ] Add realistic multipath / clutter ridge profiles shared with gpu-dsp-ml-lab.

**Plots & Figures:**
- [RDM](media/vibes/rdm.webp) *(37 KB WebP)*
- [Birdseye](media/vibes/birdseye.webp) *(10 KB WebP)*
- [SNR Vs Range](media/vibes/snr-vs-range.webp) *(13 KB WebP)*

### 3D Lagrangian Vortex-Particle Solver — *Aerospace & Sim*
Standalone Python recreation of the 1990 3D rotor-airframe vortex-particle wake solver and report.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Cross-validate Python reference wake trajectories against the browser WebGL solver in olivier-schreiber-archive.
- [ ] Archive final rendered HTML report and figures alongside the thesis notes.

**Plots & Figures:**
- [3D Wake Views](media/schreiber-1990-vpm/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/schreiber-1990-vpm/fig2-physics-deep-dive.webp) *(16 KB WebP)*

### Scientific Editorial Report Theme — *Tooling*
Standardized light/dark editorial palettes (Observatory, Quanta) and typography templates for engineering reports.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Extract the Observatory CSS tokens into a reusable stylesheet shared across FPGA, radar, and digest HTML reports.
- [ ] Add matching Matplotlib rcParams preset so PNG plots inherit the same palette automatically.

### Antigravity CLI Status Bar — *Tooling*
Custom 2-line terminal statusline reporting session cost, CPU/RAM/disk, context window, and quota.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Activate via `/statusline /gemini/agy_statusline.py` and verify live quota countdown & cost formatting.
- [ ] Add optional badge showing last agent-digest publish status.
