/**
 * Structured content for Dr. Olivier Schreiber's Engineering Archive.
 * Edit this file to add family stories, photos, audio recordings, or new papers!
 */

window.ARCHIVE_DATA = {
  // Set your email here so Dad's "Email Notes Back" button pre-fills the recipient!
  ownerEmail: "gheorgheschreiber@gmail.com",

  timeline: [
    {
      id: "supaero",
      year: "– 1984",
      category: "academia",
      title: "Engineering Diploma in Aerospace",
      org: "ISAE-SUPAERO • Toulouse, France",
      summary:
        "Trained at France's premier aerospace grande école in Toulouse. Built the mathematical-physics foundation in fluid dynamics and numerical methods—and absorbed the French ONERA vortex-particle literature (Rehbach, Cantaloube & Huberson) that later inspired his PhD.",
      highlights: [
        "Graduated in the Promotion of 1984 (1 year after future ESA Space Shuttle astronaut Jean-François Clervoy).",
        "Steeped in first-principles French applied math, aerodynamics, and structural analysis."
      ],
      prompt: "What first got you hooked on aerospace in Toulouse, and do you still have your Promo 1984 class photo?"
    },
    {
      id: "gatech",
      year: "1985 – 1990",
      category: "academia",
      title: "M.S. & Ph.D. in Aerospace Engineering",
      org: "Georgia Institute of Technology • Atlanta, GA",
      summary:
        "Conducted NASA- and U.S. Army-funded rotorcraft research under Prof. Narayanan Komerath. Built a general, time-marching 3D boundary-element + smeared vortex-particle solver running on the Pittsburgh Supercomputing Center (Cray X-MP/Y-MP era).",
      highlights: [
        "1987 NASA Contractor Report (NASA-CR-180623) on efficient low-speed forward-flight wake models.",
        "1989 Computers & Structures paper on self-refining boundary element meshes.",
        "1990 Ph.D. thesis (281 pp.): first fully unsteady simulation of rotor blade-passage pressure pulses on an airframe."
      ],
      prompt: "How many Cray CPU hours did those 50 rotor-airframe time steps burn at PSC, and do you still have the old Fortran/C code?"
    },
    {
      id: "msc",
      year: "Early 1990s",
      category: "aerospace",
      title: "NASTRAN Software Developer",
      org: "The MacNeal-Schwendler Corporation (MSC Software)",
      summary:
        "Worked inside the engineering heart of MSC/NASTRAN—the Apollo-born finite element structural analysis solver used across aerospace and defense. Served during the era when co-founder Dr. Richard MacNeal still chaired the company.",
      highlights: [
        "Direct solver development experience in large-scale finite-element structural mechanics.",
        "Built deep internal intuition for sparse-matrix solvers, RAM footprints, and scratch I/O—skills that became a career-long superpower."
      ],
      prompt: "Which part of NASTRAN did you work on, and did you ever cross paths with Dick MacNeal?"
    },
    {
      id: "boeing",
      year: "1990s",
      category: "aerospace",
      title: "Principal Engineer, Scientist & Computing Specialist",
      org: "McDonnell Douglas & Boeing North American",
      summary:
        "Bridged aerospace physics with real-time software and 3D graphics—spanning CFD, real-time flight simulators, guidance/navigation & control (GN&C), embedded software, and OpenGL / SGI Performer rendering.",
      highlights: [
        "Real-time flight simulator software & GN&C engineering.",
        "Scientific visualization and OpenGL/Performer 3D rendering.",
        "Large-scale CFD and aerospace computing specialist work."
      ],
      prompt: "Which aircraft or spacecraft flight simulators did you build graphics and GN&C for at McDonnell Douglas and Boeing?"
    },
    {
      id: "sgi-hpe",
      year: "2001 – 2010s",
      category: "hpc",
      title: "HPC Applications Engineer",
      org: "HP • Silicon Graphics (SGI) • Hewlett Packard Enterprise (HPE)",
      summary:
        "Spent two decades as an elite technical-computing specialist helping aerospace, automotive, and R&D teams scale giant simulations (MSC Nastran, LS-DYNA, Abaqus, CFD) across SMP, DMP, and multi-rail InfiniBand supercomputers.",
      highlights: [
        "Co-authored landmark SGI/HPE white papers & International LS-DYNA Conference papers with Srinivas Kodiyalam, Suri Bala, and Scott Shaw.",
        "Specialized in hybrid implicit/explicit solver scaling and massive multi-discipline Nastran runs."
      ],
      prompt: "What was the wildest supercomputer benchmark or customer debugging rescue during the SGI / HPE years?"
    },
    {
      id: "moonshots",
      year: "2010s – 2020s",
      category: "hpc",
      title: "Aerospace & Moonshot HPC Consulting",
      org: "SpaceX • Virgin Orbit • Google X • HPCSquAIre",
      summary:
        "Brought deep solver + cluster expertise directly to high-velocity rocket and moonshot teams—including HPC job-queuing and cluster systems for structural simulations—and joined the veteran HPCSquAIre consulting collective.",
      highlights: [
        "SpaceX: High-priority HPC queuing and cluster infrastructure for structural simulations.",
        "Contract engineering for Virgin Orbit and Google X.",
        "Core expert in HPCSquAIre alongside longtime European and U.S. HPC veterans."
      ],
      prompt: "Keeping everything NDA-safe: what made scheduling rocket structural simulations uniquely challenging?"
    },
    {
      id: "amd",
      year: "Present",
      category: "hpc",
      title: "HPC Performance Engineering — Full Circle",
      org: "AMD (EPYC Server Processors)",
      summary:
        "Authors official AMD performance engineering briefs showing how to maximize aerospace CFD and structural solvers—including NASA's FUN3D, Hexagon MSC Nastran, OpenFOAM, STAR-CCM+, and PowerFLOW—on modern AMD EPYC platforms including 6th Gen 'Venice'.",
      highlights: [
        "Full-circle moment: benchmarking NASA's FUN3D and MSC Nastran (the code he once helped develop) on chips thousands of times faster than his PhD Cray.",
        "Bridges hardware memory bandwidth, cache hierarchy, and industrial simulation physics."
      ],
      prompt: "When you benchmark FUN3D or Nastran on a 6th Gen EPYC today, do you ever think back to waiting on the Cray Y-MP in 1990?"
    }
  ],

  computeEras: [
    {
      name: "1986–1989 • PSC Cray X-MP/48",
      role: "Early Georgia Tech PhD era",
      gflops: 0.84,
      label: "~0.84 GFLOPS peak (4 vector CPUs)",
      color: "#64748b",
      specs: "4 vector processors • 8M words RAM • liquid-cooled room-sized national supercomputer"
    },
    {
      name: "1989–1993 • PSC Cray Y-MP/832",
      role: "1990 Thesis run era",
      gflops: 2.67,
      label: "~2.67 GFLOPS peak (8 vector CPUs)",
      color: "#1a56a0",
      specs: "8 vector processors @ 167 MHz • 32M words RAM • ran his 1990 rotor-airframe VPM code"
    },
    {
      name: "Mid-2000s • SGI Altix Cluster Node",
      role: "SGI Nastran & LS-DYNA papers",
      gflops: 400,
      label: "~400 GFLOPS (multi-node NUMAflex)",
      color: "#0f766e",
      specs: "Shared-memory Itanium/Xeon NUMA clusters • multi-rail InfiniBand • hybrid DMP/SMP"
    },
    {
      name: "2025–2026 • Dual-Socket AMD EPYC Server",
      role: "FUN3D, Nastran & OpenFOAM briefs",
      gflops: 15000,
      label: "~15,000+ GFLOPS FP64 (1 single 2U node)",
      color: "#c84b24",
      specs: "Hundreds of x86 cores per node • massive DDR5 bandwidth • ~5,000x–10,000x+ a full 1990 Cray Y-MP"
    }
  ],

  colleagues: [
    {
      name: "Dr. Dimitri N. Mavris",
      relation: "direct",
      relationLabel: "PhD Labmate (Ref. #1)",
      role: "Regents' Professor & Director of Georgia Tech ASDL",
      bio: "Completed his 1988 PhD right ahead of Olivier in Komerath's lab. Now one of America's most prominent aerospace professors, leading Georgia Tech's massive Aerospace Systems Design Laboratory."
    },
    {
      name: "Dr. Albert G. ('Al') Brand",
      relation: "direct",
      relationLabel: "PhD Labmate (Refs. #3, #12)",
      role: "Senior Technical Fellow & Director of Flight Technology, Bell Helicopter",
      bio: "Collected the Georgia Tech laser-sheet and wind-tunnel pressure data that Olivier validated his entire 1990 solver against. Went on to lead flight technology at Bell Textron."
    },
    {
      name: "Dr. Narayanan M. Komerath",
      relation: "direct",
      relationLabel: "PhD Advisor & Co-Author",
      role: "Professor Emeritus, Georgia Tech Aerospace",
      bio: "Directed Georgia Tech's John J. Harper Wind Tunnel for ~30 years, NASA NIAC Fellow, and chair of the American Helicopter Society's Aerodynamics Technical Committee."
    },
    {
      name: "Dr. Srinivas Kodiyalam",
      relation: "direct",
      relationLabel: "Direct Co-Author (SGI/Nastran)",
      role: "Senior Manager, Industrial HPC & AI at NVIDIA",
      bio: "Co-authored 'Solving Large Problems on Large Computer Systems' (multi-discipline Nastran) with Olivier. AIAA Associate Fellow, former CTO of Engineous Software, SGI/NetApp leader."
    },
    {
      name: "Suri Bala",
      relation: "direct",
      relationLabel: "Direct Co-Author (LS-DYNA)",
      role: "Founder of d3VIEW & Former Senior Scientist at LSTC",
      bio: "Co-authored work with Olivier at the 9th European LS-DYNA Conference. Pioneered CAE data analytics and AI visualization platforms for Ansys/LSTC simulation workflows."
    },
    {
      name: "Scott Shaw",
      relation: "direct",
      relationLabel: "Frequent Co-Author (SGI/HPE)",
      role: "SGI / HPE CAE HPC Technical Leader",
      bio: "Partnered with Olivier across multiple International LS-DYNA Conference papers and SGI white papers on hybrid implicit/explicit supercomputing scalability."
    },
    {
      name: "Jean-François Clervoy",
      relation: "overlap",
      relationLabel: "SUPAERO Campus Overlap ('83)",
      role: "ESA Astronaut (3 Space Shuttle Missions)",
      bio: "Graduated from ISAE-SUPAERO in 1983—one year ahead of Olivier's 1984 class on the same Toulouse campus. Flew STS-66, STS-84 to Mir, and STS-103 to repair Hubble."
    },
    {
      name: "Dr. Richard H. ('Dick') MacNeal",
      relation: "overlap",
      relationLabel: "MSC Company Overlap",
      role: "Co-Founder of MSC & Father of Commercial NASTRAN",
      bio: "National Academy of Engineering pioneer who turned NASA's Apollo structural code into MSC/NASTRAN. Remained Chairman and technical visionary at MSC until 1997 while Olivier was a NASTRAN developer."
    },
    {
      name: "Nick Mayes & Joe Pareti",
      relation: "direct",
      relationLabel: "HPCSquAIre Collective",
      role: "Veteran HPC Fortran & ML/CAE Consultants",
      bio: "Fellow senior specialists in the HPCSquAIre network, combining decades of parallel supercomputing, enterprise storage, and engineering AI experience."
    }
  ],

  publications: [
    {
      year: "1987",
      tag: "phd",
      title: "Implementation and Validation of a Wake Model for Low-Speed Forward Flight",
      venue: "NASA Contractor Report NASA-CR-180623 (Grant NAG1-693) • O. A. Schreiber & N. M. Komerath",
      desc: "Approximated helical rotor wake turns using critical straight-segment pairs plus a remainder term—matching heavy free-wake codes on 1987 workstations."
    },
    {
      year: "1989",
      tag: "phd",
      title: "Solving the two-dimensional Laplace problem on a polygonal domain with mixed Dirichlet–Von Neumann boundary conditions and using a self-refining boundary element mesh",
      venue: "Computers & Structures, Vol. 33, No. 6, pp. 1435–1443 • O. Schreiber",
      desc: "Solved geometric corner singularities on polygonal domains using an adaptive self-refining boundary element mesh (the mystery Ref. #10 from his 1990 draft!)."
    },
    {
      year: "1990",
      tag: "phd",
      title: "Aerodynamic Interactions Between Bodies in Relative Motion (Ph.D. Dissertation & Rotor–Airframe Paper)",
      venue: "Georgia Institute of Technology, 281 pp. (ProQuest DA9105464) • O. A. Schreiber (advised by N. M. Komerath)",
      desc: "Meshless smeared Lagrangian vortex-particle wake coupled to 3D BEM with a Poisson total-pressure load scheme; achieved the first fully unsteady blade-passage pressure pulse simulation."
    },
    {
      year: "1990",
      tag: "phd",
      title: "Time-Accurate Vortex-Point Computation of Rotor Aerodynamics in Hover",
      venue: "Submitted to Journal of the American Helicopter Society (June 1990) • O. A. Schreiber & N. M. Komerath",
      desc: "Initial hover rotor validation of the time-accurate vortex-point method prior to full rotor–fuselage forward-flight coupling."
    },
    {
      year: "2000s",
      tag: "sgi",
      title: "Solving Large Problems on Large Computer Systems: Hardware Considerations for Engineering Productivity Gains with Multi-Discipline Nastran Simulations",
      venue: "SGI / MSC Technical Paper • C. Liao, O. Schreiber, S. Kodiyalam & L. Lewis",
      desc: "Analyzed memory bandwidth, I/O, and multi-processor scaling for massive industrial MSC Nastran runs on SGI Altix systems."
    },
    {
      year: "2010s",
      tag: "sgi",
      title: "LS-DYNA Implicit Hybrid Technology on Advanced SGI Architectures (plus 9th, 10th, 13th & 14th International LS-DYNA Papers)",
      venue: "SGI White Paper & International LS-DYNA Conferences • O. Schreiber, S. Shaw, S. Bala, B. Thatch et al.",
      desc: "Benchmarked hybrid implicit/explicit DMP+SMP scaling and multi-rail InfiniBand topologies for industrial crashworthiness and nonlinear structural simulations."
    },
    {
      year: "2024–2026",
      tag: "amd",
      title: "AMD EPYC Technical Performance Briefs: NASA FUN3D, Hexagon MSC Nastran, OpenFOAM, STAR-CCM+, PowerFLOW & Radioss",
      venue: "AMD Official Technical Briefs (4th Gen through 6th Gen EPYC 'Venice') • O. Schreiber",
      desc: "Authoritative HPC tuning and scaling guides bringing his career full circle across NASA CFD and MSC Nastran on modern multi-hundred-core server silicon."
    }
  ],

  gallery: [
    {
      type: "image",
      src: "assets/fig1_3d_wake_views.png",
      era: "1990 Recreation",
      title: "3D Smeared Vortex-Particle Wake (ψ = 333°)",
      caption: "Python recreation of Dr. Schreiber's exact Georgia Tech geometry (AR=5.31, 6° tilt, hemisphere-cylinder fuselage) stopped at the azimuth of Figs. 4 & 7."
    },
    {
      type: "image",
      src: "assets/fig2_physics_deep_dive.png",
      era: "1990 Physics",
      title: "Image-Vortex Slowdown, Core Smearing & Cp Pulses",
      caption: "Visualizing the three core physical mechanisms analyzed across pages 6–11 of Schreiber & Komerath (1990)."
    },
    {
      type: "image",
      src: "assets/rotor_wake_animation.gif",
      era: "Live Animation",
      title: "Looping 3D Time-Marching Wake Over One Revolution",
      caption: "Full revolution of smeared Lagrangian vortex particles shedding from both NACA0015 blades and wrapping around the fuselage."
    },
    {
      type: "slot",
      era: "Waiting for Dad's Scan",
      title: "ISAE-SUPAERO Promo 1984 — Toulouse",
      caption: "Reserved for your Toulouse campus photos, class portrait, or early projects in France."
    },
    {
      type: "slot",
      era: "Waiting for Dad's Scan",
      title: "Original 1990 Fig. 3 — Solid Rendering (50 Time Steps)",
      caption: "Reserved for a scan of the original 1990 figure plates or wind-tunnel / PSC terminal photos."
    },
    {
      type: "slot",
      era: "Waiting for Dad's Scan",
      title: "SGI, Boeing & Modern Supercomputing Years",
      caption: "Reserved for favorite photos from flight simulators, SGI/HPE/AMD hardware, or team milestones."
    }
  ],

  audioStories: [
    {
      id: "audio-toulouse",
      era: "Chapter I • France",
      title: "Toulouse, SUPAERO & Crossing the Atlantic",
      prompt: "“How did a young aerospace engineer from Toulouse end up in Atlanta chasing helicopter wakes?”",
      duration: "Record ~5 min",
      audioSrc: "" // Drop an .mp3 or .m4a path here, e.g., "assets/audio/toulouse.mp3"
    },
    {
      id: "audio-cray",
      era: "Chapter II • Georgia Tech & PSC",
      title: "Late Nights on the Pittsburgh Cray X-MP / Y-MP",
      prompt: "“What was it actually like debugging a 3D vortex-particle code over a remote terminal in 1989?”",
      duration: "Record ~8 min",
      audioSrc: ""
    },
    {
      id: "audio-hpc",
      era: "Chapters III–IV • MSC to SpaceX & AMD",
      title: "From NASTRAN & Flight Sims to Rocket Queues & EPYC",
      prompt: "“What changed—and what stayed the exact same—across 35 years of supercomputing?”",
      duration: "Record ~10 min",
      audioSrc: ""
    }
  ],

  checklist: [
    {
      id: "code",
      title: "Original 1990 Georgia Tech / PSC source code (Fortran 77 or C)",
      note: "Even a printout, appendix listing, or old backup—imagine compiling & benchmarking it against the Cray Y-MP!"
    },
    {
      id: "thesis",
      title: "Full 281-page bound PhD dissertation (or PDF scan)",
      note: "Especially the chapters deriving the 3D Poisson total-pressure load formulation and contour-integral transform."
    },
    {
      id: "figs",
      title: "Missing Figures 1–18 from the 1990 manuscript (especially Fig. 3!)",
      note: "Fig. 3 is a 1990 'Solid Rendering of rotor (NACA0015) plus fuselage model, 50 time steps'—retro scientific-vis gold."
    },
    {
      id: "france-photos",
      title: "France & ISAE-SUPAERO photos (Promo 1984)",
      note: "Campus life in Toulouse, family photos, and the story of moving to Atlanta."
    },
    {
      id: "psc-interview",
      title: "Recorded 45–60 min oral history interview with Dad",
      note: "Cray X-MP/Y-MP war stories, SGI golden era, MSC NASTRAN, Boeing flight sims, and his take on modern eVTOL VPM."
    },
    {
      id: "colleagues-stories",
      title: "Stories about Dimitri Mavris, Al Brand, Dick MacNeal & Jean-François Clervoy",
      note: "Ask who the wildest or most memorable engineers he ever worked alongside were."
    },
    {
      id: "nda-review",
      title: "Dad's green light on privacy / NDA boundaries before going public",
      note: "Keep the site behind Cloudflare Access (family-only) until he signs off on every section."
    }
  ]
};
