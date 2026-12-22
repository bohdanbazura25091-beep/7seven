import XCTest

/// Перевірка на симуляторі: сайт відкрився, вкладки реагують, без інтернету не перевіряється (робиться на телефоні).
final class SmokeTests: XCTestCase {
    func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }

    func testOpensAndTabsWork() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let web = app.webViews.firstMatch
        let hist = web.buttons["Історія"].firstMatch
        XCTAssertTrue(hist.waitForExistence(timeout: 60), "сайт не відкрився")
        XCTAssertTrue(web.staticTexts["Замовник"].firstMatch.waitForExistence(timeout: 20), "немає вкладки «Замір»")
        shot("1-zamir")
        hist.tap()
        let gone = expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: web.staticTexts["Замовник"].firstMatch)
        wait(for: [gone], timeout: 10)
        shot("2-istoriya")
        XCTAssertFalse(web.buttons["Встановити"].exists, "кнопка «Встановити» має бути схована")
    }
}
