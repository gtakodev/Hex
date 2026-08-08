# Integration Permissions Prototype

> THROWAWAY PROTOTYPE: this is a planning artifact, not application code.

Three structurally different answers to this question:

> How should the app obtain, explain, verify, and recover from the trusted KDE Wayland integration required for global activation and best-effort text insertion?

Run from the repository root:

```bash
bun prototypes/integration-permissions-prototype/server.ts
```

Then open <http://localhost:4174/?variant=A&scenario=first-run>.

## Variants

- `?variant=A` — Guided Trust: complete a short, explicit setup before first use.
- `?variant=B` — Integration Center: manage permissions and recovery from one status-first settings page.
- `?variant=C` — In Context: ask only when a feature first needs access, with recovery anchored in the tray.

Use the floating bottom switcher or the left/right arrow keys to compare variants. Use the Scenario Lab to inspect first run, healthy use, denial, damaged restore state, explicit revocation, portal restart, lock gating, and unverified delivery.

