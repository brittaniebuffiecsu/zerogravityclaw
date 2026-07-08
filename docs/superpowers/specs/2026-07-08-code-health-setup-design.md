# Code Health, Linting & Formatting Setup

Configure Prettier for formatting, TypeScript for typechecking, and Fallow for code health (dead code, duplication, complexity, architecture drift) in both the `doish` and `zerogravityclaw` codebases.

## Goal

Provide a consistent, automated code health and quality check setup across all active projects in the scratch workspace.

## Proposed Changes

We will apply the setup to two repositories:
1. `doish` (`/Users/brittaniebuffie/.gemini/antigravity/scratch/doish`)
2. `zerogravityclaw` (`/Users/brittaniebuffie/.gemini/antigravity/scratch/zerogravityclaw`)

---

### Component 1: `doish`

#### [MODIFY] [package.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/package.json)
- Install devDependencies: `prettier`, `fallow`. (TypeScript is already installed).
- Add scripts:
  ```json
  "fmt": "prettier --write .",
  "fallow": "fallow"
  ```
  *(Note: `typecheck` with `tsc --noEmit` is already set up or will be added if missing).*

#### [NEW] [.vscode/extensions.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.vscode/extensions.json)
Recommend Prettier VSCode extension:
```json
{
  "recommendations": ["esbenp.prettier-vscode"]
}
```

#### [NEW] [.vscode/settings.json](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.vscode/settings.json)
Configure default formatter and format-on-save:
```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

#### [NEW] [.editorconfig](file:///Users/brittaniebuffie/.gemini/antigravity/scratch/doish/.editorconfig)
Define baseline editor spacing settings:
```editorconfig
root = true

[*]
charset = utf-8
insert_final_newline = true
end_of_line = lf
indent_style = space
indent_size = 2
max_line_length = 80
```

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

### Component 3: Agent Global Skill Setup

Register the Fallow skill globally using the agent CLI:
```bash
npx skills add fallow-rs/fallow-skills -s fallow -a cursor -a codex -y
```

## Verification Plan

### Automated Tests
- Run `npm run fmt` in both projects to ensure files format successfully.
- Run `npm run typecheck` in both projects to verify typing correctness.
- Run `npm run fallow` in both projects to perform codebase intelligence analysis.
