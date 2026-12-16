import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationWillFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = MainMenu.build()
        Prefs.shared.applyAppearance()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.activate(ignoringOtherApps: true)
        SelfTest.runIfRequested()
    }

    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    /// Help > Markdown Guide: opens the bundled sample as a new untitled document.
    @objc func openGuide(_ sender: Any?) {
        guard let url = Bundle.main.url(forResource: "Guide", withExtension: "md"),
              let text = try? String(contentsOf: url, encoding: .utf8),
              let doc = try? NSDocumentController.shared.openUntitledDocumentAndDisplay(true) as? Document
        else { return }
        doc.text = text
        doc.pushToWindows()
    }
}

/// User preferences shared by every window, persisted in UserDefaults.
final class Prefs {
    static let shared = Prefs()
    private static let key = "editorPrefs"
    private(set) var values: [String: Any] = [
        "viewMode": "split", "theme": "system", "fontSize": 15, "lineNumbers": false,
        "wordWrap": true, "outline": false, "syncScroll": true, "spellcheck": true, "split": 0.5,
    ]

    private init() {
        if let saved = UserDefaults.standard.dictionary(forKey: Prefs.key) {
            for (k, v) in saved where values[k] != nil { values[k] = v }
        }
    }

    var json: String {
        guard let data = try? JSONSerialization.data(withJSONObject: values),
              let s = String(data: data, encoding: .utf8) else { return "{}" }
        return s
    }

    func string(_ key: String) -> String { values[key] as? String ?? "" }
    func bool(_ key: String) -> Bool { values[key] as? Bool ?? false }

    func update(_ new: [String: Any], from source: EditorWindowController?) {
        for (k, v) in new where values[k] != nil { values[k] = v }
        UserDefaults.standard.set(values, forKey: Prefs.key)
        applyAppearance()
        for doc in NSDocumentController.shared.documents {
            for case let wc as EditorWindowController in doc.windowControllers where wc !== source {
                wc.call("MD.applyPrefs(prefs)", ["prefs": values])
            }
        }
    }

    func applyAppearance() {
        switch string("theme") {
        case "light": NSApp.appearance = NSAppearance(named: .aqua)
        case "dark": NSApp.appearance = NSAppearance(named: .darkAqua)
        default: NSApp.appearance = nil
        }
    }
}

/// Developer check: `MDEDITOR_TEST_OUT=<dir> [MDEDITOR_TEST_FILE=<md>] [MDEDITOR_TEST_JS=<js>]`
/// opens a document, optionally runs a script, then writes a snapshot, a PDF and a JSON report.
enum SelfTest {
    static func runIfRequested() {
        let env = ProcessInfo.processInfo.environment
        guard let out = env["MDEDITOR_TEST_OUT"] else { return }
        let dir = URL(fileURLWithPath: out)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)

        let start = { (doc: NSDocument?) in
            DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) {
                guard let wc = (doc ?? NSDocumentController.shared.documents.first)?
                    .windowControllers.first as? EditorWindowController else { exit(2) }
                if let size = env["MDEDITOR_TEST_SIZE"]?.split(separator: "x").compactMap({ Double($0) }), size.count == 2 {
                    wc.window?.setContentSize(NSSize(width: size[0], height: size[1]))
                }
                let js = env["MDEDITOR_TEST_JS"] ?? ""
                wc.webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { jsResult in
                    var jsOut = "null"
                    switch jsResult {
                    case .success(let v): jsOut = String(describing: v)
                    case .failure(let e): jsOut = "ERROR: \(e)"
                    }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
                        wc.webView.evaluateJavaScript("JSON.stringify({errors: window.__errors, text: MD.getText().length, preview: document.getElementById('preview').children.length})") { result, _ in
                            let report = "{\"page\": \(result as? String ?? "null"), \"js\": \(String(reflecting: jsOut))}"
                            try? report.write(to: dir.appendingPathComponent("report.json"), atomically: true, encoding: .utf8)
                            wc.webView.takeSnapshot(with: nil) { image, _ in
                                if let tiff = image?.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                                   let png = rep.representation(using: .png, properties: [:]) {
                                    try? png.write(to: dir.appendingPathComponent("snapshot.png"))
                                }
                                if env["MDEDITOR_TEST_SAVE"] != nil { (wc.document as? NSDocument)?.save(nil) }
                                if env["MDEDITOR_TEST_PDF"] != nil {
                                    wc.runPrint(savingTo: dir.appendingPathComponent("export.pdf"))
                                }
                                DispatchQueue.main.asyncAfter(deadline: .now() + 4) { exit(0) }
                            }
                        }
                    }
                }
            }
        }

        if let file = env["MDEDITOR_TEST_FILE"] {
            NSDocumentController.shared.openDocument(withContentsOf: URL(fileURLWithPath: file), display: true) { doc, _, _ in start(doc) }
        } else {
            start(nil)
        }
    }
}
