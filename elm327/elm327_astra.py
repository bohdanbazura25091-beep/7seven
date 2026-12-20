#!/usr/bin/env python3
"""
ELM327 — діагностика через OBD-II (перевірено логікою під Opel Astra H 1.9 CDTI).

Тільки ЧИТАННЯ даних. Єдина команда, що щось змінює в авто, — `clear`
(стирання кодів помилок), і вона питає підтвердження.

Команди:
  python elm327_astra.py ports            — показати доступні COM-порти
  python elm327_astra.py info             — адаптер, протокол, напруга, VIN
  python elm327_astra.py dtc              — прочитати коди помилок
  python elm327_astra.py live             — живі дані (температура, оберти...)
  python elm327_astra.py live --log a.csv — те саме + запис у CSV
  python elm327_astra.py clear            — стерти коди помилок (з підтвердженням)
  python elm327_astra.py thermo           — тест термостата (прогрів у русі)
  python elm327_astra.py battery          — тест АКБ і генератора (покроково)

Опції:
  --port COM5        порт адаптера (без нього — автопошук)
  --baud 38400       швидкість (автопошук 38400/9600/115200/57600)
  --protocol 6       OBD-протокол ELM (0 = авто; Astra H дизель — 6, CAN 11bit 500k)
  --interval 1.0     період оновлення live, секунд
  --demo             без адаптера: імітація авто, щоб перевірити скрипт

Потрібно: Python 3.8+ і `pip install pyserial`.
"""

import argparse
import csv
import os
import sys
import time
from datetime import datetime

# ---------------------------------------------------------------- PID-и

def _a(d): return d[0]
def _ab(d): return d[0] * 256 + d[1]

# pid: (назва, одиниці, кількість байтів, формула)
PIDS = {
    0x05: ("Температура ОР двигуна", "°C", 1, lambda d: _a(d) - 40),
    0x0C: ("Оберти", "об/хв", 2, lambda d: _ab(d) / 4),
    0x0D: ("Швидкість", "км/год", 1, _a),
    0x04: ("Навантаження", "%", 1, lambda d: _a(d) * 100 / 255),
    0x0B: ("Тиск у впуску (MAP)", "кПа", 1, _a),
    0x33: ("Атмосферний тиск", "кПа", 1, _a),
    0x0F: ("Темп. повітря на впуску", "°C", 1, lambda d: _a(d) - 40),
    0x10: ("Витрата повітря (MAF)", "г/с", 2, lambda d: _ab(d) / 100),
    0x23: ("Тиск у паливній рейці", "бар", 2, lambda d: _ab(d) * 10 / 100),
    0x46: ("Темп. зовнішнього повітря", "°C", 1, lambda d: _a(d) - 40),
    0x42: ("Напруга блоку", "В", 2, lambda d: _ab(d) / 1000),
}
LIVE_ORDER = [0x05, 0x0C, 0x0D, 0x04, 0x0B, 0x33, 0x0F, 0x10, 0x23, 0x46, 0x42]


# ---------------------------------------------------------------- з'єднання

class ELMError(Exception):
    pass


class ELM327:
    def __init__(self, port, baud=None, protocol="0", demo=False):
        self.demo = demo
        self.protocol_req = protocol
        self.is_can = True
        if demo:
            self.ser = FakeELM()
            self.port = "DEMO"
            self.baud = 0
        else:
            self.ser, self.port, self.baud = self._open(port, baud)
        self._init()

    # --- відкриття порту з автопошуком
    @staticmethod
    def _open(port, baud):
        try:
            import serial
            from serial.tools import list_ports
        except ImportError:
            sys.exit("Потрібен pyserial: pip install pyserial")

        ports = [port] if port else [p.device for p in list_ports.comports()]
        if not ports:
            sys.exit("COM-порти не знайдено. Підключіть/сполучіть адаптер "
                     "або вкажіть --port.")
        bauds = [baud] if baud else [38400, 9600, 115200, 57600]

        for p in ports:
            for b in bauds:
                try:
                    s = serial.Serial(p, b, timeout=1)
                except Exception:
                    break  # порт зайнятий/недоступний — наступний порт
                try:
                    s.reset_input_buffer()
                    s.write(b"\r")
                    time.sleep(0.2)
                    s.reset_input_buffer()
                    s.write(b"ATI\r")
                    resp = _read_until_prompt(s, 3)
                    if "ELM" in resp.upper() or "OBD" in resp.upper():
                        print(f"Адаптер знайдено: {p} @ {b}")
                        return s, p, b
                except Exception:
                    pass
                s.close()
        sys.exit("ELM327 не відповідає. Перевірте: запалювання ON, адаптер "
                 "сполучений, правильний порт (--port COMx).")

    def _init(self):
        self.cmd("ATZ", wait=2)        # скидання
        for c in ("ATE0", "ATL0", "ATS0", "ATH0", "ATAT1"):
            self.cmd(c)
        self.cmd(f"ATSP{self.protocol_req}")
        r = self.cmd("0100", wait=6)   # перший запит — пошук протоколу
        if "UNABLE" in r or "ERROR" in r or "NO DATA" in r:
            raise ELMError("Немає зв'язку з авто. Увімкніть запалювання "
                           "і спробуйте --protocol 6.")
        dp = self.cmd("ATDPN").strip().lstrip("A")
        self.is_can = dp[:1] in "6789ABC"

    # --- низькорівневий обмін
    def cmd(self, text, wait=3):
        self.ser.reset_input_buffer()
        self.ser.write((text + "\r").encode())
        resp = _read_until_prompt(self.ser, wait)
        return resp.replace(text, "", 1) if resp.startswith(text) else resp

    def query(self, mode, pid=None):
        """Повертає список відповідей (по одній на блок) як списки байтів
        ПІСЛЯ байтів mode/pid."""
        req = f"{mode:02X}" + (f"{pid:02X}" if pid is not None else "")
        raw = self.cmd(req)
        if any(x in raw for x in ("NO DATA", "ERROR", "UNABLE", "?", "STOPPED")):
            return []
        frames = _parse_frames(raw)
        want = [mode + 0x40] + ([pid] if pid is not None else [])
        out = []
        for f in frames:
            if f[:len(want)] == want:
                out.append(f[len(want):])
        return out

    def supported_pids(self):
        sup = set()
        for base in (0x00, 0x20, 0x40):
            r = self.query(0x01, base)
            if not r or len(r[0]) < 4:
                break
            bits = int.from_bytes(bytes(r[0][:4]), "big")
            for i in range(32):
                if bits & (1 << (31 - i)):
                    sup.add(base + i + 1)
            if not bits & 1:
                break
        return sup

    def read_pid(self, pid):
        name, unit, n, f = PIDS[pid]
        r = self.query(0x01, pid)
        if not r or len(r[0]) < n:
            return None
        return f(r[0][:n])

    def voltage(self):
        r = self.cmd("ATRV").strip()
        return r if r and r[0].isdigit() else None

    def vin(self):
        r = self.query(0x09, 0x02)
        if not r:
            return None
        data = r[0][1:] if r[0] and r[0][0] == 1 else r[0]
        s = "".join(chr(b) for b in data if 32 < b < 127)
        return s[-17:] if len(s) >= 17 else (s or None)

    def dtcs(self, mode=0x03):
        found = []
        for body in self.query(mode):
            if self.is_can and body:
                body = body[1:]  # перший байт — кількість кодів
            for i in range(0, len(body) - 1, 2):
                a, b = body[i], body[i + 1]
                if a == 0 and b == 0:
                    continue
                code = "PCBU"[a >> 6] + str((a >> 4) & 3) + f"{a & 0xF:X}{b:02X}"
                if code not in found:
                    found.append(code)
        return found

    def close(self):
        try:
            self.cmd("ATPC", wait=1)
            self.ser.close()
        except Exception:
            pass


def _read_until_prompt(ser, timeout):
    buf = b""
    end = time.time() + timeout
    while time.time() < end:
        chunk = ser.read(ser.in_waiting or 1)
        if chunk:
            buf += chunk
            if b">" in buf:
                break
    return buf.decode(errors="ignore").replace(">", "").strip()


def _parse_frames(raw):
    """Розбирає відповідь ELM (з ATS0/ATH0) у список кадрів-байтів.
    Підтримує багатокадрові CAN-відповіді вигляду '014\\n0:4306...\\n1:...'."""
    lines = [l.strip().replace(" ", "") for l in raw.replace("\r", "\n").split("\n")]
    lines = [l for l in lines if l and l != "SEARCHING..."]
    if any(":" in l for l in lines):
        frames, cur = [], ""
        for l in lines:
            if ":" in l:
                idx, data = l.split(":", 1)
                if idx == "0" and cur:
                    frames.append(cur)
                    cur = ""
                cur += data
            elif cur:  # заголовок довжини наступного повідомлення
                frames.append(cur)
                cur = ""
        if cur:
            frames.append(cur)
        lines = frames
    out = []
    for l in lines:
        try:
            out.append(list(bytes.fromhex(l)))
        except ValueError:
            pass
    return out


# ---------------------------------------------------------------- демо-авто

def _bitmask(base):
    bits = 0
    for p in PIDS:
        if base < p <= base + 32:
            bits |= 1 << (32 - (p - base))
    if base + 32 < max(PIDS):
        bits |= 1  # є наступний блок
    return f"{bits:08X}"


def _vin_frames(vin):
    h = ("490201" + vin.encode().hex()).upper()
    parts = [h[:12]] + [h[i:i + 14] for i in range(12, len(h), 14)]
    return "014\r" + "\r".join(f"{i}:{x}" for i, x in enumerate(parts))


class FakeELM:
    """Імітує ELM327 + Astra H 1.9 CDTI для перевірки без адаптера."""

    def __init__(self):
        self._out = b""
        self.t0 = time.time()
        self.cleared = False
        self.phase = None      # для демо тесту АКБ: rest/crank/idle/load
        self.phase_t = 0.0

    @property
    def in_waiting(self):
        return len(self._out)

    def reset_input_buffer(self):
        self._out = b""

    def read(self, n=1):
        d, self._out = self._out[:n], self._out[n:]
        return d

    def close(self):
        pass

    def set_phase(self, phase):
        self.phase, self.phase_t = phase, time.time()

    def _volt(self):
        dt = time.time() - self.phase_t
        v = {"rest": 12.55, "idle": 14.15, "load": 13.85, "load2000": 14.05}.get(
            self.phase, 13.9)
        if self.phase == "crank":
            v = 10.3 + min(dt, 1.5) * 0.4 if dt < 1.5 else 14.1
        return f"{v:.1f}V"

    def write(self, data):
        c = data.decode().strip().upper()
        t = time.time() - self.t0
        temp = min(90, 20 + t * 3)
        rpm = 850 + (t * 400) % 2000
        r = {
            "ATZ": "ELM327 v1.5", "ATI": "ELM327 v1.5", "ATDPN": "A6",
            "ATDP": "AUTO, ISO 15765-4 (CAN 11/500)",
            "ATRV": self._volt(), "ATPC": "OK",
            "0100": "4100" + _bitmask(0x00), "0120": "4120" + _bitmask(0x20),
            "0140": "4140" + _bitmask(0x40),
            "0902": _vin_frames("DEMO0VIN000000001"),
            "03": "4300" if self.cleared else "430201220401",
            "04": "44",
        }.get(c)
        if r is None and c.startswith("AT"):
            r = "OK"
        if r is None and c.startswith("01") and len(c) == 4:
            pid = int(c[2:], 16)
            vals = {
                0x05: [int(temp + 40)],
                0x0C: list(int(rpm * 4).to_bytes(2, "big")),
                0x0D: [int(t * 2) % 90],
                0x04: [60], 0x0B: [140], 0x33: [99], 0x0F: [55],
                0x10: list(int(2350).to_bytes(2, "big")),
                0x23: list(int(4500).to_bytes(2, "big")),
                0x46: [43], 0x42: list(int(13900).to_bytes(2, "big")),
            }.get(pid)
            r = f"41{pid:02X}" + bytes(vals).hex().upper() if vals else "NO DATA"
        if c == "04":
            self.cleared = True
        self._out = ((r or "?") + "\r\r>").encode()


# ---------------------------------------------------------------- команди

def cmd_ports(_):
    try:
        from serial.tools import list_ports
    except ImportError:
        sys.exit("Потрібен pyserial: pip install pyserial")
    ps = list(list_ports.comports())
    if not ps:
        print("Порти не знайдено.")
    for p in ps:
        print(f"{p.device:10} {p.description}")


def cmd_info(elm, _):
    print(f"Порт: {elm.port}  швидкість: {elm.baud or '-'}")
    print("Адаптер:", elm.cmd("ATI"))
    print("Протокол:", elm.cmd("ATDP"))
    print("Напруга на роз'ємі:", elm.voltage() or "—")
    print("VIN (з блоку):", elm.vin() or "блок не віддає")
    sup = elm.supported_pids()
    known = [PIDS[p][0] for p in LIVE_ORDER if p in sup]
    print("Доступні параметри:", ", ".join(known) or "—")


def cmd_dtc(elm, _):
    for mode, title in ((0x03, "Активні/збережені"), (0x07, "Очікувані (pending)")):
        codes = elm.dtcs(mode)
        print(f"{title}: " + (", ".join(codes) if codes else "немає"))
    print("\nРозшифровку кодів для Z19DT* можна пошукати за кодом "
          "або скинути їх мені.")


def cmd_clear(elm, _):
    codes = elm.dtcs(0x03)
    print("Зараз записані коди:", ", ".join(codes) or "немає")
    print("\nСтирання також скидає стан готовності систем (readiness).")
    print("Двигун має бути ЗАГЛУШЕНИЙ, запалювання — увімкнене.")
    if input('Щоб стерти, введіть ТАК: ').strip().upper() != "ТАК":
        print("Скасовано.")
        return
    elm.cmd("04", wait=5)
    time.sleep(1)
    left = elm.dtcs(0x03)
    print("Готово. Після стирання:", ", ".join(left) or "кодів немає")


def cmd_live(elm, args):
    sup = elm.supported_pids()
    pids = [p for p in LIVE_ORDER if p in sup] or [0x05, 0x0C]
    writer, fh = None, None
    if args.log:
        fh = open(args.log, "w", newline="", encoding="utf-8-sig")
        writer = csv.writer(fh, delimiter=";")
        writer.writerow(["час", "напруга АКБ"] +
                        [f"{PIDS[p][0]}, {PIDS[p][1]}" for p in pids])
    print("Ctrl+C — вихід")
    try:
        while True:
            vals = {p: elm.read_pid(p) for p in pids}
            volt = elm.voltage()
            os.system("cls" if os.name == "nt" else "clear")
            print(f"{datetime.now():%H:%M:%S}   порт {elm.port}   Ctrl+C — вихід\n")
            print(f"  {'Напруга АКБ (роз`єм)':28} {volt or '—':>8}")
            for p in pids:
                name, unit, _, _ = PIDS[p]
                v = vals[p]
                s = "—" if v is None else (f"{v:.0f}" if abs(v) >= 100 or v == int(v)
                                           else f"{v:.1f}")
                print(f"  {name:28} {s:>8} {unit}")
            t = vals.get(0x05)
            if t is not None and t >= 105:
                print("\n  !!! ПЕРЕГРІВ: температура ОР ≥ 105 °C !!!")
            if writer:
                writer.writerow([f"{datetime.now():%H:%M:%S}", volt] +
                                ["" if vals[p] is None else round(vals[p], 2)
                                 for p in pids])
                fh.flush()
            time.sleep(args.interval)
    except KeyboardInterrupt:
        print("\nЗупинено.")
    finally:
        if fh:
            fh.close()
            print("Лог збережено:", args.log)


# ---------------------------------------------------------------- тест термостата

THERMO_OK = 80        # °C — двигун вважається прогрітим
THERMO_HOT = 105      # °C — перегрів


def analyze_thermo(rows):
    """rows: список (секунд від старту, темп °C, оберти, швидкість км/год).
    Повертає (вердикт, список рядків-пояснень)."""
    rows = [r for r in rows if r[1] is not None]
    if len(rows) < 3:
        return "НЕДОСТАТНЬО ДАНИХ", ["Блок не віддав температуру."]
    notes = []
    t_start = rows[0][1]
    t_max = max(r[1] for r in rows)
    dur = rows[-1][0] / 60
    drive = sum(1 for r in rows if (r[3] or 0) > 20) / len(rows)
    notes.append(f"Тривалість: {dur:.0f} хв, у русі {drive * 100:.0f}% часу.")
    notes.append(f"Температура: старт {t_start:.0f} °C, максимум {t_max:.0f} °C.")

    def first_time(limit):
        for r in rows:
            if r[1] >= limit:
                return r[0] / 60
        return None

    for lim in (60, THERMO_OK):
        tm = first_time(lim)
        notes.append(f"До {lim} °C: " + (f"{tm:.1f} хв" if tm is not None else "не дійшла"))

    if t_max >= THERMO_HOT:
        return ("ПЕРЕГРІВ", notes + [
            f"Температура дійшла до {t_max:.0f} °C. Можливі причини: термостат "
            "не відкривається, мало рідини/повітря в системі, помпа, вентилятор "
            "радіатора, забитий радіатор. Не їздіть так далі."])

    if t_start > 50:
        notes.append("Увага: двигун не був холодним на старті — тест неповний. "
                     "Повторіть після ночі стоянки.")

    t80 = first_time(THERMO_OK)
    if t80 is None:
        if dur < 15:
            return ("НЕДОСТАТНЬО ДАНИХ", notes + [
                "Тест закінчився раніше, ніж двигун мав прогрітися. "
                "Їдьте 20+ хвилин."])
        if drive < 0.4:
            return ("НЕВИЗНАЧЕНО", notes + [
                "Двигун переважно стояв на холостих. Дизель узимку на холостих "
                "може не прогрітися взагалі — повторіть тест у русі."])
        return ("ТЕРМОСТАТ, ЙМОВІРНО, ЗАКИС ВІДКРИТИМ", notes + [
            f"За {dur:.0f} хв у русі температура не дійшла до {THERMO_OK} °C "
            f"(максимум {t_max:.0f} °C). Справний термостат тримає 85–95 °C."])

    # після прогріву: чи падає температура в русі
    after = [r for r in rows if r[0] / 60 >= t80]
    peak = max(r[1] for r in after)
    moving = [r[1] for r in after if (r[3] or 0) > 50]
    low = min(moving) if moving else None
    if low is not None and peak - low >= 10 and low < 78:
        return ("ТЕРМОСТАТ, ЙМОВІРНО, ПІДТІКАЄ / НЕ ЗАКРИВАЄТЬСЯ", notes + [
            f"Після прогріву в русі температура падала до {low:.0f} °C "
            f"(пік {peak:.0f} °C). Справний термостат не дає їй так опускатися."])

    if t80 > 25 and drive >= 0.4:
        return ("ПІДОЗРІЛО ПОВІЛЬНИЙ ПРОГРІВ", notes + [
            f"До {THERMO_OK} °C ішло {t80:.0f} хв. Узимку для дизеля це на межі; "
            "якщо грубка слабка і розхід вищий — перевірте термостат."])

    stable = [r[1] for r in after[-max(3, len(after) // 3):]]
    notes.append(f"Наприкінці тесту: {min(stable):.0f}–{max(stable):.0f} °C.")
    return ("НОРМА", notes + ["Двигун прогрівається і тримає робочу температуру."])


def cmd_thermo(elm, args):
    print("ТЕСТ ТЕРМОСТАТА")
    print("Найкраще: холодний двигун (після ночі), заводите й одразу їдете")
    print("звичайно, 20–30 хв, бажано частину — за містом 70–90 км/год.")
    print(f"Тест сам завершиться після {args.minutes:.0f} хв. Ctrl+C — завершити раніше.\n")
    log = args.log or f"thermo_{datetime.now():%Y%m%d_%H%M}.csv"
    rows, t0 = [], time.time()
    with open(log, "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.writer(fh, delimiter=";")
        w.writerow(["сек", "темп. ОР, °C", "оберти", "швидкість", "темп. зовні, °C"])
        try:
            while time.time() - t0 < args.minutes * 60:
                t = time.time() - t0
                temp, rpm = elm.read_pid(0x05), elm.read_pid(0x0C)
                spd, amb = elm.read_pid(0x0D), elm.read_pid(0x46)
                rows.append((t, temp, rpm, spd))
                w.writerow([round(t), temp, rpm, spd, amb])
                fh.flush()
                print(f"\r  {t / 60:5.1f} хв   ОР {temp if temp is not None else '—':>4} °C   "
                      f"{(rpm or 0):5.0f} об/хв   {(spd or 0):3.0f} км/год   ",
                      end="", flush=True)
                if temp is not None and temp >= THERMO_HOT:
                    print("\n  !!! ПЕРЕГРІВ — зупиніться і заглушіть двигун !!!")
                    break
                time.sleep(args.interval)
        except KeyboardInterrupt:
            pass
    verdict, notes = analyze_thermo(rows)
    print("\n\n=== РЕЗУЛЬТАТ:", verdict, "===")
    for n in notes:
        print(" -", n)
    print("\nЛог:", log, "(можете надіслати мені для детального розбору)")


# ---------------------------------------------------------------- тест АКБ

def _volt_f(elm):
    try:
        r = elm.voltage()
        return float(r.rstrip("Vv")) if r else None
    except (ValueError, OSError):
        return None


def _measure(elm, seconds, step=0.3):
    vals, end = [], time.time() + seconds
    while time.time() < end:
        v = _volt_f(elm)
        if v is not None:
            vals.append(v)
        time.sleep(step)
    return vals


def _avg(v):
    return sum(v) / len(v) if v else None


def _ask(text, demo, action="Потім натисніть Enter..."):
    input(f"{text} {action} ")


def _phase(elm, name):
    if hasattr(elm.ser, "set_phase"):
        elm.ser.set_phase(name)


def cmd_battery(elm, args):
    print("ТЕСТ АКБ І ГЕНЕРАТОРА")
    print("Напругу міряє адаптер на OBD-роз'ємі: можлива похибка ±0.2 В.")
    print("Найточніше — коли авто постояло кілька годин.\n")
    res = {}

    # 1. Спокій
    _ask("1) Двигун НЕ заведений, все вимкнено (фари, грубка), запалювання може бути ON.",
         args.demo)
    _phase(elm, "rest")
    res["rest"] = _avg(_measure(elm, 3))

    # 2. Пуск
    _ask("2) Пуск: напругу заміряю 10 с.", args.demo,
         "Натисніть Enter і ОДРАЗУ заводьте...")
    _phase(elm, "crank")
    vals = _measure(elm, 10, step=0.05)
    res["crank"] = min(vals) if vals else None
    try:
        elm.cmd("ATE0")  # адаптер міг перезавантажитись від просадки
        elm.cmd("ATS0")
    except Exception:
        pass

    # 3. Холості без навантаження
    _ask("3) Двигун працює на холостих, всі споживачі вимкнені. Зачекайте ~30 с.",
         args.demo)
    _phase(elm, "idle")
    res["idle"] = _avg(_measure(elm, 5))

    # 4. Холості з навантаженням
    _ask("4) Увімкніть ближнє світло, вентилятор грубки на максимум, обігрів "
         "заднього скла.", args.demo)
    _phase(elm, "load")
    time.sleep(1 if args.demo else 5)
    res["load"] = _avg(_measure(elm, 5))

    # 5. 2000 об/хв з навантаженням
    _ask("5) Не вимикаючи споживачів, тримайте ~2000 об/хв.", args.demo)
    _phase(elm, "load2000")
    res["load2000"] = _avg(_measure(elm, 5))
    print("Можна відпускати педаль і вимикати споживачі.\n")

    # --- висновки
    issues = []

    def fmt(v):
        return "—" if v is None else f"{v:.2f} В"

    print("=== РЕЗУЛЬТАТИ ===")
    rest = res["rest"]
    if rest is None:
        s = "немає даних"
    elif rest >= 12.5:
        s = "АКБ заряджена"
    elif rest >= 12.3:
        s = "заряджена частково"
    elif rest >= 12.0:
        s = "розряджена"; issues.append("АКБ розряджена — зарядіть і повторіть тест.")
    else:
        s = "сильно розряджена"; issues.append("АКБ сильно розряджена або несправна.")
    print(f"  У спокої:              {fmt(rest):>9}  {s}")

    crank = res["crank"]
    if crank is None:
        s = "не вдалося виміряти (адаптер міг вимкнутись від просадки — це вже погана ознака)"
    elif crank >= 10.0:
        s = "добре"
    elif crank >= 9.6:
        s = "задовільно, АКБ старіє"
    else:
        s = "слабка"; issues.append("Сильна просадка при пуску — АКБ втратила ємність "
                                    "(або погані клеми/маса, стартер).")
    print(f"  Мінімум при пуску:     {fmt(crank):>9}  {s}")

    idle = res["idle"]
    if idle is None:
        s = "немає даних"
    elif idle < 13.3:
        s = "НЕДОЗАРЯД"; issues.append("Генератор не заряджає / слабкий: діодний міст, "
                                        "регулятор, ремінь, клеми.")
    elif idle <= 14.8:
        s = "норма"
    else:
        s = "ПЕРЕЗАРЯД"; issues.append("Напруга завищена — несправний регулятор "
                                        "генератора, це вбиває АКБ.")
    print(f"  Холості:               {fmt(idle):>9}  {s}")

    for key, title in (("load", "Холості + навантаження"), ("load2000", "2000 об/хв + навант.")):
        v = res[key]
        if v is None:
            s = "немає даних"
        elif v >= 13.3:
            s = "норма"
        elif v >= 12.8:
            s = "на межі"
        else:
            s = "ГЕНЕРАТОР НЕ ВИТЯГУЄ"
        print(f"  {title + ':':23}{fmt(v):>9}  {s}")
    if res["load2000"] is not None and res["load2000"] < 13.0:
        issues.append("Під навантаженням на 2000 об/хв напруга низька — генератор "
                      "(щітки, діоди) або ремінь проковзує.")
    elif res["load"] is not None and res["load"] < 12.8 and \
            (res["load2000"] or 0) >= 13.3:
        issues.append("На холостих під навантаженням просідає, на обертах норма — "
                      "для старого генератора допустимо, але варто перевірити.")

    print("\n=== ВИСНОВОК ===")
    if not issues:
        print("  АКБ і генератор у нормі.")
    for i in issues:
        print("  -", i)


def main():
    ap = argparse.ArgumentParser(description="ELM327 OBD-II діагностика")
    ap.add_argument("action", nargs="?", default="live",
                    choices=["ports", "info", "dtc", "live", "clear",
                             "thermo", "battery"])
    ap.add_argument("--port")
    ap.add_argument("--baud", type=int)
    ap.add_argument("--protocol", default="0")
    ap.add_argument("--interval", type=float, default=None,
                    help="період опитування, с (live: 1, thermo: 5)")
    ap.add_argument("--minutes", type=float, default=30,
                    help="тривалість тесту термостата, хв")
    ap.add_argument("--log")
    ap.add_argument("--demo", action="store_true")
    args = ap.parse_args()
    if args.interval is None:
        args.interval = 5.0 if args.action == "thermo" else 1.0

    if args.action == "ports":
        return cmd_ports(args)

    try:
        elm = ELM327(args.port, args.baud, args.protocol, args.demo)
    except ELMError as e:
        sys.exit(str(e))
    try:
        {"info": cmd_info, "dtc": cmd_dtc, "live": cmd_live,
         "clear": cmd_clear, "thermo": cmd_thermo,
         "battery": cmd_battery}[args.action](elm, args)
    finally:
        elm.close()


if __name__ == "__main__":
    main()
