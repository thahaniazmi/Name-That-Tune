<div align="center">

# 🎵 Name That Tune

**A Heardle-style music guessing game built natively for Spotify via Spicetify.**

Guess songs from progressively longer audio clues — right inside your Spotify desktop client.

<br />

[![Spotify](https://img.shields.io/badge/Spotify-Desktop_App-1ED760?style=for-the-badge&logo=spotify&logoColor=white)](https://spotify.com)
[![Spicetify](https://img.shields.io/badge/Spicetify-Custom_App-orange?style=for-the-badge&logo=spicetify&logoColor=white)](https://spicetify.app)
[![Build Status](https://img.shields.io/github/actions/workflow/status/thahaniazmi/Name-That-Tune/push-dist.yml?branch=main&label=Build&style=for-the-badge&logo=github)](https://github.com/thahaniazmi/Name-That-Tune/actions/workflows/push-dist.yml)
[![Version](https://img.shields.io/github/package-json/v/thahaniazmi/Name-That-Tune?style=for-the-badge&color=8A2BE2)](package.json)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=for-the-badge)](LICENSE)

<br />

<img src="docs/preview-2026-09.png" alt="Name That Tune Preview" width="850" />

</div>

<br />

> [!NOTE]
> *Heardle* was acquired by Spotify and sunset in 2023. **Name That Tune** brings the music guessing experience back to life directly inside Spotify's desktop UI as a Spicetify custom app.
>
> 💡 *This project is actively maintained — feedback, suggestions, and bug reports are always welcome!*

<br />

---

## 📑 Table of Contents

- [✨ Features](#-features)
- [🚀 Quick Installation](#-quick-installation)
  - [Windows (PowerShell)](#windows-powershell)
  - [Linux / macOS (Bash / Zsh)](#linux--macos-bash--zsh)
  - [Manual Installation](#manual-installation)
- [🎮 How to Play](#-how-to-play)
- [🔧 Development & Building from Source](#-development--building-from-source)
- [🧭 Roadmap](#-roadmap)
- [💜 Credits & Acknowledgements](#-credits--acknowledgements)
- [📄 License](#-license)

<br />

---

## ✨ Features

- 🎧 **Play from Any Source** — Right-click any playlist, album, artist, folder, *Liked Songs*, or multi-track selection to start a quiz from your own music.

- ⏱️ **Progressive Clues** — Six escalating snippet lengths (`1s`, `2s`, `4s`, `7s`, `11s`, `16s`) tracked along a live clue progression bar.

- 🔀 **Versatile Game Modes**
  - **Intro** — Test how quickly you recognize iconic song openings.
  - **Random Spot** — Sample an unpredictable section from the middle of each track for an extra challenge.

- 🔍 **Fair Song Search** — Built-in Spotify title and artist autocomplete with lyric-match filtering, so typing heard lyrics won't spoil the answer.

- ♾️ **Keep Guessing & Reveal** — Missed the sixth clue? Extend playtime with bonus intervals (`22s`, `29s`, …) or reveal the track and listen in full.

- 📊 **Detailed Game Statistics** — Track your win rate and guess distribution across rounds with a summary table and theme-aware chart.

- 📋 **Shareable Scorecards** — Copy a spoiler-free emoji grid of your round to share with friends.

- ⚡ **Seamless Spotify Integration** — Native Spicetify styling that adapts to your theme and hides now-playing spoilers while you guess.

<br />

---

## 🚀 Quick Installation

> [!IMPORTANT]
> **[Spicetify](https://spicetify.app/docs/getting-started)** must already be installed for Spotify Desktop. If Spotify recently updated back to stock, run `spicetify backup apply` instead of `spicetify apply`.

Run the snippet for your operating system below. It downloads the latest pre-built bundle from the [`dist`](https://github.com/thahaniazmi/Name-That-Tune/tree/dist) branch, installs it to your Spicetify `CustomApps` directory, and applies it to Spotify automatically.

<br />

### Windows (PowerShell)

```powershell
$path = "$env:APPDATA\spicetify\CustomApps\name-that-tune"
New-Item -ItemType Directory -Force -Path (Split-Path $path) | Out-Null
if (Test-Path $path) { Remove-Item -Recurse -Force $path }
if (Test-Path "$env:TEMP\Name-That-Tune-dist") { Remove-Item -Recurse -Force "$env:TEMP\Name-That-Tune-dist" }
Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip" -OutFile "$env:TEMP\name-that-tune.zip"
Expand-Archive -Path "$env:TEMP\name-that-tune.zip" -DestinationPath "$env:TEMP" -Force
Move-Item "$env:TEMP\Name-That-Tune-dist" $path
Remove-Item -Force "$env:TEMP\name-that-tune.zip"
spicetify config custom_apps name-that-tune
spicetify apply
```

<br />

### Linux / macOS (Bash / Zsh)

```bash
APPS_DIR="${HOME}/.config/spicetify/CustomApps"
mkdir -p "$APPS_DIR"
rm -rf "$APPS_DIR/name-that-tune" /tmp/Name-That-Tune-dist
curl -fsSL "https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip" -o /tmp/name-that-tune.zip
unzip -q /tmp/name-that-tune.zip -d /tmp/
mv /tmp/Name-That-Tune-dist "$APPS_DIR/name-that-tune"
rm -f /tmp/name-that-tune.zip
spicetify config custom_apps name-that-tune
spicetify apply
```

<br />

### Manual Installation

1. Download the pre-built [dist.zip](https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip).
2. Extract the archive and rename the `Name-That-Tune-dist` folder to `name-that-tune`.
3. Move `name-that-tune` into your Spicetify `CustomApps` directory:

   | Platform | Path |
   | :--- | :--- |
   | **Windows** | `%appdata%\spicetify\CustomApps\` |
   | **Linux / macOS** | `~/.config/spicetify/CustomApps/` |

4. Enable and apply the app:

   ```bash
   spicetify config custom_apps name-that-tune
   spicetify apply
   ```

<br />

---

## 🎮 How to Play

1. **Start a Round** — Right-click any **playlist**, **album**, **artist**, **folder**, *Liked Songs*, or multi-track selection in Spotify and click **Play Name That Tune** *(or open the app directly from the sidebar to guess the currently playing track)*.
2. **Pick a Mode** — Choose **Intro** or **Random spot** before your first guess.
3. **Listen & Guess** — Hit **Play**, type your guess into the search bar, or **Skip** to unlock a longer snippet.
4. **Reveal & Track Stats** — Reveal the track when you win, keep guessing past 16s, or give up — then copy your scorecard or check your **Stats**.

<br />

---

## 🔧 Development & Building from Source

### Prerequisites

- **Node.js** `>= 24` ([`.nvmrc`](.nvmrc))
- **pnpm** `>= 9` (`npm` and `yarn` are blocked by engine policy)
- Active **[Spicetify](https://spicetify.app)** installation

### Setup

```bash
# Clone the repository
git clone https://github.com/thahaniazmi/Name-That-Tune.git
cd Name-That-Tune

# Install dependencies
pnpm install

# Build directly into your local Spicetify CustomApps folder
pnpm run build
spicetify apply

# Watch mode during development
pnpm run watch
```

### Verification & Testing

```bash
pnpm run lint:ci      # ESLint checks
pnpm run type-check   # TypeScript type-checking
pnpm test             # Unit tests (Vitest)
pnpm run build:local  # Minified production build into ./dist
```

<br />

---

## 🧭 Roadmap

- [ ] Customizable clue length ladders
- [ ] Audio waveform / clip visualizer preview
- [ ] Expanded playlist curation presets

<br />

---

## 💜 Credits & Acknowledgements

- Originally created with love by **[@theRealPadster](https://github.com/theRealPadster)** on [theRealPadster/name-that-tune](https://github.com/theRealPadster/name-that-tune).
- Maintained and modernized by **[@thahaniazmi](https://github.com/thahaniazmi)** with compatibility enhancements, gameplay improvements, and automated release builds.
- Powered by the **[Spicetify CLI](https://spicetify.app)** community.

<br />

---

## 📄 License

Distributed under the **GNU General Public License v3.0**. See [`LICENSE`](LICENSE) for details.
