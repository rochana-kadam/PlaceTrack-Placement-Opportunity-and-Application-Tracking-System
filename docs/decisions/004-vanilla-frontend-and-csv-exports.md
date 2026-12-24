# ADR-004: Vanilla Frontend Alignment & Unified CSV Export Contracts

## Status
Accepted

## Context
PlaceTrack's frontend is implemented in framework-free HTML5, modular CSS (`shared.css`, `tpo-shared.css`), and deferred Vanilla JavaScript so all three modules deploy directly over any static server without build tooling.

## Decision
1. All TPO frontend screens use `window.PlaceTrackTpoApi` for authenticated `Bearer` calls and uniform `Blob` CSV downloads (`exportStudentsCsv`, `exportApplicationsCsv`, `exportOpportunitiesCsv`, `exportAuditLogsCsv`).
2. Keyboard navigation improvements (`Escape` closes active modals/dropdowns; `/` focuses global search) live centrally in `frontend/js/pages/tpo-shell.js`.
3. Every JS module avoids external dependencies and passes `node --check` static syntax checks cleanly.

## Consequences
- Student, Coordinator, and TPO pages share identical typography, tokens, and session lifecycle (`auth-storage.js`) without bundler conflicts.
