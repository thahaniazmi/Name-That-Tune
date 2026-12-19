# Contributing to Name That Tune

Thank you for your interest in improving **Name That Tune**! Whether you are submitting a bug fix, introducing a feature, or translating the game into your native language, contributions are warmly welcomed.

---

## Code of Conduct

Please be respectful, constructive, and considerate in all interactions across issues, discussions, and pull requests.

---

## How Can I Contribute?

### 1. Translating into Your Language (i18n)

We want players all around the globe to enjoy Name That Tune in their native language!

#### Option A: Submit an Issue (Zero setup needed)
1. Open the [New Translation Issue Template](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=i18n&template=new_translation.yml).
2. Follow the instructions to copy [`src/locales/en.json`](https://github.com/thahaniazmi/Name-That-Tune/blob/main/src/locales/en.json) and provide translated strings.
3. We will hook up the code and release it!

#### Option B: Submit a Pull Request
1. Copy `src/locales/en.json` to `src/locales/<locale>.json`.
   > **Note:** The `<locale>` code **must** strictly match Spotify's identifier (`Spicetify.Locale.getLocale()`), including casing and hyphens (e.g. `pt-BR`, `es-419`, `zh-CN`).
2. Translate all strings in your new JSON file. Keep in mind plural forms (`_one`, `_other`, and where applicable `_few` or `_many` for languages like Polish or Russian).
3. Register the locale in [`src/i18n.ts`](src/i18n.ts):
   - Import the JSON file:
     ```ts
     import <locale> from './locales/<locale>.json';
     ```
   - Add it to the `resources` map (each locale JSON already wraps its keys under `translation`):
     ```ts
     '<locale>': <locale>,
     ```
4. Verify your changes and open a pull request.

---

### 2. Reporting Bugs & Requesting Features

- **Found a bug?** Check [existing issues](https://github.com/thahaniazmi/Name-That-Tune/issues) first. If it hasn't been reported, submit a report using the [Bug Report Template](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=bug&template=bug-report.yml).
- **Have an idea?** Use the [Feature Request Template](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=enhancement&template=feature-request.yml) to explain the concept and expected behavior.

---

### 3. Developing & Submitting Code

#### Prerequisites
- **Node.js**: `>= 24` (see [`.nvmrc`](.nvmrc))
- **pnpm**: `>= 9` (`npm` and `yarn` are blocked by engine policy)
- **Spotify Desktop** with **[Spicetify](https://spicetify.app)** installed

#### Development Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/thahaniazmi/Name-That-Tune.git
   cd Name-That-Tune
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Development loop:**
   - To build directly into your active Spicetify `CustomApps/name-that-tune` folder:
     ```bash
     pnpm build
     spicetify apply
     ```
   - To watch for changes and automatically rebuild:
     ```bash
     pnpm watch
     ```

#### Verification & Quality Checks

Before pushing or opening a pull request, please ensure all automated checks pass locally:

```bash
# Run ESLint validation
pnpm run lint:ci

# Run TypeScript type checks
pnpm run type-check

# Run unit tests
pnpm test

# Verify production build compilation
pnpm run build:local
```

#### Pull Request Guidelines
- Keep pull requests focused on a single concern or feature.
- Ensure all quality checks (`lint:ci`, `type-check`, `test`, `build:local`) pass.
- Write clear, descriptive commit messages following conventional styles (e.g. `feat: ...`, `fix: ...`, `docs: ...`).

---

## License

By contributing to this repository, you agree that your contributions will be licensed under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE).
