# RING ESCAPE STUDIO — V0.2 Smart Audio Analysis

Mobile-first browser prototype for Android / Samsung.

## What's new
- Select MP3/WAV audio.
- Run local audio analysis in the browser.
- Measure short-window loudness and positive energy changes.
- Detect beat-like peaks and estimate a rough BPM.
- Build a distributed escape schedule, preferring stronger music moments.
- Preview countdown events and transition to the circular spectrum finale.
- Export canvas recording as WebM where supported.

## Deploy to Netlify
1. Extract this ZIP.
2. Upload the files to a GitHub repository, keeping the `src` folder.
3. Netlify → Add new site → Import an existing project → select the repo.
4. Leave build command blank; publish directory is `.`.
5. Deploy.

## Important engineering notes
This is a first smart-timing algorithm, not a claim of perfect musical understanding:
- The current low-frequency feature is a lightweight time-domain approximation, not a true isolated bass-band FFT.
- Beat/BPM estimation is heuristic. It works best on tracks with clear rhythmic transients.
- Escape events are selected to distribute across the song while preferring high-scoring moments.
- Current ring animation is still a visual prototype: the ring-gap collision / ball trajectory physics is not yet implemented.
- Spectrum layout is an initial radial-bars + inner circular waveform + purple center ring approximation. Refine against the exact user reference screenshot.
- Export is WebM at 540×960 / 30fps. Android browser support varies. MP4 and 1080×1920 rendering are future milestones.
- Uploaded audio is decoded and analyzed locally; no audio upload server is used.
