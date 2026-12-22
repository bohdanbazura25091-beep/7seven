import Foundation
import WebKit

/// Файли креслярки. Повна копія лежить усередині застосунку; свіжіша версія із сайту докачується у фоні
/// й вмикається лише цілою. Якщо вона не запустилась — повертаємось до тієї, що всередині застосунку.
final class Site: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "kreslyarka://app/index.html")!
    private let fm = FileManager.default, ud = UserDefaults.standard
    private let inside = Bundle.main.bundleURL.appendingPathComponent("Web", isDirectory: true)
    private lazy var support: URL = {
        let u = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? fm.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()
    private var copyFile: URL { support.appendingPathComponent("kopiya.json") }
    private var sites: URL { support.appendingPathComponent("site", isDirectory: true) }
    private(set) var version = 0
    private var folder: URL?
    private var busy = false

    /// звідки брати нові версії (у перевірках на симуляторі — підставна тека)
    private let remote: URL = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["SITE"], let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://bohdanbazura25091-beep.github.io/7seven/")!
    }()

    override init() {
        super.init()
        #if DEBUG
        if ProcessInfo.processInfo.environment["RESET"] != nil { try? fm.removeItem(at: sites); try? fm.removeItem(at: copyFile); bad = [] }
        #endif
        pick()
    }

    private static func number(_ s: String) -> Int? {
        guard let r = s.range(of: "'7seven-v[0-9]+'", options: .regularExpression) else { return nil }
        return Int(s[r].filter(\.isNumber).dropFirst())   // перша цифра — з назви «7seven»
    }
    private var bad: [Int] { get { ud.array(forKey: "bad") as? [Int] ?? [] } set { ud.set(Array(newValue.suffix(20)), forKey: "bad") } }

    /// вибрати найновішу цілу версію
    func pick() {
        let own = (try? String(contentsOf: inside.appendingPathComponent("sw.js"), encoding: .utf8)).flatMap(Site.number) ?? 0
        version = own; folder = nil
        for d in (try? fm.contentsOfDirectory(at: sites, includingPropertiesForKeys: nil)) ?? [] {
            guard let n = Int(d.lastPathComponent), n > own, !bad.contains(n) else { try? fm.removeItem(at: d); continue }
            if n > version { version = n; folder = d }
        }
    }

    /// докачана версія не запустилась
    func reject() -> Bool {
        guard folder != nil else { return false }
        bad.append(version); pick()
        return true
    }

    enum Found { case none, ready(Int), failed }

    /// перевірити сайт і докачати нову версію
    @MainActor func check() async -> Found {
        if busy { return .failed }
        busy = true; defer { busy = false }
        do {
            let sw = try await get("sw.js"), t = String(decoding: sw, as: UTF8.self)
            guard let n = Site.number(t) else { return .failed }
            if n <= version || bad.contains(n) { return .none }
            let to = sites.appendingPathComponent(String(n), isDirectory: true)
            if fm.fileExists(atPath: to.path) { return .ready(n) }
            guard let a = t.range(of: "const F=["), let b = t.range(of: "]", range: a.upperBound..<t.endIndex) else { return .failed }
            let names = t[a.upperBound..<b.lowerBound].split(separator: ",").map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " '\"\n")) }
                .filter { !$0.isEmpty && $0 != "./" && !$0.contains("..") && !$0.contains("/") }
            guard names.contains("index.html") else { return .failed }
            let tmp = support.appendingPathComponent("site-new", isDirectory: true)
            try? fm.removeItem(at: tmp)
            try fm.createDirectory(at: tmp, withIntermediateDirectories: true)
            for f in names {
                let d = try await get(f)
                if f == "index.html" {
                    let h = String(decoding: d, as: UTF8.self)
                    guard h.contains("'7seven-v\(n)'"), h.trimmingCharacters(in: .whitespacesAndNewlines).hasSuffix("</html>") else { return .failed }
                }
                try d.write(to: tmp.appendingPathComponent(f))
            }
            try sw.write(to: tmp.appendingPathComponent("sw.js"))
            try fm.createDirectory(at: sites, withIntermediateDirectories: true)
            try fm.moveItem(at: tmp, to: to)
            return .ready(n)
        } catch { return .failed }
    }

    private func get(_ name: String) async throws -> Data {
        var q = URLRequest(url: remote.appendingPathComponent(name), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        q.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        let (d, r) = try await URLSession.shared.data(for: q)
        if let h = r as? HTTPURLResponse, h.statusCode != 200 { throw URLError(.badServerResponse) }
        if d.isEmpty { throw URLError(.zeroByteResource) }
        return d
    }

    /// запасна копія даних сторінки (заміри, прайс, вхід)
    func saveCopy(_ s: String) -> Bool {
        (try? Data(s.utf8).write(to: copyFile, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil
    }

    // MARK: видача файлів сторінці
    private static let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8",
                                "webmanifest": "application/manifest+json", "png": "image/png", "svg": "image/svg+xml", "css": "text/css; charset=utf-8"]

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let u = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        var p = u.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if p.isEmpty { p = "index.html" }
        var data: Data?
        if p == "__copy" { data = try? Data(contentsOf: copyFile) }
        else if !p.contains("..") {
            if let f = folder { data = try? Data(contentsOf: f.appendingPathComponent(p)) }
            if data == nil { data = try? Data(contentsOf: inside.appendingPathComponent(p)) }
        }
        let type = p == "__copy" ? "application/json; charset=utf-8" : Site.types[(p as NSString).pathExtension.lowercased()] ?? "application/octet-stream"
        let d = data ?? Data()
        task.didReceive(HTTPURLResponse(url: u, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1",
                                        headerFields: ["Content-Type": type, "Content-Length": String(d.count), "Cache-Control": "no-store"])!)
        task.didReceive(d)
        task.didFinish()
    }

    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}
