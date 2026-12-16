<p align="center">
  <img src="assets/logo-256.png" width="128" height="128" alt="Markleaf logo">
</p>

<h1 align="center">Markleaf</h1>

<p align="center">A simple, native Markdown editor for macOS, with a live preview.<br>Free software under the MIT License.</p>

---

## Contents

- [Features](#features)
- [Requirements](#requirements) and how to install them
- [Install to Applications](#install-to-applications)
- [Run Markleaf](#run-markleaf)
- [Make Markleaf the default app for Markdown files](#make-markleaf-the-default-app-for-markdown-files)
- [Using the editor](#using-the-editor)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Update or uninstall](#update-or-uninstall)
- [Troubleshooting](#troubleshooting)
- [Project layout](#project-layout)
- [License](#license)

## Features

- **Three views**: editor only, editor and preview side by side, or preview only. Scrolling stays in sync and the divider can be dragged.
- **Full Markdown**: headings, lists, tables, task lists, strikethrough, footnotes, callouts, emoji, definition lists, front matter and raw HTML (unsafe HTML is removed).
- **Code, math and diagrams**: syntax-highlighted code blocks, KaTeX math (`$…$` and `$$…$$`) and Mermaid diagrams.
- **Comfortable editing**: toolbar, Format menu, find and replace, multiple cursors, automatic list continuation, spell checking.
- **Outline sidebar** built from your headings, plus live word, character and line counts.
- **Images**: insert from disk, drag in from Finder, or paste a screenshot.
- **Export** to HTML or PDF, print, or copy the rendered HTML.
- **A real Mac app**: tabs, autosave, versions, Open Recent, light and dark appearance.

## Requirements

| What | Why |
| --- | --- |
| macOS 13 or later | The app targets macOS 13 |
| Xcode Command Line Tools | Provide `swiftc`, which compiles the app |
| Node.js 18 or later | Provides `node` and `npm`, which bundle the editor |

An internet connection is needed for the first build only, to download the editor's JavaScript libraries.

### Check what you already have

Open **Terminal** (press ⌘Space, type `Terminal`, press Return) and run:

```sh
swiftc --version
node --version
```

If both print a version number, skip ahead to [Install to Applications](#install-to-applications). If either says `command not found`, install it as described below.

### Install the Xcode Command Line Tools (for `swiftc`)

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

### Install Node.js (for `node`)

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

## Install to Applications

1. Open **Terminal**.
2. Go to the project folder (adjust the path if you keep it somewhere else):

   ```sh
   cd ~/Documents/GitHub.nosync/md-editor
   ```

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

That's it. Markleaf is now in your Applications folder, and double-clicking a `.md` file opens it in Markleaf.

**Prefer to install by hand?** Run `./build.sh` (without `--install`), then open the `build` folder in Finder and drag **Markleaf** into **Applications**.

## Run Markleaf

Any of these works:

- **Spotlight**: press ⌘Space, type `Markleaf`, press Return.
- **Finder**: open the **Applications** folder and double-click **Markleaf**.
- **Launchpad**: click the Markleaf leaf icon.
- **Terminal**: `open -a Markleaf`, or `open -a Markleaf notes.md` to open a specific file.

To keep it handy, right-click its Dock icon while it is running and choose **Options > Keep in Dock**.

A new, empty document opens on launch. Choose **Help > Markdown Guide** for a sample document that demonstrates every feature.

## Make Markleaf the default app for Markdown files

`./build.sh --install` does this for you. If you installed by hand, or another app has since taken over, set it in Finder:

1. In Finder, select any `.md` file and press ⌘I (Get Info).
2. Under **Open with**, choose **Markleaf**.
3. Click **Change All…** and confirm.

From then on, double-clicking a Markdown file opens it in Markleaf. You can also drag a file onto the Markleaf icon in the Dock.

## Using the editor

- **Write on the left, read on the right.** The preview updates as you type.
- **Switch views** with the Editor / Split / Preview control at the top right.
- **Format text** with the toolbar or the **Format** menu. Commands apply to the selection, or to the word under the cursor.
- **Tick tasks** by clicking a checkbox in the preview; the source updates.
- **Jump around** with the outline sidebar, or double-click anything in the preview to go to that line in the editor.
- **Add images** with **Format > Image…**, by dragging image files into the window, or by pasting a screenshot. Pasted images are saved in an `assets` folder next to your document, so save the document first.
- **Saving**: once a document has a file, changes are saved automatically. **File > Revert to Saved** goes back to earlier versions.
- **Export** from the **File** menu. Exported HTML is a single file; if the document contains math, it loads the math stylesheet from the internet.

## Keyboard shortcuts

| Action | Shortcut | | Action | Shortcut |
| --- | --- | --- | --- | --- |
| Bold | ⌘B | | Editor only | ⌘1 |
| Italic | ⌘I | | Editor and preview | ⌘2 |
| Strikethrough | ⇧⌘X | | Preview only | ⌘3 |
| Inline code | ⌘E | | Outline | ⇧⌘O |
| Highlight | ⇧⌘H | | Zoom in / out | ⌘= / ⌘- |
| Link | ⌘K | | Actual size | ⌘0 |
| Image | ⇧⌘I | | Find and replace | ⌘F |
| Heading 1–6 | ⌥⌘1 – ⌥⌘6 | | Find next / previous | ⌘G / ⇧⌘G |
| Body text | ⌥⌘0 | | Export as HTML | ⇧⌘E |
| Bulleted list | ⇧⌘8 | | Export as PDF | ⇧⌘P |
| Numbered list | ⇧⌘7 | | Print | ⌘P |
| Task list | ⇧⌘L | | Copy as HTML | ⌥⇧⌘C |
| Quote | ⇧⌘. | | Full screen | ⌃⌘F |
| Code block | ⌥⌘C | | Math block | ⌥⌘M |
| Table | ⌥⌘T | | Footnote | ⌥⌘F |

## Update or uninstall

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

## Troubleshooting

**“xcode-select: error” or `swiftc: command not found`**
Install the Command Line Tools with `xcode-select --install`, then build again.

**`node: command not found`**
Install Node.js from <https://nodejs.org>, open a new Terminal window, then build again.

**`permission denied: ./build.sh`**
Run `chmod +x build.sh`, then try again.

**macOS says the app cannot be opened**
This can happen if you copy the built app to a different Mac, because it is signed only for the Mac that built it. Right-click the app, choose **Open**, then **Open** again. Building on the Mac where you use it avoids this.

**The icon did not change after a rebuild**
Delete `build/AppIcon.icns` and build again; then relaunch the Dock with `killall Dock`.

## Project layout

| Path | Contents |
| --- | --- |
| `app/Sources/` | Swift code: documents, windows, menus, export |
| `app/Info.plist` | App metadata and file associations |
| `app/Resources/Guide.md` | The sample shown by Help > Markdown Guide |
| `web/` | The editor and preview (`src/main.js`, `preview.css`, `ui.css`) |
| `scripts/make-icon.swift` | Draws the app icon |
| `assets/` | Logo images |
| `build.sh` | Builds and installs the app |

## License

Markleaf is free software, released under the [MIT License](LICENSE). You may use, copy, modify and share it, including commercially, as long as the license notice is kept.

It bundles these open-source libraries, each under its own license: CodeMirror, markdown-it and its plugins, KaTeX, Mermaid and morphdom (MIT), highlight.js (BSD 3-Clause) and DOMPurify (Apache 2.0 / MPL 2.0).
