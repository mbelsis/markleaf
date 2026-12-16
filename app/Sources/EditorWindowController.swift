import Cocoa
import WebKit
import UniformTypeIdentifiers

private let imageExtensions: Set<String> = ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic", "tiff", "tif", "bmp", "avif"]
private let markdownExtensions: Set<String> = ["md", "markdown", "mdown", "mkd", "mkdn", "mdwn", "txt", "text"]

/// Web view that takes file drops itself instead of letting the page navigate to them.
final class EditorWebView: WKWebView {
    weak var controller: EditorWindowController?

    private func fileURLs(_ sender: NSDraggingInfo) -> [URL] {
        sender.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
    }

    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        let op = super.draggingEntered(sender)
        return fileURLs(sender).isEmpty ? op : .copy
    }

    override func draggingUpdated(_ sender: NSDraggingInfo) -> NSDragOperation {
        let op = super.draggingUpdated(sender)
        return fileURLs(sender).isEmpty ? op : .copy
    }

    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        let urls = fileURLs(sender)
        guard !urls.isEmpty else { return super.performDragOperation(sender) }
        super.draggingExited(sender)
        let images = urls.filter { imageExtensions.contains($0.pathExtension.lowercased()) }
        if !images.isEmpty { controller?.insertImages(images) }
        for url in urls where markdownExtensions.contains(url.pathExtension.lowercased()) {
            NSDocumentController.shared.openDocument(withContentsOf: url, display: true) { _, _, _ in }
        }
        return true
    }
}

/// Breaks the retain cycle between the web view's content controller and the window controller.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}

final class EditorWindowController: NSWindowController, WKScriptMessageHandler, WKNavigationDelegate, NSMenuItemValidation {
    private(set) var webView: EditorWebView!
    private var ready = false

    init() {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1180, height: 760),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.minSize = NSSize(width: 560, height: 360)
        window.tabbingMode = .automatic
        window.center()
        super.init(window: window)
        shouldCascadeWindows = true
        window.setFrameAutosaveName("EditorWindow")

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(SchemeHandler(), forURLScheme: SchemeHandler.scheme)
        config.userContentController.add(WeakMessageHandler(self), name: "bridge")
        config.userContentController.addUserScript(WKUserScript(
            source: "window.__PREFS__ = \(Prefs.shared.json);",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if #available(macOS 13.3, *) { config.preferences.shouldPrintBackgrounds = true }
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        webView = EditorWebView(frame: window.contentLayoutRect, configuration: config)
        webView.controller = self
        webView.navigationDelegate = self
        webView.autoresizingMask = [.width, .height]
        webView.setValue(false, forKey: "drawsBackground")
        window.contentView = webView
        window.initialFirstResponder = webView
        webView.load(URLRequest(url: SchemeHandler.indexURL))
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    private var doc: Document? { document as? Document }

    // MARK: JavaScript bridge

    func call(_ js: String, _ args: [String: Any] = [:]) {
        guard ready else { return }
        webView.callAsyncJavaScript(js, arguments: args, in: nil, in: .page) { _ in }
    }

    func pushDocument() {
        guard let doc else { return }
        call("MD.setDocument(d)", ["d": [
            "text": doc.text,
            "baseDir": doc.fileURL?.deletingLastPathComponent().path ?? "",
            "name": doc.displayName ?? "Untitled",
        ]])
    }

    func pushBase() {
        guard let doc else { return }
        call("MD.setBase(d)", ["d": [
            "baseDir": doc.fileURL?.deletingLastPathComponent().path ?? "",
            "name": doc.displayName ?? "Untitled",
        ]])
    }

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "ready":
            ready = true
            pushDocument()
            window?.makeFirstResponder(webView)
        case "change":
            if let text = body["text"] as? String, let doc, text != doc.text {
                doc.text = text
                doc.updateChangeCount(.changeDone)
            }
        case "prefs":
            if let prefs = body["prefs"] as? [String: Any] { Prefs.shared.update(prefs, from: self) }
        case "openLink":
            if let href = body["href"] as? String { openLink(href) }
        case "copy":
            if let text = body["text"] as? String {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(text, forType: .string)
            }
        case "pickImage":
            pickImage(nil)
        case "pasteImage":
            pasteImage()
        default:
            break
        }
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == SchemeHandler.scheme && url.host == "app" { return decisionHandler(.allow) }
        if action.navigationType == .linkActivated, let scheme = url.scheme?.lowercased(),
           ["http", "https", "mailto"].contains(scheme) {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.load(URLRequest(url: SchemeHandler.indexURL))
    }

    private func openLink(_ href: String) {
        if let url = URL(string: href), let scheme = url.scheme?.lowercased() {
            if ["http", "https", "mailto"].contains(scheme) { NSWorkspace.shared.open(url) }
            return
        }
        // A relative link: another document or file next to this one.
        var path = href.components(separatedBy: CharacterSet(charactersIn: "#?")).first ?? href
        path = path.removingPercentEncoding ?? path
        guard !path.isEmpty else { return }
        let target: URL
        if path.hasPrefix("/") {
            target = URL(fileURLWithPath: path)
        } else if let dir = doc?.fileURL?.deletingLastPathComponent() {
            target = dir.appendingPathComponent(path).standardizedFileURL
        } else {
            return
        }
        guard FileManager.default.fileExists(atPath: target.path) else { NSSound.beep(); return }
        if markdownExtensions.contains(target.pathExtension.lowercased()) {
            NSDocumentController.shared.openDocument(withContentsOf: target, display: true) { _, _, _ in }
        } else {
            NSWorkspace.shared.open(target)
        }
    }

    // MARK: Menu commands

    /// Menu items carry the editor command name in `representedObject`.
    @objc func runCommand(_ sender: NSMenuItem) {
        guard let name = sender.representedObject as? String else { return }
        call("MD.command(name)", ["name": name])
    }

    func validateMenuItem(_ item: NSMenuItem) -> Bool {
        guard item.action == #selector(runCommand(_:)), let name = item.representedObject as? String else { return true }
        let parts = name.split(separator: ":").map(String.init)
        if parts.count == 2 {
            switch parts[0] {
            case "view": item.state = Prefs.shared.string("viewMode") == parts[1] ? .on : .off
            case "theme": item.state = Prefs.shared.string("theme") == parts[1] ? .on : .off
            case "toggle": item.state = Prefs.shared.bool(parts[1]) ? .on : .off
            default: break
            }
        }
        return ready
    }

    // MARK: Images

    @objc func pickImage(_ sender: Any?) {
        guard let window else { return }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.image]
        panel.allowsMultipleSelection = true
        panel.directoryURL = doc?.fileURL?.deletingLastPathComponent()
        panel.prompt = "Insert"
        panel.beginSheetModal(for: window) { [weak self] response in
            if response == .OK { self?.insertImages(panel.urls) }
        }
    }

    func insertImages(_ urls: [URL]) {
        let base = doc?.fileURL?.deletingLastPathComponent()
        let items: [[String: String]] = urls.map { url in
            ["alt": url.deletingPathExtension().lastPathComponent, "path": Self.markdownPath(for: url, relativeTo: base)]
        }
        call("MD.insertImages(list)", ["list": items])
    }

    /// Path to write in the Markdown source: relative when the image is near the document.
    static func markdownPath(for file: URL, relativeTo base: URL?) -> String {
        let f = file.standardizedFileURL.pathComponents
        var parts = f
        if let base {
            let b = base.standardizedFileURL.pathComponents
            var i = 0
            while i < b.count && i < f.count - 1 && b[i] == f[i] { i += 1 }
            let ups = b.count - i
            if i > 1 && ups <= 3 {
                parts = Array(repeating: "..", count: ups) + Array(f[i...])
                return parts.map(Self.encode).joined(separator: "/")
            }
        }
        return "/" + parts.dropFirst().map(Self.encode).joined(separator: "/")
    }

    private static func encode(_ component: String) -> String {
        var allowed = CharacterSet.urlPathAllowed
        allowed.remove(charactersIn: "()/")
        return component.addingPercentEncoding(withAllowedCharacters: allowed) ?? component
    }

    /// The pasteboard holds an image (a screenshot, a copied picture or image files).
    private func pasteImage() {
        let pb = NSPasteboard.general
        if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] {
            let images = urls.filter { imageExtensions.contains($0.pathExtension.lowercased()) }
            if !images.isEmpty { return insertImages(images) }
        }
        var png = pb.data(forType: .png)
        if png == nil, let tiff = pb.data(forType: .tiff), let rep = NSBitmapImageRep(data: tiff) {
            png = rep.representation(using: .png, properties: [:])
        }
        guard let data = png else { return }
        guard let dir = doc?.fileURL?.deletingLastPathComponent() else {
            let alert = NSAlert()
            alert.messageText = "Save the document first"
            alert.informativeText = "Pasted images are stored in an “assets” folder next to the document, so it needs a location on disk."
            if let window { alert.beginSheetModal(for: window) } else { alert.runModal() }
            return
        }
        let assets = dir.appendingPathComponent("assets", isDirectory: true)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyyMMdd-HHmmss"
        var file = assets.appendingPathComponent("image-\(formatter.string(from: Date())).png")
        var n = 2
        while FileManager.default.fileExists(atPath: file.path) {
            file = assets.appendingPathComponent("image-\(formatter.string(from: Date()))-\(n).png")
            n += 1
        }
        do {
            try FileManager.default.createDirectory(at: assets, withIntermediateDirectories: true)
            try data.write(to: file)
            call("MD.insertImages(list)", ["list": [["alt": "", "path": Self.markdownPath(for: file, relativeTo: dir)]]])
        } catch {
            presentError(error)
        }
    }

    // MARK: Export and print

    private func fetchExport(_ done: @escaping (_ html: String, _ title: String, _ hasMath: Bool) -> Void) {
        webView.evaluateJavaScript("MD.getExport()") { result, _ in
            guard let dict = result as? [String: Any], let html = dict["html"] as? String else { return }
            done(html, dict["title"] as? String ?? "Document", dict["hasMath"] as? Bool ?? false)
        }
    }

    private var exportBaseName: String {
        doc?.fileURL?.deletingPathExtension().lastPathComponent ?? doc?.displayName ?? "Untitled"
    }

    @objc func exportHTML(_ sender: Any?) {
        guard let window else { return }
        fetchExport { [weak self] html, title, hasMath in
            guard let self else { return }
            let panel = NSSavePanel()
            panel.allowedContentTypes = [.html]
            panel.nameFieldStringValue = self.exportBaseName + ".html"
            panel.directoryURL = self.doc?.fileURL?.deletingLastPathComponent()
            panel.beginSheetModal(for: window) { response in
                guard response == .OK, let url = panel.url else { return }
                do {
                    try Self.standaloneHTML(body: html, title: title, hasMath: hasMath)
                        .write(to: url, atomically: true, encoding: .utf8)
                } catch {
                    self.presentError(error)
                }
            }
        }
    }

    static func standaloneHTML(body: String, title: String, hasMath: Bool) -> String {
        let css = (Bundle.main.url(forResource: "preview", withExtension: "css", subdirectory: "web"))
            .flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? ""
        let escaped = title.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
        let katex = hasMath
            ? "<link rel=\"stylesheet\" href=\"https://cdn.jsdelivr.net/npm/katex@\(Bundle.main.object(forInfoDictionaryKey: "KaTeXVersion") as? String ?? "latest")/dist/katex.min.css\">\n"
            : ""
        return """
        <!doctype html>
        <html lang="en">
        <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>\(escaped)</title>
        \(katex)<style>
        \(css)
        body { margin: 0; background: var(--bg); }
        .markdown-body { max-width: 820px; margin: 0 auto; padding: 48px 28px 96px; }
        .markdown-body .code-wrap pre { margin: 0; }
        @media print { .markdown-body { max-width: none; padding: 0; } }
        </style>
        </head>
        <body>
        <article class="markdown-body">
        \(body)
        </article>
        </body>
        </html>

        """
    }

    @objc func copyHTML(_ sender: Any?) {
        fetchExport { html, _, _ in
            let pb = NSPasteboard.general
            pb.clearContents()
            pb.setString(html, forType: .string)
            pb.setString(html, forType: .html)
        }
    }

    @objc func exportPDF(_ sender: Any?) {
        guard let window else { return }
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.pdf]
        panel.nameFieldStringValue = exportBaseName + ".pdf"
        panel.directoryURL = doc?.fileURL?.deletingLastPathComponent()
        panel.beginSheetModal(for: window) { [weak self] response in
            guard response == .OK, let url = panel.url else { return }
            // Let the save sheet finish closing before the print job takes the window.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self?.runPrint(savingTo: url) }
        }
    }

    @objc func printPreview(_ sender: Any?) {
        runPrint(savingTo: nil)
    }

    func runPrint(savingTo url: URL?) {
        guard let window else { return }
        let info = NSPrintInfo.shared.copy() as! NSPrintInfo
        info.topMargin = 54
        info.bottomMargin = 54
        info.leftMargin = 54
        info.rightMargin = 54
        info.horizontalPagination = .fit
        info.verticalPagination = .automatic
        info.isHorizontallyCentered = false
        info.isVerticallyCentered = false
        if let url {
            info.jobDisposition = .save
            info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = url
        }
        let op = webView.printOperation(with: info)
        op.view?.frame = webView.bounds
        op.jobTitle = exportBaseName
        if url != nil {
            op.showsPrintPanel = false
            op.showsProgressPanel = false
        }
        op.runModal(for: window, delegate: nil, didRun: nil, contextInfo: nil)
    }
}

/// Serves the bundled editor page (`mdapp://app/…`) and local media for the preview (`mdapp://local/<absolute path>`).
final class SchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "mdapp"
    static let indexURL = URL(string: "mdapp://app/index.html")!
    private let webRoot = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true).standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let file = resolve(url),
              let data = try? Data(contentsOf: file) else {
            task.didFailWithError(NSError(domain: NSURLErrorDomain, code: NSURLErrorFileDoesNotExist))
            return
        }
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": mimeType(for: file),
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache",
        ])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func resolve(_ url: URL) -> URL? {
        switch url.host {
        case "app":
            let file = webRoot.appendingPathComponent(String(url.path.dropFirst())).standardizedFileURL
            return file.path.hasPrefix(webRoot.path + "/") ? file : nil
        case "local":
            // Only media is ever served from disk; documents themselves go through NSDocument.
            let file = URL(fileURLWithPath: url.path)
            guard let type = UTType(filenameExtension: file.pathExtension),
                  type.conforms(to: .image) || type.conforms(to: .audiovisualContent) else { return nil }
            return file
        default:
            return nil
        }
    }

    private func mimeType(for file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        default: return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
