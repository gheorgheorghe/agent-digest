# Engineering Agent Digest

- **Updated:** 2026-11-30 08:00 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 10 recently finished
- **Workspace Output:** 8 projects touched (227 files updated · 16 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Agent Streams

### Recently Finished / Idle (24h)
- **FPGA Simulations Status Check** — `IDLE` *(updated 35m ago, 2026-11-30 07:25)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **Add Custom Status Bar** — `IDLE` *(updated 47m ago, 2026-11-30 07:13)*
  - *Next step:* Enable with `/statusline /gemini/agy_statusline.py` and confirm token/cost/CPU telemetry.
- **Synthetic Radar Tracking Algorithm** — `IDLE` *(updated 1h 14m ago, 2026-11-30 06:45)*
  - *Next step:* Review neural vs. classical showdown report and run Vitis HLS synthesis on zu1cg_neural_tracker.c.
- **3D Interactive FPGA Architecture Diagram** — `IDLE` *(updated 1h 28m ago, 2026-11-30 06:31)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **Standard Color Scheme and Format** — `IDLE` *(updated 1h 36m ago, 2026-11-30 06:24)*
  - *Next step:* Export Observatory CSS + Matplotlib rcParams preset for reuse across all HTML engineering guides.
- **Barry Hunt Quantum Gravity Paper** — `IDLE` *(updated 1h 36m ago, 2026-11-30 06:23)*
  - *Next step:* Inspect the 4 flagged discrepancies in audit_results.json and write up the verification report.
- **Olivier Schreiber PhD Thesis Analysis** — `IDLE` *(updated 1h 41m ago, 2026-11-30 06:18)*
  - *Next step:* Verify 3D WebGL VPM physics checks and preview the static archive locally before publishing.
- **Stage 1 Completion Tracking** — `IDLE` *(updated 5h 26m ago, 2026-11-30 02:34)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **FPGA Projects Progress Review** — `IDLE` *(updated 5h 41m ago, 2026-11-30 02:19)*
  - *Next step:* Validate R5F self-calibration firmware on live ZUBoard 1CG hardware with the new HIL datasets.
- **FPGA Simulation and Build Guides** — `IDLE` *(updated 5h 56m ago, 2026-11-30 02:03)*
  - *Next step:* Review generated HTML guides & figures in zub1cg-dsp-lab/studies/ and verify Vivado/Vitis flash steps.

## Allowlisted Project Activity (24h)

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 92 files updated · latest 37m ago

**Next Steps:**
- [ ] Review and publish the new HTML run/flash and build-from-scratch guides in studies/.
- [ ] Run live-silicon R5F Gauss-Newton self-calibration against the generated HIL IMU datasets.
- [ ] Begin Stage 2 FMCW / Pulse-Doppler radar RTL pipeline and resource closure on XCZU1CG.

**Plots & Figures:**
- [R5F Selfcal GN Comparison](media/zub1cg-dsp-lab/r5f-selfcal-gn-comparison.webp) *(27 KB WebP)*
- [FPGA Vivado Utilization Timing](media/zub1cg-dsp-lab/fpga-vivado-utilization-timing.webp) *(20 KB WebP)*
- [ZUB1CG Board Annotated](media/zub1cg-dsp-lab/zub1cg-board-annotated.webp) *(41 KB WebP)*

**Recent Files:**
- `zub1cg-dsp-lab/studies/thumbs/mems_startup_feasibility.png` *(37m ago)*
- `zub1cg-dsp-lab/studies/thumbs/pl_ps_devicetree.png` *(37m ago)*
- `zub1cg-dsp-lab/studies/thumbs/fpga_3d_arch.png` *(37m ago)*
- `zub1cg-dsp-lab/studies/index.html` *(38m ago)*
- `zub1cg-dsp-lab/host/zuboard_mcp.py` *(1h 9m ago)*
- `zub1cg-dsp-lab/studies/pl_ps_devicetree_crash_course.html` *(1h 26m ago)*
- `zub1cg-dsp-lab/studies/fpga_3d_architecture.html` *(1h 29m ago)*
- `zub1cg-dsp-lab/model/build_fpga_3d_arch.py` *(1h 29m ago)*
- `zub1cg-dsp-lab/Makefile` *(1h 37m ago)*
- `zub1cg-dsp-lab/host/fpga_status.py` *(1h 37m ago)*
- _…and 82 more files_

### Antigravity CLI Status Bar — *Tooling*
Custom 2-line terminal statusline reporting session cost, CPU/RAM/disk, context window, and quota.  
**Status:** 1 file updated · latest 47m ago

**Next Steps:**
- [ ] Activate via `/statusline /gemini/agy_statusline.py` and verify live quota countdown & cost formatting.
- [ ] Add optional badge showing last agent-digest publish status.

**Recent Files:**
- `agy_statusline.py` *(47m ago)*

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** 34 files updated · latest 1h 16m ago

**Next Steps:**
- [ ] Synthesize exported zu1cg_neural_tracker.c in Vitis HLS and verify DSP48E2 / BRAM estimates against real Vivado reports.
- [ ] Validate crossing multi-target track maintenance under low-SNR clutter masking.
- [ ] Compare INT8 vs. FP16 quantization error on the compiled C inference test vectors.

**Plots & Figures:**
- [Showdown Scenarios RMSE NEES](media/tracking-harness/showdown-scenarios-rmse-nees.webp) *(19 KB WebP)*
- [Showdown ZU1CG Resources](media/tracking-harness/showdown-zu1cg-resources.webp) *(12 KB WebP)*
- [Showdown Trajectories](media/tracking-harness/showdown-trajectories.webp) *(29 KB WebP)*

**Recent Files:**
- `tracking_harness/out/closed_loop_tbd_report.html` *(1h 16m ago)*
- `tracking_harness/out/closed_loop_tbd_oracles.png` *(1h 16m ago)*
- `tracking_harness/out/closed_loop_tbd_cliff.png` *(1h 16m ago)*
- `tracking_harness/out/closed_loop_tbd_results.json` *(1h 16m ago)*
- `tracking_harness/neural/closed_loop_tbd.py` *(1h 19m ago)*
- `tracking_harness/out/closed_loop_tbd_results_v1_baseline.json` *(1h 52m ago)*
- `tracking_harness/test_closed_loop_tbd.py` *(3h ago)*
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference` *(5h 9m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/zu1cg_resource_budget.json` *(5h 9m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference.c` *(5h 9m ago)*
- _…and 24 more files_

### Aerospace & Vortex-Particle Archive — *Aerospace & Sim*
Static editorial aerospace archive and interactive 3D WebGL vortex-particle wake simulator.  
**Status:** 16 files updated · latest 1h 42m ago

**Next Steps:**
- [ ] Run verify_vpm_physics.js checks across rotor-airframe wake regimes and verify browser frame rates.
- [ ] Spot-check mobile layout and chapter navigation in index.html and vpm-3d-lab.html.
- [ ] Publish static archive to a dedicated GitHub Pages site when editorial review is complete.

**Plots & Figures:**
- [3D Wake Views](media/olivier-schreiber-archive/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/olivier-schreiber-archive/fig2-physics-deep-dive.webp) *(16 KB WebP)*

**Recent Files:**
- `olivier-schreiber-archive/interview_guide_for_dad.md` *(1h 42m ago)*
- `olivier-schreiber-archive/index.html` *(1h 42m ago)*
- `olivier-schreiber-archive/data.js` *(2h 51m ago)*
- `olivier-schreiber-archive/DEPLOY.md` *(2h 53m ago)*
- `olivier-schreiber-archive/robots.txt` *(2h 53m ago)*
- `olivier-schreiber-archive/app.js` *(2h 58m ago)*
- `olivier-schreiber-archive/vpm-sim.js` *(2h 58m ago)*
- `olivier-schreiber-archive/styles.css` *(3h 3m ago)*
- `olivier-schreiber-archive/vpm-physics.js` *(6h 3m ago)*
- `olivier-schreiber-archive/verify_vpm_physics.js` *(6h 8m ago)*
- _…and 6 more files_

### GPU DSP & ML Radar Lab — *Radar & ML*
KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070.  
**Status:** 19 files updated · latest 4h 46m ago

**Next Steps:**
- [ ] Finish evaluation plots and ROC curves for 02_radar_rdm_tbd_3dcnn.py (checkpoint 02_rdm_tbd.pt saved).
- [ ] Train and benchmark 03_gyro_thermal_hysteresis_tcn.py against classical polynomial thermal compensation.
- [ ] Export best Split-KalmanNet weights to fixed-point C/HLS for ZUBoard 1CG latency testing.

**Plots & Figures:**
- [Kalmannet](media/gpu-dsp-ml-lab/01-kalmannet.webp) *(32 KB WebP)*
- [RDM TBD](media/gpu-dsp-ml-lab/02-rdm-tbd.webp) *(36 KB WebP)*
- [Gyro TCN](media/gpu-dsp-ml-lab/03-gyro-tcn.webp) *(33 KB WebP)*

**Recent Files:**
- `gpu-dsp-ml-lab/test_gpu_lab.py` *(4h 46m ago)*
- `gpu-dsp-ml-lab/out/gpu_dsp_ml_dashboard.html` *(4h 46m ago)*
- `gpu-dsp-ml-lab/out/03_gyro_tcn.json` *(4h 46m ago)*
- `gpu-dsp-ml-lab/out/03_gyro_tcn.png` *(4h 46m ago)*
- `gpu-dsp-ml-lab/out/03_gyro_tcn.pt` *(4h 46m ago)*
- `gpu-dsp-ml-lab/03_gyro_thermal_hysteresis_tcn.py` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/04_ai_imu_eskf.json` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/04_ai_imu_eskf.png` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/04_ai_imu_eskf.pt` *(4h 48m ago)*
- `gpu-dsp-ml-lab/04_ai_imu_adaptive_eskf.py` *(4h 49m ago)*
- _…and 9 more files_

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** 63 files updated · latest 5h 31m ago

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Generate a clean HTML/Markdown summary report from audit_results.json using the Observatory theme.

**Recent Files:**
- `gravity_papers/derivation_audit_explorer.html` *(5h 31m ago)*
- `gravity_papers/audit_results.json` *(5h 31m ago)*
- `gravity_papers/audit_derivations_symbolic.py` *(5h 31m ago)*
- `gravity_papers/AGENTS.md` *(6h 42m ago)*
- `gravity_papers/test_vindication_and_qg.py` *(7h 26m ago)*
- `gravity_papers/verify_hunts_theorem.py` *(8h 5m ago)*
- `gravity_papers/extracted_txt/steve/arc_to_flat_part4.txt` *(10h 25m ago)*
- `gravity_papers/extracted_txt/steve/arc_to_flat_part2.txt` *(10h 25m ago)*
- `gravity_papers/extracted_txt/steve/INVLI11.txt` *(10h 25m ago)*
- `gravity_papers/extracted_txt/steve/INVLIN10.txt` *(10h 25m ago)*
- _…and 53 more files_

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** 1 file updated · latest 6h 21m ago

**Next Steps:**
- [ ] Couple subarray beamforming AoA NLS estimator outputs directly into tracking_harness benchmarks.
- [ ] Add realistic multipath / clutter ridge profiles shared with gpu-dsp-ml-lab.

**Plots & Figures:**
- [RDM](media/vibes/rdm.webp) *(37 KB WebP)*
- [Birdseye](media/vibes/birdseye.webp) *(10 KB WebP)*
- [SNR Vs Range](media/vibes/snr-vs-range.webp) *(13 KB WebP)*

**Recent Files:**
- `vibes/AGENTS.md` *(6h 21m ago)*

### Scientific Editorial Report Theme — *Tooling*
Standardized light/dark editorial palettes (Observatory, Quanta) and typography templates for engineering reports.  
**Status:** 1 file updated · latest 6h 42m ago

**Next Steps:**
- [ ] Extract the Observatory CSS tokens into a reusable stylesheet shared across FPGA, radar, and digest HTML reports.
- [ ] Add matching Matplotlib rcParams preset so PNG plots inherit the same palette automatically.

**Recent Files:**
- `report-theme/studio.html` *(6h 42m ago)*

### 3D Lagrangian Vortex-Particle Solver — *Aerospace & Sim*
Standalone Python recreation of the 1990 3D rotor-airframe vortex-particle wake solver and report.  
**Status:** No changes in last 24h

**Next Steps:**
- [ ] Cross-validate Python reference wake trajectories against the browser WebGL solver in olivier-schreiber-archive.
- [ ] Archive final rendered HTML report and figures alongside the thesis notes.

**Plots & Figures:**
- [3D Wake Views](media/schreiber-1990-vpm/fig1-3d-wake-views.webp) *(16 KB WebP)*
- [Physics Deep Dive](media/schreiber-1990-vpm/fig2-physics-deep-dive.webp) *(16 KB WebP)*
