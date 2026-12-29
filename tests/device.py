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
    # Android enforces signature compatibility here. Never uninstall or clear data.
    result = adb("install", "-r", "Kasumi-Sudoku.apk")
    assert b"Success" in result, result
    launch()
    tap("Продолжить")
    find("Строка 1, столбец 1, 4")
    capture("restored")
    print("OK: 1.0 save restored after an in-place update", flush=True)
    tap("Назад")
    tap("Настройки")
    find("Сакура")
    capture("themes")
    tap("Сакура")
    tap("Закрыть")
    find("Задача дня")
    capture("spring")
    tap("Режимы")
    find("Мини-судоку")
    capture("games")
    tap("Мини-судоку")
    tap("Лёгкий")
    find("Строка 6, столбец 6")
    capture("mini")
    tap("Ещё")
    tap("Заполнить заметки")
    find(", заметки ")
    adb("shell", "am", "force-stop", PACKAGE)
    launch()
    tap("Продолжить")
    find(", заметки ")
    capture("notes")
    print("OK: new theme, 6x6, automatic notes and cold-start persistence")
except Exception:
    capture("failure")
    print(adb("shell", "logcat", "-d", "-b", "crash", "-t", "50").decode(errors="replace"))
    raise
