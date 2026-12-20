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

    def write(self, data):
        c = data.decode().strip().upper()
        t = time.time() - self.t0
        temp = min(90, 20 + t * 3)
        rpm = 850 + (t * 400) % 2000
        r = {
            "ATZ": "ELM327 v1.5", "ATI": "ELM327 v1.5", "ATDPN": "A6",
            "ATDP": "AUTO, ISO 15765-4 (CAN 11/500)",
            "ATRV": "13.9V", "ATPC": "OK",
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


def main():
    ap = argparse.ArgumentParser(description="ELM327 OBD-II діагностика")
    ap.add_argument("action", nargs="?", default="live",
                    choices=["ports", "info", "dtc", "live", "clear"])
    ap.add_argument("--port")
    ap.add_argument("--baud", type=int)
    ap.add_argument("--protocol", default="0")
    ap.add_argument("--interval", type=float, default=1.0)
    ap.add_argument("--log")
    ap.add_argument("--demo", action="store_true")
    args = ap.parse_args()

    if args.action == "ports":
        return cmd_ports(args)

    try:
        elm = ELM327(args.port, args.baud, args.protocol, args.demo)
    except ELMError as e:
        sys.exit(str(e))
    try:
        {"info": cmd_info, "dtc": cmd_dtc, "live": cmd_live,
         "clear": cmd_clear}[args.action](elm, args)
    finally:
        elm.close()


if __name__ == "__main__":
    main()
