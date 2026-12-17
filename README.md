# Metronome

A mechanical-style metronome for the browser. Drag the brass weight on the pendulum to change tempo; the click pitch rises and falls with the weight’s height.

## Features

- Animated wooden metronome with a swinging pendulum
- Center weight slider — higher is slower (≈40–208 BPM), lower is faster
- Click pitch tracks vertical weight position (brighter at the top)
- Start / stop and mute controls; keyboard support (↑ / ↓) when the weight is focused

## Local development

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://127.0.0.1:3847`).

```bash
npm run build    # output in dist/
npm run preview  # serve the production build
```

## GitHub Pages

This repo builds with a relative Vite `base` (`./`) so it works as a project site.

1. Push to `main` (the included workflow builds and deploys `dist/`).
2. In the repo **Settings → Pages**, set the source to **GitHub Actions**.
3. After the workflow succeeds, the site is available at  
   `https://<user-or-org>.github.io/<repo>/`.

You can also deploy manually by uploading the `dist/` folder to any static host.
