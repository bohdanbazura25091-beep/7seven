import AVFoundation
import Speech

/// Голос → текст українською. Сторінка бачить це як звичайний webkitSpeechRecognition (bridge.js).
/// Після кожної паузи сказане віддаємо як готове й слухаємо далі, доки не вимкнуть.
final class Voice {
    var send: (([String: Any]) -> Void)?
    private let engine = AVAudioEngine()
    private let lock = NSLock()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var rec: SFSpeechRecognizer?
    private var active = false, tapped = false, text = "", run = 0, fails = 0
    private var pause: Timer?, idle: Timer?

    /// done(nil) — слухаємо; інакше причина: "not-allowed", "network", "audio-capture"
    func start(_ lang: String, _ done: @escaping (String?) -> Void) {
        SFSpeechRecognizer.requestAuthorization { s in
            guard s == .authorized else { return DispatchQueue.main.async { done("not-allowed") } }
            AVAudioSession.sharedInstance().requestRecordPermission { ok in
                DispatchQueue.main.async { ok ? self.begin(lang, done) : done("not-allowed") }
            }
        }
    }

    private func begin(_ lang: String, _ done: (String?) -> Void) {
        stop(keep: false, tell: false)
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: lang)), r.isAvailable else { return done("network") }
        rec = r
        let s = AVAudioSession.sharedInstance()
        do {
            try s.setCategory(.record, mode: .measurement, options: .duckOthers)
            try s.setActive(true, options: .notifyOthersOnDeactivation)
            let node = engine.inputNode, f = node.outputFormat(forBus: 0)
            guard f.sampleRate > 0, f.channelCount > 0 else { release(); return done("audio-capture") }
            node.installTap(onBus: 0, bufferSize: 1024, format: f) { [weak self] b, _ in
                guard let me = self else { return }
                me.lock.lock()
                me.request?.append(b)
                me.lock.unlock()
            }
            tapped = true
            engine.prepare()
            try engine.start()
        } catch { release(); return done("audio-capture") }
        active = true
        fails = 0
        listen()
        stayIdle()
        done(nil)
    }

    /// новий відрізок мови; мікрофон при цьому не вимикається, тож слова не губляться
    private func listen() {
        guard active, let r = rec else { return }
        run += 1
        let my = run, q = SFSpeechAudioBufferRecognitionRequest()
        q.shouldReportPartialResults = true
        q.taskHint = .dictation
        q.contextualStrings = ["АБ", "БЦ", "ЦД", "ДЕ", "ЕФ", "ФГ", "ГХ", "ХА", "ДА", "діагональ АЦ", "діагональ БД", "стіна"]
        lock.lock()
        let old = request
        request = q
        lock.unlock()
        old?.endAudio()
        task?.cancel()
        text = ""
        task = r.recognitionTask(with: q) { [weak self] res, err in
            DispatchQueue.main.async {
                guard let me = self, me.active, me.run == my else { return }
                if let res = res {
                    let t = res.bestTranscription.formattedString
                    if !t.isEmpty, t != me.text {
                        me.text = t
                        me.fails = 0
                        me.say("text", ["s": t, "f": false])
                        me.stayIdle()
                        me.pause?.invalidate()
                        me.pause = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: false) { _ in me.commit() }
                    }
                    if res.isFinal { me.commit() }
                } else if err != nil {
                    // «нічого не почуто» — слухаємо далі; якщо помилка повторюється, здаємось
                    me.fails += 1
                    if me.fails > 6 { me.say("err", ["m": "network"]); return me.stop(keep: true, tell: true) }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { if me.active, me.run == my { me.commit() } }
                }
            }
        }
    }

    private func commit() {
        pause?.invalidate()
        if !text.isEmpty { say("text", ["s": text, "f": true]); text = "" }
        listen()
    }

    /// 40 секунд тиші — вимикаємо мікрофон самі
    private func stayIdle() {
        idle?.invalidate()
        idle = Timer.scheduledTimer(withTimeInterval: 40, repeats: false) { [weak self] _ in self?.stop(keep: true, tell: true) }
    }

    func stop(keep: Bool, tell: Bool) {
        guard active else { return }
        active = false
        pause?.invalidate()
        idle?.invalidate()
        if keep, !text.isEmpty { say("text", ["s": text, "f": true]) }
        text = ""
        task?.cancel()
        task = nil
        lock.lock()
        request?.endAudio()
        request = nil
        lock.unlock()
        release()
        if tell { say("end") }
    }

    private func release() {
        engine.stop()
        if tapped { engine.inputNode.removeTap(onBus: 0); tapped = false }
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func say(_ k: String, _ more: [String: Any] = [:]) {
        var o = more; o["e"] = "sr"; o["k"] = k; send?(o)
    }
}
