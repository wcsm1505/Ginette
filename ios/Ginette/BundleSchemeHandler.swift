import UniformTypeIdentifiers
import WebKit

/// Sert les fichiers embarqués dans l'application à l'adresse ginette://app/… : aucune connexion n'est nécessaire.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "ginette"
    static let start = URL(string: "ginette://app/index.html")!

    private let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true).standardizedFileURL
    private let queue = DispatchQueue(label: "ginette.fichiers", qos: .userInitiated)
    private var active = Set<ObjectIdentifier>() // utilisé uniquement sur le fil principal

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task), url = task.request.url!
        active.insert(id)
        queue.async { [root] in
            let file = root.appendingPathComponent(url.path).standardizedFileURL
            let data = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
            let headers = [
                "Content-Type": Self.mimeType(file.pathExtension),
                "Content-Length": String(data?.count ?? 0),
                "Cache-Control": "no-cache",
            ]
            let response = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!
            DispatchQueue.main.async {
                // Répondre à une requête arrêtée provoquerait une exception.
                guard self.active.remove(id) != nil else { return }
                task.didReceive(response)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        active.remove(ObjectIdentifier(task))
    }

    private static func mimeType(_ ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "wasm": return "application/wasm"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        default: return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
