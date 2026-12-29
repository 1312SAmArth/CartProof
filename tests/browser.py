"""Optional browser smoke test. Run from the project root after node build.js."""
import json
import os
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as temp:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"))
    page = browser.new_page(offline=True)
    errors = []
    requests = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("request", lambda req: requests.append(req.url))
    page.set_default_timeout(4000)
    page.set_content(Path("dist/index.html").read_text(encoding="utf-8"))
    page.evaluate("document.fonts.ready")
    assert page.inner_text(".price") == "₹7,050"
    assert "₹7,990" in page.inner_text("#steps")
    assert page.evaluate("document.querySelector('.product img').naturalWidth") > 100
    for width in [320, 375, 390, 768, 912, 1360]:
        page.set_viewport_size({"width":width, "height":860})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    page.click(".info[data-id=A2]")
    assert "₹779" in page.inner_text("dialog")
    page.click("#close")
    with page.expect_download() as saved:
        page.click("#export")
    path = Path(temp, "trace.json")
    saved.value.save_as(path)
    page.select_option("#payment", "ICICI")
    assert page.inner_text(".price") == "₹6,998"
    assert "₹800 cashback" in page.inner_text(".deal")
    page.select_option("#deadline", "2")
    assert page.inner_text(".price") == "₹7,290"
    page.set_input_files("#traceFile", path)
    page.wait_for_selector("#replay:has-text('Matched 5 calls')")
    assert page.inner_text(".price") == "₹7,050"
    page.click("#budget")
    page.fill("#amount", "7050")
    page.click("#limitForm button")
    assert "No verified deal" in page.inner_text("#results")
    assert page.input_value("#deadline") == "4"
    page.click("#budget")
    page.select_option("#bound","up to")
    page.click("#limitForm button")
    assert page.inner_text(".price") == "₹7,050"
    page.select_option("#strategy", "full")
    assert page.locator(".info").count() == 5
    page.click("#lab")
    assert "155 tool calls · 44 checkout probes" in page.inner_text("#evaluation")
    page.click("#repeat")
    page.click(".replay:has-text('Ambiguous capacity')")
    page.click(".choose:has-text('128 GB')")
    assert page.inner_text(".price") == "₹23,048"
    page.set_viewport_size({"width":375,"height":800})
    page.click("#catalogBtn")
    page.fill("#editor", "[]")
    page.click("#apply")
    assert "Invalid" in page.inner_text("#problem")
    custom = json.loads(Path("examples/custom.json").read_text())
    custom[0]["offers"][0]["store"] = "<img src=x onerror=alert()>"
    page.fill("#editor", json.dumps(custom))
    page.click("#apply")
    page.select_option("#payment", "SBI")
    assert page.inner_text(".price") == "₹1,350"
    assert page.locator("td img").count() == 0
    page.fill("#request","lamp up to ₹1349 with SBI")
    assert not page.locator(".price").count()
    page.press("#request","Enter")
    assert "No verified deal" in page.inner_text("#results")
    record = json.loads(path.read_text())
    record["payable"] = 1
    path.write_text(json.dumps(record))
    page.set_input_files("#traceFile", path)
    page.wait_for_selector("#dialogTitle:has-text('Replay failed')")
    assert not errors,errors
    assert not requests,requests
    print("Offline browser checks passed at six widths, with no network requests.")
    browser.close()
