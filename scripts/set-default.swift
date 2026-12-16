// Makes an app the default for Markdown files. Usage: swift set-default.swift <path to .app>
import Cocoa
import UniformTypeIdentifiers

let app = URL(fileURLWithPath: CommandLine.arguments[1])
var types: [UTType] = []
if let markdown = UTType("net.daringfireball.markdown") { types.append(markdown) }
for ext in ["md", "markdown", "mdown", "mkd"] {
    if let type = UTType(filenameExtension: ext), !type.isDynamic, type != .plainText, !types.contains(type) {
        types.append(type)   // never take over ordinary text files
    }
}

var failed = types.isEmpty
let group = DispatchGroup()
for type in types {
    group.enter()
    NSWorkspace.shared.setDefaultApplication(at: app, toOpen: type) { error in
        if let error {
            failed = true
            FileHandle.standardError.write("Could not set default for \(type.identifier): \(error.localizedDescription)\n".data(using: .utf8)!)
        }
        group.leave()
    }
}
group.notify(queue: .main) { exit(failed ? 1 : 0) }
RunLoop.main.run(until: Date().addingTimeInterval(60))
exit(1)
