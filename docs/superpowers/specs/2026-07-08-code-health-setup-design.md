# Code Health, Linting & Formatting Setup

Configure Prettier for formatting, TypeScript for typechecking, and Fallow for code health (dead code, duplication, complexity, architecture drift) in both the local and Dropbox-synced codebases.

## Goal

Provide a consistent, automated code health and quality check setup across all active projects.

## Proposed Changes

We will apply the setup to three repositories:
1. `doish` (`/Users/brittaniebuffie/.gemini/antigravity/scratch/doish`)
2. `zerogravityclaw` (`/Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw`)
3. `launchpad-intelligence` (`/Users/brittaniebuffie/Brittanie Buffie IUL Dropbox/Brittanie McClain/gitrepolaunchintell/launchpad-intelligence`)

---

### Component 1: `doish`

#### [MODIFY] [package.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/package.json)
- Install devDependencies: `prettier`, `fallow`.
- Add scripts:
  ```json
  "fmt": "prettier --write .",
  "fallow": "fallow"
  ```

#### [NEW] [.vscode/extensions.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.vscode/extensions.json)
Recommend Prettier VSCode extension.

#### [NEW] [.vscode/settings.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.vscode/settings.json)
Configure default formatter and format-on-save.

#### [NEW] [.editorconfig](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.editorconfig)
Define baseline editor spacing settings.

---

### Component 2: `zerogravityclaw`

#### [MODIFY] [package.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw/package.json)
- Install devDependencies: `prettier`, `fallow`.
- Add scripts:
  ```json
  "fmt": "prettier --write .",
  "fallow": "fallow"
  ```

#### [NEW] [.vscode/extensions.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw/.vscode/extensions.json)
Recommend Prettier VSCode extension.

#### [NEW] [.vscode/settings.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw/.vscode/settings.json)
Configure default formatter and format-on-save.

#### [NEW] [.editorconfig](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw/.editorconfig)
Define baseline editor spacing settings.

---

### Component 3: `launchpad-intelligence`

#### [MODIFY] [package.json](file:///Users/brittaniebuffie/Brittanie%20Buffie%20IUL%20Dropbox/Brittanie%20McClain/gitrepolaunchintell/launchpad-intelligence/package.json)
- Install devDependencies: `prettier`, `fallow`.
- Add scripts:
  ```json
  "fmt": "prettier --write .",
  "fallow": "fallow"
  ```

#### [NEW] [.vscode/extensions.json](file:///Users/brittaniebuffie/Brittanie%20Buffie%20IUL%20Dropbox/Brittanie%20McClain/gitrepolaunchintell/launchpad-intelligence/.vscode/extensions.json)
Recommend Prettier VSCode extension.

#### [NEW] [.vscode/settings.json](file:///Users/brittaniebuffie/Brittanie%20Buffie%20IUL%20Dropbox/Brittanie%20McClain/gitrepolaunchintell/launchpad-intelligence/.vscode/settings.json)
Configure default formatter and format-on-save.

#### [NEW] [.editorconfig](file:///Users/brittaniebuffie/Brittanie%20Buffie%20IUL%20Dropbox/Brittanie%20McClain/gitrepolaunchintell/launchpad-intelligence/.editorconfig)
Define baseline editor spacing settings.

---

### Component 4: Agent Global Skill Setup

Register the Fallow skill globally using the agent CLI:
```bash
npx skills add fallow-rs/fallow-skills -s fallow -a cursor -a codex -y
```

## Verification Plan

### Automated Tests
- Run `npm run fmt` in all projects to ensure files format successfully.
- Run `npm run typecheck` in all projects to verify typing correctness.
- Run `npm run fallow` in all projects to perform codebase intelligence analysis.
