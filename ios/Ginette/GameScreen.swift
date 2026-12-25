import SwiftUI
import WebKit

/// Écran unique : l'interface du dossier web, reliée aux vibrations, au presse-papiers et au fichier de sauvegarde.
struct GameScreen: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }

    func makeUIView(context: Context) -> WKWebView {
        let bridge = context.coordinator, config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.userContentController.add(bridge, name: "ginette")
        if let script = SaveFile.restoreScript() {
            config.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = bridge
        view.uiDelegate = bridge
        view.isOpaque = false
        view.backgroundColor = UIColor(named: "Fond")
        view.scrollView.backgroundColor = UIColor(named: "Fond")
        view.scrollView.contentInsetAdjustmentBehavior = .never // les marges viennent de env(safe-area-inset-*) en CSS
        view.allowsLinkPreview = false
        bridge.view = view
        view.load(URLRequest(url: BundleSchemeHandler.start))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}

final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    weak var view: WKWebView?
    private let light = UIImpactFeedbackGenerator(style: .light), medium = UIImpactFeedbackGenerator(style: .medium), heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let selection = UISelectionFeedbackGenerator(), notice = UINotificationFeedbackGenerator()

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let json = body["save"] as? String { SaveFile.write(json) }
        if let text = body["copy"] as? String { UIPasteboard.general.string = text }
        if let theme = body["theme"] as? String {
            view?.overrideUserInterfaceStyle = theme == "dark" ? .dark : theme == "light" ? .light : .unspecified
            view?.window?.overrideUserInterfaceStyle = view?.overrideUserInterfaceStyle ?? .unspecified
        }
        if let kind = body["haptic"] as? String {
            DispatchQueue.main.asyncAfter(deadline: .now() + (body["delay"] as? Double ?? 0)) { self.vibrate(kind) }
        }
    }

    private func vibrate(_ kind: String) {
        switch kind {
        case "light": light.impactOccurred()
        case "medium": medium.impactOccurred()
        case "heavy": heavy.impactOccurred()
        case "select": selection.selectionChanged()
        case "success": notice.notificationOccurred(.success)
        case "warning": notice.notificationOccurred(.warning)
        case "error": notice.notificationOccurred(.error)
        default: break
        }
    }

    // Les liens externes (sources, Lichess) s'ouvrent dans Safari.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.scheme == "https" else { return decisionHandler(.allow) }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    // iOS peut arrêter le processus web en arrière-plan : la partie en cours est relue depuis la sauvegarde.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

/// Copie de la progression dans un fichier, restaurée si le stockage web a été vidé.
enum SaveFile {
    private static let url: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("sauvegarde.json")
    }()
    private static let queue = DispatchQueue(label: "ginette.sauvegarde", qos: .utility)

    static func write(_ json: String) { queue.async { try? Data(json.utf8).write(to: url, options: .atomic) } }

    static func restoreScript() -> String? {
        guard let json = try? String(contentsOf: url, encoding: .utf8), let literal = try? JSONEncoder().encode(json) else { return nil }
        return "window.__ginetteBackup = \(String(decoding: literal, as: UTF8.self));"
    }
}
