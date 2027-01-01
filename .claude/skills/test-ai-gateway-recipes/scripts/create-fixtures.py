#!/usr/bin/env python3
"""Generate deterministic local test fixtures for Neon AI Gateway recipe tests.

Zero third-party dependencies (Python 3 stdlib only). Creates:
  - photo.png      (scene image for vision/captioning)
  - diagram.png    (3-box architecture diagram for vision/multimodal)
  - receipt.png    (high-contrast rendered invoice image matching invoice-extraction.md)
  - invoice.pdf    (single-page Helvetica PDF matching invoice-extraction.md math)
  - sample.wav     (spoken English WAV via espeak-ng/espeak/say, or valid PCM WAV fallback)
  - image-0.png    (PNG fallback for Object Storage upload tests)

Usage:
  python3 create-fixtures.py <output_dir>
"""

import math
import shutil
import struct
import subprocess
import sys
import wave
import zlib
from pathlib import Path


# Minimal 5x7 uppercase/digit/symbol bitmap font for crisp pure-Python text rendering
FONT_5X7 = {
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
    "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
    ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
}


def write_png(path: Path, width: int, height: int, rgb_bytes: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)
        raw.extend(rgb_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), level=6))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


class Canvas:
    def __init__(self, width: int, height: int, bg=(255, 255, 255)):
        self.width = width
        self.height = height
        self.buf = bytearray(bg * (width * height))

    def set_px(self, x: int, y: int, color: tuple[int, int, int]) -> None:
        if 0 <= x < self.width and 0 <= y < self.height:
            i = (y * self.width + x) * 3
            self.buf[i : i + 3] = bytes(color)

    def rect(self, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int]) -> None:
        for y in range(max(0, y0), min(self.height, y1)):
            for x in range(max(0, x0), min(self.width, x1)):
                self.set_px(x, y, color)

    def circle(self, cx: int, cy: int, r: int, color: tuple[int, int, int]) -> None:
        r2 = r * r
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r2:
                    self.set_px(x, y, color)

    def text(self, x: int, y: int, s: str, color=(20, 20, 20), scale: int = 2) -> None:
        cx = x
        for ch in s.upper():
            glyph = FONT_5X7.get(ch, FONT_5X7[" "])
            for row_i, row in enumerate(glyph):
                for col_i, bit in enumerate(row):
                    if bit == "1":
                        self.rect(
                            cx + col_i * scale,
                            y + row_i * scale,
                            cx + (col_i + 1) * scale,
                            y + (row_i + 1) * scale,
                            color,
                        )
            cx += 6 * scale


def make_photo(path: Path) -> None:
    c = Canvas(256, 256, bg=(135, 206, 235))  # sky blue
    c.circle(200, 56, 28, (255, 220, 50))  # sun
    c.rect(0, 170, 256, 256, (60, 160, 75))  # grass
    c.rect(72, 115, 162, 185, (195, 55, 45))  # red house
    for row in range(45):
        c.rect(62 + row, 115 - row, 172 - row, 116 - row, (110, 45, 35))  # roof
    c.rect(108, 148, 128, 185, (90, 55, 30))  # door
    c.rect(82, 130, 100, 148, (240, 245, 255))  # window
    write_png(path, c.width, c.height, c.buf)


def make_diagram(path: Path) -> None:
    c = Canvas(520, 180, bg=(250, 250, 252))
    # Box 1: App
    c.rect(20, 55, 150, 125, (30, 64, 175))
    c.text(55, 83, "APP", color=(255, 255, 255), scale=2)
    # Arrow 1
    c.rect(155, 88, 185, 92, (40, 40, 40))
    c.text(175, 83, ">", color=(40, 40, 40), scale=2)
    # Box 2: Gateway
    c.rect(195, 55, 335, 125, (0, 140, 100))
    c.text(215, 83, "GATEWAY", color=(255, 255, 255), scale=2)
    # Arrow 2
    c.rect(340, 88, 370, 92, (40, 40, 40))
    c.text(360, 83, ">", color=(40, 40, 40), scale=2)
    # Box 3: Models
    c.rect(380, 55, 500, 125, (124, 58, 237))
    c.text(400, 83, "MODELS", color=(255, 255, 255), scale=2)
    write_png(path, c.width, c.height, c.buf)


def make_receipt(path: Path) -> None:
    c = Canvas(680, 340, bg=(255, 255, 255))
    lines = [
        "HARBORVIEW OFFICE SUPPLY",
        "INVOICE: INV-2026-1042",
        "DATE: 2026-11-14   CURRENCY: USD",
        "----------------------------------------",
        "1. ERGONOMIC TASK CHAIR   QTY 4   $36.00  $144.00",
        "2. DESK CABLE TRAY        QTY 4    $5.00   $20.00",
        "----------------------------------------",
        "SUBTOTAL: $164.00",
        "TAX:       $13.53",
        "TOTAL:    $177.53",
    ]
    y = 24
    for line in lines:
        c.text(24, y, line, color=(15, 15, 15), scale=2)
        y += 28
    write_png(path, c.width, c.height, c.buf)


def make_invoice_pdf(path: Path) -> None:
    lines = [
        ("F2", 16, 72, 740, "Harborview Office Supply"),
        ("F1", 11, 72, 716, "Invoice Number: INV-2026-1042"),
        ("F1", 11, 72, 700, "Issue Date: 2026-11-14"),
        ("F1", 11, 72, 684, "Currency: USD"),
        ("F2", 11, 72, 650, "Description                           Qty    Unit Price    Line Total"),
        ("F1", 11, 72, 630, "Ergonomic task chair                   4       $36.00       $144.00"),
        ("F1", 11, 72, 612, "Desk cable tray                        4        $5.00        $20.00"),
        ("F1", 11, 72, 576, "Subtotal: $164.00"),
        ("F1", 11, 72, 558, "Tax: $13.53"),
        ("F2", 12, 72, 536, "Total: $177.53"),
    ]
    stream_cmds = ["BT"]
    for font, size, x, y, text in lines:
        escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream_cmds.append(f"/{font} {size} Tf 1 0 0 1 {x} {y} Tm ({escaped}) Tj")
    stream_cmds.append("ET")
    stream = "\n".join(stream_cmds).encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        (
            f"6 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii")
            + stream
            + b"\nendstream\nendobj\n"
        ),
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    path.write_bytes(bytes(pdf))


def make_sample_wav(path: Path) -> None:
    text = (
        "Hello from Neon AI Gateway. "
        "This is a sample recording for audio transcription testing."
    )
    for binary in ("espeak-ng", "espeak"):
        if shutil.which(binary):
            res = subprocess.run([binary, "-w", str(path), text], capture_output=True)
            if res.returncode == 0 and path.exists() and path.stat().st_size > 100:
                return
    if shutil.which("say"):
        aiff = path.with_suffix(".aiff")
        res = subprocess.run(["say", "-o", str(aiff), text], capture_output=True)
        if res.returncode == 0 and shutil.which("afconvert"):
            res2 = subprocess.run(
                ["afconvert", "-f", "WAVE", "-d", "LEI16@16000", str(aiff), str(path)],
                capture_output=True,
            )
            aiff.unlink(missing_ok=True)
            if res2.returncode == 0 and path.exists() and path.stat().st_size > 100:
                return
        aiff.unlink(missing_ok=True)

    # Pure-Python fallback: valid 1.5s 16kHz mono 16-bit PCM WAV
    sample_rate = 16000
    duration = 1.5
    n_samples = int(sample_rate * duration)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_samples):
            t = i / sample_rate
            freq = 440.0 if t < 0.75 else 523.25
            val = int(12000 * math.sin(2 * math.pi * freq * t))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))


def main() -> None:
    if len(sys.argv) != 2:
        print("Usage: create-fixtures.py <output_dir>", file=sys.stderr)
        sys.exit(1)
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    make_photo(out / "photo.png")
    make_diagram(out / "diagram.png")
    make_receipt(out / "receipt.png")
    make_invoice_pdf(out / "invoice.pdf")
    make_sample_wav(out / "sample.wav")
    shutil.copyfile(out / "photo.png", out / "image-0.png")
    print(f"Created fixtures in {out}: photo.png, diagram.png, receipt.png, invoice.pdf, sample.wav, image-0.png")


if __name__ == "__main__":
    main()
