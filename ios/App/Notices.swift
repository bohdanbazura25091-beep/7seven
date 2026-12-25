import UIKit
import UserNotifications

/// Нагадування про заміри й монтажі. Список рахує креслярка (ntSync), тут лише ставимо його в чергу iOS.
final class Notices: NSObject, UNUserNotificationCenterDelegate {
    /// людина торкнулась нагадування — код замовлення
    var opened: ((String) -> Void)?
    private let c = UNUserNotificationCenter.current()

    override init() { super.init(); c.delegate = self }

    func ask(_ done: @escaping (Bool) -> Void) {
        c.requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in DispatchQueue.main.async { done(ok) } }
    }

    /// замінює всі наші нагадування новим списком: [{id, h, ts (мс), title, body}]
    func set(_ list: [[String: Any]]) {
        c.removeAllPendingNotificationRequests()
        for o in list.prefix(60) {
            guard let id = o["id"] as? String, let ts = (o["ts"] as? NSNumber)?.doubleValue else { continue }
            let when = Date(timeIntervalSince1970: ts / 1000)
            guard when > Date() else { continue }
            let n = UNMutableNotificationContent()
            n.title = o["title"] as? String ?? "7Seven"
            n.body = o["body"] as? String ?? ""
            n.sound = .default
            n.userInfo = ["h": o["h"] as? String ?? ""]
            let d = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: when)
            c.add(UNNotificationRequest(identifier: id, content: n, trigger: UNCalendarNotificationTrigger(dateMatching: d, repeats: false)), withCompletionHandler: nil)
        }
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        let h = r.notification.request.content.userInfo["h"] as? String ?? ""
        DispatchQueue.main.async { self.opened?(h); done() }
    }
}
