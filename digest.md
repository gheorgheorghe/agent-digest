# Engineering Agent Digest

- **Updated:** 2026-12-02 01:35 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 1 recently finished
- **Workspace Output:** 7 projects touched (205 files updated · 12 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Agent Streams

### Recently Finished / Idle (24h)
- **Radar Startup Ideas And Projects** — `IDLE` *(updated 23m ago, 2026-12-02 01:11)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.

## Allowlisted Project Activity (24h)

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 149 files updated · latest just now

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
- [R5F Selfcal GN Comparison](media/zub1cg-dsp-lab/r5f-selfcal-gn-comparison.webp) *(104 KB WebP)*
- [FPGA Vivado Utilization Timing](media/zub1cg-dsp-lab/fpga-vivado-utilization-timing.webp) *(68 KB WebP)*
- [ZUB1CG Board Annotated](media/zub1cg-dsp-lab/zub1cg-board-annotated.webp) *(147 KB WebP)*

**Recent Files:**
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/test_radar_rdm_cfar_top.None` *(just now)*
- `zub1cg-dsp-lab/studies/stage2_radar_rdm_cfar_bench.json` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/sv_radar_rdm_cfar_top` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/Vtop__ALL.a` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/Vtop__ALL.d` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/Vtop__ALL.cpp` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/verilated_threads.d` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/verilated_vpi.d` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/verilated_dpi.d` *(just now)*
- `zub1cg-dsp-lab/sim/sim_build/radar_rdm_cfar_top/verilated.d` *(just now)*
- _…and 139 more files_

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
- `olivier-schreiber-archive/vpm-3d-webgl.js` *(just now)*
- `olivier-schreiber-archive/vpm-physics.js` *(4m ago)*
- `olivier-schreiber-archive/vpm-3d-lab.html` *(6m ago)*
- `olivier-schreiber-archive/verify_vpm_physics.js` *(53m ago)*

### GPU DSP & ML Radar Lab — *Radar & ML*
3D Split-KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070 with ZU1CG INT8 C99/HLS exports.  
**Status:** 37 files updated · latest just now

**Studies & Reports:**
- [Interactive 24-Chart Plotly Dashboard](reports/gpu-dsp-ml-lab/gpu_dsp_ml_dashboard.html)

**Next Steps:**
- [ ] Synthesize exported 3D Split-KalmanNet and Gyro TCN C99/HLS kernels in Vitis HLS for XCZU1CG latency confirmation.
- [ ] Benchmark 3D-CNN Track-Before-Detect against multi-target crossing clutter tracks.
- [ ] Couple real vibes baseband I/Q waveforms directly into the Lab 02 3D-CNN evaluation harness.

**Plots & Figures:**
- [Kalmannet](media/gpu-dsp-ml-lab/01-kalmannet.webp) *(119 KB WebP)*
- [RDM TBD](media/gpu-dsp-ml-lab/02-rdm-tbd.webp) *(132 KB WebP)*
- [Gyro TCN](media/gpu-dsp-ml-lab/03-gyro-tcn.webp) *(102 KB WebP)*

**Recent Files:**
- `gpu-dsp-ml-lab/02b_distill_tbd_2p1d_zu1cg.py` *(just now)*
- `gpu-dsp-ml-lab/out/gpu_dsp_ml_dashboard.html` *(25m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.json` *(25m ago)*
- `gpu-dsp-ml-lab/out/06_zu1cg_split_kalmannet_int8.png` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_resource_budget.json` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_c_kalmannet.c` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/test_vectors.h` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet.c` *(25m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_split_kalmannet/zu1cg_split_kalmannet_weights.h` *(25m ago)*
- _…and 27 more files_

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** 11 files updated · latest 1m ago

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
- [Showdown Scenarios RMSE NEES](media/tracking-harness/showdown-scenarios-rmse-nees.webp) *(59 KB WebP)*
- [Showdown ZU1CG Resources](media/tracking-harness/showdown-zu1cg-resources.webp) *(35 KB WebP)*
- [Showdown Trajectories](media/tracking-harness/showdown-trajectories.webp) *(97 KB WebP)*

**Recent Files:**
- `tracking_harness/neural/models.py` *(1m ago)*
- `tracking_harness/neural/synthetic_data.py` *(4m ago)*
- `tracking_harness/rdm_sensor.py` *(6m ago)*
- `tracking_harness/radar_model.py` *(6m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference` *(9m ago)*
- `tracking_harness/out/explainer.html` *(27m ago)*
- `tracking_harness/make_explainer.py` *(29m ago)*
- `tracking_harness/out/neural_vs_classical_showdown.html` *(38m ago)*
- `tracking_harness/test_zu1cg_export.py` *(38m ago)*
- `tracking_harness/neural/showdown.py` *(38m ago)*
- _…and 1 more files_

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** 2 files updated · latest 13m ago

**Studies & Reports:**
- [Derivation Audit Explorer (Plotly)](reports/gravity-papers/derivation_audit_explorer.html)

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Keep derivation_audit_explorer.html synced as new symbolic checks are added.

**Recent Files:**
- `gravity_papers/derivation_audit_explorer.html` *(13m ago)*
- `gravity_papers/AGENTS.md` *(42m ago)*

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** 1 file updated · latest 42m ago

**Studies & Reports:**
- [End-to-End RDM & Tracking Explainer](reports/tracking-harness/explainer.html)

**Next Steps:**
- [ ] Couple subarray beamforming AoA NLS estimator outputs directly into tracking_harness benchmarks.
- [ ] Add realistic multipath / clutter ridge profiles shared with gpu-dsp-ml-lab.

**Plots & Figures:**
- [RDM](media/vibes/rdm.webp) *(184 KB WebP)*
- [Birdseye](media/vibes/birdseye.webp) *(37 KB WebP)*
- [SNR Vs Range](media/vibes/snr-vs-range.webp) *(46 KB WebP)*

**Recent Files:**
- `vibes/AGENTS.md` *(42m ago)*

### Scientific Editorial Report Theme — *Tooling*
Standardized Observatory Light editorial palette, CSS tokens, and reusable Matplotlib/Plotly preset (`observatory_light.py`) across all workspace reports.  
**Status:** 1 file updated · latest 44m ago

**Studies & Reports:**
- [Report Standard & Colorscheme Studio](reports/report-theme/studio.html)

**Next Steps:**
- [ ] Keep observatory_light.py and studio.html aligned as the single source of truth for new reports.
- [ ] Add automated CI/pre-commit check verifying new HTML/PNG reports default to Light theme.

**Recent Files:**
- `report-theme/observatory_light.py` *(44m ago)*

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
