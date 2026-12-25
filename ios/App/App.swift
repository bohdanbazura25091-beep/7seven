import UIKit
import WebKit

/// 7Seven Креслярка для iPhone / iPad. Сторінка лежить усередині застосунку (Site.swift) і відкривається без сайту й без інтернету.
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

final class MainController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    private var web: WKWebView!
    private let site = Site()
    private let notices = Notices()
    private let laser = Laser()
    private let voice = Voice()
    private var checked = Date.distantPast

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    private let low = UIView()
    private func paintLow(dark: Bool) {
        low.backgroundColor = dark ? UIColor(red: 21 / 255, green: 21 / 255, blue: 27 / 255, alpha: 1) : .white
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(site, forURLScheme: "kreslyarka")
        c.allowsInlineMediaPlayback = true
        let js = (try? String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8)) ?? ""
        c.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "app")
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.keyboardDismissMode = .interactive
        web.allowsLinkPreview = false
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        // смуга під нижнім меню — того ж кольору, що й меню
        paintLow(dark: traitCollection.userInterfaceStyle == .dark)
        low.translatesAutoresizingMaskIntoConstraints = false
        view.insertSubview(low, belowSubview: web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: g.topAnchor), web.bottomAnchor.constraint(equalTo: g.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: g.leadingAnchor), web.trailingAnchor.constraint(equalTo: g.trailingAnchor),
            low.topAnchor.constraint(equalTo: g.bottomAnchor), low.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            low.leadingAnchor.constraint(equalTo: view.leadingAnchor), low.trailingAnchor.constraint(equalTo: view.trailingAnchor)])
        notices.opened = { [weak self] h in self?.emit(["e": "nt", "h": h]) }
        laser.send = { [weak self] o in DispatchQueue.main.async { self?.emit(o) } }
        voice.send = { [weak self] o in self?.emit(o) }
        NotificationCenter.default.addObserver(self, selector: #selector(voiceOff), name: UIApplication.didEnterBackgroundNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(quietCheck), name: UIApplication.didBecomeActiveNotification, object: nil)
        load()
    }

    @objc private func voiceOff() { voice.stop(keep: true, tell: true) }

    /// подія для сторінки: window.__app.ev(…). Сторінка ще вантажиться — подія чекає
    private var ready = false, queue: [[String: Any]] = []
    private func emit(_ o: [String: Any]) {
        guard ready else { queue.append(o); return }
        guard let d = try? JSONSerialization.data(withJSONObject: o), let s = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.__app&&window.__app.ev(\(s))", completionHandler: nil)
    }

    private func load() { voice.stop(keep: false, tell: false); ready = false; web.load(URLRequest(url: Site.home)) }

    // MARK: нові версії
    /// тихо, не частіше ніж раз на годину; докачане вмикається з наступного запуску
    @objc private func quietCheck() {
        guard Date().timeIntervalSince(checked) > 3600 else { return }
        checked = Date()
        Task { _ = await site.check() }
    }

    private func loudCheck() {
        Task { @MainActor in
            switch await site.check() {
            case .none: say("У вас найновіша версія.") {}
            case .failed: say("Не вдалося перевірити. Подивіться, чи є інтернет, і спробуйте ще раз.") {}
            case .ready(let n):
                let a = UIAlertController(title: "Є нова версія v \(String(format: "%.2f", Double(n) / 100))", message: "Заміри, фото й ціни залишаться на місці.", preferredStyle: .alert)
                a.addAction(UIAlertAction(title: "Пізніше", style: .cancel))
                a.addAction(UIAlertAction(title: "Оновити", style: .default) { [weak self] _ in self?.site.pick(); self?.load() })
                present(a, animated: true)
            }
        }
    }

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        // це програма, а не сторінка: щипок її не збільшує (план і фото збільшуються самі, всередині)
        w.scrollView.pinchGestureRecognizer?.isEnabled = false
        ready = true
        let q = queue
        queue = []
        q.forEach(emit)
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            w.evaluateJavaScript("typeof window.__7s") { r, _ in
                if (r as? String) != "object", let me = self, me.site.reject() { me.load() }
            }
        }
        #if DEBUG
        selfTest()
        #endif
    }

    // MARK: переходи: своє — тут, решта — у Safari чи відповідній програмі
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url else { return done(.cancel) }
        if ["kreslyarka", "blob", "about", "data"].contains(u.scheme ?? "") || a.targetFrame?.isMainFrame == false { return done(.allow) }
        done(.cancel)
        UIApplication.shared.open(u)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, ["http", "https", "tel", "mailto"].contains(u.scheme ?? "") { UIApplication.shared.open(u) }
        return nil
    }

    // iOS може вивантажити сторінку з пам'яті — відкриваємо знову (чернетка збережена)
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() }

    // MARK: прохання сторінки (bridge.js)
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, let o = m.body as? [String: Any] else { return reply(nil, "bad") }
        let s = o["s"] as? String ?? ""
        switch o["t"] as? String {
        case "copy": site.saveCopy(o["d"] as? String ?? "") ? reply(true, nil) : reply(nil, "copy")
        case "clip": UIPasteboard.general.string = s; reply(true, nil)
        case "print": printPage(s); reply(true, nil)
        case "low": paintLow(dark: o["dark"] as? Bool ?? false); reply(true, nil)
        case "upd": loudCheck(); reply(true, nil)
        case "can": reply(["lidar": RoomScan.ready], nil)
        case "sr":
            if o["op"] as? String == "start" { voice.start(o["lang"] as? String ?? "uk-UA") { reply($0 ?? "ok", nil) } }
            else { voice.stop(keep: o["keep"] as? Bool ?? false, tell: true); reply("ok", nil) }
        case "ntAsk": notices.ask { reply($0, nil) }
        case "notify": notices.set(o["list"] as? [[String: Any]] ?? []); reply(true, nil)
        case "bt":
            switch o["op"] as? String {
            case "scan": laser.scan()
            case "stop": laser.stop()
            case "connect": laser.connect(o["id"] as? String ?? "")
            case "write": laser.write(o["ch"] as? String ?? "", o["x"] as? String ?? "")
            default: laser.off()
            }
            reply(true, nil)
        case "scan":
            if presentedViewController != nil { return reply(nil, "busy") }
            RoomScan.open(from: self) { reply($0, nil) }
        case "share": share(o) { reply($0, nil) }
        default: reply(nil, "unknown")
        }
    }

    /// файли (PDF, .glc, резервна копія) і посилання — вікно «Поділитися / Зберегти у Файли»
    private func share(_ o: [String: Any], _ done: @escaping (Bool) -> Void) {
        var items: [Any] = []
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        for f in o["files"] as? [[String: String]] ?? [] {
            let u = dir.appendingPathComponent((f["n"] ?? "file").replacingOccurrences(of: "/", with: "_"))
            guard let d = Data(base64Encoded: f["d"] ?? ""), (try? d.write(to: u)) != nil else { say("Не вдалося зберегти файл.") {}; return done(false) }
            items.append(u)
        }
        if let t = o["text"] as? String, !t.isEmpty { items.append(t) }
        if let t = o["url"] as? String, let u = URL(string: t) { items.append(u) }
        if items.isEmpty || presentedViewController != nil { return done(false) }
        let v = UIActivityViewController(activityItems: items, applicationActivities: nil)
        v.completionWithItemsHandler = { _, ok, _, _ in done(ok); try? FileManager.default.removeItem(at: dir) }
        v.popoverPresentationController?.sourceView = view
        v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        v.popoverPresentationController?.permittedArrowDirections = []
        present(v, animated: true)
    }

    private func printPage(_ name: String) {
        let p = UIPrintInteractionController.shared
        let i = UIPrintInfo(dictionary: nil)
        i.jobName = name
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
        done(o.protocol == "kreslyarka" ? .grant : .deny)
    }

    #if DEBUG
    /// лише для перевірок на симуляторі: виконати JS із тесту й показати відповідь
    private lazy var answer: UILabel = {
        let l = UILabel(frame: CGRect(x: 0, y: 60, width: 40, height: 10)); l.accessibilityIdentifier = "answer"; l.font = .systemFont(ofSize: 4); l.textColor = .gray
        view.addSubview(l); return l
    }()
    private func selfTest() {
        guard let js = ProcessInfo.processInfo.environment["JS"] else { return }
        web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { [weak self] r in
            switch r { case .success(let v): self?.answer.text = "\(v ?? "nil")"; case .failure(let e): self?.answer.text = "ПОМИЛКА \((e as NSError).userInfo)" }
        }
    }
    #endif
}
