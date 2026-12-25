"""Exercise the running dashboard with Playwright and Chromium."""

import argparse
import csv
from pathlib import Path
from shutil import which

from playwright.sync_api import expect, sync_playwright


def check(url: str, screenshot: Path | None):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which("chromium"), headless=True)
        page = browser.new_page(viewport={"width": 1380, "height": 916})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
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
            page.screenshot(path=str(screenshot), full_page=True)
        button("Top 5 countries by sales").click()
        expect(page.locator(".chart h2")).to_contain_text("Top 5")
        button("Table").click()
        expect(page.locator("tbody tr")).to_have_count(5)
        expect(page.locator("tbody tr").first).to_contain_text("£8,432,599.99")
        with page.expect_download() as event:
            button("Export CSV").click()
        with event.value.path().open(encoding="utf-8-sig") as f:
            exported = list(csv.DictReader(f))
        assert len(exported) == 5 and exported[0]["Country"] == "United Kingdom"
        submit("Sales by month in Germany")
        expect(button("Germany")).to_be_visible()
        button("SQL").click()
        expect(page.locator("pre")).to_contain_text("country = $2")
        expect(page.locator("pre")).to_contain_text("$2 = Germany")
        page.get_by_label("Date range").select_option("3")
        expect(page.locator("main")).to_have_attribute("aria-busy", "false")
        button("Table").click()
        expect(page.locator("tbody tr")).to_have_count(3)
        submit("Forecast profit")
        expect(page.get_by_role("alert")).to_be_visible()
        button("Orders by weekday").click()
        expect(page.locator(".chart h2")).to_have_text("Orders by weekday")
        expect(page.get_by_role("alert")).to_have_count(0)
        page.set_viewport_size({"width": 375, "height": 812})
        button("Monthly average order value").click()
        expect(page.locator(".chart h2")).to_contain_text("Avg. order value")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        button("Data guide").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)
        assert not errors, errors
        browser.close()
        print("Browser checks passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:3000")
    parser.add_argument("--screenshot", type=Path)
    args = parser.parse_args()
    check(args.url, args.screenshot)
