import XCTest

/// Перевірки на симуляторі. Сайт у них недоступний (або підставний), тож усе працює лише з того, що всередині застосунку.
final class SmokeTests: XCTestCase {
    override func setUp() { continueAfterFailure = false }
    func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }

    func start(_ js: String? = nil, site: String = "file:///nema/", reset: Bool = false) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["SITE"] = site
        if let j = js { app.launchEnvironment["JS"] = j }
        if reset { app.launchEnvironment["RESET"] = "1" }
        app.launch()
        return app
    }
    func answer(_ app: XCUIApplication, _ t: TimeInterval = 60) -> String {
        let l = app.staticTexts["answer"]
        return l.waitForExistence(timeout: t) ? l.label : "немає відповіді"
    }

    func testA_opensWithoutSite() {
        let app = start(reset: true), web = app.webViews.firstMatch, hist = web.buttons["Історія"].firstMatch
        XCTAssertTrue(hist.waitForExistence(timeout: 60), "креслярка не відкрилась")
        XCTAssertTrue(web.staticTexts["Замовник"].firstMatch.waitForExistence(timeout: 20), "немає вкладки «Замір»")
        shot("1-zamir")
        hist.tap()
        wait(for: [expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: web.staticTexts["Замовник"].firstMatch)], timeout: 10)
        shot("2-istoriya")
        XCTAssertFalse(web.buttons["Встановити"].exists, "кнопка «Встановити» має бути схована")
    }

    func testB_everythingInside() {
        let app = start("""
        const bad=[],ok=(n,c)=>{if(!c)bad.push(n)},script=u=>new Promise((a,b)=>{const s=document.createElement('script');s.src=u;s.onload=a;s.onerror=()=>b(new Error(u));document.head.append(s)});
        try{
        ok('адреса',location.href.startsWith('kreslyarka://app/'));
        ok('кутики',Object.keys(await (await fetch('catalog.json')).json()).length>0);
        const im=new Image();im.src='brand-logo-doc.png';await im.decode();const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').drawImage(im,0,0,20,20);ok('логотип',c.toDataURL().length>100);
        await script('html2canvas.min.js');const h=await html2canvas(document.querySelector('nav.tabs'),{logging:false});ok('знімок',h.toDataURL('image/jpeg').length>1000);
        await script('pdfjs/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='pdfjs/pdf.worker.min.js';
        const src='%PDF-1.1\\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 90 90]>>endobj trailer<</Root 1 0 R>>';
        ok('план з PDF',(await pdfjsLib.getDocument({data:new TextEncoder().encode(src)}).promise).numPages===1);
        const d=await new Promise((a,b)=>{const q=indexedDB.open('t',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>a(q.result);q.onerror=()=>b(q.error)});
        await new Promise((a,b)=>{const t=d.transaction('p','readwrite');t.objectStore('p').put('x','1');t.oncomplete=a;t.onerror=()=>b(t.error)});
        await navigator.clipboard.writeText('kreslyarka://app/ark/#z=1');
        }catch(e){bad.push(String(e))}
        return bad.length?bad.join('; '):'добре';
        """)
        XCTAssertEqual(answer(app), "добре")
    }

    func testC_dataSurvives() {
        var app = start("localStorage.setItem('7s_proba','замір 12');await new Promise(r=>setTimeout(r,3500));return 'добре'", reset: true)
        XCTAssertEqual(answer(app), "добре"); app.terminate()
        app = start("const v=localStorage.getItem('7s_proba');localStorage.clear();await new Promise(r=>setTimeout(r,1500));return v")
        XCTAssertEqual(answer(app), "замір 12", "дані зникли після перезапуску"); app.terminate()
        app = start("return localStorage.getItem('7s_proba')")
        XCTAssertEqual(answer(app), "замір 12", "запасна копія не повернулась")
    }

    func testD_sharePdf() {
        let app = start("""
        const r=window.__7s.E.rooms[0];r.mode='draw';r.D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[{a:[1,1],b:[3,1],id:'line',g:1}]};
        document.querySelector('#zShare').click();await new Promise(r=>setTimeout(r,800));const y=document.querySelector('#dlgLy');if(y.offsetParent)y.click();return 'добре';
        """, reset: true)
        XCTAssertEqual(answer(app), "добре")
        let sheet = app.otherElements["ActivityListView"]
        let ok = sheet.waitForExistence(timeout: 60)
        shot("3-podilytysya")
        XCTAssertTrue(ok, "вікно «Поділитися» з PDF не відкрилось")
    }

    func testG_pageDoesNotZoom() {
        let app = start("await new Promise(r=>setTimeout(r,12000));return visualViewport.scale<1.01&&document.documentElement.classList.contains('app')?'добре':'збільшилась '+visualViewport.scale")
        XCTAssertTrue(app.webViews.firstMatch.buttons["Історія"].firstMatch.waitForExistence(timeout: 60))
        app.webViews.firstMatch.pinch(withScale: 3, velocity: 3)
        XCTAssertEqual(answer(app), "добре")
    }

    func testH_appBridge() {
        let app = start("const c=await window.__app.call({t:'can'});await window.__app.call({t:'notify',list:[]});return c&&typeof c.lidar==='boolean'&&!document.querySelector('#appC').classList.contains('hide')?'добре':'немає містка'")
        XCTAssertEqual(answer(app), "добре")
    }

    func testE_backupFile() {
        let app = start("document.querySelector('#bakS').click();return 'добре'")
        XCTAssertEqual(answer(app), "добре")
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 30), "копію не можна зберегти")
    }

    func testF_updates() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("site-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        func put(_ n: Int, _ body: String) throws {
            try "const C='7seven-v\(n)';\nconst F=['./','index.html'];".write(to: dir.appendingPathComponent("sw.js"), atomically: true, encoding: .utf8)
            try "<!DOCTYPE html><html><meta charset=\"utf-8\"><script>const VER='7seven-v\(n)';\(body)</script></html>".write(to: dir.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
        }
        let s = dir.absoluteString, ask = "await new Promise(r=>setTimeout(r,4000));return typeof VER==='string'?VER:'своя'"
        try put(999, "window.__7s={}")
        var app = start(ask, site: s, reset: true); XCTAssertEqual(answer(app), "своя"); app.terminate()
        app = start(ask, site: s); XCTAssertEqual(answer(app), "7seven-v999", "нова версія не ввімкнулась"); app.terminate()
        try put(1000, "/* зламана */")
        app = start(ask, site: s); XCTAssertEqual(answer(app), "7seven-v999"); app.terminate()
        app = start(ask, site: s); sleep(9); XCTAssertEqual(answer(app), "7seven-v999", "зі зламаної версії не повернулись")
        app.terminate()
        app = start(reset: true); XCTAssertTrue(app.webViews.firstMatch.buttons["Історія"].firstMatch.waitForExistence(timeout: 60))
    }
}
