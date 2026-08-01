# KDE Plasma Wayland dictation integration

**Status:** Decision research for issue [#4](https://github.com/gtakodev/Hex/issues/4)  
**Researched:** 2026-08-01  
**Target:** Fedora 44, KDE Plasma Wayland, one trusted local user and one machine

## Decision

Use supported desktop portals for the first implementation:

1. Use the XDG **Global Shortcuts portal** for activation. Its `Activated` and
   `Deactivated` signals provide the key-down/key-up pair needed for hold, tap,
   and double-tap-lock semantics.
2. Keep a keyboard-only XDG **Remote Desktop portal** session while Hex is
   running. On Fedora 44, first try direct Unicode insertion by sending a press
   and release through `NotifyKeyboardKeysym` for each Unicode scalar value.
3. Request the **Clipboard portal** on that same session and use
   `SetSelection` plus a synthetic paste chord when direct keysyms do not work
   in the focused target.
4. Request `persist_mode=2`, save the returned rolling `restore_token`, and
   create and restore a new session at every launch. The permission can persist;
   the D-Bus session and input connection cannot.
5. Do not use `ConnectToEIS` in the Fedora 44 implementation. Calling it makes
   the `Notify*` methods unavailable, while Fedora 44's libei 1.5/KWin 6.7.3
   combination supports keycodes but not libei text events.

This is the smallest supported design that meets activation semantics and has
a credible path across native Wayland and XWayland without a root helper. It
requires one initial, explicit remote-control consent. KDE can restore that
permission without another dialog, while showing a notification and a Remote
Control status item.

There is **no API that can guarantee insertion into every object described as
an editable field**. Wayland does not expose another client's focus or widget
tree, applications own their editing and paste behavior, and secure/other-seat
contexts have separate boundaries. The portal design sends normal-looking
keyboard events to whatever has focus; compatibility must be established with
the prototype matrix below.

## Fedora 44 Baseline

The Fedora `f44` package branches contained these versions at the research
date:

| Component | Fedora 44 version | Consequence |
|---|---:|---|
| [KWin](https://src.fedoraproject.org/rpms/kwin/blob/f44/f/kwin.spec) | 6.7.3 | Global shortcut routing, portal fake-input backend, and direct Unicode keysym mapping are present. |
| [xdg-desktop-portal-kde](https://src.fedoraproject.org/rpms/xdg-desktop-portal-kde/blob/f44/f/xdg-desktop-portal-kde.spec) | 6.7.3 | Global Shortcuts v2, Remote Desktop v2, Clipboard v1, and restore support are present. |
| [xdg-desktop-portal](https://src.fedoraproject.org/rpms/xdg-desktop-portal/blob/f44/f/xdg-desktop-portal.spec) | 1.22.1 | Persistent restore tokens and the host app registry are present. |
| [libei](https://src.fedoraproject.org/rpms/libei/blob/f44/f/libei.spec) | 1.5.0 | Keyboard keycodes and an XKB keymap are available; direct UTF-8 text events are not. |
| [Fcitx 5](https://src.fedoraproject.org/rpms/fcitx5/blob/f44/f/fcitx5.spec) | 5.1.21 | A custom addon can commit text to Fcitx input contexts if the user selects Fcitx as Plasma's virtual keyboard. |
| [KF6 KGlobalAccel](https://src.fedoraproject.org/rpms/kf6-kglobalaccel/blob/f44/f/kf6-kglobalaccel.spec) | 6.28.0 | The KDE-native alternative has a public press/release signal. |

Fedora updates Plasma during a release. An implementation ticket must check
installed portal interface versions and package versions at runtime rather
than assuming this exact snapshot forever.

## Global Activation

### Supported choices

| Mechanism | Global press and release? | Permission and lifetime | Decision |
|---|---|---|---|
| XDG Global Shortcuts portal | **Yes.** The public interface defines [`Activated` and `Deactivated`](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.GlobalShortcuts.html#signals). KDE 6.7.3 forwards KGlobalAccel's [`globalShortcutPressed` and `globalShortcutReleased`](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/globalshortcuts.cpp#L353-400). | A dialog is normally shown for a new binding. KDE stores accepted (and denied-but-unassigned) shortcut IDs and does not prompt again for returning IDs ([binding code](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/globalshortcuts.cpp#L244-333)). Recreate the session each launch. | **Recommended.** Public, cross-desktop API with the exact semantics required. |
| KF6 `KGlobalAccel` | **Yes.** `globalShortcutActiveChanged(action, active)` explicitly means active on press and inactive on release ([API header](https://invent.kde.org/frameworks/kglobalaccel/-/blob/ec71bdec7b5adfe995bdec78aa2fc5e970d229b9/src/kglobalaccel.h#L340-361)). | No portal prompt. The binding is stored in KDE global-shortcut configuration and remains user-configurable. Native KDE/Qt dependency. | Supported KDE-only alternative, not the default. |
| KWin accessibility `KeyboardMonitor` | Technically yes: its `KeyEvent` identifies release and is emitted for every watched key ([interface](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/src/org.freedesktop.a11y.xml#L101-117)). | KWin 6.7.3 authorizes only the owner of `org.gnome.Orca.KeyboardMonitor` and rejects other callers as not screen readers ([permission check](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/src/a11ykeyboardmonitor.cpp#L184-196)). | **Unavailable to Hex.** Claiming Orca's name would be impersonation, not an API strategy. |
| `/dev/input/event*` via evdev/libinput | Yes. Linux `EV_KEY` values are 1 for down, 0 for up, and 2 for repeat ([kernel event-code docs](https://docs.kernel.org/input/event-codes.html#ev-key)). | Requires access to physical input devices, normally reserved for the compositor/root/seat manager. It observes password and lock-screen typing too. | Reject for a normal desktop app. |
| KWin script `ShortcutHandler` | No release callback. It exposes only [`activated`](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/src/scripting/shortcuthandler.h#L19-93). | Installed KWin script, compositor-local. | Cannot implement hold. |
| X11 grabs, XTest, `xdotool` | Not across native Wayland clients. Core Wayland sends a key only while the client's surface is active ([`wl_keyboard.key`](https://gitlab.freedesktop.org/wayland/wayland/-/blob/5a819837646842aa74cb0a1b3c74d2fe14694ac6/protocol/wayland.xml#L2573-2699)). | Confined to X/XWayland behavior and not a supported native-Wayland global monitor. | Reject. |

### Required activation details

- Install a stable reverse-DNS `.desktop` ID and use the same ID for all portal
  calls. The Global Shortcuts portal rejects a host caller with no app ID
  ([frontend check](https://github.com/flatpak/xdg-desktop-portal/blob/8558c706dde3699a6580cc9cab0c5f52554e39e0/desktop-portal/global-shortcuts.c#L218-L242)).
- Prefer launching/autostarting through the desktop so the process is in a
  standardized `app-<ApplicationID>-...` systemd scope. Fedora 44 also has the
  [`org.freedesktop.host.portal.Registry.Register`](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.host.portal.Registry.html)
  fallback for a host app, but the portal documentation says this registry is
  expected to be deprecated. Registration must happen before any other portal
  call and be repeated after a portal restart.
- Bind a chord containing a non-modifier key. KDE handles modifier-only
  shortcuts on release by synthesizing the shortcut press as release begins
  ([registry state machine](https://invent.kde.org/plasma/kglobalacceld/-/blob/a8d4d6d47176173983d29730afa9ae5e68f7f794/src/globalshortcutsregistry.cpp#L500-528)),
  so a modifier-only binding cannot provide meaningful press-and-hold timing.
- Measure double taps with Hex's monotonic clock when signals arrive. On
  Wayland, kglobalacceld 6.7.3 emits a timestamp of zero
  ([source](https://invent.kde.org/plasma/kglobalacceld/-/blob/a8d4d6d47176173983d29730afa9ae5e68f7f794/src/component.cpp#L180-202)),
  even though the portal field is documented as a millisecond timestamp.
- Treat `Activated` as down and `Deactivated` as up. Ignore duplicate state
  transitions. Implement double-tap lock from two completed tap cycles; key
  repeat is not needed and is not exposed by the portal interface.
- Do not promise lock-screen activation. KWin has an integration test that
  verifies ordinary global keyboard shortcuts are disabled while locked
  ([test](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/autotests/integration/lockscreen.cpp#L704-752)).

## Text Insertion

### 1. Remote Desktop `NotifyKeyboardKeysym`: primary

The [Remote Desktop portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.RemoteDesktop.html)
offers keyboard-only sessions and both keycode and keysym press/release calls.
It does not require screen capture.

For Fedora 44 KDE, the keysym path is more capable than its name suggests:

- xdg-desktop-portal-kde forwards `NotifyKeyboardKeysym` to KWin
  ([portal backend](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/remotedesktop.cpp#L424-454)).
- KWin maps an existing keysym to the current keymap, or temporarily creates a
  keymap entry for an unmapped keysym, sends the key, and restores the keymap
  ([implementation](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/src/backends/fakeinput/fakeinputbackend.cpp#L282-355)).
- KWin's integration test sends ASCII, accented Latin, Korean, and an emoji to
  a native Wayland client and expects the exact string
  ([test](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/autotests/integration/fakeinput_test.cpp#L300-339)).

Convert each transcript Unicode scalar with `xkb_keysym_from_utf32`, then send
press and release. Do not send arbitrary control characters unchanged:
normalize line endings and define explicit policy for newlines, tabs, and other
characters that applications may interpret as commands.

This path uses a supported portal method. Arbitrary Unicode behavior is a
documented KDE implementation fact, not a cross-compositor portal guarantee.
The test proves a generic native Wayland client, not all target toolkits or
XWayland. Those are prototype gates.

### 2. Clipboard portal plus synthetic paste: fallback

The [Clipboard portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Clipboard.html)
does not create a session. Call `RequestClipboard` on the Remote Desktop
session before `Start`; after permission is granted, `SetSelection` can make
the session own `text/plain;charset=utf-8` and `SelectionTransfer` supplies the
bytes. KDE implements this using the privileged data-control protocol
([backend](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/clipboard.cpp#L181-315)).

After the selection is ready, send a tested paste chord with
`NotifyKeyboardKeysym`. There is no single guaranteed chord:

- Most Qt/GTK/browser fields accept `Ctrl+V`.
- Most terminals use `Ctrl+Shift+V`; many clients also accept `Shift+Insert`,
  but selection-vs-clipboard behavior varies.
- Applications and web pages can consume the shortcut or reject paste.
- Password fields may deliberately disable paste even though normal typing
  works.

The fallback changes the global clipboard. Snapshot/restore is itself racy: a
restore must never overwrite a clipboard change the user made after Hex took
ownership. Plasma Klipper normally stores text clipboard contents in history.
Klipper skips content carrying `x-kde-passwordManagerHint=secret`
([source](https://invent.kde.org/plasma/plasma-workspace/-/blob/4c3ace3dfc7b06b3107b52b6e09508be14e73e8a/klipper/historymodel.cpp#L871-903)),
but using that KDE-specific MIME hint for dictation is a prototype question,
not part of the portal contract.

### 3. Fcitx 5 addon: supported trusted option, not MVP

An input method is the desktop-supported way to commit text rather than
simulate keys. Fcitx 5.1.21 exposes `InputContext::commitString` and tracks the
most recent focused input context
([APIs](https://github.com/fcitx/fcitx5/blob/1319952f284eae17a36cba9e800843ca61a163c1/src/lib/fcitx/inputcontext.h#L175-L192),
[focus API](https://github.com/fcitx/fcitx5/blob/1319952f284eae17a36cba9e800843ca61a163c1/src/lib/fcitx/instance.h#L320-L324)).
However, Fcitx's public D-Bus controller has no external "commit this string to
the current app" method; `CommitString` in its D-Bus frontend is a signal from
Fcitx back to an input-method client. Hex would need a small Fcitx addon or
input method plus a private local IPC command.

On Plasma, the user must select Fcitx 5 in **System Settings > Virtual
Keyboard**. KWin exposes `zwp_input_method_v1` only on its dedicated input
method connection
([KWin filter](https://invent.kde.org/plasma/kwin/-/blob/45ec9a6d0ed312a803ff5658a2a3e61f221566c6/src/wayland_server.cpp#L146-175)).
That is a one-time trust decision with no per-commit prompt. It also makes the
addon part of the component trusted to handle password input.

Fcitx's official [Wayland guide](https://fcitx-im.org/index.php?title=Using_Fcitx_5_on_Wayland&oldid=46245)
documents the compatibility boundaries:

- XWayland works through XIM/toolkit modules with `XMODIFIERS` configured.
- Native GTK 3/4 can use `text-input-v3` or the Fcitx module.
- Native Qt can use KWin text-input protocols or the Fcitx module.
- Native Chromium/Electron needs Wayland IME support enabled; default
  XWayland instances use the X11 path.
- A native client that implements neither a text-input protocol nor an input
  method module has no Fcitx input context to receive a commit.

Fcitx is a good second architecture if the standing Remote Desktop permission
is unacceptable or if keysym prototypes expose material compatibility gaps. It
does not eliminate the need for a fallback.

### 4. AT-SPI EditableText: optional limited fast path

AT-SPI's supported `org.a11y.atspi.EditableText` interface provides UTF-8
`InsertText`, `SetTextContents`, and `PasteText`
([interface](https://gitlab.gnome.org/GNOME/at-spi2-core/-/blob/89e1c29ec99d1abd23967bdb991370bd63c1624a/xml/EditableText.xml#L18-130)).
The accessibility bus is a separate, same-session D-Bus instance that can be
started on demand
([bus design](https://gitlab.gnome.org/GNOME/at-spi2-core/-/blob/89e1c29ec99d1abd23967bdb991370bd63c1624a/bus/README.md#L1-49)).

This can directly edit a focused object only if the application exports an
accessibility tree, the object can be found reliably, and it implements
`EditableText`. Coverage varies by toolkit, browser accessibility state,
custom widgets, and terminal. A password object has an explicit
`PASSWORD_TEXT` role, so Hex must not infer that its contents or mutation API
are available. A root process on another bus is outside the user's AT-SPI bus.
Use AT-SPI only after a prototype demonstrates a useful, safe subset; never
make it the universal path.

AT-SPI does not provide an alternate activation path for Hex. The legacy
device event listener explicitly says it is not supported on Wayland
([interface](https://gitlab.gnome.org/GNOME/at-spi2-core/-/blob/89e1c29ec99d1abd23967bdb991370bd63c1624a/xml/DeviceEventListener.xml#L1-9)),
and KWin's new keyboard monitor is reserved for the Orca screen reader as
described above.

### 5. `/dev/uinput`: kernel-supported but privileged fallback

The kernel's [uinput API](https://docs.kernel.org/input/uinput.html) creates a
virtual input device whose events are delivered to kernel and userspace input
consumers. The libei project notes that uinput works on TTYs and any window
system because it is effectively a physical device, but write access to
`/dev/uinput` is normally limited to root
([libei comparison](https://gitlab.freedesktop.org/libinput/libei/-/blob/19b64535408aa47abbc8151bc2c925afd6583851/README.md#L336-360)).

It would need a root/system helper or a broad udev rule, has no per-use desktop
consent, crosses the lock-screen/TTY boundary, and still produces keycodes
rather than arbitrary UTF-8. Reject it for the personal desktop app unless all
supported desktop paths fail and a separately reviewed privileged-helper
design is accepted.

## Compatibility Matrix

`Supported` below means the API is supported, not that the exact target has
already been exercised. `Prototype` marks facts that must be verified on the
target machine.

| Focused target | Portal keysyms | Fcitx commit | Clipboard + paste | AT-SPI | Boundary / prototype question |
|---|---|---|---|---|---|
| Native Wayland Qt | Supported by KWin path; direct Unicode has a generic native-client test | Strong when Qt text-input/Fcitx module is active | Expected | Usually exposed | Prototype real Qt line edit, rich editor, and multiline editor. |
| Native Wayland GTK | Expected normal keyboard input | Strong with GTK `text-input-v3` or Fcitx module | Expected | Usually exposed | Prototype GTK 3 and GTK 4. |
| XWayland | Expected normal focused X keyboard input | Strong with XIM/toolkit setup | Expected through KWin's X/Wayland clipboard bridge | Depends on app bridge | **Prototype Unicode keymap changes.** This is not covered by KWin's native-client test. |
| Chromium/browser | Expected in focused editable content | XWayland is mature; native Wayland needs IME flags/support | Usually works; page/app can intercept paste | Only when browser accessibility is active and object is editable | Prototype Firefox and Chromium, text input and contenteditable, native and XWayland. |
| Electron | Expected in focused editable content | XWayland is mature; native Wayland support depends on Electron flags/version | Usually works; app can intercept paste | App/accessibility dependent | Prototype VS Code or representative Electron app in both modes. |
| Terminal emulator | Expected as normal key input, but control/newline policy matters | Works only when terminal exposes an input context | Paste chord differs; bracketed-paste behavior matters | Often not a useful `EditableText` object | Prototype Konsole plus another terminal, Unicode, multiline text, shell prompt, and TUI. |
| GUI password/PIN field | Direct keyboard events are the most credible path | Input methods generally need password contexts; app may restrict them | Frequently restricted by the app | Password role; do not rely on mutation | **Prototype with dummy credentials only.** No portal field-level protection is promised. |
| Terminal password prompt | Same terminal key path; prompt is not visible to KWin | Same terminal input context | Terminal paste may work or be disabled by the program | Not semantically visible as a password field | Avoid automated test against real secrets. |
| Polkit/privileged dialog in the user compositor | Expected to receive compositor keyboard input | Only if an input context is exposed | App policy decides | A different user/bus is inaccessible | Treat ability to type as a security consequence, not a feature guarantee. |
| Plasma lock screen | Normal global activation is disabled, so the product flow cannot start | Input panel is hidden on lock; do not target it | Do not target it | Separate protected surface | Explicitly unsupported. Confirm a running portal session cannot produce accidental insertion. |
| Linux VT, other seat/session | Not reached by KWin's desktop portal | Not reached | Not reached | Not reached | Only privileged kernel-level input such as uinput crosses this boundary. |

## Permission, Trust, and Persistence

### Global Shortcuts

- The first `BindShortcuts` for a new shortcut normally presents KDE's
  configuration dialog. There is no prompt on press or release.
- The portal session belongs to the D-Bus caller. If the caller disappears,
  all its sessions close
  ([Session contract](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Session.html)).
- KDE persists the binding in KGlobalAccel under the application ID and loads
  it into each new portal session. This is a persistent binding, not a
  persistent portal session.

### Remote Desktop and Clipboard

- Request only device type `KEYBOARD`; do not select a screen-cast source.
- Call `Clipboard.RequestClipboard` before `RemoteDesktop.Start` if the
  fallback is enabled.
- The first `Start` normally shows **Remote Control Requested** and says the
  application can "Move the pointer and type keystrokes" (the wording covers
  input generally even for keyboard-only access). When persistence is
  requested, KDE displays a checked **Allow the application to do this without
  asking next time** option
  ([dialog source](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/RemoteDesktopDialog.qml#L12-38)).
- With accepted `persist_mode=2`, a restored session skips the dialog and KDE
  emits a notification. It also exposes a Remote Control status notifier while
  the session is active
  ([restore path](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/remotedesktop.cpp#L245-323),
  [status item](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/blob/662e677c616f241f77f21beb3075eff56dcd7d99/src/remotedesktop.cpp#L582-593)).
- A restore token is single-use. A successful restored `Start` returns a new
  token. Replace the saved token atomically; a crash after consuming the old
  token but before saving the new one causes a dialog on the next launch.
- Restoration is best effort. Revocation, changed requested capabilities,
  changed app identity, invalid data, or backend policy can cause another
  prompt. The app must handle denial and `Session.Closed` at any time.
- `persist_mode=2` persists permission until explicitly revoked. It does not
  keep the D-Bus object, portal connection, or input device alive after Hex
  exits.

### Other trust models

- A Fcitx addon runs inside the user-selected input method. Selection in
  Plasma's Virtual Keyboard settings is the trust grant; there is no per-text
  prompt.
- AT-SPI EditableText has no portal prompt. It relies on same-user
  accessibility-bus access and application exposure.
- uinput needs installation-time root/device authorization and then has no
  desktop field-level prompt.

## Unavoidable Security Boundaries

1. **Core Wayland is capability scoped.** A regular client receives keyboard
   events only for its focused surface and has no core request for global
   observation, arbitrary focus discovery, or input injection. Compositor,
   portal, input-method, accessibility, or kernel mediation is unavoidable.
2. **No universal editable-field discovery exists.** The portal knows the
   focused surface, not the focused widget. AT-SPI can fill this gap only for
   applications that expose a complete accessibility tree. Hex cannot prove
   before sending that input will edit text rather than invoke a shortcut.
3. **Remote-control permission is deliberately broad.** It is not limited to
   Hex's activation window or to non-sensitive fields. libei permits a
   compositor to filter password/locked contexts, but does not require it
   ([security model](https://gitlab.freedesktop.org/libinput/libei/-/blob/19b64535408aa47abbc8151bc2c925afd6583851/README.md#L53-71)).
   The examined KWin portal keysym path has no field-type check. Assume it can
   type into password and authorization dialogs until the target prototype
   proves a narrower boundary.
4. **The lock screen is a product boundary, not a general injection guarantee.**
   KWin disables ordinary global shortcuts while locked, so Hex cannot be
   intentionally activated there. Do not attempt to bypass that behavior.
5. **Application policy wins.** A browser page, TUI, terminal, password field,
   or custom widget can consume key events or reject paste. No portal can force
   application editing semantics.
6. **Session/seat/VT separation remains.** Desktop portals control the current
   compositor session. They do not reach another login session, another seat,
   or a Linux VT. Crossing that boundary requires a privileged kernel-level
   mechanism such as uinput.
7. **Clipboard fallback creates another disclosure surface.** Transcript text
   can be observed by clipboard managers, retained in Klipper history, or read
   by a subsequently focused app. Clipboard restoration can race with the
   user. Prefer direct keysyms and make fallback behavior visible/configurable.
8. **Persistence is revocable and identity-scoped.** Permission restoration
   depends on the same stable app ID and a valid rolling token. It is not an
   entitlement and must fail closed.

## Supported APIs, Hacks, and Prototype Facts

| Item | Classification | Notes |
|---|---|---|
| XDG Global Shortcuts, Remote Desktop, Clipboard | **Supported API** | Recommended app-facing interfaces. |
| KF6 KGlobalAccel | **Supported KDE API** | Viable activation alternative with press/release, but KDE/Qt-specific. |
| `RemoteDesktop.NotifyKeyboardKeysym` | **Supported API** | Direct arbitrary Unicode is KDE implementation behavior verified by an upstream native-client test. Cross-target behavior still needs a prototype. |
| Remote Desktop restore token | **Supported API** | Persistent permission, rolling token; never a persistent live session. |
| libei 1.5 through `ConnectToEIS` | **Supported API, wrong fit on target** | Keycode injection only. Calling `ConnectToEIS` disables portal `Notify*` calls. Useful for synthetic paste keys, not direct arbitrary text. |
| Fcitx addon using `commitString` | **Supported extension architecture** | Requires user-selected Fcitx and a custom addon/private command channel. |
| AT-SPI `EditableText` | **Supported accessibility API, partial coverage** | Candidate optimization, not universal injection. |
| Linux uinput | **Supported kernel API, privileged** | Broadest low-level reach; rejected trust model. |
| `org_kde_kwin_fake_input` used directly | **Implementation-detail hack** | Its own protocol warns that regular clients must not use it and compatibility may break without a version bump ([protocol](https://invent.kde.org/libraries/plasma-wayland-protocols/-/blob/c421474708c26a409817c255e1c43939351444d8/src/protocols/fake-input.xml#L8-32)). Use the portal that KDE builds on top of it. |
| KWin plugin/input filter | **Compositor-internal hack** | Can observe/inject but has no stable third-party ABI and runs trusted in the compositor. |
| Klipper `org.kde.klipper.klipper.setClipboardContents` | **Undocumented KDE convenience API** | Scriptable in source, no stable cross-desktop contract, and still needs paste injection. Prefer Clipboard portal. |
| XTest/`xdotool` | **X11-only workaround** | Does not solve native Wayland. |
| Claiming Orca's D-Bus name for KWin KeyboardMonitor | **Security bypass / not acceptable** | Violates the explicit screen-reader authorization boundary. |

## Candidate Strategy Matrix

| Strategy | Activation | Direct text | Fallback | User trust/UX | Coverage and cost | Decision |
|---|---|---|---|---|---|---|
| **A. Portal-only** | Global Shortcuts down/up | Remote Desktop Unicode keysyms | Clipboard portal + synthetic paste | Initial shortcut dialog and remote-control dialog; remote permission can restore; visible status | Best no-root reach with one app process; target behavior needs matrix prototype | **Recommended MVP** |
| B. KGlobalAccel + portal insertion | KF6 active signal | Same as A | Same as A | Avoids shortcut portal but adds KDE/Qt dependency and bypasses portal shortcut consent | Same insertion coverage; KDE-only | Keep as fallback if host app identity/portal binding proves problematic |
| C. Global Shortcuts + Fcitx addon | Portal down/up | True input-method commit | Portal clipboard/paste or keysyms | User installs/selects Fcitx as trusted IM; optional remote permission if fallback retained | Better semantic insertion where an input context exists; more packaging/configuration and client-specific IM gaps | Reconsider after Strategy A prototype |
| D. Portal-only plus AT-SPI fast path | Portal down/up | EditableText when exposed, else keysyms | Clipboard/paste | Same portal consent; accessibility bus has no prompt | More code and target discovery for uncertain incremental coverage | Prototype only after baseline |
| E. evdev + uinput helper | Raw events | Keycodes | Clipboard + keycodes | Root/udev install, no useful field-level prompt | Reaches VT/lock screen but expands attack surface and still has text mapping issues | Reject |
| F. Direct KWin fake-input/data-control | Any supported activation | KDE private protocols | KDE private protocols | Weak/private authorization | Lower-level coupling with explicit no-regular-client warning | Reject |

## On-Machine Prototype Gate

No insertion implementation should be committed until a throwaway Fedora 44
prototype answers these questions:

1. Register/use the real desktop app ID, bind one non-modifier chord, and log
   down/up receive times. Verify hold, two completed taps, auto-repeat, shortcut
   reconfiguration, portal restart, suspend/resume, and locked-screen behavior.
2. Start a keyboard-only Remote Desktop session with clipboard and
   `persist_mode=2`. Confirm first-run wording, status indicator, rolling token
   replacement, restart without prompt, revocation, denial, and recovery from a
   deliberately invalid token.
3. Send keysyms for ASCII, accented Latin, CJK, RTL text, emoji, combining
   marks, tabs, and newlines. Test current US and non-US layouts and a physical
   modifier held during insertion.
4. Exercise native Qt, native GTK 3/4, Firefox, Chromium, a representative
   Electron app, and Konsole. Exercise XWayland versions of browser/Electron
   targets. Cover plain input, textarea/rich editor, and contenteditable.
5. Use dummy fields to test GUI password/PIN and a harmless Polkit prompt. Test
   a terminal password reader only with disposable input. Record whether direct
   keysyms, Fcitx, or clipboard paste is accepted; never record real secrets.
6. Test `Ctrl+V`, `Ctrl+Shift+V`, and `Shift+Insert` fallback behavior. Determine
   whether target detection is possible without unsafe focus introspection.
   Verify bracketed paste and ensure transcript newlines cannot accidentally
   execute shell commands without an explicit product decision.
7. Measure clipboard transfer ordering, Klipper history behavior, cancellation,
   ownership loss, and a concurrent user clipboard change. Never restore over a
   newer user selection.
8. Confirm no screen source or pointer capability is requested and that all
   injected keys are released on cancellation, app crash, and session closure.

## Follow-Up Tickets and Fog Changes

Recommended new tickets:

1. **Prototype Global Shortcuts down/up and app identity on Fedora 44.** Include
   desktop launch, host registry fallback, timing, lock, restart, and
   suspend/resume.
2. **Prototype Remote Desktop Unicode insertion compatibility.** Execute the
   complete native Wayland/XWayland/toolkit/browser/terminal/password matrix
   above and publish pass/fail evidence.
3. **Prototype persistent keyboard-only portal permission.** Validate rolling
   token storage, denial/revocation recovery, notifications, and installed
   package/interface version checks.
4. **Define clipboard fallback safety and UX.** Choose paste chords, newline
   policy, history suppression policy, ownership/restore race handling, and a
   visible fallback indicator.
5. **Decide whether a Fcitx addon is justified.** Open only after the keysym
   prototype identifies failures or the product rejects standing Remote Desktop
   permission.

Recommended wayfinding/fog updates, without editing the map in this ticket:

- Mark **global press/release on KDE Wayland** resolved: both the XDG Global
  Shortcuts portal and KF6 KGlobalAccel support it.
- Replace **persistent portal session?** with the precise answer: no live
  session survives client exit; Global Shortcut bindings persist by app ID and
  Remote Desktop permission persists through single-use rolling restore tokens.
- Mark **direct Unicode on Fedora 44 KWin** as supported for a generic native
  Wayland client, but retain fog for XWayland and the named application matrix.
- Retain fog for password/Polkit acceptance, terminal control/newline behavior,
  paste-chord selection, clipboard-history/race policy, and lock-screen handling.
- Add a product decision fog: whether an always-running, visibly indicated,
  revocable Remote Desktop keyboard permission is acceptable for a personal
  dictation app. If not, the architecture shifts toward a trusted Fcitx addon.

## Primary Sources

- [XDG Global Shortcuts portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.GlobalShortcuts.html)
- [XDG Remote Desktop portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.RemoteDesktop.html)
- [XDG Clipboard portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Clipboard.html)
- [XDG Session lifetime](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Session.html)
- [XDG host app Registry](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.host.portal.Registry.html)
- [KDE portal 6.7.3 source](https://invent.kde.org/plasma/xdg-desktop-portal-kde/-/tree/662e677c616f241f77f21beb3075eff56dcd7d99)
- [KWin 6.7.3 source](https://invent.kde.org/plasma/kwin/-/tree/45ec9a6d0ed312a803ff5658a2a3e61f221566c6)
- [KF6 KGlobalAccel 6.28 source](https://invent.kde.org/frameworks/kglobalaccel/-/tree/ec71bdec7b5adfe995bdec78aa2fc5e970d229b9)
- [kglobalacceld 6.7.3 source](https://invent.kde.org/plasma/kglobalacceld/-/tree/a8d4d6d47176173983d29730afa9ae5e68f7f794)
- [Wayland core protocol](https://gitlab.freedesktop.org/wayland/wayland/-/blob/5a819837646842aa74cb0a1b3c74d2fe14694ac6/protocol/wayland.xml)
- [libei 1.5 source and design](https://gitlab.freedesktop.org/libinput/libei/-/tree/19b64535408aa47abbc8151bc2c925afd6583851)
- [Linux uinput documentation](https://docs.kernel.org/input/uinput.html)
- [Linux input event codes](https://docs.kernel.org/input/event-codes.html)
- [Fcitx 5.1.21 source](https://github.com/fcitx/fcitx5/tree/1319952f284eae17a36cba9e800843ca61a163c1)
- [Fcitx official Wayland guide](https://fcitx-im.org/index.php?title=Using_Fcitx_5_on_Wayland&oldid=46245)
- [AT-SPI source and interface definitions](https://gitlab.gnome.org/GNOME/at-spi2-core/-/tree/89e1c29ec99d1abd23967bdb991370bd63c1624a)
