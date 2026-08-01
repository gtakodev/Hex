# Lightweight Linux UI foundations

**Research date:** 2026-08-01

**Target:** Fedora 44, KDE Plasma, native Wayland

**Decision:** Advance Qt 6, Qt Quick/QML, Kirigami, and LayerShellQt to a measured validation spike. Do not finalize the foundation until that spike proves the resource budget and KWin behavior.

## Decision summary

Use a thin C++ Qt shell with:

- `QSystemTrayIcon` for the StatusNotifierItem-compatible tray entry;
- one Qt Quick/QML capsule window integrated with KWin through KDE's `LayerShellQt`;
- Kirigami and Qt Quick Controls for settings, Custom Vocabulary, and history windows;
- `QSettings` for small preferences and Qt SQL's SQLite driver for structured local history and vocabulary;
- Qt's translation and accessibility facilities; and
- RPM/system Qt and KDE Frameworks packages rather than a bundled UI runtime for the first Fedora-only build.

This is the strongest fit because it is the only shortlisted path that combines KDE's UI toolkit and design guidance with a KDE-maintained layer-shell adapter for `QWindow`. Fedora 44 packages all four relevant foundations: Qt 6.11.1, Qt Declarative 6.11.1, Kirigami 6.28.0, and LayerShellQt 6.7.3. The proposed capsule therefore does not need a second windowing toolkit or an application-owned Wayland protocol implementation.

The recommendation is conditional. There are no comparable measurements proving that any candidate, including Qt, keeps the resident shell below 100 MiB. Issue #11 should remain open until equivalent release builds are measured under the benchmark contract in this report.

The fallback order is:

1. **Slint with Rust**, if a capped spike first proves StatusNotifierItem and layer-shell behavior on KWin and then materially improves measured resource use. Slint has a direct tray component, animation, accessibility properties, and a small native-language surface, but no documented first-party layer-shell API.
2. **GTK4**, if a GTK-specific product reason outweighs the weaker KDE fit. GTK4 has strong accessibility and a Fedora-packaged layer-shell library, but no GTK4 tray API; the application must select and own a separate StatusNotifierItem implementation.
3. **Electron/OpenWhispr**, as a functional and measurement baseline only. It demonstrates the required interaction shape, but its web UI and Wayland window workarounds do not satisfy the desired KDE-native foundation.

Qt Widgets is not a separate foundation choice. If Qt Quick fails the budget, a Qt Widgets settings-window variant can be measured while retaining Qt, `QSystemTrayIcon`, and LayerShellQt. A hybrid should not be introduced preemptively because it adds another UI construction path without evidence that it helps.

## Hard requirements

The foundation must support all of the following on the target system:

- An idle resident shell under 100 MiB, with the shell boundary and metric defined below.
- A Plasma tray entry with state, actions, tooltip/title, and an accessible name.
- A transparent, animated, bottom-centered capsule that stays above ordinary windows without reserving desktop space or taking keyboard focus.
- Settings, Custom Vocabulary, and history windows created on demand and destroyed when closed, rather than retained as hidden windows.
- A Breeze-consistent KDE appearance, system color scheme, scale, fonts, input behavior, and reduced-motion behavior.
- Keyboard and assistive-technology access to every persistent control, including high-contrast and screen-reader checks.
- Extractable, plural-aware localized strings.
- Local settings and structured history/vocabulary persistence under XDG locations.
- A maintainable Fedora packaging and update path with license obligations recorded.

## Shortlist

| Foundation | KDE fit | Tray | Capsule on KWin Wayland | Accessibility and localization | Fedora 44 packaging | Resource evidence | Disposition |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Qt 6 + QML + Kirigami | Strongest: KDE framework, HIG, theme and platform integration | `QSystemTrayIcon` supports Linux StatusNotifierItem hosts including KDE | KDE `LayerShellQt` configures a `QWindow`; Qt Quick supplies transparency and animation | Qt Quick accessible roles, Qt accessibility bridge, Qt Linguist | First-party Fedora packages for the complete path | Unknown until measured; QML engine remains part of the resident capsule shell | **Recommended validation candidate** |
| Slint 1.17.1 + Rust | Fluent is now the default style; an optional Qt style/backend improves Qt theme fidelity but also loads Qt and does not provide Kirigami semantics | `SystemTrayIcon`, added in 1.17.0, uses StatusNotifierItem/AppIndicator on Linux | Standard windows expose frameless, transparent, and always-on-top behavior only where the window manager supports it; no documented layer-shell path | Explicit accessible roles/live regions; gettext or bundled translations | No Slint package found in Fedora package search; build/vendor through Cargo | Unknown and renderer/backend-sensitive | **Conditional challenger** |
| GTK 4 | Can follow KDE's GTK/Breeze theme bridge, but remains GTK rather than a KDE framework | No GTK4 tray API; deprecated `GtkStatusIcon` belongs to GTK3, so a separate SNI implementation is required | `gtk4-layer-shell` supports KDE Plasma and is packaged by Fedora | Mature GTK accessible controls and AT integration; gettext/GIO stack | GTK 4.22.4 and `gtk4-layer-shell` 1.3.0 are packaged | Unknown until measured | **Reserve, not preferred** |
| Electron / OpenWhispr | Web-rendered controls do not follow Kirigami or KDE control behavior | Electron `Tray` works; OpenWhispr implements it | Transparent/always-on-top browser windows exist, but Electron cannot inspect or set global coordinates on Wayland; OpenWhispr carries platform-specific window configuration | Chromium accessibility plus app-owned web localization | Application bundles Electron/Chromium through its packaging toolchain | Unknown; all Chromium/Node child processes must be counted | **Baseline only** |

No row receives a memory estimate. Package size, language reputation, and process architecture are not substitutes for resident-memory measurements on the target computer.

### Runtime, persistence, and license comparison

| Foundation | Practical application runtime | Local persistence | License and distribution consequence |
| --- | --- | --- | --- |
| Qt | C++ is the narrowest supported host for the recommended Qt/KDE APIs; QML remains resident because the capsule uses it | `QSettings` for preferences and Qt SQL/SQLite for history and vocabulary, placed under XDG directories | Qt module LGPL/GPL or commercial terms plus KDE Framework module terms; a system-linked RPM needs a complete module-level compliance review |
| Slint | Rust is the preferred host for this spike; C++ is also first-class. Winit/renderer and optional Qt backend choices produce distinct runtime profiles | Host-side XDG path handling and a Rust SQLite crate; Slint does not own the data layer | GPLv3, royalty-free desktop/mobile/web license with required attribution, or commercial license; no Fedora Slint runtime package |
| GTK4 | C, C++, and Rust are viable over the native GTK library; language choice does not remove the separate tray seam | GSettings for preferences and SQLite for history/vocabulary under XDG directories | GTK LGPL-2.1-or-later and `gtk4-layer-shell` MIT; the still-unselected tray component adds another license decision |
| Electron | JavaScript/TypeScript in Node and Chromium main/renderer/helper processes | Electron's user-data path for configuration and a Node SQLite dependency for structured data; large history should follow XDG data/state placement | Electron and OpenWhispr are MIT; the bundled runtime and dependency inventory ship with the application |

## Candidate analysis

### Qt 6, Qt Quick/QML, and Kirigami

#### Integration fit

`QSystemTrayIcon` explicitly supports Linux desktops that implement the D-Bus StatusNotifierItem specification and names KDE among the tested desktop environments. The QML `Window` type exposes visibility, flags, and color; Qt Quick supplies declarative animations. KDE's `LayerShellQt::Window` attaches to a `QWindow` and exposes anchors, margins, layer, exclusive zone, keyboard interactivity, output, and scope.

The capsule should be the only layer-shell surface. The validation spike should start with a bottom anchor, no horizontal anchor so KWin centers it, zero exclusive zone, no keyboard interactivity, and a top or overlay layer chosen by observed fullscreen behavior. Regular settings, vocabulary, and history windows should remain normal XDG toplevels so KWin controls focus, placement, task switching, and decorations normally.

Kirigami is a KDE Framework designed around the KDE Human Interface Guidelines. It provides the strongest route to system colors, metrics, layout behavior, and a recognizable Plasma application. This is more than applying a Breeze-like stylesheet to controls from another toolkit.

#### Lifecycle and persistence

The tray and capsule require a Qt event loop and QML engine for the life of the shell. That cost cannot be made lazy. The larger windows can still be lazy: create their QML component and model on first open, then destroy both on close. Do not use permanently loaded pages or hidden windows merely to make reopening faster until measurements justify that tradeoff.

Keep durable application state outside window objects. `QSettings` is suitable for small settings. The Qt SQL SQLite driver is suitable for history and vocabulary records; the eventual schema and retention policy belong to the architecture decision, not the UI toolkit decision. Store files in the appropriate XDG config, data, state, and cache directories instead of assuming macOS-style paths.

#### Accessibility and localization

Qt's platform accessibility bridge and Qt Quick's `Accessible` attached properties cover standard controls and custom roles. Kirigami/Qt Quick Controls reduce the number of custom controls, but the custom capsule still needs an explicit role, name, state text, focus policy, and reduced-motion behavior. Validate with Orca and the Linux accessibility bus; API presence alone is not acceptance evidence.

Qt's CMake translation tooling extracts source strings and builds Qt Linguist catalogs. The spike should include one non-English pseudo/fixture locale so string extraction, expansion, plural handling, tray text, and QML loading are exercised before the foundation is accepted.

#### Packaging and licensing

Fedora 44 supplies Qt Base, Qt Declarative, Kirigami, and LayerShellQt. A system-package RPM is the narrowest initial packaging path and permits security fixes to flow through Fedora. Record exact runtime dependencies with the benchmark because a package's installed footprint and a process's resident memory answer different questions.

Qt offers commercial and open-source licensing; applicable Qt modules are available under LGPLv3/GPL terms. Kirigami and LayerShellQt have their own KDE Framework license metadata. The application is MIT, so the packaging ticket must verify dynamic-linking, relinking/source-offer, notices, and all transitive module obligations rather than treating "Qt is LGPL" as a complete review.

#### Main risks to prove

- The Qt Quick engine, scene graph, tray's Qt Widgets dependency, Kirigami imports, and graphics driver may or may not fit the idle shell budget.
- Closing a QML window does not by itself prove that component instances, models, image caches, or scene-graph resources were released.
- KWin behavior must be checked across panels, multiple outputs and scale factors, virtual desktops, overview mode, fullscreen applications, screen lock, display hotplug, and Plasma restart.
- A non-focusable capsule can conflict with interactive controls or screen-reader announcements; the experience contract must decide whether interaction belongs in the capsule or tray/settings surfaces.

### Slint 1.17.1 with Rust

Slint is the serious challenger because its UI language, Rust and C++ bindings, renderer choices, animation system, accessibility properties, translation tooling, and new `SystemTrayIcon` cover much of the product without a browser runtime. On Linux the tray component uses StatusNotifierItem/AppIndicator over D-Bus, matching Plasma's tray protocol.

The blocker is the capsule contract. Slint's documented `Window` supports transparent backgrounds, no frame, and `always-on-top`, but documents that always-on-top depends on window-manager support. Its public Rust platform interface permits a custom `Platform`/`WindowAdapter`; that makes layer-shell integration possible in principle, not a supported application-level recipe. Owning a custom Wayland adapter, event integration, renderer surface, accessibility bridge, and lifecycle is too much foundation code for this application unless a spike proves a substantially narrower seam.

Slint 1.16 changed the desktop default to the Winit backend and the default widget style to Fluent. A Qt backend/style remains available, but selecting it to gain KDE theme fidelity brings Qt back into the process while still lacking Kirigami and LayerShellQt integration at the Slint window level. Both backend configurations would have to be named and measured; "Slint" is not one resource profile.

Top-level components can be created on demand from Rust. Do not model lazy windows as conditional children in a retained component: Slint 1.17 changed `if` and `for` elements to instantiate eagerly. Host-side Rust can use an SQLite crate and XDG-aware paths; persistence is not a Slint feature and must be designed separately.

Accessibility roles, labels, values, actions, and live regions are present, as are gettext and bundled translation workflows. Their presence still requires an Orca/AT-SPI test on the chosen Linux backend, especially for a custom window adapter and live capsule status.

Fedora's package search returns no Slint package. A Fedora RPM would therefore build the Rust dependencies and ship the resulting application artifacts rather than depend on a distro Slint runtime. Slint's framework is triple-licensed under GPLv3, a royalty-free desktop/mobile/web license, or a commercial license. For a non-GPL application, the royalty-free license requires the `AboutSlint` widget or a public attribution badge. Select and record the license before implementation.

### GTK4

GTK4 is credible for ordinary windows. Standard GTK controls have built-in accessibility implementations, the toolkit follows system font and accessibility settings, gettext is conventional, GSettings covers small preferences, and SQLite is readily available from C, C++, or Rust. Fedora 44 packages GTK 4.22.4.

The desktop integration is split across additional components. GTK4 removed the GTK3-era `GtkStatusIcon`; its GTK3 documentation marks that API deprecated. Hex would need to implement StatusNotifierItem over D-Bus or select another maintained tray library and accept that library's lifecycle, accessibility, and license terms. `gtk4-layer-shell` provides the required layer-shell bridge, says it supports KDE Plasma, is MIT-licensed, and is packaged by Fedora 44 at 1.3.0. It is nevertheless a third-party GTK library rather than part of GTK itself.

KDE supplies `kde-gtk-config` and Breeze GTK theming, so a GTK application can fit the user's colors and broad visual theme. It will not gain Kirigami navigation, KDE component behavior, or a first-party KDE application API. GTK's accessibility advantage is real, but it does not remove the need to test a custom layer-shell capsule and separately implemented tray.

GTK is LGPL-2.1-or-later and `gtk4-layer-shell` is MIT. The unknown tray dependency must be selected before licensing or packaging can be considered complete. Given the target is explicitly KDE and Qt has fewer cross-project seams, GTK is a reserve rather than a co-equal recommendation.

### Electron and OpenWhispr baseline

Electron supplies a tray API, transparent/frameless and always-on-top window options, Chromium accessibility, and established application packaging. OpenWhispr's current codebase demonstrates an Electron/React tray and a platform-specific overlay/window configuration, making it useful evidence for product behavior and a useful executable baseline.

It does not resolve the native Wayland contract. Electron documents that Wayland prohibits reading or programmatically changing global window coordinates. OpenWhispr's window configuration contains OS-specific window types and stacking choices rather than a KDE layer-shell integration. The controls remain HTML/CSS rather than Kirigami components.

Electron's documented process model includes main and renderer processes and may include utility/GPU helpers. Every app-owned process must be included in the measurement boundary. No memory number is asserted here; an installed OpenWhispr build should be measured with the same tooling if it is used as the baseline. Electron and OpenWhispr are MIT-licensed, but packaged Chromium/Node and JavaScript dependencies still need a generated third-party license inventory.

Electron exposes an application user-data directory suitable for configuration. Structured history and vocabulary would still require an application-selected SQLite/Node data layer, explicit XDG data/state placement, migration logic, and packaging of any native dependency. Electron therefore offers storage choices, not a first-party persistence model.

## Proposed Qt validation architecture

Keep the validation implementation deliberately small:

1. Start one C++ application process and create the tray without creating a normal window.
2. Load only the QML needed for the capsule. Keep recognition engines and models out of the UI-shell fixture.
3. Attach the capsule's `QWindow` to LayerShellQt. Use no exclusive zone and no keyboard focus; test top versus overlay layer instead of silently depending on `WindowStaysOnTopHint`.
4. Expose plain C++ state/actions to QML. Do not put recognition, persistence transactions, or process supervision in QML.
5. Instantiate one representative settings/history/vocabulary window only when requested. Destroy its component, model, and database query state on close.
6. Include real tray menu updates, one animated capsule state sequence, a fixed-size history fixture, translation catalogs, and accessibility metadata. Empty windows would produce misleading measurements.

This is a validation shape, not the final architecture. Issue #16 must decide process isolation, state ownership, model lifecycle, crash recovery, and persistence boundaries after the toolkit is chosen.

## Resource benchmark contract

### Measurement boundary

Treat the **UI shell** as every process and helper required to keep the tray available and show the capsule, settings, vocabulary, and history fixtures. Launch each candidate in its own user cgroup and enumerate descendants for every sample. Renderer, GPU, crash-handler, portal helper, or other app-spawned processes count. A recognition/model service may be excluded only if it is a separately controlled process and is absent for every candidate; record that exclusion prominently.

To honor the existing wording, use aggregate application-owned RSS as the provisional under-100 MiB gate for the steady tray-only state. Aggregate RSS can double-count shared pages, so also record PSS and private memory for interpretation. If issue #15 chooses PSS as the actual product gate, it must explicitly change the requirement rather than switch metrics after seeing results.

For every process, collect `/proc/<pid>/smaps_rollup` values for RSS, PSS, `Private_Clean`, `Private_Dirty`, and swap. Also record cgroup `memory.current`, `memory.peak`, and relevant `memory.stat` fields. Preserve the process tree with each result. Do not compare a one-process candidate's RSS with only Electron's main process.

### Equivalent builds and environment

- Use stripped release builds with debug symbols stored separately.
- Run native Wayland and record the actual backend; an unnoticed XWayland fallback invalidates the integration comparison.
- Use the same Fedora 44 installation, KWin session, hardware, display layout/scales, Breeze theme, locale, assets, fixture data, and animation timing.
- Record exact package, compiler, framework, renderer/backend, Mesa/driver, kernel, and KWin versions.
- Run at least five times after a session warm-up and report every run plus median and range. Keep cold-start and warm-start results separate.
- Disable unrelated user applications and allow an identical settling interval. Do not drop system caches selectively for one candidate.

### State sequence

Measure all candidates at the same checkpoints:

1. Process start to tray availability, then tray-only at 60 seconds and five minutes.
2. First capsule creation, peak during its animation, settled visible state, and hidden state after destruction.
3. One hundred show/animate/hide capsule cycles, followed by a five-minute settling period.
4. First open, populated steady state, close/destruction, and five-minute post-close state for settings, Custom Vocabulary, and history separately.
5. History with the fixed representative row count and vocabulary with the fixed representative entry count from the UX fixture.
6. Repeated open/close cycles for each on-demand window, followed by a 30-minute tray-only idle run.
7. Plasma restart, display hotplug/scale change, sleep/resume, and target-process restart for integration recovery; resource snapshots before and after each recovery.

The result must show whether memory returns to a stable plateau after transient surfaces are destroyed. Allocator caching may prevent a return to the original byte count, so judge repeated cycles by a stable plateau and absence of monotonic growth, not one exact post-close sample.

### Other measurements

Memory is a gate, not the whole decision. Also capture:

- startup time to usable tray and first-use latency to a visible capsule;
- idle CPU time, wakeups, and any periodic polling in tray-only and capsule-hidden states;
- frame pacing and missed frames during the representative animation at each target scale;
- installed and downloadable package footprint, separated into app-owned and already-installed system dependencies;
- compositor/KWin RSS and available per-process GPU allocation or buffer evidence before and during the capsule, clearly separated from application RSS;
- behavior with one and multiple panels, multiple displays, mixed scaling, virtual desktops, overview, fullscreen apps, lock screen, and reduced motion;
- keyboard traversal, focus restoration, high contrast, 200% scale, Orca announcements, accessible live status, and tray naming; and
- localization expansion, right-to-left layout, plurals, tray strings, and persistence path behavior under a second locale.

### Candidate gates

A candidate advances only if it:

- satisfies tray and capsule behavior through supported or narrowly owned integration code on KWin Wayland;
- meets the chosen under-100 MiB steady-shell metric with all required processes included;
- shows no monotonic retained-memory growth across the lifecycle sequence;
- meets the KDE appearance, reduced-motion, accessibility, and localization checks;
- can destroy on-demand window resources without losing durable state; and
- has an accepted Fedora packaging and license path.

Do not trade a failed integration gate for a lower memory result. A standard always-on-top window that KWin can place unpredictably is not equivalent to the required capsule.

## Risks and open decisions

- **Memory metric:** Issue #15 must confirm whether aggregate RSS remains the literal gate or whether PSS becomes the product criterion. Both should always be published.
- **Shell boundary:** Issue #16 must decide whether audio/activation supervision is part of the resident shell. Recognition model memory should be separately attributable even if it is later in the same process.
- **Capsule interaction:** A keyboard-noninteractive layer surface cannot host normal keyboard interactions. The UX work must define whether the capsule is status-only, pointer-interactive, or paired with another accessible announcement/control path.
- **Layer policy:** Top versus overlay layer, panel avoidance, fullscreen visibility, lock-screen suppression, output selection, and multi-panel margins need explicit acceptance decisions.
- **Lazy UI:** Hiding a window is not resource release. Each toolkit spike must destroy the view/model and prove stabilization after close.
- **Toolkit updates:** Fedora package versions and upstream behavior will move. Pin the measured environment and rerun the gate after major Qt/KDE/Slint/GTK or graphics-stack changes.
- **Licensing:** This report identifies upstream terms but is not legal advice. The packaging decision must inventory exact linked modules and shipped assets.

## Recommended issue-map changes

Create one new decision-support ticket: **Build and benchmark equivalent Fedora UI-shell spikes**.

Suggested edges:

- Issue #6 and issue #7 block the new spike: this research supplies the shortlist, while #7 supplies a frozen interaction and data fixture.
- The new spike blocks issue #11: #11 chooses the foundation from measured results and records the accepted backend, renderer, package versions, and license route.
- Issue #11 then informs #14 and #16: packaging and process/resource lifecycle depend on the selected foundation.

Recommended additions to existing issue outcomes:

- **#7:** publish exact tray states, capsule geometry/animation/reduced-motion behavior, window fixtures, row counts, and accessibility intent without choosing a toolkit.
- **#11:** require the raw benchmark artifacts, native-Wayland proof, integration gate results, and license selection; do not accept framework reputation or external memory anecdotes.
- **#12:** add the capsule's layer, focus, activation, output, fullscreen, panel, lock-screen, and fallback contract to the broader KDE Wayland decision.
- **#14:** choose system RPM dependencies versus vendoring/bundling and record the effect on installation, updates, rollback, and license notices.
- **#15:** define the under-100 MiB metric and shell boundary, and incorporate every state and accessibility/integration check from the benchmark contract.
- **#16:** require explicit ownership and destruction rules for windows, models, QML/Slint/GTK component graphs, persistence connections, helpers, and recognition services.

These are recommendations only; this research branch does not edit the issue map.

## Primary sources

### Qt, KDE, and Fedora

- [Qt `QSystemTrayIcon`](https://doc.qt.io/qt-6/qsystemtrayicon.html)
- [Qt Quick `Window`](https://doc.qt.io/qt-6/qml-qtquick-window.html)
- [Qt Quick animations](https://doc.qt.io/qt-6/qtquick-statesanimations-animations.html)
- [Qt accessibility overview](https://doc.qt.io/qt-6/accessible.html) and [QML `Accessible`](https://doc.qt.io/qt-6/qml-qtquick-accessible.html)
- [Qt translation CMake API](https://doc.qt.io/qt-6/qtlinguist-cmake-qt-add-translations.html)
- [Qt `QSettings`](https://doc.qt.io/qt-6/qsettings.html) and [Qt SQL](https://doc.qt.io/qt-6/qtsql-index.html)
- [Qt licensing](https://doc.qt.io/qt-6/licensing.html)
- [KDE Kirigami developer documentation](https://develop.kde.org/frameworks/kirigami/) and [API](https://api.kde.org/kirigami-index.html)
- [LayerShellQt `Window` interface](https://github.com/KDE/layer-shell-qt/blob/master/src/interfaces/window.h)
- [KWin layer-shell integration](https://github.com/KDE/kwin/blob/master/src/layershellv1integration.cpp)
- Fedora packages: [Qt Base](https://packages.fedoraproject.org/pkgs/qt6-qtbase/qt6-qtbase/), [Qt Declarative](https://packages.fedoraproject.org/pkgs/qt6-qtdeclarative/qt6-qtdeclarative/), [Kirigami](https://packages.fedoraproject.org/pkgs/kf6-kirigami/kf6-kirigami/), and [LayerShellQt](https://packages.fedoraproject.org/pkgs/layer-shell-qt/layer-shell-qt/)

### Slint

- [Slint 1.17.1 release](https://github.com/slint-ui/slint/releases/tag/v1.17.1) and [1.17 changelog](https://github.com/slint-ui/slint/blob/v1.17.1/CHANGELOG.md#1170---2026-06-24)
- [Slint `SystemTrayIcon`](https://docs.slint.dev/latest/docs/slint/reference/window/systemtrayicon/)
- [Slint `Window`](https://docs.slint.dev/latest/docs/slint/reference/window/window/)
- [Slint common accessibility properties](https://docs.slint.dev/latest/docs/slint/reference/common/#accessibility-properties)
- [Slint translation guide at 1.17.1](https://github.com/slint-ui/slint/blob/v1.17.1/docs/astro/src/content/docs/guide/development/translations.mdx)
- [Slint platform customization](https://docs.rs/slint/1.17.1/slint/platform/trait.Platform.html)
- [Slint framework licensing at 1.17.1](https://github.com/slint-ui/slint/blob/v1.17.1/LICENSE.md)
- [Fedora package search for Slint](https://packages.fedoraproject.org/search?query=slint)

### GTK

- [GTK4 accessibility](https://docs.gtk.org/gtk4/section-accessibility.html)
- [Deprecated GTK3 `GtkStatusIcon`](https://docs.gtk.org/gtk3/class.StatusIcon.html)
- [`gtk4-layer-shell`](https://github.com/wmww/gtk4-layer-shell)
- [GTK4 `GtkRevealer`](https://docs.gtk.org/gtk4/class.Revealer.html) and [`gtk-enable-animations`](https://docs.gtk.org/gtk4/property.Settings.gtk-enable-animations.html)
- [GIO `GSettings`](https://docs.gtk.org/gio/class.Settings.html)
- Fedora packages: [GTK4](https://packages.fedoraproject.org/pkgs/gtk4/gtk4/), [`gtk4-layer-shell`](https://packages.fedoraproject.org/pkgs/gtk4-layer-shell/gtk4-layer-shell/), [`kde-gtk-config`](https://packages.fedoraproject.org/pkgs/kde-gtk-config/kde-gtk-config/), and [Breeze GTK](https://packages.fedoraproject.org/pkgs/breeze-gtk/breeze-gtk/)

### Electron and OpenWhispr

- [Electron `Tray`](https://www.electronjs.org/docs/latest/api/tray)
- [Electron `app.getPath`](https://www.electronjs.org/docs/latest/api/app#appgetpathname)
- [Electron `BrowserWindow`](https://www.electronjs.org/docs/latest/api/browser-window) and [`BaseWindow` Wayland coordinate limitation](https://www.electronjs.org/docs/latest/api/base-window#wingetbounds)
- [Electron process model](https://www.electronjs.org/docs/latest/tutorial/process-model)
- [Electron accessibility](https://www.electronjs.org/docs/latest/tutorial/accessibility)
- [Electron packaging tutorial](https://www.electronjs.org/docs/latest/tutorial/tutorial-packaging)
- OpenWhispr snapshot: [package/runtime](https://github.com/OpenWhispr/openwhispr/blob/bf8b7e0b4e1de0c9779c63f4752bd80bdd39ee2c/package.json), [tray](https://github.com/OpenWhispr/openwhispr/blob/bf8b7e0b4e1de0c9779c63f4752bd80bdd39ee2c/src/helpers/tray.js), and [window configuration](https://github.com/OpenWhispr/openwhispr/blob/bf8b7e0b4e1de0c9779c63f4752bd80bdd39ee2c/src/helpers/windowConfig.js)

### Cross-desktop storage

- [XDG Base Directory Specification](https://specifications.freedesktop.org/basedir-spec/latest/)
