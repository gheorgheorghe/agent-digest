# Engineering Agent Digest

- **Updated:** 2026-12-02 08:00 (PST (UTC-8))
- **Window:** Last 24 hours
- **Active Streams:** 0 active, 0 quiet, 7 recently finished
- **Workspace Output:** 7 projects touched (6550 files updated · 12 plot thumbnails)

> Public allowlisted view — personal conversations and private paths are excluded.

## Top Priorities & Progress

### #1 — ZUBoard 1CG Stage 1 Silicon Close-Out & Stage 2 Radar Prep *(Hardware & FPGA · Active)*
- **Done:** Verified bare-metal Cortex-R5F C99 Gauss-Newton + SelfCal (drg_selfcal_gn.c) across 6 HIL scenarios + 15/15 pytest: 16.82 Hz → 0.98 mHz mode-match in 3 iters (163 ms), 163× thermal drift drop (0.489 → 0.0030 dph/K), 63× TOB drop (1.132 → 0.018 dph), and Fix 4A–4C silicon noise suppression (1052.6 → 28.5 dph).
- **Done:** Integrated INT8 causal Gyro TCN (drg_tcn_comp.c) into R5F firmware with 0-LSB C99 streaming parity (0.30 µs/tick supervisor, zero heap).
- **Done:** Standardized all 28 interactive study guides, live-silicon plots, and study thumbnails to Observatory Light.
- **Next:** Push updated zub1cg-dsp-lab studies to GitHub Pages, run live-silicon R5F SelfCal+TCN hardware tests, and start Stage 2 FMCW/Pulse-Doppler RTL closure.
- **Study:** [R5F SelfCal & GN Report](https://gheorgheorghe.github.io/zub1cg-dsp-lab/studies/r5f_autonomous_selfcal_gn.html)

### #2 — 3D Neural Radar Tracking & ZU1CG INT8 C99/HLS Co-Design *(Radar & ML · Active)*
- **Done:** Upgraded Lab 01 Split-KalmanNet to full 3D spherical (r, az, el, r_dot) tracking on RTX 5070: 7.72 m 3D Pos RMSE (−73.0% vs 3D EKF, −79.0% on 3D glint/multipath spikes).
- **Done:** Exported bit-exact INT8/Q6.10 C99 + Vitis HLS kernels for 3D Split-KalmanNet (+4.3 mm RMSE delta, 0 LSB C99 parity, 256 B/track) and Causal Gyro TCN (0.000 dph ADEV BI loss, 0 LSB C99 parity).
- **Done:** Upgraded GPU Lab dashboard (24 charts) and tracking_harness Neural vs. Classical Showdown to 100% interactive Plotly.js with MATLAB parula RDMs (37/37 GPU Lab tests passing).
- **Next:** Synthesize exported C99 kernels in Vitis HLS to confirm XCZU1CG DSP48E2/BRAM utilization and couple vibes I/Q waveforms directly into Lab 02 3D-CNN TBD.
- **Study:** [24-Chart GPU Plotly Dashboard](reports/gpu-dsp-ml-lab/gpu_dsp_ml_dashboard.html)

### #3 — Aerospace Archive & Interactive 3D WebGL Vortex-Particle Lab *(Aerospace & Sim · Polishing)*
- **Done:** Expanded the zero-dependency 3D WebGL rotor-airframe VPM simulator with multi-rotor presets (1990 GT Cylinder, Helicopter, V-22 Osprey, Quadcopter, 12-rotor Wisk eVTOL) with all verify_vpm_physics.js checks passing.
- **Done:** Converted the entire 3D WebGL workbench, studio backdrop, and telemetry HUD to Observatory Light and published both the archive and 3D lab directly under agent-digest.
- **Next:** Cross-validate Python reference wake trajectories against the WebGL solver and enable dedicated GitHub Pages on olivier-schreiber-archive.
- **Study:** [3D WebGL Vortex-Particle Lab](reports/olivier-schreiber-archive/vpm-3d-lab.html)

### #4 — Quantum Gravity Symbolic & 50-Digit Numerical Audit *(Physics & Research · Triage)*
- **Done:** Completed 20 independent SymPy + 50-digit mpmath audits across Barry Hunt's manuscripts and arXiv:2611.34924v1 (7 Verified · 8 Conditional · 4 Discrepancy · 1 Heuristic).
- **Done:** Upgraded derivation_audit_explorer.html to interactive Plotly charts in Observatory Light and linked it directly from the digest.
- **Next:** Document exact counterexamples for the 4 Discrepancy derivations and tighten boundary assumptions for the 8 Conditional derivations.
- **Study:** [Derivation Audit Explorer](reports/gravity-papers/derivation_audit_explorer.html)

### #5 — Observatory Light Report Standard & High-DPI Agent Digest *(Tooling · Shipped)*
- **Done:** Codified mandatory Observatory Light defaults across /gemini/AGENTS.md, all subproject AGENTS.md guides, and reusable report-theme/observatory_light.py.
- **Done:** Standardized 89/89 workspace plots and all 39/39 HTML reports to Light mode, wired direct study links on every project card, and upgraded lightbox previews to native lossless full-res WebP with Fit/100%/150%/200% zoom & drag-pan.
- **Next:** Keep daily 8:00 AM automated digest runs synced and add a lightweight pre-commit check guarding Light-theme defaults.
- **Study:** [Observatory Theme Studio](reports/report-theme/studio.html)

## Agent Streams

### Recently Finished / Idle (24h)
- **Radar Link Budget Interactive Artifact** — `IDLE` *(updated 2m ago, 2026-12-02 07:57)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **ZUBoard 1CG Gate 1 Next Steps** — `IDLE` *(updated 19m ago, 2026-12-02 07:41)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **Evaluating ZUBoard 1CG FPGA Performance** — `IDLE` *(updated 1h 21m ago, 2026-12-02 06:39)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **FPGA Code Audit And Speedups** — `IDLE` *(updated 2h 22m ago, 2026-12-02 05:38)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **Olivier Schreiber PhD Thesis Analysis** — `IDLE` *(updated 5h 3m ago, 2026-12-02 02:56)*
  - *Next step:* Verify 3D WebGL VPM physics checks and preview the static archive locally before publishing.
- **Weather Radar DSP Day 2 Execution** — `IDLE` *(updated 5h 46m ago, 2026-12-02 02:13)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.
- **Radar Startup Ideas And Projects** — `IDLE` *(updated 5h 49m ago, 2026-12-02 02:10)*
  - *Next step:* Review recent outputs and decide whether to archive or queue a follow-up.

## Allowlisted Project Activity (24h)

### [ZUBoard 1CG FPGA DSP & Control Lab](https://github.com/gheorgheorghe/zub1cg-dsp-lab) — *Hardware & FPGA*
Avnet ZUBoard 1CG (XCZU1CG) RTL, cocotb/Verilator sims, Vivado/Vitis builds, MEMS gyro HIL, and radar DSP studies.  
**Status:** 199 files updated · latest 3m ago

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
- `zub1cg-dsp-lab/studies/radar_link_budget.html` *(3m ago)*
- `zub1cg-dsp-lab/studies/img/radar_wband.jpg` *(4m ago)*
- `zub1cg-dsp-lab/studies/img/target_ship.jpg` *(6m ago)*
- `zub1cg-dsp-lab/studies/img/radar_tile2x2.jpg` *(6m ago)*
- `zub1cg-dsp-lab/studies/img/radar_tile3x2.jpg` *(6m ago)*
- `zub1cg-dsp-lab/studies/img/radar_tile6x8.jpg` *(6m ago)*
- `zub1cg-dsp-lab/studies/img/target_stealth.jpg` *(7m ago)*
- `zub1cg-dsp-lab/studies/img/target_animal.jpg` *(7m ago)*
- `zub1cg-dsp-lab/studies/img/target_quaddrone.jpg` *(7m ago)*
- `zub1cg-dsp-lab/studies/img/target_smalluav.jpg` *(7m ago)*
- _…and 189 more files_

### GPU DSP & ML Radar Lab — *Radar & ML*
3D Split-KalmanNet radar tracking, multi-CPI 3D-CNN Track-Before-Detect, and gyro thermal hysteresis TCN benchmarks on RTX 5070 with ZU1CG INT8 C99/HLS exports.  
**Status:** 4907 files updated · latest 4h 47m ago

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
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/report/verilog/export_syn.rpt` *(4h 47m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/report/verilog/export_syn.xml` *(4h 47m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/report/verilog/export_impl.rpt` *(4h 47m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/report/verilog/export_impl.xml` *(4h 47m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/verilog/report/tbd_2p1d_infer_q10_hls_failfast_routed.rpt` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/report/verilog/tbd_2p1d_infer_q10_hls_export.rpt` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/verilog/report/vivado_impl.xml` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/verilog/report/tbd_2p1d_infer_q10_hls_design_analysis_routed.rpt` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/verilog/report/tbd_2p1d_infer_q10_hls_timing_paths_routed.rpt` *(4h 48m ago)*
- `gpu-dsp-ml-lab/out/zu1cg_tbd_2p1d/prj_zu1cg_tbd_2p1d_u32/sol_xczu1cg_u32/impl/verilog/report/tbd_2p1d_infer_q10_hls_status_routed.rpt` *(4h 48m ago)*
- _…and 4897 more files_

### [Aerospace & Vortex-Particle Archive](https://github.com/gheorgheorghe/olivier-schreiber-archive) — *Aerospace & Sim*
Static editorial aerospace archive and interactive 3D WebGL vortex-particle wake simulator (open the full studies below for crisp interactive figures and live 3D wake physics).  
**Status:** 6 files updated · latest 5h 12m ago

**Studies & Reports:**
- [Aerospace Engineering & Thesis Archive](reports/olivier-schreiber-archive/index.html)
- [Interactive 3D WebGL Vortex-Particle Lab](reports/olivier-schreiber-archive/vpm-3d-lab.html)

**Next Steps:**
- [ ] Run verify_vpm_physics.js checks across rotor-airframe wake regimes and verify browser frame rates.
- [ ] Spot-check mobile layout and chapter navigation in index.html and vpm-3d-lab.html.
- [ ] Enable GitHub Pages on the dedicated olivier-schreiber-archive repository when editorial review is complete.

**Recent Files:**
- `olivier-schreiber-archive/sunday_lunch_interview_script.md` *(5h 12m ago)*
- `olivier-schreiber-archive/vpm-3d-lab-standalone.html` *(5h 13m ago)*
- `olivier-schreiber-archive/verify_vpm_physics.js` *(6h 21m ago)*
- `olivier-schreiber-archive/vpm-3d-lab.html` *(6h 22m ago)*
- `olivier-schreiber-archive/vpm-3d-webgl.js` *(6h 25m ago)*
- `olivier-schreiber-archive/vpm-physics.js` *(6h 29m ago)*

### Radar Detection & Neural Tracking Harness — *Radar & ML*
2D CA/OS-CFAR, monopulse RDM processing, IMM-UKF/PDA trackers, and neural Track-Before-Detect C/HLS exports.  
**Status:** 1434 files updated · latest 5h 14m ago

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
- `tracking_harness/out/zu1cg_neural_tracker/test_c_inference` *(5h 14m ago)*
- `tracking_harness/out/neural_vs_classical_showdown.html` *(5h 20m ago)*
- `tracking_harness/out/neural_vs_classical_showdown.json` *(5h 20m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/report/verilog/export_syn.rpt` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/report/verilog/export_syn.xml` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/report/verilog/export_impl.rpt` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/report/verilog/export_impl.xml` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/verilog/report/zu1cg_neural_step_q11_failfast_routed.rpt` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/report/verilog/zu1cg_neural_step_q11_export.rpt` *(5h 23m ago)*
- `tracking_harness/out/zu1cg_neural_tracker/prj_zu1cg_neural_tracker/sol_xczu1cg_100mhz/impl/verilog/report/vivado_impl.xml` *(5h 23m ago)*
- _…and 1424 more files_

### Quantum Gravity Symbolic Audit — *Physics & Research*
Symbolic (SymPy) and 50-digit numerical (mpmath) verification suite across theoretical gravity manuscripts (20 audits completed: 7 Verified, 8 Conditional, 4 Discrepancy, 1 Heuristic).  
**Status:** 2 files updated · latest 6h 38m ago

**Studies & Reports:**
- [Derivation Audit Explorer (Plotly)](reports/gravity-papers/derivation_audit_explorer.html)

**Next Steps:**
- [ ] Triage the 4 flagged Discrepancy / Fails Limit derivations and document exact counterexamples.
- [ ] Tighten boundary assumptions on the 8 Conditional derivations with explicit symbolic proofs.
- [ ] Keep derivation_audit_explorer.html synced as new symbolic checks are added.

**Recent Files:**
- `gravity_papers/derivation_audit_explorer.html` *(6h 38m ago)*
- `gravity_papers/AGENTS.md` *(7h 8m ago)*

### Ku-Band Phased-Array Radar Simulator — *Radar & RF*
80x80 phased-array link budget, LFM baseband I/Q echo generator, and Range-Doppler Map processor.  
**Status:** 1 file updated · latest 7h 8m ago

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
- `vibes/AGENTS.md` *(7h 8m ago)*

### Scientific Editorial Report Theme — *Tooling*
Standardized Observatory Light editorial palette, CSS tokens, and reusable Matplotlib/Plotly preset (`observatory_light.py`) across all workspace reports.  
**Status:** 1 file updated · latest 7h 9m ago

**Studies & Reports:**
- [Report Standard & Colorscheme Studio](reports/report-theme/studio.html)

**Next Steps:**
- [ ] Keep observatory_light.py and studio.html aligned as the single source of truth for new reports.
- [ ] Add automated CI/pre-commit check verifying new HTML/PNG reports default to Light theme.

**Recent Files:**
- `report-theme/observatory_light.py` *(7h 9m ago)*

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
