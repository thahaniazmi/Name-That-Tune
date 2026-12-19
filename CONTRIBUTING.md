# Contributing to Name That Tune

Thank you for your interest in improving **Name That Tune**! Whether you are submitting a bug fix or proposing a new feature, contributions are warmly welcomed.

---

## Code of Conduct

Please be respectful, constructive, and considerate in all interactions across issues, discussions, and pull requests.

---

## How Can I Contribute?

### 1. Reporting Bugs & Requesting Features

- **Found a bug?** Check [existing issues](https://github.com/thahaniazmi/Name-That-Tune/issues) first. If it hasn't been reported, submit a report using the [Bug Report Template](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=bug&template=bug-report.yml).
- **Have an idea?** Use the [Feature Request Template](https://github.com/thahaniazmi/Name-That-Tune/issues/new?labels=enhancement&template=feature-request.yml) to explain the concept and expected behavior.

---

### 2. Developing & Submitting Code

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
