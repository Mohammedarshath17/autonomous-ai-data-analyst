"""Exercise the running dashboard with Playwright and Chromium."""

import argparse
import csv
from io import BytesIO
from pathlib import Path
from shutil import which
from urllib.parse import urlparse

from openpyxl import Workbook
from playwright.sync_api import expect, sync_playwright


def check(url: str, screenshot: Path | None, static_dir: Path | None):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which("chromium"), headless=True)
        page = browser.new_page(viewport={"width": 1380, "height": 980})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        if static_dir:
            # Exercise the exact static bundle, including the WebAssembly and CSV files.
            def serve(route):
                path = urlparse(route.request.url).path.lstrip("/") or "index.html"
                asset = (static_dir / path).resolve()
                if (
                    not asset.is_relative_to(static_dir.resolve())
                    or not asset.is_file()
                ):
                    errors.append(f"Unexpected request for {path}")
                    return route.abort()
                return route.fulfill(path=asset)

            page.route("**/*", serve)
        page.goto(url)
        page.set_default_timeout(8000)

        def button(label):
            return page.get_by_role("button", name=label, exact=True)

        def submit(question):
            field = page.get_by_label("Ask the analyst")
            field.fill(question)
            field.press("Enter")

        expect(page.get_by_text("Gross sales by month", exact=True)).to_be_visible()
        expect(page.locator(".plot svg").first).to_be_visible()
        page.evaluate("document.fonts.ready")
        if screenshot:
            page.wait_for_function(
                "document.getAnimations().every(a => a.playState!=='running')"
            )
            page.screenshot(path=str(screenshot), full_page=True)
        expect(page.locator(".cards")).to_contain_text("₹4,31,502")
        button("View breakdown").click()
        expect(page.get_by_role("dialog")).to_contain_text("₹17,057.58")
        button("Close").click()
        submit("Why did sales change?")
        expect(page.get_by_role("dialog")).to_contain_text("₹20,513.00")
        button("Close").click()
        page.get_by_label("Ask the analyst").click()
        button("Top 5 states by sales").click()
        expect(page.locator(".chart h2")).to_contain_text("Top 5")
        button("Table").click()
        expect(page.locator("tbody tr")).to_have_count(5)
        expect(page.locator("tbody tr").first).to_contain_text("₹1,05,140.00")
        with page.expect_download() as event:
            button("Export CSV").click()
        with event.value.path().open(encoding="utf-8-sig") as f:
            exported = list(csv.DictReader(f))
        assert len(exported) == 5 and exported[0]["State"] == "Madhya Pradesh"
        submit("Sales by month in Rajasthan")
        expect(button("Rajasthan")).to_be_visible()
        button("SQL").click()
        expect(page.locator("pre")).to_contain_text("state = $2")
        expect(page.locator("pre")).to_contain_text("$2 = Rajasthan")
        page.get_by_label("Date range").select_option("3")
        expect(page.locator("main")).to_have_attribute("aria-busy", "false")
        button("Table").click()
        expect(page.locator("tbody tr")).to_have_count(3)
        submit("Forecast profit")
        expect(page.get_by_role("alert")).to_be_visible()
        submit("Orders by weekday")
        expect(page.locator(".chart h2")).to_have_text("Orders by weekday")
        expect(page.get_by_role("alert")).to_have_count(0)
        page.set_viewport_size({"width": 375, "height": 812})
        submit("Monthly average order value")
        expect(page.locator(".chart h2")).to_contain_text("Avg. order value")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        button("Data guide").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)
        page.set_viewport_size({"width": 1380, "height": 980})
        button("Luma").click()
        submit("Profit by state")
        expect(page.locator(".chart h2")).to_have_text("Profit by state")
        expect(page.locator(".hero h1")).to_contain_text("Maharashtra")
        button("Targets").click()
        expect(page.locator(".lab-heading")).to_contain_text("₹4,398.00")
        expect(page.locator(".targets")).to_contain_text("Electronics")
        if screenshot:
            page.screenshot(
                path=str(screenshot.with_name("targets.png")), full_page=True
            )
        button("Overview").click()
        submit("Forecast sales")
        expect(page.locator(".models")).to_contain_text("₹11,000.13")
        expect(page.locator(".models")).to_contain_text("₹52,933.33")
        expect(page.locator(".models")).to_contain_text("Backtest results")
        page.get_by_label("Order volume").press("ArrowRight")
        expect(page.locator(".assumptions")).to_contain_text("+1.0%")
        if screenshot:
            page.screenshot(
                path=str(screenshot.with_name("forecast.png")), full_page=True
            )
        button("Export report").click()
        with page.expect_download() as report:
            button("Download report").click()
        brief = report.value.path().read_text()
        assert (
            "₹4,31,502" in brief
            and "Scenario with 1%" in brief
            and "₹4,398.00 below" in brief
            and "<script" not in brief
        )
        button("Close").click()
        button("Data explorer").click()
        page.get_by_placeholder("Find a market or date").fill("Kerala")
        expect(page.locator(".records h2")).to_contain_text("16 orders")
        button("Overview").click()
        network = []
        page.on(
            "request", lambda r: network.append(r.url) if r.method == "POST" else None
        )
        button("Import data").click()
        page.get_by_label("Order file").set_input_files(
            {
                "name": "India.csv",
                "mimeType": "text/csv",
                "buffer": 'date,state,units,sales\n01-10-2024, Kerala ,2,"₹1,20,000"\n2024-11-13,kerala,4,50\n2024-02-31,Delhi,2,5'.encode(),
            }
        )
        button("Review data").click()
        expect(page.locator(".review")).to_contain_text("1 excluded")
        button("Analyze orders").click()
        expect(page.locator(".cards")).to_contain_text("₹1,20,050")
        submit("Units sold in Kerala")
        expect(page.locator(".chart h2")).to_have_text("Units sold by month")
        expect(page.locator(".answer")).to_contain_text("6")
        book = Workbook()
        book.active.append(["Date", "State", "Quantity", "Amount"])
        book.active.append(["2025-10-10", "Bihar", 3, 757.5])
        content = BytesIO()
        book.save(content)
        button("Import data").click()
        page.get_by_label("Order file").set_input_files(
            {
                "name": "Orders.xlsx",
                "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "buffer": content.getvalue(),
            }
        )
        button("Review data").click()
        button("Analyze orders").click()
        expect(page.locator(".cards")).to_contain_text("₹758")
        expect(page.locator(".cards")).to_contain_text("₹757.50")
        assert not network, network
        page.reload()
        expect(page.locator(".cards")).to_contain_text("₹4,31,502")
        assert not errors, errors
        browser.close()
        print("Browser checks passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:3000")
    parser.add_argument("--screenshot", type=Path)
    parser.add_argument("--static-dir", type=Path)
    args = parser.parse_args()
    check(args.url, args.screenshot, args.static_dir)
