import CoreBluetooth
import Foundation

/// Лазерна рулетка через Bluetooth. Тут лише зв'язок: усе, що прийшло, віддаємо креслярці байтами,
/// а мову конкретної моделі розбирає вона (LZ в index.html) — тож нова модель не потребує нової збірки.
final class Laser: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    var send: (([String: Any]) -> Void)?
    private var central: CBCentralManager?
    private var found: [UUID: CBPeripheral] = [:]
    private var device: CBPeripheral?
    private var wantScan = false
    private var wantId: UUID?

    func scan() { wantScan = true; wantId = nil; start() }
    func connect(_ id: String) { wantId = UUID(uuidString: id); start() }
    func stop() { wantScan = false; central?.stopScan() }
    func off() {
        stop(); wantId = nil
        if let d = device { central?.cancelPeripheralConnection(d) }
    }
    func write(_ ch: String, _ hex: String) {
        guard let d = device, let c = d.services?.flatMap({ $0.characteristics ?? [] }).first(where: { $0.uuid == CBUUID(string: ch) }) else { return }
        var bytes = [UInt8](), rest = Substring(hex)
        while rest.count >= 2 { if let b = UInt8(rest.prefix(2), radix: 16) { bytes.append(b) }; rest = rest.dropFirst(2) }
        d.writeValue(Data(bytes), for: c, type: c.properties.contains(.write) ? .withResponse : .withoutResponse)
    }

    private func say(_ k: String, _ more: [String: Any] = [:]) {
        var o = more; o["e"] = "bt"; o["k"] = k; send?(o)
    }
    private func start() {
        guard let c = central else { central = CBCentralManager(delegate: self, queue: .main); return }
        go(c)
    }
    private func go(_ c: CBCentralManager) {
        switch c.state {
        case .poweredOn:
            if let id = wantId {
                guard let d = found[id] ?? c.retrievePeripherals(withIdentifiers: [id]).first else { return say("off") }
                if let old = device, old.identifier != id { c.cancelPeripheralConnection(old) }
                c.stopScan(); device = d; d.delegate = self; c.connect(d, options: nil)
            } else if wantScan { c.scanForPeripherals(withServices: nil, options: nil) }
        case .poweredOff: say("err", ["m": "Увімкніть Bluetooth на телефоні"])
        case .unauthorized: say("err", ["m": "Дозвольте Bluetooth: Налаштування iPhone → 7Seven → Bluetooth"])
        case .unsupported: say("err", ["m": "На цьому пристрої немає Bluetooth"])
        default: break
        }
    }

    func centralManagerDidUpdateState(_ c: CBCentralManager) { go(c) }
    func centralManager(_ c: CBCentralManager, didDiscover p: CBPeripheral, advertisementData a: [String: Any], rssi: NSNumber) {
        guard let n = p.name ?? (a[CBAdvertisementDataLocalNameKey] as? String), !n.isEmpty, found[p.identifier] == nil else { return }
        found[p.identifier] = p
        say("dev", ["id": p.identifier.uuidString, "n": n, "r": rssi.intValue])
    }
    func centralManager(_ c: CBCentralManager, didConnect p: CBPeripheral) { p.discoverServices(nil) }
    func centralManager(_ c: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) { say("off") }
    func centralManager(_ c: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        guard p.identifier == device?.identifier else { return }
        say("off")
        // рулетка заснула чи відійшли далеко — чекаємо, коли з'явиться знову
        if wantId == p.identifier { c.connect(p, options: nil) }
    }
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) { p.services?.forEach { p.discoverCharacteristics(nil, for: $0) } }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        for c in s.characteristics ?? [] where c.properties.contains(.notify) || c.properties.contains(.indicate) { p.setNotifyValue(true, for: c) }
        say("ok", ["id": p.identifier.uuidString, "n": p.name ?? "Рулетка", "s": s.uuid.uuidString, "c": (s.characteristics ?? []).map { $0.uuid.uuidString }])
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard let d = c.value, !d.isEmpty else { return }
        say("data", ["c": c.uuid.uuidString, "x": d.map { String(format: "%02x", $0) }.joined()])
    }
}
