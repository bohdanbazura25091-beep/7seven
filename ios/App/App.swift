import UIKit
import WebKit

/// 7Seven Креслярка: вікно, що відкриває сайт креслярки. Оновлюється разом із сайтом, без інтернету працює зі збереженої копії.
let site = URL(string: "https://bohdanbazura25091-beep.github.io/7seven/")!

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = MainController()
        window?.makeKeyAndVisible()
        return true
    }
}

final class MainController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    private var web: WKWebView!
    private var files: [ObjectIdentifier: URL] = [:]

    // Друк через iOS (у WKWebView window.print не працює) і без кнопки «Встановити»: програма вже встановлена.
    private let bridge = """
    window.print=function(){window.webkit.messageHandlers.print.postMessage(document.title||'7Seven')};
    (function(){var s=document.createElement('style');s.textContent='#inst{display:none!important}';(document.head||document.documentElement).appendChild(s)})();
    """

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let c = WKWebViewConfiguration()
        c.limitsNavigationsToAppBoundDomains = true
        c.allowsInlineMediaPlayback = true
        c.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.add(self, name: "print")
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = true
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: g.topAnchor), web.bottomAnchor.constraint(equalTo: g.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: g.leadingAnchor), web.trailingAnchor.constraint(equalTo: g.trailingAnchor)])
        load()
    }

    private func load() { web.load(URLRequest(url: site)) }

    // MARK: переходи
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url else { return done(.cancel) }
        if u.scheme == "retry" { done(.cancel); return load() }
        if a.shouldPerformDownload { return done(.download) }
        if u.scheme == "blob" || u.scheme == "about" || u.scheme == "data" || (u.scheme == "https" && u.host == site.host) || a.targetFrame?.isMainFrame == false { return done(.allow) }
        done(.cancel)
        UIApplication.shared.open(u)
    }

    // посилання «в новому вікні»
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { if u.scheme == "https", u.host == site.host { w.load(a.request) } else { UIApplication.shared.open(u) } }
        return nil
    }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        let x = e as NSError
        if x.code == NSURLErrorCancelled || x.domain == "WebKitErrorDomain" { return }
        w.loadHTMLString("""
        <!DOCTYPE html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:17px -apple-system;text-align:center"><div style="padding:24px">
        <h2>Немає інтернету</h2><p>Перший запуск потребує інтернету.<br>Далі креслярка працює й без нього.</p>
        <a href="retry://x" style="display:inline-block;margin-top:14px;padding:14px 28px;border-radius:12px;background:#fff;color:#000;text-decoration:none;font-weight:700">Спробувати ще</a></div></body></html>
        """, baseURL: nil)
    }

    // iOS може вивантажити сторінку з пам'яті — відкриваємо знову (чернетка збережена)
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() }

    // MARK: файли (PDF, .glc, резервна копія) — вікно «Поділитися / Зберегти у Файли»
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }

    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler done: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let u = dir.appendingPathComponent(name.replacingOccurrences(of: "/", with: "_"))
        files[ObjectIdentifier(d)] = u
        done(u)
    }

    func downloadDidFinish(_ d: WKDownload) {
        guard let u = files.removeValue(forKey: ObjectIdentifier(d)) else { return }
        let v = UIActivityViewController(activityItems: [u], applicationActivities: nil)
        v.popoverPresentationController?.sourceView = view
        v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        v.popoverPresentationController?.permittedArrowDirections = []
        present(v, animated: true)
    }

    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) {
        files.removeValue(forKey: ObjectIdentifier(d))
        say("Не вдалося зберегти файл: " + e.localizedDescription) {}
    }

    // MARK: друк
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        let p = UIPrintInteractionController.shared
        let i = UIPrintInfo(dictionary: nil)
        i.jobName = m.body as? String ?? "7Seven"
        i.outputType = .general
        p.printInfo = i
        p.printFormatter = web.viewPrintFormatter()
        if UIDevice.current.userInterfaceIdiom == .pad {
            p.present(from: CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1), in: view, animated: true)
        } else { p.present(animated: true) }
    }

    // MARK: вікна сторінки й дозволи
    private func say(_ t: String, _ done: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Гаразд", style: .default) { _ in done() })
        present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) { say(m, done) }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Скасувати", style: .cancel) { _ in done(false) })
        a.addAction(UIAlertAction(title: "Так", style: .default) { _ in done(true) })
        present(a, animated: true)
    }

    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type t: WKMediaCaptureType, decisionHandler done: @escaping (WKPermissionDecision) -> Void) {
        done(o.host == site.host ? .grant : .deny)
    }
}
