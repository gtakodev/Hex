// THROWAWAY PROTOTYPE: three UI directions, switchable with ?variant=.

const variants = [
  { key: "A", name: "Native Quiet" },
  { key: "B", name: "Signal Deck" },
  { key: "C", name: "Text Workshop" },
  { key: "D", name: "Quiet Signal" },
]

const views = ["settings", "vocabulary", "history"]

const stateCatalog = {
  idle: {
    short: "Ready",
    title: "Ready for dictation",
    detail: "Hold Super+Space or press Super+Shift+Space to lock.",
    tone: "idle",
    queue: 0,
  },
  hold: {
    short: "Hold",
    title: "Listening while held",
    detail: "Release Super+Space to finish. Escape cancels.",
    tone: "recording",
    queue: 1,
  },
  locked: {
    short: "Locked",
    title: "Locked Dictation",
    detail: "Press Super+Shift+Space again to finish. Escape cancels.",
    tone: "locked",
    queue: 1,
  },
  accepted: {
    short: "Accepted",
    title: "Recording accepted",
    detail: "Your speech joined the recognition queue.",
    tone: "processing",
    queue: 2,
  },
  processing: {
    short: "Processing",
    title: "Turning speech into text",
    detail: "Recognizing now, with two recordings waiting.",
    tone: "processing",
    queue: 3,
  },
  cancelled: {
    short: "Cancelled",
    title: "Dictation cancelled",
    detail: "Audio deleted. Nothing was added to history.",
    tone: "cancelled",
    queue: 0,
  },
  delivered: {
    short: "Delivered",
    title: "Inserted in Kate",
    detail: "Your text was delivered to the original target.",
    tone: "success",
    queue: 0,
  },
  fallback: {
    short: "Fallback",
    title: "Copied for you",
    detail: "Kate was no longer available. Paste when ready.",
    tone: "fallback",
    queue: 0,
  },
  busy: {
    short: "Busy",
    title: "Dictation queue is full",
    detail: "Wait for one result, then try the shortcut again.",
    tone: "warning",
    queue: 3,
  },
  failure: {
    short: "Failure",
    title: "Microphone unavailable",
    detail: "Capture stopped and partial audio was deleted.",
    tone: "danger",
    queue: 0,
  },
}

const demoHistory = [
  {
    app: "Kate",
    time: "11:42",
    duration: "18 sec",
    language: "English",
    text: "Keep the queue bounded so a long recognition job cannot make the desktop feel stuck.",
  },
  {
    app: "Firefox",
    time: "11:08",
    duration: "9 sec",
    language: "French",
    text: "Je vais verifier la proposition, puis je reviens vers toi avec quelques remarques.",
  },
  {
    app: "Konsole",
    time: "Yesterday",
    duration: "6 sec",
    language: "English",
    text: "Explain why the worker should be disposable after the warm period.",
  },
]

const iconPaths = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4M8.5 21h7"/>',
  settings: '<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.86 2.86-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.6v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.88.34l-.06.06-2.86-2.86.06-.06A1.7 1.7 0 0 0 4.1 15a1.7 1.7 0 0 0-1.6-1H2.4v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06L6.56 4.2l.06.06A1.7 1.7 0 0 0 8.5 4.6a1.7 1.7 0 0 0 1.1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.86 2.86-.06.06A1.7 1.7 0 0 0 19 9a1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.1 1Z"/>',
  vocabulary: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20M8 7h8M8 11h5"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  warning: '<path d="M10.3 3.7 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M22 12h-3M12 22v-3M2 12h3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="m9 18 6-6-6-6"/>',
}

const app = document.querySelector("#app")
let vocabularyType = "hints"

function icon(name, className = "") {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] ?? iconPaths.mic}</svg>`
}

function hexMark(className = "") {
  return `
    <svg class="hex-mark ${className}" viewBox="0 0 36 40" aria-hidden="true">
      <path d="M18 1.5 34 10.7v18.6L18 38.5 2 29.3V10.7L18 1.5Z"/>
      <path d="M18 8.2 28.3 14v12L18 31.8 7.7 26V14L18 8.2Z"/>
      <path d="M18 15.4 22 17.7v4.6L18 24.6l-4-2.3v-4.6l4-2.3Z"/>
    </svg>`
}

function readParams() {
  const params = new URLSearchParams(window.location.search)
  const variant = variants.some((item) => item.key === params.get("variant"))
    ? params.get("variant")
    : "A"
  const view = views.includes(params.get("view")) ? params.get("view") : "settings"
  const state = stateCatalog[params.get("state")] ? params.get("state") : "hold"
  const tray = params.get("tray") === "open"

  return { variant, view, state, tray }
}

function updateParams(changes) {
  const params = new URLSearchParams(window.location.search)
  Object.entries(changes).forEach(([key, value]) => {
    if (value === null) params.delete(key)
    else params.set(key, value)
  })
  window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`)
  render()
}

function variantMeta(key) {
  return variants.find((variant) => variant.key === key) ?? variants[0]
}

function desktopPanel(current) {
  return `
    <header class="desktop-panel" aria-label="Simulated KDE desktop panel">
      <div class="desktop-left">
        <button class="panel-launcher" aria-label="Application launcher">f</button>
        <span>Workspace 1</span>
      </div>
      <button
        class="tray-trigger ${current.tray ? "is-open" : ""}"
        data-action="toggle-tray"
        aria-label="Toggle dictation tray menu"
        aria-expanded="${current.tray}"
      >
        ${hexMark()}
        <span class="tray-state-dot tone-${stateCatalog[current.state].tone}"></span>
      </button>
      <div class="desktop-right">
        <span>EN</span>
        <span class="panel-symbol">&#9679;</span>
        <span>Sat 12:07</span>
      </div>
    </header>`
}

function stateLab(current) {
  return `
    <aside class="state-lab" aria-label="Prototype state controls">
      <div class="state-lab-heading">
        <span>State Lab</span>
        <strong>${stateCatalog[current.state].short}</strong>
      </div>
      <div class="state-buttons">
        ${Object.entries(stateCatalog)
          .map(
            ([key, state]) => `
              <button
                class="state-button tone-${state.tone} ${current.state === key ? "is-active" : ""}"
                data-state="${key}"
                title="${state.title}"
              >${state.short}</button>`,
          )
          .join("")}
      </div>
      <p>Press Escape during Hold or Locked.</p>
    </aside>`
}

function prototypeSwitcher(current) {
  const meta = variantMeta(current.variant)
  return `
    <nav class="prototype-switcher" aria-label="Prototype variants">
      <span class="prototype-badge">Prototype</span>
      <button data-cycle="-1" aria-label="Previous variant">&larr;</button>
      <strong>${meta.key} <span>${meta.name}</span></strong>
      <button data-cycle="1" aria-label="Next variant">&rarr;</button>
    </nav>`
}

function queueDots(count) {
  return `
    <span class="queue-dots" aria-label="${count} queued items">
      ${[0, 1, 2]
        .map((index) => `<i class="${index < count ? "filled" : ""}"></i>`)
        .join("")}
    </span>`
}

function waveform(count = 22) {
  return `
    <span class="waveform" aria-hidden="true">
      ${Array.from({ length: count }, (_, index) => `<i style="--bar:${index}"></i>`).join("")}
    </span>`
}

function navButton(view, currentView, label, iconName) {
  return `
    <button class="nav-button ${currentView === view ? "is-active" : ""}" data-view="${view}">
      ${icon(iconName)}<span>${label}</span>
    </button>`
}

function shortcutKeys(keys) {
  return `<span class="key-group">${keys.map((key) => `<kbd>${key}</kbd>`).join("<b>+</b>")}</span>`
}

function nativeTray(current) {
  if (!current.tray) return ""
  const state = stateCatalog[current.state]
  return `
    <section class="tray-popover tray-native">
      <div class="tray-title">
        ${hexMark()}
        <div><strong>${state.title}</strong><span>${state.queue ? `${state.queue} in pipeline` : "English"}</span></div>
      </div>
      <button data-state="hold">${icon("mic")} Start Hold Dictation ${shortcutKeys(["Super", "Space"])}</button>
      <button data-state="locked">${icon("lock")} Start Locked Dictation ${shortcutKeys(["Super", "Shift", "Space"])}</button>
      <hr />
      <button data-view="history">${icon("copy")} Paste Last Transcript</button>
      <button data-view="settings">${icon("settings")} Open Dictation Settings</button>
      <hr />
      <div class="tray-language"><span>Language</span><button>EN</button><button>FR</button></div>
    </section>`
}

function nativeOverlay(current) {
  const state = stateCatalog[current.state]
  if (current.state === "idle") return ""
  return `
    <section class="status-overlay overlay-native tone-${state.tone}" role="status">
      <div class="overlay-native-symbol">
        ${state.tone === "recording" || state.tone === "locked" ? waveform(9) : icon(state.tone === "danger" || state.tone === "warning" ? "warning" : state.tone === "success" ? "check" : "mic")}
      </div>
      <div class="overlay-copy">
        <strong>${state.title}</strong>
        <span>${state.detail}</span>
      </div>
      ${state.queue ? `<div class="overlay-queue">${queueDots(state.queue)}<small>${state.queue}/3</small></div>` : ""}
    </section>`
}

function nativeSettings() {
  return `
    <section class="native-page">
      <header class="page-header">
        <div><span class="eyebrow">Preferences</span><h1>Dictation</h1></div>
        <span class="health-chip">${icon("check")} Ready</span>
      </header>

      <article class="native-section">
        <div class="section-heading"><div>${icon("target")}<h2>Activation</h2></div><p>Two shortcuts, two deliberate ways to speak.</p></div>
        <div class="shortcut-row">
          <div><span>Hold to dictate</span><small>Records only while held</small></div>
          ${shortcutKeys(["Super", "Space"])}
          <button class="quiet-button">Change</button>
        </div>
        <div class="shortcut-row">
          <div><span>Locked Dictation</span><small>Press once to start, again to finish</small></div>
          ${shortcutKeys(["Super", "Shift", "Space"])}
          <button class="quiet-button">Change</button>
        </div>
      </article>

      <article class="native-section">
        <div class="section-heading"><div>${icon("globe")}<h2>Speech</h2></div><p>Language changes live in the tray, close to the moment of use.</p></div>
        <div class="setting-row"><div><span>Recognition model</span><small>Local model, ready offline</small></div><button class="select-button">Recommended local model ${icon("arrow")}</button></div>
        <div class="setting-row"><div><span>Microphone</span><small>PipeWire input</small></div><button class="select-button">Family 17h HD Audio ${icon("arrow")}</button></div>
      </article>

      <article class="native-section inline-settings">
        <label><div>${icon("sound")}<span>Session sounds</span></div><input type="checkbox" checked /></label>
        <label><div>${icon("history")}<span>Keep text history</span></div><input type="checkbox" checked /></label>
        <label><div>${icon("copy")}<span>Clipboard fallback</span></div><input type="checkbox" checked disabled /></label>
      </article>
    </section>`
}

function vocabularyRows(className = "") {
  const rows = vocabularyType === "hints"
    ? [
        ["PipeWire", "Both", "Enabled"],
        ["sherpa-onnx", "English", "Enabled"],
        ["KDE Plasma", "Both", "Enabled"],
      ]
    : [
        ["hex app", "Hex", "Both"],
        ["way land", "Wayland", "English"],
        ["parakeet tee dee tee", "Parakeet TDT", "Both"],
      ]

  return rows
    .map(
      (row) => `
        <div class="vocabulary-row ${className}">
          <span class="row-grip">::</span>
          <strong>${row[0]}</strong>
          ${vocabularyType === "transforms" ? `<span class="transform-arrow">&rarr;</span><strong>${row[1]}</strong><span class="scope-chip">${row[2]}</span>` : `<span class="scope-chip">${row[1]}</span><span class="enabled-label">${icon("check")} ${row[2]}</span>`}
          <button aria-label="Delete entry">${icon("trash")}</button>
        </div>`,
    )
    .join("")
}

function nativeVocabulary() {
  return `
    <section class="native-page vocabulary-page">
      <header class="page-header">
        <div><span class="eyebrow">Language tools</span><h1>Custom Vocabulary</h1><p>Teach recognition what matters, then correct exact phrases.</p></div>
        <button class="primary-button">${icon("plus")} Add entry</button>
      </header>
      <div class="segmented-control">
        <button class="${vocabularyType === "hints" ? "is-active" : ""}" data-vocabulary="hints">Recognition Hints <span>3</span></button>
        <button class="${vocabularyType === "transforms" ? "is-active" : ""}" data-vocabulary="transforms">Text Transforms <span>3</span></button>
      </div>
      <div class="explanation-card">
        ${icon(vocabularyType === "hints" ? "vocabulary" : "arrow")}
        <div><strong>${vocabularyType === "hints" ? "Soft preferences, not commands" : "Exact changes after recognition"}</strong><p>${vocabularyType === "hints" ? "Hints improve the chance of hearing specialist words. They never force output." : "Transforms replace whole words or phrases once, from longest match to shortest."}</p></div>
      </div>
      <div class="vocabulary-table">
        <div class="table-caption"><span>${vocabularyType === "hints" ? "Phrase" : "Spoken form and output"}</span><span>Language</span><span>Status</span></div>
        ${vocabularyRows()}
      </div>
    </section>`
}

function nativeHistory() {
  return `
    <section class="native-page history-page">
      <header class="page-header">
        <div><span class="eyebrow">Local and text-only</span><h1>History</h1><p>Audio is deleted after recognition. The oldest text leaves automatically.</p></div>
        <button class="quiet-button">Clear history</button>
      </header>
      <label class="history-search"><span>Search transcripts</span><input aria-label="Search transcripts" placeholder="Type to filter..." /></label>
      <div class="history-list">
        ${demoHistory
          .map(
            (item, index) => `
              <article class="history-card ${index === 0 ? "is-featured" : ""}">
                <p>${item.text}</p>
                <footer><span class="app-pill">${item.app.slice(0, 1)} ${item.app}</span><span>${item.time}</span><span>${item.duration}</span><span>${item.language}</span><button>${icon("copy")} Copy</button></footer>
              </article>`,
          )
          .join("")}
      </div>
    </section>`
}

function renderVariantA(current) {
  const content = current.view === "settings" ? nativeSettings() : current.view === "vocabulary" ? nativeVocabulary() : nativeHistory()
  return `
    <div class="desktop desktop-a">
      ${desktopPanel(current)}
      ${nativeOverlay(current)}
      ${nativeTray(current)}
      <section class="app-window variant-a-window" aria-label="Native Quiet application window">
        <aside class="native-sidebar">
          <div class="brand-lockup">${hexMark()}<div><strong>Dictation</strong><span>Local voice to text</span></div></div>
          <nav>
            ${navButton("settings", current.view, "Settings", "settings")}
            ${navButton("vocabulary", current.view, "Vocabulary", "vocabulary")}
            ${navButton("history", current.view, "History", "history")}
          </nav>
          <div class="sidebar-status"><span class="status-orb"></span><div><strong>Ready offline</strong><small>Model releases in 8:42</small></div></div>
        </aside>
        <div class="native-content">${content}</div>
      </section>
      ${stateLab(current)}
      ${prototypeSwitcher(current)}
    </div>`
}

function signalTray(current) {
  if (!current.tray) return ""
  const state = stateCatalog[current.state]
  return `
    <section class="tray-popover tray-signal tone-${state.tone}">
      <div class="signal-tray-head"><span>VOICE CHANNEL</span><b>${state.short.toUpperCase()}</b></div>
      <div class="signal-tray-meter">${waveform(18)}</div>
      <strong>${state.title}</strong>
      <small>${state.detail}</small>
      <div class="signal-tray-actions"><button data-state="hold">HOLD</button><button data-state="locked">LOCK</button><button data-view="history">LAST TEXT</button></div>
    </section>`
}

function signalOverlay(current) {
  const state = stateCatalog[current.state]
  if (current.state === "idle") return ""
  const isCapture = ["hold", "locked"].includes(current.state)
  return `
    <section class="status-overlay overlay-signal tone-${state.tone}" role="status">
      <div class="signal-code">${current.state === "hold" ? "H" : current.state === "locked" ? "L" : current.state.slice(0, 2).toUpperCase()}</div>
      <div class="signal-main">
        <div><strong>${state.title}</strong><span>${state.detail}</span></div>
        ${isCapture ? waveform(26) : `<div class="progress-track"><i></i></div>`}
      </div>
      <div class="signal-queue"><small>PIPELINE</small><strong>0${state.queue}</strong></div>
    </section>`
}

function signalSettings() {
  return `
    <section class="signal-page">
      <header class="signal-page-head"><span>01 / SYSTEM</span><h1>Voice control,<br />without the cloud.</h1><p>The shell stays light. Recognition arrives only when you speak.</p></header>
      <div class="signal-grid">
        <article class="signal-module shortcut-module">
          <header><span>ACTIVATION CHANNELS</span><b>02</b></header>
          <div class="channel-row"><span class="channel-number">A</span><div><strong>Hold</strong><small>Capture follows the key</small></div>${shortcutKeys(["Super", "Space"])}</div>
          <div class="channel-row"><span class="channel-number">B</span><div><strong>Lock</strong><small>Capture spans two presses</small></div>${shortcutKeys(["Super", "Shift", "Space"])}</div>
        </article>
        <article class="signal-module resource-module">
          <header><span>RESOURCE ENVELOPE</span><b>LIVE</b></header>
          <div class="metric"><strong>64</strong><span>MiB<br />shell</span></div>
          <div class="metric-bar"><i style="width:64%"></i></div>
          <footer><span>Worker warm</span><strong>08:42</strong></footer>
        </article>
        <article class="signal-module input-module">
          <header><span>AUDIO INPUT</span><b>OK</b></header>
          <div class="input-wave">${waveform(32)}</div>
          <strong>Family 17h HD Audio</strong><small>PipeWire / 48 kHz / mono</small>
        </article>
        <article class="signal-module toggles-module">
          <header><span>BEHAVIOR</span><b>LOCAL</b></header>
          <label><span>Session sounds</span><input type="checkbox" checked /></label>
          <label><span>Text history</span><input type="checkbox" checked /></label>
          <label><span>Automatic insertion</span><input type="checkbox" checked /></label>
        </article>
      </div>
    </section>`
}

function signalVocabulary() {
  return `
    <section class="signal-page signal-vocabulary">
      <header class="signal-page-head"><span>02 / LANGUAGE SYSTEM</span><h1>Shape what<br />the engine hears.</h1><p>Hints bias recognition. Transforms deterministically shape the final text.</p></header>
      <div class="signal-vocab-layout">
        <aside class="signal-vocab-tabs">
          <button class="${vocabularyType === "hints" ? "is-active" : ""}" data-vocabulary="hints"><b>03</b><span>Recognition<br />Hints</span></button>
          <button class="${vocabularyType === "transforms" ? "is-active" : ""}" data-vocabulary="transforms"><b>03</b><span>Text<br />Transforms</span></button>
          <button class="signal-add">${icon("plus")} NEW ENTRY</button>
        </aside>
        <div class="signal-vocab-table">
          <header><span>SOURCE / OUTPUT</span><span>LANGUAGE</span><span>STATE</span></header>
          ${vocabularyRows("signal-row")}
          <div class="signal-rule-note"><span>RULE</span><p>${vocabularyType === "hints" ? "Every enabled hint reaches the runtime. The product never silently truncates your vocabulary." : "One left-to-right pass. Longest phrase wins. Replacement output is never matched again."}</p></div>
        </div>
      </div>
    </section>`
}

function signalHistory() {
  return `
    <section class="signal-page signal-history">
      <header class="signal-page-head"><span>03 / TEXT LOG</span><h1>Your words,<br />not your audio.</h1><p>Bounded local history. Source recordings are already gone.</p></header>
      <div class="signal-history-list">
        ${demoHistory
          .map(
            (item, index) => `
              <article>
                <div class="history-index">0${index + 1}</div>
                <div class="history-body"><p>${item.text}</p><footer><strong>${item.app.toUpperCase()}</strong><span>${item.time}</span><span>${item.duration}</span><span>${item.language}</span></footer></div>
                <button aria-label="Copy transcript">${icon("copy")}</button>
              </article>`,
          )
          .join("")}
      </div>
    </section>`
}

function renderVariantB(current) {
  const content = current.view === "settings" ? signalSettings() : current.view === "vocabulary" ? signalVocabulary() : signalHistory()
  return `
    <div class="desktop desktop-b">
      ${desktopPanel(current)}
      ${signalOverlay(current)}
      ${signalTray(current)}
      <section class="app-window variant-b-window" aria-label="Signal Deck application window">
        <aside class="signal-rail">
          <div class="signal-brand">${hexMark()}<span>HX<br />LOCAL</span></div>
          <nav>
            <button class="${current.view === "settings" ? "is-active" : ""}" data-view="settings"><b>01</b>${icon("settings")}<span>System</span></button>
            <button class="${current.view === "vocabulary" ? "is-active" : ""}" data-view="vocabulary"><b>02</b>${icon("vocabulary")}<span>Language</span></button>
            <button class="${current.view === "history" ? "is-active" : ""}" data-view="history"><b>03</b>${icon("history")}<span>Text Log</span></button>
          </nav>
          <div class="rail-language"><span>LANG</span><strong>EN</strong><i></i><span>FR</span></div>
        </aside>
        <div class="signal-content">${content}</div>
        <aside class="signal-status-strip">
          <span>LOCAL ONLY</span><span>QUEUE ${stateCatalog[current.state].queue}/3</span><span>WORKER ${current.state === "idle" ? "WARM" : "ACTIVE"}</span>
        </aside>
      </section>
      ${stateLab(current)}
      ${prototypeSwitcher(current)}
    </div>`
}

function workshopTray(current) {
  if (!current.tray) return ""
  const state = stateCatalog[current.state]
  return `
    <section class="tray-popover tray-workshop">
      <header>${hexMark()}<div><strong>Dictation notebook</strong><span>${state.title}</span></div></header>
      <div class="workshop-language"><span>Speaking in</span><button>English</button><button>Francais</button></div>
      <button class="workshop-last" data-view="history"><span>Last transcript</span><p>${demoHistory[0].text}</p><small>${icon("copy")} Copy again</small></button>
      <footer><button data-view="settings">Preferences</button><button data-state="locked">Start Locked</button></footer>
    </section>`
}

function workshopOverlay(current) {
  const state = stateCatalog[current.state]
  if (current.state === "idle") return ""
  return `
    <section class="status-overlay overlay-workshop tone-${state.tone}" role="status">
      <span class="workshop-state-mark">${current.state === "hold" ? "H" : current.state === "locked" ? "L" : icon(state.tone === "success" ? "check" : state.tone === "danger" ? "warning" : "mic")}</span>
      <div><span>${state.short}</span><strong>${state.title}</strong><small>${state.detail}</small></div>
      ${state.queue ? `<span class="workshop-queue"><b>${state.queue}</b> in<br />motion</span>` : ""}
    </section>`
}

function workshopSettings() {
  return `
    <section class="workshop-page">
      <header class="workshop-title"><span>Chapter one</span><h1>How dictation<br />fits your day</h1><p>A small, private tool that appears only when your hands ask for it.</p></header>
      <div class="workshop-columns">
        <aside class="chapter-index">
          <a class="is-active">Shortcuts <span>01</span></a><a>Voice and model <span>02</span></a><a>Feedback <span>03</span></a><a>Memory and history <span>04</span></a>
        </aside>
        <div class="workshop-form">
          <article class="workshop-setting featured-setting">
            <span class="setting-number">01</span>
            <div><h2>Speak while you hold</h2><p>Best for a sentence or a quick thought. Let go when the words are complete.</p></div>
            ${shortcutKeys(["Super", "Space"])}
          </article>
          <article class="workshop-setting">
            <span class="setting-number">02</span>
            <div><h2>Lock for a longer passage</h2><p>Press once to begin and once more to finish. Escape always cancels active capture.</p></div>
            ${shortcutKeys(["Super", "Shift", "Space"])}
          </article>
          <div class="workshop-small-settings">
            <label><span>Hear session cues</span><input type="checkbox" checked /></label>
            <label><span>Keep recent text</span><input type="checkbox" checked /></label>
            <label><span>Release model after</span><button>10 minutes</button></label>
          </div>
        </div>
      </div>
    </section>`
}

function workshopVocabulary() {
  return `
    <section class="workshop-page workshop-vocabulary">
      <header class="workshop-title"><span>Your language shelf</span><h1>Words worth<br />recognizing</h1><p>One vocabulary for English, French, and the terms that travel between both.</p></header>
      <div class="workshop-vocab-canvas">
        <nav class="workshop-vocab-tabs">
          <button class="${vocabularyType === "hints" ? "is-active" : ""}" data-vocabulary="hints"><span>Recognition Hints</span><small>Help the model listen</small><b>03</b></button>
          <button class="${vocabularyType === "transforms" ? "is-active" : ""}" data-vocabulary="transforms"><span>Text Transforms</span><small>Shape the final words</small><b>03</b></button>
        </nav>
        <div class="workshop-vocab-list">
          <header><p>${vocabularyType === "hints" ? "Hints are gentle nudges. They help with names and specialist terms without forcing the transcript." : "Transforms are exact. A complete word or phrase changes once after recognition."}</p><button>${icon("plus")} Add a ${vocabularyType === "hints" ? "hint" : "transform"}</button></header>
          ${vocabularyRows("workshop-row")}
        </div>
      </div>
    </section>`
}

function workshopHistory() {
  return `
    <section class="workshop-page workshop-history">
      <header class="workshop-title"><span>Recent pages</span><h1>A short memory<br />of your words</h1><p>Text stays on this computer. Audio never joins the archive.</p></header>
      <div class="workshop-history-layout">
        <aside><strong>Today</strong><span>2 passages</span><strong>Yesterday</strong><span>1 passage</span><strong>Retention</strong><span>50 most recent</span></aside>
        <div class="workshop-passages">
          ${demoHistory
            .map(
              (item, index) => `
                <article>
                  <header><span>${index + 1}</span><div><strong>${item.app}</strong><small>${item.time} / ${item.language}</small></div><button>${icon("copy")}</button></header>
                  <p>${item.text}</p>
                  <footer>${item.duration} of speech</footer>
                </article>`,
            )
            .join("")}
        </div>
      </div>
    </section>`
}

function renderVariantC(current) {
  const content = current.view === "settings" ? workshopSettings() : current.view === "vocabulary" ? workshopVocabulary() : workshopHistory()
  return `
    <div class="desktop desktop-c">
      ${desktopPanel(current)}
      ${workshopOverlay(current)}
      ${workshopTray(current)}
      <section class="app-window variant-c-window" aria-label="Text Workshop application window">
        <header class="workshop-header">
          <div class="workshop-brand">${hexMark()}<strong>Fieldnote</strong><span>Private dictation</span></div>
          <nav>
            <button class="${current.view === "settings" ? "is-active" : ""}" data-view="settings">Preferences</button>
            <button class="${current.view === "vocabulary" ? "is-active" : ""}" data-view="vocabulary">Vocabulary</button>
            <button class="${current.view === "history" ? "is-active" : ""}" data-view="history">History</button>
          </nav>
          <button class="language-bookmark">EN <span>/</span> FR</button>
        </header>
        <div class="workshop-content">${content}</div>
        <footer class="workshop-footer"><span>LOCAL BY DESIGN</span><span>Audio deleted after transcription</span><span>Model warm for 08:42</span></footer>
      </section>
      ${stateLab(current)}
      ${prototypeSwitcher(current)}
    </div>`
}

function hybridDesktopPanel(current) {
  const state = stateCatalog[current.state]
  const badge = state.queue > 1
    ? `<span class="hybrid-tray-count tone-${state.tone}">${state.queue}</span>`
    : current.state === "idle"
      ? ""
      : `<span class="hybrid-tray-dot tone-${state.tone}"></span>`

  return `
    <header class="desktop-panel" aria-label="Simulated KDE desktop panel">
      <div class="desktop-left">
        <button class="panel-launcher" aria-label="Application launcher">f</button>
        <span>Workspace 1</span>
      </div>
      <button
        class="tray-trigger hybrid-tray-trigger ${current.tray ? "is-open" : ""} ${current.state === "delivered" ? "is-delivered" : ""}"
        data-action="toggle-tray"
        aria-label="Toggle dictation tray menu"
        aria-expanded="${current.tray}"
      >
        ${hexMark()}
        ${badge}
      </button>
      <div class="desktop-right">
        <span>EN</span>
        <span class="panel-symbol">&#9679;</span>
        <span>Sat 12:07</span>
      </div>
    </header>`
}

function hybridOverlay(current) {
  const state = stateCatalog[current.state]
  const isCapture = ["hold", "locked"].includes(current.state)

  if (isCapture) {
    return `
      <section class="status-overlay overlay-hybrid is-capturing" role="status" aria-label="${state.title}">
        ${waveform(12)}
        ${current.state === "locked" ? `<span class="hybrid-lock">${icon("lock")}</span>` : ""}
      </section>`
  }

  if (current.state === "accepted") {
    return `
      <section class="status-overlay overlay-hybrid is-accepted" role="status" aria-label="Recording accepted">
        <span class="accepted-dot"></span>
      </section>`
  }

  if (current.state === "cancelled") {
    return `
      <section class="status-overlay overlay-hybrid is-cancelled" role="status" aria-label="Dictation cancelled">
        <span class="cancel-mark"></span>
      </section>`
  }

  if (current.state === "busy") {
    return `
      <section class="status-overlay overlay-hybrid is-busy" role="status" aria-label="Dictation queue is full">
        <span class="full-queue"><i></i><i></i><i></i></span>
      </section>`
  }

  return ""
}

function hybridNotification(current) {
  if (current.state === "fallback") {
    return `
      <section class="native-system-notification" role="status">
        <span class="system-notification-icon is-fallback">${icon("copy")}</span>
        <div><small>Dictation</small><strong>Copied to clipboard</strong><span>Paste when ready.</span></div>
        <button aria-label="Dismiss notification">&times;</button>
      </section>`
  }

  if (current.state === "failure") {
    return `
      <section class="native-system-notification" role="alert">
        <span class="system-notification-icon is-failure">${icon("warning")}</span>
        <div><small>Dictation</small><strong>Microphone unavailable</strong><span>Capture stopped safely.</span></div>
        <button aria-label="Dismiss notification">&times;</button>
      </section>`
  }

  return ""
}

function hybridTray(current) {
  if (!current.tray) return ""
  const state = stateCatalog[current.state]

  return `
    <section class="tray-popover tray-hybrid">
      <div class="hybrid-tray-title">
        ${hexMark()}
        <div><strong>Dictation</strong><span>${state.queue ? `${state.queue} in pipeline` : state.short}</span></div>
        <i class="tone-${state.tone}"></i>
      </div>
      <button data-state="hold">${icon("mic")}<span>Hold Dictation</span>${shortcutKeys(["Super", "Space"])}</button>
      <button data-state="locked">${icon("lock")}<span>Locked Dictation</span>${shortcutKeys(["Super", "Shift", "Space"])}</button>
      <hr />
      <button data-view="history">${icon("copy")}<span>Paste Last Transcript</span></button>
      <button data-view="settings">${icon("settings")}<span>Open Settings</span></button>
      <hr />
      <div class="hybrid-language"><span>LANGUAGE</span><button class="is-active">EN</button><button>FR</button></div>
    </section>`
}

function renderVariantD(current) {
  const content = current.view === "settings" ? nativeSettings() : current.view === "vocabulary" ? nativeVocabulary() : nativeHistory()
  return `
    <div class="desktop desktop-d">
      ${hybridDesktopPanel(current)}
      ${hybridOverlay(current)}
      ${hybridNotification(current)}
      ${hybridTray(current)}
      <section class="app-window variant-d-window" aria-label="Quiet Signal application window">
        <aside class="native-sidebar">
          <div class="brand-lockup">${hexMark()}<div><strong>Dictation</strong><span>LOCAL VOICE / TEXT</span></div></div>
          <nav>
            ${navButton("settings", current.view, "Settings", "settings")}
            ${navButton("vocabulary", current.view, "Vocabulary", "vocabulary")}
            ${navButton("history", current.view, "History", "history")}
          </nav>
          <div class="sidebar-status"><span class="status-orb"></span><div><strong>READY OFFLINE</strong><small>Worker warm 08:42</small></div></div>
        </aside>
        <div class="native-content">${content}</div>
        <footer class="hybrid-footer"><span>LOCAL ONLY</span><span>QUEUE ${stateCatalog[current.state].queue}/3</span><span>AUDIO DISCARDED</span></footer>
      </section>
      ${stateLab(current)}
      ${prototypeSwitcher(current)}
    </div>`
}

function render() {
  const current = readParams()
  document.body.dataset.variant = current.variant
  app.innerHTML = current.variant === "A"
    ? renderVariantA(current)
    : current.variant === "B"
      ? renderVariantB(current)
      : current.variant === "C"
        ? renderVariantC(current)
        : renderVariantD(current)
}

function cycleVariant(direction) {
  const current = readParams()
  const index = variants.findIndex((variant) => variant.key === current.variant)
  const next = variants[(index + direction + variants.length) % variants.length]
  updateParams({ variant: next.key })
}

app.addEventListener("click", (event) => {
  const target = event.target.closest("button, [data-view]")
  if (!target) return

  if (target.dataset.cycle) cycleVariant(Number(target.dataset.cycle))
  if (target.dataset.variant) updateParams({ variant: target.dataset.variant })
  if (target.dataset.view) updateParams({ view: target.dataset.view, tray: null })
  if (target.dataset.state) updateParams({ state: target.dataset.state })
  if (target.dataset.vocabulary) {
    vocabularyType = target.dataset.vocabulary
    render()
  }
  if (target.dataset.action === "toggle-tray") {
    updateParams({ tray: readParams().tray ? null : "open" })
  }
})

window.addEventListener("keydown", (event) => {
  const tag = document.activeElement?.tagName
  const isEditing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag) || document.activeElement?.isContentEditable
  if (isEditing) return

  if (event.key === "ArrowLeft") cycleVariant(-1)
  if (event.key === "ArrowRight") cycleVariant(1)
  if (event.key === "Escape" && ["hold", "locked"].includes(readParams().state)) {
    updateParams({ state: "cancelled" })
  }
})

window.addEventListener("popstate", render)
render()
