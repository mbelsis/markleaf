<div align="center">

<img src="assets/logo-256.png" width="120" height="120" alt="Markleaf logo">

# Markleaf

**A simple, native Markdown editor for macOS, with a live preview.**

Write on the left. Read on the right. Nothing else in the way.

[![Platform](https://img.shields.io/badge/platform-macOS%2013%2B-0f766e?logo=apple&logoColor=white)](#-requirements)
[![Swift](https://img.shields.io/badge/built%20with-Swift-f05138?logo=swift&logoColor=white)](app/Sources)
[![License](https://img.shields.io/badge/license-MIT-22c55e)](LICENSE)
[![Free software](https://img.shields.io/badge/free-software-16a34a)](#-license)

[Features](#-features) ·
[Install](#-install) ·
[Run](#-run-markleaf) ·
[Shortcuts](#%EF%B8%8F-keyboard-shortcuts) ·
[Troubleshooting](#-troubleshooting)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-dark.png">
  <img src="assets/screenshot-light.png" width="860" alt="Markleaf showing a Markdown document beside its live preview">
</picture>

</div>

<br>

## ⚡ Quick start

Already have the [requirements](#-requirements)? Three commands:

```sh
git clone https://github.com/mbelsis/markleaf.git
cd markleaf
./build.sh --install
```

Then press <kbd>⌘</kbd> <kbd>Space</kbd>, type `Markleaf`, and press <kbd>Return</kbd>.

## ✨ Features

| | |
| :-- | :-- |
| 🪟 **Three views** | Editor only, side by side, or preview only. Scrolling stays in sync and the divider can be dragged. |
| 📝 **Full Markdown** | Headings, lists, tables, task lists, strikethrough, footnotes, callouts, emoji, definition lists, front matter and raw HTML (unsafe HTML is removed). |
| 🎨 **Code, math, diagrams** | Syntax-highlighted code blocks, KaTeX math (`$…$` and `$$…$$`) and Mermaid diagrams. |
| ⌨️ **Comfortable editing** | Toolbar, Format menu, find and replace, multiple cursors, automatic list continuation, spell checking. |
| 🧭 **Outline and counts** | A sidebar built from your headings, plus live word, character and line counts. |
| 🖼️ **Images** | Insert from disk, drag in from Finder, or paste a screenshot. |
| 📤 **Export** | HTML or PDF, print, or copy the rendered HTML. |
| 🍎 **A real Mac app** | Tabs, autosave, versions, Open Recent, light and dark appearance. |

<div align="center">
<table>
<tr>
<td align="center"><img src="assets/screenshot-light.png" width="420" alt="Markleaf in light appearance"><br><sub>Light</sub></td>
<td align="center"><img src="assets/screenshot-dark.png" width="420" alt="Markleaf in dark appearance with the outline open"><br><sub>Dark, with the outline open</sub></td>
</tr>
</table>
</div>

## 📋 Requirements

| What | Why |
| :-- | :-- |
| **macOS 13** or later | The app targets macOS 13 |
| **Xcode Command Line Tools** | Provide `swiftc`, which compiles the app |
| **Node.js 18** or later | Provides `node` and `npm`, which bundle the editor |

An internet connection is needed for the first build only, to download the editor's JavaScript libraries.

**Check what you already have.** Open **Terminal** (press <kbd>⌘</kbd> <kbd>Space</kbd>, type `Terminal`, press <kbd>Return</kbd>) and run:

```sh
swiftc --version
node --version
```

If both print a version number, skip ahead to [Install](#-install). If either says `command not found`, open the matching section below.

<details>
<summary><b>Install the Xcode Command Line Tools</b> (for <code>swiftc</code>)</summary>

<br>

1. In Terminal, run:

   ```sh
   xcode-select --install
   ```

2. A window appears. Click **Install**, agree to the license, and wait for the download to finish (several minutes).
3. Confirm it worked:

   ```sh
   swiftc --version
   ```

   It should print something like `Apple Swift version 6.x`.

You do not need the full Xcode app from the App Store. If the command replies that the tools are already installed, you are done with this step.

</details>

<details>
<summary><b>Install Node.js</b> (for <code>node</code>)</summary>

<br>

The easiest way is with [Homebrew](https://brew.sh), the Mac package manager.

1. If you do not have Homebrew yet (`brew --version` says `command not found`), install it:

   ```sh
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```

   When it finishes, it prints two or three **Next steps** commands that add `brew` to your PATH. Copy and run them, then open a new Terminal window.

2. Install Node.js:

   ```sh
   brew install node
   ```

3. Confirm it worked:

   ```sh
   node --version
   ```

   It should print `v18` or higher.

**Without Homebrew:** download the macOS installer (LTS version) from <https://nodejs.org>, open it, and follow the steps. Then open a new Terminal window and run `node --version`.

</details>

## 📦 Install

1. Open **Terminal**.
2. Download the source and go into its folder:

   ```sh
   git clone https://github.com/mbelsis/markleaf.git
   cd markleaf
   ```

   Already have the folder? Just `cd` into it.

3. Build and install in one step:

   ```sh
   ./build.sh --install
   ```

   When it finishes you will see:

   ```
   ✓ Built build/Markleaf.app
   ✓ Installed to /Applications/Markleaf.app
   ✓ Markleaf is now the default app for Markdown files
   ```

That's it. Markleaf is in your Applications folder, and double-clicking a `.md` file opens it in Markleaf.

> [!TIP]
> Prefer to install by hand? Run `./build.sh` without `--install`, open the `build` folder in Finder, and drag **Markleaf** into **Applications**.

## 🚀 Run Markleaf

| How | Steps |
| :-- | :-- |
| **Spotlight** | Press <kbd>⌘</kbd> <kbd>Space</kbd>, type `Markleaf`, press <kbd>Return</kbd> |
| **Finder** | Open **Applications** and double-click **Markleaf** |
| **Launchpad** | Click the green leaf icon |
| **Terminal** | `open -a Markleaf`, or `open -a Markleaf notes.md` to open a file |
| **A Markdown file** | Double-click any `.md` file |

A new, empty document opens on launch. Choose **Help > Markdown Guide** for a sample document that demonstrates every feature.

To keep Markleaf handy, right-click its Dock icon while it is running and choose **Options > Keep in Dock**.

<details>
<summary><b>Set Markleaf as the default app for Markdown files by hand</b></summary>

<br>

`./build.sh --install` does this for you. If you installed by hand, or another app has since taken over, set it in Finder:

1. Select any `.md` file and press <kbd>⌘</kbd> <kbd>I</kbd> (Get Info).
2. Under **Open with**, choose **Markleaf**.
3. Click **Change All…** and confirm.

</details>

## 🖊️ Using the editor

- **Write on the left, read on the right.** The preview updates as you type.
- **Switch views** with the Editor / Split / Preview control at the top right.
- **Format text** with the toolbar or the **Format** menu. Commands apply to the selection, or to the word under the cursor.
- **Tick tasks** by clicking a checkbox in the preview; the source updates.
- **Jump around** with the outline sidebar, or double-click anything in the preview to go to that line in the editor.
- **Add images** with **Format > Image…**, by dragging image files into the window, or by pasting a screenshot.
- **Export** from the **File** menu.

> [!NOTE]
> Once a document has a file, changes are saved automatically. **File > Revert to Saved** goes back to earlier versions.

> [!NOTE]
> Pasted images are saved in an `assets` folder next to your document, so save the document first. Exported HTML is a single file; if the document contains math, it loads the math stylesheet from the internet.

## ⌨️ Keyboard shortcuts

<table>
<tr><th>Formatting</th><th>Blocks</th><th>View and file</th></tr>
<tr valign="top">
<td>

| Action | Keys |
| :-- | :-- |
| Bold | <kbd>⌘</kbd> <kbd>B</kbd> |
| Italic | <kbd>⌘</kbd> <kbd>I</kbd> |
| Strikethrough | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>X</kbd> |
| Inline code | <kbd>⌘</kbd> <kbd>E</kbd> |
| Highlight | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>H</kbd> |
| Link | <kbd>⌘</kbd> <kbd>K</kbd> |
| Image | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>I</kbd> |
| Heading 1–6 | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>1</kbd>–<kbd>6</kbd> |
| Body text | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>0</kbd> |

</td>
<td>

| Action | Keys |
| :-- | :-- |
| Bulleted list | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>8</kbd> |
| Numbered list | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>7</kbd> |
| Task list | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>L</kbd> |
| Quote | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>.</kbd> |
| Code block | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>C</kbd> |
| Math block | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>M</kbd> |
| Table | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>T</kbd> |
| Footnote | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>F</kbd> |
| Horizontal rule | <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>-</kbd> |

</td>
<td>

| Action | Keys |
| :-- | :-- |
| Editor only | <kbd>⌘</kbd> <kbd>1</kbd> |
| Editor and preview | <kbd>⌘</kbd> <kbd>2</kbd> |
| Preview only | <kbd>⌘</kbd> <kbd>3</kbd> |
| Outline | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>O</kbd> |
| Zoom in / out | <kbd>⌘</kbd> <kbd>=</kbd> / <kbd>⌘</kbd> <kbd>-</kbd> |
| Find and replace | <kbd>⌘</kbd> <kbd>F</kbd> |
| Export as HTML | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>E</kbd> |
| Export as PDF | <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>P</kbd> |
| Copy as HTML | <kbd>⌥</kbd> <kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>C</kbd> |

</td>
</tr>
</table>

## 🔄 Update or uninstall

**Update Markleaf** to the latest version: quit Markleaf, then run this in the project folder:

```sh
git pull
./build.sh --install
```

If you changed the code yourself, skip `git pull` and just run `./build.sh --install`.

**Update the tools** used to build it, with [Homebrew](https://brew.sh):

```sh
brew update            # refresh Homebrew's list of versions
brew upgrade node      # Node.js, used to bundle the editor
brew upgrade gh        # GitHub CLI, only needed if you publish changes
```

The Xcode Command Line Tools update through **System Settings > General > Software Update**.

**Uninstall**: quit Markleaf and drag it from Applications to the Trash. To also remove its saved settings:

```sh
defaults delete local.markleaf.app
```

## 🩺 Troubleshooting

<details>
<summary><b>“xcode-select: error” or <code>swiftc: command not found</code></b></summary>
<br>
Install the Command Line Tools with <code>xcode-select --install</code>, then build again. See <a href="#-requirements">Requirements</a>.
</details>

<details>
<summary><b><code>node: command not found</code></b></summary>
<br>
Install Node.js with <code>brew install node</code> or from <a href="https://nodejs.org">nodejs.org</a>, open a new Terminal window, then build again.
</details>

<details>
<summary><b><code>permission denied: ./build.sh</code></b></summary>
<br>
Run <code>chmod +x build.sh</code>, then try again.
</details>

<details>
<summary><b>macOS says the app cannot be opened</b></summary>
<br>
This can happen if you copy the built app to a different Mac, because it is signed only for the Mac that built it. Right-click the app, choose <b>Open</b>, then <b>Open</b> again. Building on the Mac where you use it avoids this.
</details>

<details>
<summary><b>The icon did not change after a rebuild</b></summary>
<br>
Delete <code>build/AppIcon.icns</code> and build again, then relaunch the Dock with <code>killall Dock</code>.
</details>

<details>
<summary><b>Markleaf appears more than once in Spotlight or Launchpad</b></summary>
<br>
A copy was left in the project's <code>build</code> folder. Delete <code>build/Markleaf.app</code>, or run <code>./build.sh --install</code>, which moves the app instead of copying it.
</details>

## 🗂️ Project layout

| Path | Contents |
| :-- | :-- |
| `app/Sources/` | Swift code: documents, windows, menus, export |
| `app/Info.plist` | App metadata and file associations |
| `app/Resources/Guide.md` | The sample shown by Help > Markdown Guide |
| `web/` | The editor and preview (`src/main.js`, `preview.css`, `ui.css`) |
| `scripts/` | Draws the app icon; sets the default app |
| `assets/` | Logo and screenshots |
| `build.sh` | Builds and installs the app |

## 📄 License

Markleaf is **free software**, released under the [MIT License](LICENSE). You may use, copy, modify and share it, including commercially, as long as the license notice is kept.

It bundles these open-source libraries, each under its own license: CodeMirror, markdown-it and its plugins, KaTeX, Mermaid and morphdom (MIT), highlight.js (BSD 3-Clause) and DOMPurify (Apache 2.0 / MPL 2.0).

<div align="center">
<br>
<sub>© 2026 Belsis Meletis · Made for people who just want to write.</sub>
</div>
