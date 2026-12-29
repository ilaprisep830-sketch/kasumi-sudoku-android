"""Exercise the published APK through Android's accessibility tree on a fresh AVD."""
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET

PACKAGE = "app.kasumi.sudoku"
OUT = Path("screenshots")
OUT.mkdir(exist_ok=True)


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=35)


def capture(name):
    (OUT / (name + ".png")).write_bytes(adb("exec-out", "screencap", "-p"))


def find(label):
    """Give WebView time to attach to the Android accessibility service."""
    for _ in range(5):
        time.sleep(0.7)
        raw = adb("exec-out", "uiautomator", "dump", "/dev/tty")
        end = raw.find(b"</hierarchy>")
        if end < 0:
            continue
        xml = raw[raw.index(b"<hierarchy"):end + len(b"</hierarchy>")]
        (OUT / "last.xml").write_bytes(xml)
        for node in ET.fromstring(xml).iter("node"):
            if node.get("package") != PACKAGE:
                continue
            if any(label in node.get(a, "") for a in ("text", "content-desc")):
                x, y, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
                if right > x and bottom > y:
                    print("Found", label, flush=True)
                    return str((x + right) // 2), str((y + bottom) // 2)
    raise AssertionError("Missing control: " + label)


def tap(label):
    adb("shell", "input", "tap", *find(label))


def launch():
    adb("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity")


try:
    launch()
    find("Задача дня")
    capture("home")
    tap("Новая игра")
    find("Мастер")
    capture("modes")
    tap("Лёгкий")
    find("Строка 1, столбец 1, пусто")
    tap("Цифра 4, осталось")
    find("Строка 1, столбец 1, 4")
    capture("board")
    adb("shell", "am", "force-stop", PACKAGE)
    launch()
    tap("Продолжить")
    find("Строка 1, столбец 1, 4")
    capture("restored")
    print("OK: home, difficulty selection, digit entry and persistence after force-stop")
except Exception:
    capture("failure")
    print(adb("shell", "logcat", "-d", "-b", "crash", "-t", "50").decode(errors="replace"))
    raise
