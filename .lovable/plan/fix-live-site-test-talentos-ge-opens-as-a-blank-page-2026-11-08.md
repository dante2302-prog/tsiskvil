# Fix: live site (test.talentos.ge) opens as a blank page

## What is wrong
The live site crashes on load with the error "Cannot read properties of undefined (reading 'forwardRef')". The preview works; only the published version breaks. The cause is how the published version is split into pieces: React is put in one piece and UI/animation libraries in others, and they now load in the wrong order (a circular dependency after the recent library updates), so React is not ready when the UI code runs.

## Fix
1. In the build settings, remove the manual splitting of React together with the libraries that depend on it (vendor, ui, ui-extra, forms, animation, query groups). Keep separate pieces only for heavy self-contained libraries (exceljs, jspdf, docx, recharts), or let the build tool split automatically.
2. Build a production version locally and open it in a phone-sized browser to confirm the login page appears with no errors.
3. Publish again, then re-check https://test.talentos.ge on a phone viewport.
4. Record the rule in AGENTS.md: React and React-dependent libraries must not be forced into separate manual chunks.

## Technical details
- File: vite.config.ts, `build.rollupOptions.output.manualChunks`.
- Verification: `vite build` + `vite preview`, Playwright with iPhone user agent, check for `pageerror`.
