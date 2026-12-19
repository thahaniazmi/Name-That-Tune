<div align="center">

# 🎵 Name That Tune

**A Heardle-style music guessing game built natively for Spotify via Spicetify.**

Guess the song from progressively longer snippet clues — right inside your Spotify desktop client.

---

[![Spotify](https://img.shields.io/badge/Spotify-Desktop_App-1ED760?style=for-the-badge&logo=spotify&logoColor=white)](https://spotify.com)
[![Spicetify](https://img.shields.io/badge/Spicetify-Custom_App-orange?style=for-the-badge&logo=spicetify&logoColor=white)](https://spicetify.app)
[![Build Status](https://img.shields.io/github/actions/workflow/status/thahaniazmi/Name-That-Tune/push-dist.yml?branch=main&label=Build&style=for-the-badge&logo=github)](https://github.com/thahaniazmi/Name-That-Tune/actions/workflows/push-dist.yml)
[![Version](https://img.shields.io/github/package-json/v/thahaniazmi/Name-That-Tune?style=for-the-badge&color=8A2BE2)](package.json)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=for-the-badge)](LICENSE)

<br/>

<img src="docs/preview-2026-09.png" alt="Name That Tune Preview" width="850" style="border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.35);" />

</div>

<br/>

> [!NOTE]
> *Heardle* was acquired by Spotify and subsequently sunset in 2023. **Name That Tune** brings the beloved music guessing experience back to life — directly integrated into Spotify's UI using Spicetify custom apps.
>
> 💡 *This project is actively maintained. Feedback, suggestions, translations, and bug reports are warmly welcome!*

---

## 📑 Table of Contents

- [✨ Features](#-features)
- [🚀 Quick Installation](#-quick-installation)
  - [Windows (PowerShell)](#windows-powershell)
  - [Linux / macOS (Bash / Zsh)](#linux--macos-bash--zsh)
  - [Alternative: Manual Installation](#alternative-manual-installation)
- [🎮 How to Play](#-how-to-play)
- [🌐 Translations (i18n)](#-translations-i18n)
- [🛠️ Development & Building from Source](#️-development--building-from-source)
- [🗺️ Roadmap](#️-roadmap)
- [❤️ Credits & Acknowledgements](#️-credits--acknowledgements)
- [📄 License](#-license)

---

## ✨ Features

- 🎧 **Play from Any Source:** Right-click any playlist, album, artist, custom folder, or your *Liked Songs* to start a quiz tailored to your taste.
- ⏱️ **Progressive Clues:** Six escalating snippet durations (`1s`, `2s`, `4s`, `7s`, `11s`, `16s`) challenge your ear.
- 🔀 **Versatile Game Modes:**
  - **Intro Mode:** Test how quickly you recognise famous song openings.
  - **Random Spot Mode:** Sample unpredictable sections from the middle of tracks for an extra challenge.
- ♾️ **Keep Guessing & Reveal:** Missed the sixth clue? Extend playtime with bonus intervals (`22s`, `29s`, etc.) or reveal the answer.
- 📊 **Detailed Game Statistics:** Track your win rate and guess distribution across rounds.
- 📋 **Shareable Scorecards:** Copy a spoiler-free emoji grid of your round to share with friends.
- 🌍 **Multi-language Support:** Fully localisable interface with community translations.
- ⚡ **Seamless Integration:** Native desktop client look and feel powered by the Spicetify runtime.

---

## 🚀 Quick Installation

Run the one-liner for your operating system in your terminal. This downloads the latest ready-to-run release from the [`dist`](https://github.com/thahaniazmi/Name-That-Tune/tree/dist) branch, installs it to your Spicetify `CustomApps` directory, and applies it to Spotify automatically:

### Windows (PowerShell)

```powershell
$path = "$env:APPDATA\spicetify\CustomApps\name-that-tune"
New-Item -ItemType Directory -Force -Path (Split-Path $path) | Out-Null
if (Test-Path $path) { Remove-Item -Recurse -Force $path }
if (Test-Path "$env:TEMP\Name-That-Tune-dist") { Remove-Item -Recurse -Force "$env:TEMP\Name-That-Tune-dist" }
Invoke-WebRequest -Uri "https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip" -OutFile "$env:TEMP\name-that-tune.zip"
Expand-Archive -Path "$env:TEMP\name-that-tune.zip" -DestinationPath "$env:TEMP" -Force
Move-Item "$env:TEMP\Name-That-Tune-dist" $path
Remove-Item -Force "$env:TEMP\name-that-tune.zip"
spicetify config custom_apps name-that-tune
spicetify apply
```

### Linux / macOS (Bash / Zsh)

```bash
APPS_DIR="${HOME}/.config/spicetify/CustomApps"
mkdir -p "$APPS_DIR"
rm -rf "$APPS_DIR/name-that-tune" /tmp/Name-That-Tune-dist
curl -sSL "https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip" -o /tmp/name-that-tune.zip
unzip -q /tmp/name-that-tune.zip -d /tmp/
mv /tmp/Name-That-Tune-dist "$APPS_DIR/name-that-tune"
rm -f /tmp/name-that-tune.zip
spicetify config custom_apps name-that-tune
spicetify apply
```

---

### Alternative: Manual Installation

If you prefer to install manually:

1. Download the pre-built [dist.zip](https://github.com/thahaniazmi/Name-That-Tune/archive/refs/heads/dist.zip).
2. Unzip the archive and rename the extracted folder to `name-that-tune`.
3. Move the `name-that-tune` directory into your Spicetify `CustomApps` folder:
   | Platform | Path |
   |---|---|
   | **Windows** | `%appdata%\spicetify\CustomApps\` |
   | **Linux / macOS** | `~/.config/spicetify/CustomApps/` |
4. Enable and apply the app:
   ```bash
   spicetify config custom_apps name-that-tune
   spicetify apply
   ```

---

## 🎮 How to Play

1. **Launch a Round:**
   - In Spotify, right-click on any **playlist**, **album**, **artist**, **folder**, or multi-selected tracks, and choose **Play Name That Tune**.
   - *(Optional)* Clicking the app directly from your sidebar uses whichever song is currently playing.
2. **Choose Your Clue Mode:**
   - **Intro:** Plays the beginning of the track.
   - **Random spot:** Samples clips from a fixed random point later in the song.
3. **Listen & Guess:**
   - Click **Play** to listen to the clue snippet.
   - Type your guess into the search bar, or hit **Skip** to unlock more seconds.
4. **End Game & Stats:**
   - When correct, the album art, title, and artist are revealed.
   - If you run out of standard clues, you can choose **Keep guessing** for extended clips or click **Give up and reveal**.
   - Review your stats to see your guess distribution and win rate!

---

## 🌐 Translations (i18n)

Name That Tune supports community translations. If your language is missing or incomplete, adding it is easy:

- **Quick method (No coding required):**  
  Submit a [New Translation Request](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=i18n&template=new_translation.yml) containing the translated strings from [`src/locales/en.json`](https://github.com/thahaniazmi/Name-That-Tune/blob/main/src/locales/en.json). We will handle integration.
- **Pull Request:**  
  1. Copy `src/locales/en.json` to `src/locales/<locale>.json` (matching your client's `Spicetify.Locale.getLocale()` format, e.g. `es-419`, `pt-BR`, `fr`).
  2. Translate the values (taking care of pluralization rules `_one`, `_other`, `_few`, `_many`).
  3. Register the file in [`src/i18n.ts`](src/i18n.ts).
  4. Submit your PR!

See [CONTRIBUTING.md](CONTRIBUTING.md) for full instructions.

---

## 🛠️ Development & Building from Source

### Prerequisites
- **Node.js** `>= 24` ([`.nvmrc`](.nvmrc))
- **pnpm** `>= 9` (`npm` / `yarn` are blocked by engine policy)
- Active **[Spicetify](https://spicetify.app)** installation

### Setup
```bash
# Clone the repository
git clone https://github.com/thahaniazmi/Name-That-Tune.git
cd Name-That-Tune

# Install dependencies
pnpm install

# Build into your local Spicetify CustomApps folder
pnpm run build
spicetify apply

# Watch mode during development
pnpm run watch
```

### Verification & Testing
```bash
# Linting
pnpm run lint:ci

# Type checking
pnpm run type-check

# Run unit tests
pnpm test

# Production build test
pnpm run build:local
```

---

## 🗺️ Roadmap

- [ ] Daily challenge mode with global song seed
- [ ] Customizable clue length ladders
- [ ] Sound bite waveform / visualizer preview
- [ ] Expanded playlist curation presets

---

## ❤️ Credits & Acknowledgements

- Originally created with love by **[@theRealPadster](https://github.com/theRealPadster)** on [theRealPadster/name-that-tune](https://github.com/theRealPadster/name-that-tune).
- Maintained and modernized by **[@thahaniazmi](https://github.com/thahaniazmi)** with compatibility enhancements, internationalization, and automated distribution pipelines.
- Powered by the incredible **[Spicetify CLI](https://spicetify.app)** community.

---

## 📄 License

Distributed under the **GNU General Public License v3.0**. See [`LICENSE`](LICENSE) for details.
