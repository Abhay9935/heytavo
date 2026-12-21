import contextlib
import json
import os
import pathlib
import re
import secrets
import subprocess
import time
import urllib.request

from playwright.sync_api import sync_playwright

port = int(os.getenv("STUDIO_TEST_PORT", "3423"))
base = f"http://127.0.0.1:{port}"


@contextlib.contextmanager
def staging():
    server = subprocess.Popen(
        ["node", "--import", "tsx", "server/studio.ts"],
        env={**os.environ, "STUDIO_PORT": str(port)},
    )
    try:
        for attempt in range(50):
            if server.poll() is not None:
                raise RuntimeError("Cannot start staging")
            try:
                with urllib.request.urlopen(
                    base + "/?screen=landing", timeout=2
                ) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(0.2)
        else:
            raise RuntimeError("Staging startup timeout")
        yield
    finally:
        if server.poll() is None:
            server.terminate()
            server.wait(timeout=10)


out = pathlib.Path(".debug/studio-browser")
out.mkdir(parents=True, exist_ok=True)


def button(page, name):
    return page.get_by_role("button", name=name, exact=True).first


def click(page, name):
    button(page, name).click()


def field(page, name):
    return page.get_by_label(name, exact=True).first


def shot(page, name):
    page.screenshot(path=str(out / (name + ".png")))


def reply(page, value):
    field(page, "Your reply").fill(value)
    click(page, "Send reply")
    page.wait_for_timeout(120)


def start(page):
    page.goto(base + "/?screen=landing", wait_until="domcontentloaded")
    click(page, "Start a project")
    field(page, "Your reply").wait_for()


def test(browser, page):
    start(page)
    reply(page, "I need a customer feedback website for my studio.")
    field(page, "Your reply").fill("Keep this reply")
    page.reload()
    assert field(page, "Your reply").input_value() == "Keep this reply"
    click(page, "New Project")
    assert field(page, "Your reply").input_value() == ""
    field(page, "Continue draft").select_option(index=1)
    assert field(page, "Your reply").input_value() == "Keep this reply"
    print("PASS fresh project, reload and resume")
    answers = {
        "Intended users": "Customers and the support team",
        "Launch priorities": "Submit customer feedback for review",
        "Main user journey": "Submit feedback then staff review it",
        "First release success": "A reviewer can decide on a saved request",
        "Exceptions": "Show an error and keep the message",
        "Roles and permissions": "Staff can accept, decline, and review submissions.",
        "Information and integrations": "Store messages and review status",
        "Constraints": "No paid hosting",
        "Problem to solve": "Keep customer ideas organized",
        "Current workflow": "Email",
    }
    for i in range(10):
        if button(page, "Review my blueprint").is_visible():
            break
        label = (
            page.locator(".intake-question .intake-progress")
            .inner_text()
            .split("·")[-1]
            .strip()
        )
        print(label)
        reply(page, answers.get(label, "Review messages privately"))
    click(page, "Review my blueprint")
    field(page, "Project name").fill("Studio Feedback")
    click(page, "Approve blueprint")
    page.get_by_role("radio", name="Codex", exact=True).check()
    click(page, "Confirm build tool")
    button(page, "Open HeyTavo Studio").wait_for()
    button(page, "Open HeyTavo Studio").scroll_into_view_if_needed()
    shot(page, "approved")
    page.get_by_text(re.compile("Planned scope ·")).first.click()
    with page.expect_download() as plan:
        click(page, "Download blueprint JSON")
    contract = json.loads(plan.value.path().read_text())
    assert contract["requirements"]["domain"] == "feedback"
    assert "feedback" in [t["name"] for t in contract["tables"]]
    assert contract["tasks"] and contract["operations"]
    print("PASS blueprint approval, tool selection and machine-readable plan")
    click(page, "Open HeyTavo Studio")
    click(page, "Simulation")
    field(page, "Expected new text (optional)").fill("Interaction works")
    click(page, "Run simulation")
    page.get_by_text(re.compile("Expected text appeared")).wait_for()
    click(page, "Inspect last action")
    page.get_by_text("Observed listener registration").wait_for()
    click(page, "Files")
    print("PASS production sandbox simulation and listener trace")
    click(page, "script.js")
    field(page, "Edit script.js").fill("document.getElementById('missing')")
    page.get_by_text(re.compile("IDs missing")).wait_for()
    click(page, "Undo")
    page.get_by_text(re.compile("IDs missing")).wait_for(state="hidden")
    field(page, "Search all files").fill("primary-action")
    page.get_by_text("2 matching files").wait_for()
    field(page, "Search all files").fill("")
    print("PASS unmatched ID detection and project search")
    field(page, "New file path").fill("checks/math.test.mjs")
    click(page, "Add file")
    edit = field(page, "Edit checks/math.test.mjs")
    edit.fill("import assert from 'node:assert/strict'; assert.equal(2+2,5);")
    click(page, "Run checks")
    page.get_by_text(re.compile("FAILED ·")).first.wait_for(timeout=60000)
    print("PASS deliberately failing test detected")
    edit.fill("import assert from 'node:assert/strict'; assert.equal(2+2,4);")
    click(page, "Run checks")
    page.get_by_text(re.compile("PASSED ·")).first.wait_for(timeout=60000)
    print("PASS corrected test")
    click(page, "Save checkpoint")
    page.get_by_text("Checkpoint saved.").wait_for()
    edit.fill("mistake")
    click(page, "Undo")
    assert "equal" in edit.input_value()
    click(page, "Redo")
    assert "mistake" == edit.input_value()
    page.once("dialog", lambda d: d.accept())
    page.get_by_role("button", name=re.compile("^Restore ")).first.click()
    page.wait_for_timeout(450)
    assert "equal" in edit.input_value()
    print("PASS checkpoint, restore, undo and redo")
    click(page, "Generate request inbox")
    page.get_by_text("Create database and run").wait_for()
    inspect = page.get_by_text("Simulate visitors and inspect inbox code")
    inspect.click()
    click(page, "Run inbox scenario")
    page.get_by_text("All six checks passed").wait_for()
    inspect.click()
    print("PASS isolated staging scenario before creating the project database")
    with page.expect_download() as ev:
        click(page, "Export Node starter")
    ev.value.save_as(str(out / "export.tar"))
    click(page, "Run checks")
    page.get_by_text(re.compile("PASSED ·")).first.wait_for(timeout=60000)
    shot(page, "runner")
    print("PASS export, starter tests")
    password = secrets.token_urlsafe(21)
    field(page, "Manager username").fill("operator")
    field(page, "Manager password").fill(password)
    page.get_by_role("checkbox", name=re.compile("Apply the reviewed")).check()
    click(page, "Create database and run")
    click(page, "GET /api/requests")
    page.get_by_text(re.compile("HTTP 401")).first.wait_for()
    print("PASS private access blocked")
    url = page.get_by_role("link", name="Open preview", exact=True).get_attribute(
        "href"
    )
    frame = page.frame_locator('iframe[title="Running request inbox"]')
    field(frame, "What would you like the team to review?").fill("Fictional idea A")
    click(frame, "Send request")
    frame.get_by_text("Request received.").wait_for()
    page.reload()
    click(page, "Generate request inbox")
    frame = page.frame_locator('iframe[title="Running request inbox"]')

    def login(f, user="operator", secret=password):
        field(f, "Username").fill(user)
        field(f, "Password").fill(secret)
        click(f, "Sign in")
        f.get_by_text("Signed in.", exact=True).wait_for()

    login(frame)
    frame.get_by_text("Fictional idea A").wait_for()
    click(page, "GET /api/requests")
    page.get_by_text(re.compile("HTTP 200")).first.wait_for()
    shot(page, "api")
    print("PASS submission, refresh, login and SQL retrieval")
    frame.get_by_text("Add a reviewer", exact=True).click()
    second = secrets.token_urlsafe(21)
    frame.locator("#reviewer input[name=login]").fill("reviewer")
    field(frame, "New password").fill(second)
    click(frame, "Add reviewer")
    frame.get_by_text("Reviewer created.").wait_for()
    click(frame, "Sign out")
    frame.get_by_text("Signed out.").wait_for()
    assert not page.get_by_text(re.compile("HTTP 200")).first.is_visible()
    click(page, "GET /api/requests")
    page.get_by_text(re.compile("HTTP 401")).first.wait_for()
    fresh = browser.new_page(viewport={"width": 390, "height": 844})
    fresh.goto(base + url)
    login(fresh, "reviewer", second)
    assert not fresh.locator("#manager").is_visible()
    assert fresh.evaluate("document.documentElement.scrollWidth <= innerWidth")
    click(fresh, "Accept")
    fresh.get_by_text("Decision saved.").wait_for()
    fresh.reload()
    login(fresh)
    fresh.get_by_text(re.compile("#1 · accepted")).wait_for()
    shot(fresh, "mobile")
    print("PASS new mobile session, reviewer, acceptance and relogin")
    field(page, "Form heading").fill("Updated test heading")
    click(page, "Update staging preview")
    frame.get_by_text("Updated test heading").wait_for()
    page.once("dialog", lambda d: d.accept())
    click(page, "Roll back settings")
    frame.get_by_text("Send product feedback").wait_for()
    print("PASS settings revision and rollback")
    field(fresh, "What would you like the team to review?").fill("Fictional idea B")
    click(fresh, "Send request")
    fresh.get_by_text("Request received.").wait_for()
    click(fresh, "Refresh records")
    click(fresh, "Decline")
    fresh.get_by_text("Decision saved.").wait_for()
    fresh.get_by_text(re.compile("#2 · declined")).wait_for()
    print("PASS decline and refresh")
    return url, password


with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM_EXECUTABLE", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    pg = b.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
    pg.set_default_timeout(10000)
    errors = []
    pg.on("pageerror", lambda err: errors.append(str(err)))
    try:
        with staging():
            url, password = test(b, pg)
        with staging():
            cold = b.new_page(viewport={"width": 1280, "height": 800})
            cold.goto(base + url)
            field(cold, "Username").fill("operator")
            field(cold, "Password").fill(password)
            click(cold, "Sign in")
            cold.get_by_text(re.compile("#1 · accepted")).wait_for(timeout=6000)
            cold.get_by_text(re.compile("#2 · declined")).wait_for(timeout=6000)
            assert not errors, errors
            print("PASS process restart, fresh session and durable decisions")
    except:
        print("Staging journey failed")
        shot(pg, "failure")
        raise
    finally:
        b.close()
