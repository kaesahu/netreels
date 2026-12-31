# NetReels — Learn Networking in 65 Bite-Sized Shorts

An Instagram Reels–style learning web app that breaks Zachary Huang's 1:51:58 3D animated masterclass (*"Give Me 100 min, I'll Make Networking Click Forever"*) into **65 contiguous, concept-complete learning shorts** covering 100% of the video from `0:00` to `1:51:58` with zero gaps.

## Features

- **Instagram Reels Learning Feed**: Swipe up/down (or press `↑` / `↓`) between 65 bite-sized shorts (~1–2 min each) with a short-local scrubber so you never stare at a 2-hour progress bar.
- **Instant Zero-Reload Seeking**: Uses a single persistent YouTube IFrame Player for near-instant transitions between shorts.
- **SFX / Clean Audio Toggle**: Switch seamlessly mid-short between the original video (`zkECq8Cnlwo`) and Zachary Huang's official `[No SFX]` edition (`3YuQSHRg9LU`).
- **Stories Chapter Bar**: 14 Instagram Stories–style chapter rings with live mastery progress arcs.
- **Built for Deep Understanding**: Every short includes a **Mental Model** ("Think of it like…"), structured **Key Points**, a **1-Question Active Recall Check**, a **synced tap-to-jump transcript**, and **personal notes**.
- **Explore Map & Full-Text Search**: Search any term, port, tool, or spoken word (`CIDR`, `SYN-ACK`, `ARP`, `QUIC`, `443`, `Nginx`, etc.) across all 65 shorts.
- **Active Recall Quiz Lab & Progress Dashboard**: Track mastery, saved shorts, notes, streaks, and export/import JSON backups.

## Run Locally

```bash
npm install
npm run dev
```

## Deploy on GitHub Pages

Push this repository to GitHub (`main` branch) and enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy.yml` builds and publishes the static site automatically.
