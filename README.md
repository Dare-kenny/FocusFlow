# FocusFlow

A local-first, context-aware desktop eye-break assistant. FocusFlow implements
the 20-20-20 rule — every 20 minutes, look at something 20 feet away for 20
seconds — but only counts time while you're genuinely working in an app you
care about, not just because a clock is running.

<!--
  TODO(Dare-Kenny): record a short screen capture of a break firing (the
  overlay appearing over a monitored app, Skip/Done working), save it as
  docs/break-demo.gif, and replace the line below with:
  ![FocusFlow break overlay demo](docs/break-demo.gif)
  This is the single highest-leverage thing this README can have — for a
  desktop utility, the GIF is what decides whether anyone reads further.
  ScreenToGif or Xbox Game Bar (Win+G) both work well for this.
-->

> 🎬 _A demo GIF of the break overlay goes here._

## Why

A plain interval timer is trivial and already exists. The value here is in
counting time only when a monitored application holds focus _and_ you're
actually present — idle time doesn't count, and switching to something you
didn't ask to be tracked doesn't count either.

- **Local-first, zero telemetry.** No accounts, no server, no network calls.
  Every byte of your data lives in `%APPDATA%\focusflow` (or your OS's
  equivalent) and nowhere else.
- **Context-aware, not clock-aware.** Time only accumulates while a monitored
  app is focused and you're not idle.
- **User autonomy over enforcement.** The break overlay interrupts but never
  traps — Skip is always one click away.

## Features

- Pick which apps count as "work" from a live list of running processes, or
  point directly at any `.exe`
- A radial countdown to your next break, always visible on the dashboard
- The break overlay tracks and resizes with the monitored app's own window
  live, rather than blacking out the whole screen
- A weekly view of completed vs. skipped breaks, screen time, and compliance
- Runs from the tray in the background — closing the dashboard doesn't quit
  the app
- Settings and break history persist across restarts; nothing is ever sent
  anywhere

## How it works

```mermaid
flowchart TB
    subgraph OS["Operating System"]
        AW["Foreground window API"]
        IDLE["System idle timer"]
    end

    subgraph MAIN["Main Process (Node)"]
        SENSOR["Sensor Layer<br/>polls every 1s"]
        ENGINE["Focus Engine<br/>pure TS state machine"]
        STORE["Store<br/>settings + event log"]
        WM["Window Manager<br/>dashboard, overlay, tray"]
    end

    subgraph REND["Renderer Processes (React)"]
        DASH["Dashboard Window"]
        OVER["Break Overlay<br/>tracks the monitored app's window"]
    end

    AW --> SENSOR
    IDLE --> SENSOR
    SENSOR -->|"tick(activeApp, idleSeconds)"| ENGINE
    ENGINE -->|events| WM
    ENGINE <-->|read/write| STORE
    WM -->|IPC| DASH
    WM -->|IPC| OVER
    OVER -->|"skip / done"| ENGINE
    DASH -->|"settings changed"| STORE
```

The focus engine is a pure TypeScript state machine with zero Electron
imports — every decision it makes is driven entirely by the
`tick(activeApp, idleSeconds)` calls fed into it, which is what makes it
unit-testable without ever launching a window.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Tracking: monitored app focused<br/>and user active
    Tracking --> Idle: focus leaves<br/>monitored apps
    Tracking --> Paused: no input for 60s
    Paused --> Tracking: input resumes,<br/>monitored app focused
    Paused --> Idle: input resumes,<br/>other app focused
    Tracking --> Break: accumulated >= workInterval
    Break --> Idle: Done or Skip pressed
```

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the full design doc, including
the data model, IPC contract, and the phase-by-phase build plan this project
followed.

## Platform support

FocusFlow was built and tested primarily on Windows. macOS and Linux are
expected to mostly work but are untested — here's what's known:

| Concern             | Windows | macOS                                                                     | Linux                                 |
| ------------------- | ------- | ------------------------------------------------------------------------- | ------------------------------------- |
| Foreground window   | Works   | Requires Screen Recording permission for window titles                    | X11 works; **Wayland often does not** |
| Idle detection      | Works   | Works                                                                     | X11 only                              |
| Transparent overlay | Works   | Needs `setAlwaysOnTop(true, 'screen-saver')` to sit above fullscreen apps | Compositor-dependent, unreliable      |

## Tech stack

- [Electron](https://electronjs.org) + [electron-vite](https://electron-vite.org) — main/preload/renderer build pipeline
- React 19 + TypeScript
- [`get-windows`](https://github.com/sindresorhus/get-windows) — foreground window and open-window enumeration
- [`electron-store`](https://github.com/sindresorhus/electron-store) — local JSON persistence
- [Vitest](https://vitest.dev) — unit tests for the focus engine
- No chart library, no UI framework — the radial countdown and weekly chart are plain SVG/CSS

## Getting started

```bash
git clone https://github.com/Dare-kenny/FocusFlow.git
cd FocusFlow/focusflow
npm install
npm run dev
```

On first launch you'll go through a short onboarding flow to pick which apps
to monitor, and land on a working dashboard — no config file editing
required.

A few dev-only tuning knobs (fast work intervals for testing, etc.) are
available via a `.env` file — copy `.env.example` to `.env` to use them.

### Useful scripts

```bash
npm run dev         # run in development
npm test            # run the focus engine's unit tests
npm run typecheck   # typecheck main + renderer
npm run lint        # eslint
npm run whoami      # print the focused window's process name, for MONITORED_APPS
```

## Building an installer

```bash
npm run build:win     # Windows (NSIS installer)
npm run build:mac     # macOS (dmg)
npm run build:linux   # Linux (AppImage / snap / deb)
```

Output lands in `dist/`.

## License

[MIT](LICENSE)
