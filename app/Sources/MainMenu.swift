import Cocoa

enum MainMenu {
    private static let command = #selector(EditorWindowController.runCommand(_:))

    @discardableResult
    private static func add(_ menu: NSMenu, _ title: String, _ action: Selector?, _ key: String = "",
                            _ mods: NSEvent.ModifierFlags = .command, cmd: String? = nil) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.keyEquivalentModifierMask = mods
        item.representedObject = cmd
        menu.addItem(item)
        return item
    }

    /// An item that runs an editor command in the frontmost document window.
    @discardableResult
    private static func js(_ menu: NSMenu, _ title: String, _ cmd: String, _ key: String = "",
                           _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
        add(menu, title, command, key, mods, cmd: cmd)
    }

    private static func submenu(_ parent: NSMenu, _ title: String) -> NSMenu {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        let menu = NSMenu(title: title)
        item.submenu = menu
        parent.addItem(item)
        return menu
    }

    static func build() -> NSMenu {
        let main = NSMenu()
        let name = "Markleaf"
        let opt: NSEvent.ModifierFlags = [.command, .option]
        let shift: NSEvent.ModifierFlags = [.command, .shift]

        let app = submenu(main, name)
        add(app, "About \(name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)))
        app.addItem(.separator())
        let services = submenu(app, "Services")
        NSApp.servicesMenu = services
        app.addItem(.separator())
        add(app, "Hide \(name)", #selector(NSApplication.hide(_:)), "h")
        add(app, "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", opt)
        add(app, "Show All", #selector(NSApplication.unhideAllApplications(_:)))
        app.addItem(.separator())
        add(app, "Quit \(name)", #selector(NSApplication.terminate(_:)), "q")

        let file = submenu(main, "File")
        add(file, "New", #selector(NSDocumentController.newDocument(_:)), "n")
        add(file, "Open…", #selector(NSDocumentController.openDocument(_:)), "o")
        let recent = submenu(file, "Open Recent")
        add(recent, "Clear Menu", #selector(NSDocumentController.clearRecentDocuments(_:)))
        recent.perform(NSSelectorFromString("_setMenuName:"), with: "NSRecentDocumentsMenu")
        file.addItem(.separator())
        add(file, "Close", #selector(NSWindow.performClose(_:)), "w")
        add(file, "Save…", #selector(NSDocument.save(_:)), "s")
        add(file, "Save As…", #selector(NSDocument.saveAs(_:)), "s", shift)
        add(file, "Duplicate", #selector(NSDocument.duplicate(_:)))
        add(file, "Rename…", #selector(NSDocument.rename(_:)))
        add(file, "Move To…", #selector(NSDocument.move(_:)))
        add(file, "Revert to Saved", #selector(NSDocument.revertToSaved(_:)))
        file.addItem(.separator())
        add(file, "Export as HTML…", #selector(EditorWindowController.exportHTML(_:)), "e", shift)
        add(file, "Export as PDF…", #selector(EditorWindowController.exportPDF(_:)), "p", shift)
        file.addItem(.separator())
        add(file, "Print…", #selector(EditorWindowController.printPreview(_:)), "p")

        let edit = submenu(main, "Edit")
        js(edit, "Undo", "undo", "z")
        js(edit, "Redo", "redo", "z", shift)
        edit.addItem(.separator())
        add(edit, "Cut", #selector(NSText.cut(_:)), "x")
        add(edit, "Copy", #selector(NSText.copy(_:)), "c")
        add(edit, "Copy as HTML", #selector(EditorWindowController.copyHTML(_:)), "c", [.command, .option, .shift])
        add(edit, "Paste", #selector(NSText.paste(_:)), "v")
        add(edit, "Select All", #selector(NSText.selectAll(_:)), "a")
        edit.addItem(.separator())
        js(edit, "Find and Replace…", "find", "f")
        js(edit, "Find Next", "findNext", "g")
        js(edit, "Find Previous", "findPrevious", "g", shift)
        edit.addItem(.separator())
        js(edit, "Check Spelling While Typing", "toggle:spellcheck")

        let format = submenu(main, "Format")
        js(format, "Bold", "bold", "b")
        js(format, "Italic", "italic", "i")
        js(format, "Strikethrough", "strike", "x", shift)
        js(format, "Inline Code", "code", "e")
        js(format, "Highlight", "highlight", "h", shift)
        format.addItem(.separator())
        let heading = submenu(format, "Heading")
        for level in 1...6 { js(heading, "Heading \(level)", "h\(level)", "\(level)", opt) }
        heading.addItem(.separator())
        js(heading, "Body Text", "paragraph", "0", opt)
        js(format, "Bulleted List", "ul", "8", shift)
        js(format, "Numbered List", "ol", "7", shift)
        js(format, "Task List", "task", "l", shift)
        js(format, "Quote", "quote", ".", shift)
        format.addItem(.separator())
        js(format, "Link", "link", "k")
        add(format, "Image…", #selector(EditorWindowController.pickImage(_:)), "i", shift)
        js(format, "Code Block", "codeblock", "c", opt)
        js(format, "Math Block", "mathblock", "m", opt)
        js(format, "Table", "table", "t", opt)
        js(format, "Footnote", "footnote", "f", opt)
        js(format, "Horizontal Rule", "hr", "-", opt)

        let view = submenu(main, "View")
        js(view, "Editor Only", "view:editor", "1")
        js(view, "Editor and Preview", "view:split", "2")
        js(view, "Preview Only", "view:preview", "3")
        view.addItem(.separator())
        js(view, "Outline", "toggle:outline", "o", shift)
        js(view, "Line Numbers", "toggle:lineNumbers")
        js(view, "Wrap Lines", "toggle:wordWrap")
        js(view, "Sync Scrolling", "toggle:syncScroll")
        view.addItem(.separator())
        let theme = submenu(view, "Appearance")
        js(theme, "Match System", "theme:system")
        js(theme, "Light", "theme:light")
        js(theme, "Dark", "theme:dark")
        view.addItem(.separator())
        js(view, "Zoom In", "zoom:in", "=")
        js(view, "Zoom Out", "zoom:out", "-")
        js(view, "Actual Size", "zoom:reset", "0")
        view.addItem(.separator())
        add(view, "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])

        let window = submenu(main, "Window")
        add(window, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")
        add(window, "Zoom", #selector(NSWindow.performZoom(_:)))
        window.addItem(.separator())
        add(window, "Bring All to Front", #selector(NSApplication.arrangeInFront(_:)))
        NSApp.windowsMenu = window

        let help = submenu(main, "Help")
        add(help, "Markdown Guide", #selector(AppDelegate.openGuide(_:)), "?")
        NSApp.helpMenu = help

        return main
    }
}
