# Engineering Agent Digest

- **Updated:** 2026-12-02 01:29 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 1 recently finished
- **Workspace Output:** 7 projects touched (144 files updated · 12 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Agent Streams

### Recently Finished / Idle (24h)
- **Radar Startup Ideas And Projects** — `IDLE` *(updated 17m ago, 2026-12-02 01:11)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.

## Allowlisted Project Activity (24h)

### [Aerospace & Vortex-Particle Archive](https://github.com/gheorgheorghe/olivier-schreiber-archive) — *Aerospace & Sim*
Static editorial aerospace archive and interactive 3D WebGL vortex-particle wake simulator (open the full studies below for crisp interactive figures and live 3D wake physics).  
**Status:** 4 files updated · latest just now

**Studies & Reports:**
- [Aerospace Engineering & Thesis Archive](reports/olivier-schreiber-archive/index.html)
- [Interactive 3D WebGL Vortex-Particle Lab](reports/olivier-schreiber-archive/vpm-3d-lab.html)

**Next Steps:**
- [ ] Run verify_vpm_physics.js checks across rotor-airframe wake regimes and verify browser frame rates.
- [ ] Spot-check mobile layout and chapter navigation in index.html and vpm-3d-lab.html.
- [ ] Enable GitHub Pages on the dedicated olivier-schreiber-archive repository when editorial review is complete.

**Recent Files:**
- `olivier-schreiber-archive/vpm-physics.js` *(just now)*
- `olivier-schreiber-archive/vpm-3d-lab.html` *(just now)*
- `olivier-schreiber-archive/vpm-3d-webgl.js` *(6m ago)*
- `olivier-schreiber-archive/verify_vpm_physics.js` *(47m ago)*

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 91 files updated · latest just now

**Studies & Reports:**
- [Interactive Study Index (28)](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/)
- [Stage 1 Master Summary](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/gyro_land_summary.html)
- [R5F SelfCal & GN](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/r5f_autonomous_selfcal_gn.html)
- [Run & Flash Guide](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/fpga_run_and_flash_guide.html)
- [Build From Scratch](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/fpga_build_from_scratch_guide.html)

**Next Steps:**
- [ ] Push updated Observatory Light study pages and R5F benchmark results to GitHub Pages.
- [ ] Run live-silicon R5F Gauss-Newton self-calibration against the generated HIL IMU datasets.
- [ ] Begin Stage 2 FMCW / Pulse-Doppler radar RTL pipeline and resource closure on XCZU1CG.

**Plots & Figures:**
- [R5F Selfcal GN Comparison](media/zub1cg-dsp-lab/r5f-selfcal-gn-comparison.webp) *(87 KB WebP)*
- [FPGA Vivado Utilization Timing](media/zub1cg-dsp-lab/fpga-vivado-utilization-timing.webp) *(57 KB WebP)*
- [ZUB1CG Board Annotated](media/zub1cg-dsp-lab/zub1cg-board-annotated.webp) *(125 KB WebP)*

**Recent Files:**
- `zub1cg-dsp-lab/rtl/radar_rf/sv_bram_corner_turn.sv` *(just now)*
- `zub1cg-dsp-lab/rtl/radar_rf/sv_fft_radix2.sv` *(just now)*
- `zub1cg-dsp-lab/model/test_r5f_tcn_integration.py` *(2m ago)*
- `zub1cg-dsp-lab/sw/r5f_realtime/src/main.c` *(4m ago)*
- `zub1cg-dsp-lab/studies/fpga_3d_architecture.html` *(5m ago)*
- `zub1cg-dsp-lab/studies/silicon_drg_improvement_paths.html` *(6m ago)*
- `zub1cg-dsp-lab/studies/selfcal_tob_temp_dynamics.html` *(6m ago)*
- `zub1cg-dsp-lab/studies/ringdown_qfit_and_bias_realism.html` *(6m ago)*
- `zub1cg-dsp-lab/studies/pl_ps_devicetree_crash_course.html` *(6m ago)*
- `zub1cg-dsp-lab/studies/pi_vs_pid_cvg_explainer.html` *(6m ago)*
- _…and 81 more files_

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** 9 files updated · latest just now

**Studies & Reports:**
- [Neural vs. Classical Showdown (Plotly)](reports/tracking-harness/neural_vs_classical_showdown.html)
- [Closed-Loop TBD Report](reports/tracking-harness/closed_loop_tbd_report.html)
- [Neural Benchmark Report](reports/tracking-harness/neural_benchmark_report.html)
- [Interactive Radar Explainer](reports/tracking-harness/explainer.html)

**Next Steps:**
- [ ] Synthesize exported zu1cg_neural_tracker.c in Vitis HLS and verify DSP48E2 / BRAM estimates against real Vivado reports.
- [ ] Validate crossing multi-target track maintenance under low-SNR clutter masking.
- [ ] Compare INT8 vs. FP16 quantization error on the compiled C inference test vectors.

**Plots & Figures:**
- [Showdown Scenarios RMSE NEES](media/tracking-harness/showdown-scenarios-rmse-nees.webp) *(53 KB WebP)*
- [Showdown ZU1CG Resources](media/tracking-harness/showdown-zu1cg-resources.webp) *(31 KB WebP)*
- [Showdown Trajectories](media/tracking-harness/showdown-trajectories.webp) *(84 KB WebP)*

**Recent Files:**
- `tracking_harness/rdm_sensor.py` *(just now)*
- `tracking_harness/radar_model.py` *(just now)*
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference` *(3m ago)*
- `tracking_harness/out/explainer.html` *(21m ago)*
- `tracking_harness/make_explainer.py` *(23m ago)*
- `tracking_harness/out/neural_vs_classical_showdown.html` *(32m ago)*
- `tracking_harness/test_zu1cg_export.py` *(32m ago)*
- `tracking_harness/neural/showdown.py` *(33m ago)*
- `tracking_harness/AGENTS.md` *(37m ago)*

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** 2 files updated · latest 7m ago

**Studies & Reports:**
- [Derivation Audit Explorer (Plotly)](reports/gravity-papers/derivation_audit_explorer.html)

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Keep derivation_audit_explorer.html synced as new symbolic checks are added.

**Recent Files:**
- `gravity_papers/derivation_audit_explorer.html` *(7m ago)*
- `gravity_papers/AGENTS.md` *(37m ago)*

### GPU DSP & ML Radar Lab — *Radar & ML*
3D Split-KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070 with ZU1CG INT8 C99/HLS exports.  
**Status:** 36 files updated · latest 19m ago

**Studies & Reports:**
- [Interactive 24-Chart Plotly Dashboard](reports/gpu-dsp-ml-lab/gpu_dsp_ml_dashboard.html)

**Next Steps:**
- [ ] Synthesize exported 3D Split-KalmanNet and Gyro TCN C99/HLS kernels in Vitis HLS for XCZU1CG latency confirmation.
- [ ] Benchmark 3D-CNN Track-Before-Detect against multi-target crossing clutter tracks.
- [ ] Couple real vibes baseband I/Q waveforms directly into the Lab 02 3D-CNN evaluation harness.

**Plots & Figures:**
- [Kalmannet](media/gpu-dsp-ml-lab/01-kalmannet.webp) *(102 KB WebP)*
- [RDM TBD](media/gpu-dsp-ml-lab/02-rdm-tbd.webp) *(112 KB WebP)*
- [Gyro TCN](media/gpu-dsp-ml-lab/03-gyro-tcn.webp) *(89 KB WebP)*

**Recent Files:**
- `gpu-dsp-ml-lab/out/gpu_dsp_ml_dashboard.html` *(19m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.json` *(19m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.png` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_resource_budget.json` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet.c` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_vectors.h` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.c` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet_weights.h` *(19m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.h` *(19m ago)*
- _…and 26 more files_

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** 1 file updated · latest 37m ago

**Studies & Reports:**
- [End-to-End RDM & Tracking Explainer](reports/tracking-harness/explainer.html)

**Next Steps:**
- [ ] Couple subarray beamforming AoA NLS estimator outputs directly into tracking_harness benchmarks.
- [ ] Add realistic multipath / clutter ridge profiles shared with gpu-dsp-ml-lab.

**Plots & Figures:**
- [RDM](media/vibes/rdm.webp) *(155 KB WebP)*
- [Birdseye](media/vibes/birdseye.webp) *(31 KB WebP)*
- [SNR Vs Range](media/vibes/snr-vs-range.webp) *(39 KB WebP)*

**Recent Files:**
- `vibes/AGENTS.md` *(37m ago)*

### Scientific Editorial Report Theme — *Tooling*
Standardized Observatory Light editorial palette, CSS tokens, and reusable Matplotlib/Plotly preset (`observatory_light.py`) across all workspace reports.  
**Status:** 1 file updated · latest 38m ago

**Studies & Reports:**
- [Report Standard & Colorscheme Studio](reports/report-theme/studio.html)

**Next Steps:**
- [ ] Keep observatory_light.py and studio.html aligned as the single source of truth for new reports.
- [ ] Add automated CI/pre-commit check verifying new HTML/PNG reports default to Light theme.

**Recent Files:**
- `report-theme/observatory_light.py` *(38m ago)*

### 3D Lagrangian Vortex-Particle Solver — *Aerospace & Sim*
Standalone Python recreation of the 1990 3D rotor-airframe vortex-particle wake solver and full-resolution illustrated study report.  
**Status:** No changes in last 24h

**Studies & Reports:**
- [1990 Rotor-Airframe VPM Retrospective Report](reports/schreiber-1990-vpm/schreiber_1990_vpm_report.html)

**Next Steps:**
- [ ] Cross-validate Python reference wake trajectories against the browser WebGL solver in olivier-schreiber-archive.
- [ ] Archive final rendered HTML report and figures alongside the thesis notes.

### Antigravity CLI Status Bar — *Tooling*
Custom 2-line terminal statusline reporting session cost, CPU/RAM/disk, context window, and quota.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Activate via `/statusline /gemini/agy_statusline.py` and verify live quota countdown & cost formatting.
- [ ] Add optional badge showing last agent-digest publish status.
