import UIKit

/// Сканування кімнати камерою (RoomPlan, iOS 16+, лише iPhone / iPad з LiDAR).
/// Віддає креслярці стіни, двері й вікна в метрах; контур складає вона (scRoom в index.html).
enum RoomScan {
    static var ready: Bool {
        #if canImport(RoomPlan) && !targetEnvironment(simulator)
        if #available(iOS 16.0, *) { return RoomScanController.supported }
        #endif
        return false
    }
    /// done(nil) — скасовано або не вийшло
    static func open(from v: UIViewController, _ done: @escaping ([String: Any]?) -> Void) {
        #if canImport(RoomPlan) && !targetEnvironment(simulator)
        if #available(iOS 16.0, *), ready {
            let c = RoomScanController()
            c.done = done
            c.modalPresentationStyle = .fullScreen
            v.present(c, animated: true)
            return
        }
        #endif
        done(nil)
    }
}

#if canImport(RoomPlan) && !targetEnvironment(simulator)
import RoomPlan

@available(iOS 16.0, *)
final class RoomScanController: UIViewController, RoomCaptureViewDelegate {
    static var supported: Bool { RoomCaptureSession.isSupported }

    var done: (([String: Any]?) -> Void)?
    private var cap: RoomCaptureView?
    private var room: CapturedRoom?
    private let main = UIButton(type: .system), cancel = UIButton(type: .system)
    private var running = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let c = RoomCaptureView(frame: view.bounds)
        c.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        c.delegate = self
        view.addSubview(c)
        cap = c
        style(main, UIColor(red: 208 / 255, green: 25 / 255, blue: 95 / 255, alpha: 1))
        style(cancel, UIColor(white: 0, alpha: 0.6))
        main.addTarget(self, action: #selector(tapMain), for: .touchUpInside)
        cancel.addTarget(self, action: #selector(tapCancel), for: .touchUpInside)
        cancel.setTitle("Скасувати", for: .normal)
        let s = UIStackView(arrangedSubviews: [cancel, main])
        s.spacing = 12
        s.distribution = .fillEqually
        s.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(s)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            s.leadingAnchor.constraint(equalTo: g.leadingAnchor, constant: 16), s.trailingAnchor.constraint(equalTo: g.trailingAnchor, constant: -16),
            s.bottomAnchor.constraint(equalTo: g.bottomAnchor, constant: -12), s.heightAnchor.constraint(equalToConstant: 52)])
    }

    private func style(_ b: UIButton, _ c: UIColor) {
        b.backgroundColor = c
        b.setTitleColor(.white, for: .normal)
        b.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        b.layer.cornerRadius = 14
    }

    override func viewDidAppear(_ a: Bool) { super.viewDidAppear(a); begin() }

    override func viewWillDisappear(_ a: Bool) {
        super.viewWillDisappear(a)
        UIApplication.shared.isIdleTimerDisabled = false
        if running { running = false; cap?.captureSession.stop() }
    }

    private func begin() {
        guard !running, room == nil else { return }
        running = true
        UIApplication.shared.isIdleTimerDisabled = true
        main.setTitle("Завершити", for: .normal)
        cap?.captureSession.run(configuration: RoomCaptureSession.Configuration())
    }

    @objc private func tapMain() {
        if let r = room { return close(Self.pack(r)) }
        guard running else { return }
        running = false
        main.isEnabled = false
        main.setTitle("Рахую…", for: .normal)
        cap?.captureSession.stop()
    }

    @objc private func tapCancel() { close(nil) }

    private func close(_ o: [String: Any]?) {
        let d = done
        done = nil
        dismiss(animated: true) { d?(o) }
    }

    func captureView(shouldPresent d: CapturedRoomData, error: Error?) -> Bool { done != nil }

    func captureView(didPresent r: CapturedRoom, error: Error?) {
        DispatchQueue.main.async { [weak self] in
            guard let me = self, me.done != nil else { return }
            me.running = false
            me.room = r
            me.main.isEnabled = true
            me.main.setTitle("Перенести в план", for: .normal)
        }
    }

    /// поверхня → [x1, z1, x2, z2, ширина, висота, низ] у метрах; вид зверху
    private static func line(_ s: CapturedRoom.Surface) -> [Double] {
        let t = s.transform, w = s.dimensions.x, h = s.dimensions.y
        let cx = t.columns.3.x, cy = t.columns.3.y, cz = t.columns.3.z
        let ax = t.columns.0.x * w / 2, az = t.columns.0.z * w / 2
        let v: [Float] = [cx - ax, cz - az, cx + ax, cz + az, w, h, cy - h / 2]
        return v.map { Double($0) }
    }

    private static func pack(_ r: CapturedRoom) -> [String: Any] {
        ["walls": r.walls.map(line), "doors": r.doors.map(line), "windows": r.windows.map(line)]
    }
}
#endif
