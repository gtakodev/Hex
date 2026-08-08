// THROWAWAY PROTOTYPE: three permission/recovery flows, switchable with ?variant=.

const variants = [
  { key: "A", name: "Guided Trust" },
  { key: "B", name: "Integration Center" },
  { key: "C", name: "In Context" },
]

const scenarios = {
  "first-run": {
    label: "First run",
    tone: "neutral",
    summary: "Neither KDE permission has been requested.",
    shortcuts: "not-requested",
    insertion: "not-requested",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "none",
  },
  ready: {
    label: "Ready",
    tone: "success",
    summary: "Both integrations restored silently with fresh rolling tokens.",
    shortcuts: "ready",
    insertion: "ready",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "fresh",
  },
  denied: {
    label: "Permission denied",
    tone: "danger",
    summary: "Keyboard control was denied; recognition still works and results remain recoverable.",
    shortcuts: "ready",
    insertion: "denied",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "discarded",
  },
  "damaged-token": {
    label: "Restore state damaged",
    tone: "warning",
    summary: "KDE rejected the saved restore token before a session could be created.",
    shortcuts: "ready",
    insertion: "repairable",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "invalid",
  },
  revoked: {
    label: "Access revoked",
    tone: "danger",
    summary: "KDE no longer grants keyboard control. The live app has stopped automatic delivery.",
    shortcuts: "ready",
    insertion: "revoked",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "discarded",
  },
  "portal-restart": {
    label: "Desktop service restarting",
    tone: "warning",
    summary: "The portal bus owner disappeared. Capture and delivery are closed until both sessions rebuild.",
    shortcuts: "reconnecting",
    insertion: "reconnecting",
    lock: "unknown",
    clipboard: "unavailable",
    token: "held",
  },
  locked: {
    label: "Screen locked",
    tone: "warning",
    summary: "Keyboard control remains authorized, but delivery is blocked independently while lock state is not unlocked.",
    shortcuts: "suspended",
    insertion: "gated",
    lock: "locked",
    clipboard: "private-mode",
    token: "fresh",
  },
  "unverified-delivery": {
    label: "Paste sent",
    tone: "info",
    summary: "The balanced Ctrl+V chord was submitted without transport error; the app cannot inspect the target or confirm its text changed.",
    shortcuts: "ready",
    insertion: "submitted",
    lock: "unlocked",
    clipboard: "private-mode",
    token: "fresh",
  },
}

const icons = {
  hex: '<path d="M12 2.2 20.5 7v10L12 21.8 3.5 17V7L12 2.2Z"/><path d="m8.3 9.9 3.7-2.1 3.7 2.1v4.2L12 16.2l-3.7-2.1V9.9Z"/>',
  key: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h7M17 14h.01"/>',
  keyboard: '<path d="M7 14a4 4 0 1 1 3.5-2H21v4h-3v2h-3v-2h-4.5A4 4 0 0 1 7 14Z"/>',
  shield: '<path d="M12 3 20 6v5c0 5.1-3.4 8.7-8 10-4.6-1.3-8-4.9-8-10V6l8-3Z"/><path d="m8.5 12 2.3 2.3 4.8-5"/>',
  warning: '<path d="M10.3 3.7 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m7 7 10 10M17 7 7 17"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 9h6M9 13h6M9 17h4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  arrow: '<path d="m9 18 6-6-6-6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  tray: '<path d="M4 5h16v11H4zM8 20h8M12 16v4"/><path d="M8 10h8"/>',
}

const statusMeta = {
  "not-requested": { label: "Not set up", tone: "neutral" },
  ready: { label: "Ready", tone: "success" },
  denied: { label: "Denied", tone: "danger" },
  repairable: { label: "Needs repair", tone: "warning" },
  revoked: { label: "Revoked", tone: "danger" },
  reconnecting: { label: "Reconnecting", tone: "warning" },
  suspended: { label: "Paused", tone: "warning" },
  gated: { label: "Blocked while locked", tone: "warning" },
  submitted: { label: "Submitted, not verified", tone: "info" },
}

function icon(name, className = "") {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
}

function currentState() {
  const params = new URLSearchParams(window.location.search)
  const variant = variants.some((item) => item.key === params.get("variant"))
    ? params.get("variant")
    : "A"
  const scenario = scenarios[params.get("scenario")] ? params.get("scenario") : "first-run"
  const step = ["intro", "shortcuts", "insertion", "check"].includes(params.get("step"))
    ? params.get("step")
    : "intro"
  return { variant, scenario, step }
}

function updateParams(changes) {
  const params = new URLSearchParams(window.location.search)
  Object.entries(changes).forEach(([key, value]) => params.set(key, value))
  window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`)
  render()
}

function shell(content, current, options = {}) {
  const scenario = scenarios[current.scenario]
  return `
    <div class="desktop tone-${scenario.tone}">
      <header class="plasma-panel">
        <div class="panel-start"><button class="fedora-dot">f</button><span>Workspace 1</span></div>
        <div class="panel-tray">
          <span>EN</span><button class="tray-mark">${icon("hex")}<i></i></button><span>Sat 14:32</span>
        </div>
      </header>
      ${options.notification ?? ""}
      <section class="app-window">
        <aside class="sidebar">
          <div class="brand">${icon("hex")}<div><strong>Quiet Signal</strong><span>Local dictation</span></div></div>
          <nav>
            <button>${icon("key")} Shortcuts</button>
            <button class="active">${icon("shield")} Integration</button>
            <button>${icon("clipboard")} History</button>
          </nav>
          <div class="privacy-note">${icon("shield")}<span>Audio stays on this computer and is deleted after recognition.</span></div>
        </aside>
        <main class="content">${content}</main>
      </section>
      ${scenarioLab(current)}
      ${prototypeSwitcher(current)}
    </div>`
}

function scenarioLab(current) {
  const scenario = scenarios[current.scenario]
  return `
    <aside class="scenario-lab">
      <div class="lab-heading"><span>Scenario Lab</span><strong class="tone-${scenario.tone}">${scenario.label}</strong></div>
      <div class="scenario-buttons">
        ${Object.entries(scenarios).map(([key, value]) => `
          <button data-scenario="${key}" class="${current.scenario === key ? "active" : ""}">${value.label}</button>
        `).join("")}
      </div>
      <dl>
        <div><dt>Shortcuts</dt><dd>${statusMeta[scenario.shortcuts].label}</dd></div>
        <div><dt>Insertion</dt><dd>${statusMeta[scenario.insertion].label}</dd></div>
        <div><dt>Lock state</dt><dd>${scenario.lock}</dd></div>
        <div><dt>Restore token</dt><dd>${scenario.token}</dd></div>
      </dl>
    </aside>`
}

function prototypeSwitcher(current) {
  const meta = variants.find((item) => item.key === current.variant)
  return `
    <nav class="prototype-switcher" aria-label="Prototype variants">
      <span class="prototype-badge">Prototype</span>
      <button data-cycle="-1" aria-label="Previous variant">&larr;</button>
      <strong>${meta.key}<span>${meta.name}</span></strong>
      <button data-cycle="1" aria-label="Next variant">&rarr;</button>
    </nav>`
}

function statusPill(status) {
  const meta = statusMeta[status]
  return `<span class="status-pill tone-${meta.tone}"><i></i>${meta.label}</span>`
}

function scenarioBanner(scenario) {
  if (scenario.tone === "success" || scenario.tone === "neutral") return ""
  const action = {
    denied: "Open KDE permission settings",
    repairable: "Reset saved access",
    revoked: "Request access again",
    reconnecting: "Waiting for desktop service…",
    gated: "Delivery resumes after unlock",
    submitted: "Open History",
  }[scenario.insertion]
  return `
    <div class="scenario-banner tone-${scenario.tone}">
      ${icon(scenario.tone === "danger" || scenario.tone === "warning" ? "warning" : "info")}
      <div><strong>${scenario.label}</strong><span>${scenario.summary}</span></div>
      <button>${action}</button>
    </div>`
}

function trustDisclosure() {
  return `
    <div class="trust-disclosure">
      <div class="trust-title">${icon("shield")}<div><strong>This is broad keyboard control</strong><span>KDE cannot limit it to editable fields.</span></div></div>
      <ul>
        <li><span>${icon("keyboard")}</span><div><strong>Keyboard only</strong><small>No screen, pointer, camera, or network access is requested.</small></div></li>
        <li><span>${icon("lock")}</span><div><strong>Password fields are not detectable</strong><small>The portal accepts typing there, so never trigger dictation for a secret. Delivery is blocked while the session is locking, locked, or unknown.</small></div></li>
        <li><span>${icon("clipboard")}</span><div><strong>Every result is placed on the clipboard first</strong><small>A KDE private hint keeps it out of Klipper history, but other clipboard readers may still see it.</small></div></li>
      </ul>
    </div>`
}

function guidedVariant(current) {
  const scenario = scenarios[current.scenario]
  const steps = [
    ["intro", "Understand"],
    ["shortcuts", "Activate"],
    ["insertion", "Insert text"],
    ["check", "Check"],
  ]
  const stepIndex = steps.findIndex(([key]) => key === current.step)
  let body = ""

  if (current.step === "intro") {
    body = `
      <div class="wizard-copy">
        <span class="eyebrow">Before first dictation</span>
        <h1>Let Quiet Signal work outside its own window</h1>
        <p class="lede">Two KDE approvals let your shortcuts work everywhere and let a finished Transcript make one best-effort paste into whatever has focus.</p>
        ${trustDisclosure()}
        <div class="wizard-actions"><span>About 1 minute · You can revoke either permission in KDE</span><button class="primary" data-step="shortcuts">Continue</button></div>
      </div>`
  } else if (current.step === "shortcuts") {
    body = `
      <div class="wizard-copy">
        <span class="eyebrow">Step 1 of 2</span>
        <h1>Allow global dictation shortcuts</h1>
        <p class="lede">KDE will show a system dialog for the Hold and Lock shortcuts. Quiet Signal never monitors all keyboard activity.</p>
        <div class="permission-card">
          <div class="permission-symbol">${icon("key")}</div>
          <div><strong>Global Shortcuts</strong><p>Starts Hold or Locked Dictation from any app. A separate bundled helper owns Escape only during active capture.</p></div>
          ${statusPill(scenario.shortcuts)}
        </div>
        <div class="system-dialog"><span>KDE system dialog opens next</span><small>Review the shortcut names and approve them in Plasma.</small></div>
        <div class="wizard-actions"><button class="text-button" data-step="intro">Back</button><button class="primary" data-step="insertion">Open KDE dialog</button></div>
      </div>`
  } else if (current.step === "insertion") {
    body = `
      <div class="wizard-copy">
        <span class="eyebrow">Step 2 of 2</span>
        <h1>Allow one best-effort paste</h1>
        <p class="lede">KDE calls this “Remote Desktop.” Quiet Signal requests keyboard and clipboard access only—never the screen or pointer.</p>
        ${trustDisclosure()}
        <div class="permission-card compact">
          <div class="permission-symbol">${icon("keyboard")}</div>
          <div><strong>Keyboard + Clipboard</strong><p>The focused object receives one Ctrl+V attempt. Quiet Signal cannot inspect it or confirm that text appeared.</p></div>
          ${statusPill(scenario.insertion)}
        </div>
        <div class="wizard-actions"><button class="text-button" data-step="shortcuts">Back</button><button class="primary" data-step="check">Open KDE dialog</button></div>
      </div>`
  } else {
    body = `
      <div class="wizard-copy">
        <span class="eyebrow">Integration check</span>
        <h1>${scenario.tone === "success" ? "Ready to dictate" : scenario.label}</h1>
        <p class="lede">${scenario.summary}</p>
        ${scenarioBanner(scenario)}
        <div class="check-grid">
          <div>${icon("key")}<span>Hold and Lock shortcuts</span>${statusPill(scenario.shortcuts)}</div>
          <div>${icon("keyboard")}<span>Best-effort insertion</span>${statusPill(scenario.insertion)}</div>
          <div>${icon("lock")}<span>Independent lock gate</span><b>${scenario.lock === "unlocked" ? "Observing" : "Blocked"}</b></div>
          <div>${icon("clipboard")}<span>Clipboard recovery</span><b>${scenario.clipboard === "private-mode" ? "Klipper-suppressed" : "Unavailable"}</b></div>
        </div>
        <details><summary>What Quiet Signal can and cannot verify</summary><p>A submitted paste chord is counted as delivery, not proof of insertion. Your Transcript always remains in History and on the clipboard for manual recovery.</p></details>
        <div class="wizard-actions"><button class="text-button" data-step="intro">Review explanation</button><button class="primary">Finish</button></div>
      </div>`
  }

  const content = `
    <div class="wizard-shell">
      <div class="wizard-steps">
        <span class="eyebrow">Trusted integration setup</span>
        ${steps.map(([key, label], index) => `<button data-step="${key}" class="${current.step === key ? "active" : ""} ${index < stepIndex ? "done" : ""}"><i>${index < stepIndex ? "✓" : index + 1}</i><span>${label}</span></button>`).join("")}
        <div class="wizard-footnote">Nothing is sent to a cloud service. These permissions belong to KDE and can be removed there.</div>
      </div>
      <div class="wizard-stage">${body}</div>
    </div>`
  return shell(content, current)
}

function integrationCard(iconName, title, description, status, actions) {
  return `
    <article class="integration-card">
      <div class="integration-card-title"><span class="card-icon">${icon(iconName)}</span><div><h2>${title}</h2><p>${description}</p></div>${statusPill(status)}</div>
      <div class="integration-details">${actions}</div>
    </article>`
}

function centerVariant(current) {
  const scenario = scenarios[current.scenario]
  const content = `
    <header class="page-header">
      <div><span class="eyebrow">Settings</span><h1>Desktop integration</h1><p>See exactly what KDE allows and repair one capability without resetting the other.</p></div>
      <button class="quiet-button">Run all checks</button>
    </header>
    ${scenarioBanner(scenario)}
    <div class="health-overview">
      <div class="health-score tone-${scenario.tone}"><strong>${scenario.tone === "success" ? "2 / 2" : scenario.tone === "neutral" ? "0 / 2" : "Attention"}</strong><span>Capabilities ready</span></div>
      <div><strong>${scenario.label}</strong><span>${scenario.summary}</span></div>
    </div>
    <section class="integration-grid">
      ${integrationCard("key", "Global activation", "Hold, Lock, and capture-only Escape", scenario.shortcuts, `
        <dl><div><dt>Scope</dt><dd>Named shortcuts only</dd></div><div><dt>Identity</dt><dd>Main app + bundled Escape helper</dd></div></dl>
        <div class="card-actions"><button class="quiet-button">Test shortcuts</button><button class="quiet-button">${scenario.shortcuts === "ready" ? "Open in KDE" : "Set up"}</button></div>
      `)}
      ${integrationCard("keyboard", "Text insertion", "Keyboard-only Remote Desktop + Clipboard", scenario.insertion, `
        <dl><div><dt>Requested</dt><dd>Keyboard and clipboard</dd></div><div><dt>Not requested</dt><dd>Screen and pointer</dd></div><div><dt>Restore token</dt><dd>${scenario.token}</dd></div></dl>
        <div class="card-actions"><button class="quiet-button">Explain access</button><button class="quiet-button">${["denied", "revoked", "repairable"].includes(scenario.insertion) ? "Repair" : "Open in KDE"}</button></div>
      `)}
    </section>
    <section class="boundary-panel">
      <div class="boundary-title"><div>${icon("shield")}<h2>Safety boundaries</h2></div><button class="text-button">Full explanation</button></div>
      <div class="boundary-grid">
        <div>${icon("lock")}<strong>Lock gate</strong><span>Never insert while locking, locked, or unknown.</span></div>
        <div>${icon("clipboard")}<strong>Clipboard recovery</strong><span>Results stay copyable; KDE's private hint suppresses Klipper history.</span></div>
        <div>${icon("info")}<strong>No insertion proof</strong><span>A sent Ctrl+V chord cannot confirm that the focused object changed.</span></div>
      </div>
    </section>
    <section class="event-log"><div><span>Latest integration event</span><strong>${scenario.label}</strong></div><code>restore=${scenario.token} · lock=${scenario.lock} · clipboard=${scenario.clipboard}</code></section>`
  return shell(content, current)
}

function contextualNotice(current) {
  const scenario = scenarios[current.scenario]
  if (current.scenario === "first-run") return `
    <section class="context-card">
      <span class="context-icon">${icon("key")}</span>
      <div><span class="eyebrow">Hold shortcut</span><h2>Make dictation available everywhere?</h2><p>KDE will ask to register only the Hold and Lock shortcuts. Escape is captured only while recording.</p></div>
      <div class="context-actions"><button class="text-button">Not now</button><button class="primary">Set up shortcuts</button></div>
    </section>`

  if (current.scenario === "ready") return `
    <section class="context-card success-card">
      <span class="context-icon">${icon("check")}</span>
      <div><span class="eyebrow">Restored silently</span><h2>Ready for dictation</h2><p>KDE returned fresh rolling access. There is nothing to approve again.</p></div>
      <div class="mini-status">${statusPill("ready")}</div>
    </section>`

  if (current.scenario === "unverified-delivery") return `
    <section class="context-card info-card">
      <span class="context-icon">${icon("clipboard")}</span>
      <div><span class="eyebrow">Transcript saved</span><h2>Paste sent · recovery is ready</h2><p>Quiet Signal sent one Ctrl+V to the object focused at delivery time. It cannot confirm the text appeared.</p></div>
      <div class="context-actions"><button class="text-button">Open History</button><button class="primary">Copy again</button></div>
    </section>`

  if (current.scenario === "locked") return `
    <section class="context-card warning-card">
      <span class="context-icon">${icon("lock")}</span>
      <div><span class="eyebrow">Delivery held</span><h2>Unlock before pasting</h2><p>Your Transcript is safe in History. Quiet Signal will not insert while lock state is locked or uncertain, and it will not retry automatically.</p></div>
      <div class="context-actions"><button class="primary">Open History</button></div>
    </section>`

  const action = current.scenario === "portal-restart" ? "Wait for KDE" : current.scenario === "damaged-token" ? "Reset and ask again" : "Request access again"
  return `
    <section class="context-card danger-card">
      <span class="context-icon">${icon(current.scenario === "portal-restart" ? "refresh" : "warning")}</span>
      <div><span class="eyebrow">Automatic insertion unavailable</span><h2>${scenario.label}</h2><p>${scenario.summary} Dictation can still produce a Transcript for manual paste.</p></div>
      <div class="context-actions"><button class="text-button">Keep manual only</button><button class="primary">${action}</button></div>
    </section>`
}

function contextVariant(current) {
  const scenario = scenarios[current.scenario]
  const notification = current.scenario === "unverified-delivery" ? `
    <aside class="native-notification">
      <span>${icon("clipboard")}</span><div><strong>Paste sent</strong><p>Transcript saved to History and clipboard.</p></div><button>Open History</button>
    </aside>` : current.scenario === "portal-restart" ? `
    <aside class="native-notification tone-warning">
      <span>${icon("refresh")}</span><div><strong>Desktop integration paused</strong><p>Waiting for KDE services before dictation can resume.</p></div>
    </aside>` : ""

  const content = `
    <header class="page-header compact-header">
      <div><span class="eyebrow">Settings</span><h1>Dictation</h1><p>Permissions appear only when the related action needs them.</p></div>
      ${statusPill(scenario.shortcuts === "ready" && ["ready", "submitted", "gated"].includes(scenario.insertion) ? "ready" : scenario.insertion)}
    </header>
    <section class="ordinary-settings">
      <div><span>${icon("key")}</span><p><strong>Hold to dictate</strong><small>Records only while held</small></p><kbd>Super + Space</kbd><button class="quiet-button">Change</button></div>
      <div><span>${icon("lock")}</span><p><strong>Locked Dictation</strong><small>Press once to start, again to finish</small></p><kbd>Super + Shift + Space</kbd><button class="quiet-button">Change</button></div>
    </section>
    <div class="context-stage">
      <div class="focus-simulation">
        <span class="eyebrow">Simulated focused app</span>
        <div class="fake-editor"><span>Message</span><p>Let’s make the recovery behavior predictable.<i></i></p></div>
        <div class="tray-popover">
          <div>${icon("hex")}<strong>Quiet Signal</strong>${statusPill(scenario.insertion)}</div>
          <button>${icon("clipboard")} Paste last Transcript</button>
          <button>${icon("shield")} Integration details</button>
        </div>
      </div>
      ${contextualNotice(current)}
    </div>
    <details class="small-disclosure"><summary>Why KDE calls insertion “Remote Desktop”</summary>${trustDisclosure()}</details>`
  return shell(content, current, { notification })
}

function render() {
  const current = currentState()
  const renderVariant = { A: guidedVariant, B: centerVariant, C: contextVariant }[current.variant]
  document.querySelector("#app").innerHTML = renderVariant(current)
}

document.addEventListener("click", (event) => {
  const cycle = event.target.closest("[data-cycle]")
  if (cycle) {
    const current = currentState()
    const index = variants.findIndex((variant) => variant.key === current.variant)
    const next = (index + Number(cycle.dataset.cycle) + variants.length) % variants.length
    updateParams({ variant: variants[next].key })
    return
  }

  const scenario = event.target.closest("[data-scenario]")
  if (scenario) {
    updateParams({ scenario: scenario.dataset.scenario })
    return
  }

  const step = event.target.closest("[data-step]")
  if (step) updateParams({ step: step.dataset.step })
})

document.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return
  if (event.target.matches("input, textarea, [contenteditable]")) return
  const current = currentState()
  const index = variants.findIndex((variant) => variant.key === current.variant)
  const direction = event.key === "ArrowRight" ? 1 : -1
  const next = (index + direction + variants.length) % variants.length
  updateParams({ variant: variants[next].key })
})

window.addEventListener("popstate", render)
render()

