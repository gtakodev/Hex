# Linux Experience Prototype

> THROWAWAY PROTOTYPE: this is a discussion artifact, not application code.

Three structurally different answers and one feedback-driven hybrid to this question:

> What should the tray, transient status overlay, settings, Custom Vocabulary editor, and text-history experience look and feel like when Hex's interaction language is adapted into a distinctive native KDE/Linux product rather than copied pixel for pixel?

Run it from the repository root:

```bash
bun prototypes/linux-experience-prototype/server.ts
```

Then open <http://localhost:4173/?variant=D>.

## Directions

- `?variant=A` - Native Quiet: a calm KDE utility with a conventional sidebar.
- `?variant=B` - Signal Deck: a status-first control surface with operational detail.
- `?variant=C` - Text Workshop: an editorial workspace centered on words and rules.
- `?variant=D` - Quiet Signal: A's structure and placement, B's visual language, and terse state feedback.

Use the bottom switcher or the left/right arrow keys to compare directions. Use the State Lab to inspect every transient state. Escape changes an active Hold or Locked Dictation preview to Cancelled.

The useful verdict can combine parts, for example: "A's settings hierarchy, B's overlay, and C's vocabulary editor."
