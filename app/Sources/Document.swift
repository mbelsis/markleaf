import Cocoa

@objc(Document)
final class Document: NSDocument {
    /// Always mirrors the editor's content; the web view reports every change.
    var text: String = ""

    override init() {
        super.init()
        hasUndoManager = false   // undo history lives in the editor
    }

    override class var autosavesInPlace: Bool { true }

    override func makeWindowControllers() {
        addWindowController(EditorWindowController())
    }

    override func data(ofType typeName: String) throws -> Data {
        Data(text.utf8)
    }

    override func read(from data: Data, ofType typeName: String) throws {
        let decoded: String?
        if let utf8 = String(data: data, encoding: .utf8) {
            decoded = utf8
        } else if data.starts(with: [0xFF, 0xFE]) || data.starts(with: [0xFE, 0xFF]) {
            decoded = String(data: data, encoding: .utf16)
        } else {
            decoded = String(data: data, encoding: .windowsCP1252) ?? String(data: data, encoding: .isoLatin1)
        }
        guard var string = decoded else {
            throw NSError(domain: NSCocoaErrorDomain, code: NSFileReadCorruptFileError)
        }
        if string.hasPrefix("\u{FEFF}") { string.removeFirst() }
        text = string
        pushToWindows()   // no-op on first open; refreshes the editor on Revert
    }

    override var fileURL: URL? {
        didSet {
            DispatchQueue.main.async { [weak self] in
                self?.editorControllers.forEach { $0.pushBase() }
            }
        }
    }

    var editorControllers: [EditorWindowController] {
        windowControllers.compactMap { $0 as? EditorWindowController }
    }

    func pushToWindows() {
        let push = { [weak self] in self?.editorControllers.forEach { $0.pushDocument() } }
        if Thread.isMainThread { push() } else { DispatchQueue.main.async { push() } }
    }
}
