"""
Zero-dependency pure-Python PDF 1.4 generator for SentriX Audit Reports.

Generates standards-compliant multi-page PDF documents using built-in
Type1 fonts (Helvetica / Helvetica-Bold) with automatic line wrapping,
pagination, headers/footers, key-value summary blocks, and tables.
"""
from typing import List, Sequence, Tuple


def _pdf_escape(text: str) -> str:
    """Escape text for PDF literal string (...) using Latin-1 safe characters."""
    safe = (
        str(text)
        .replace("\r", " ")
        .replace("\n", " ")
        .replace("\t", " ")
    )
    # Transliterate common Unicode punctuation to ASCII before Latin-1 encoding
    safe = (
        safe.replace("\u2014", "-")
        .replace("\u2013", "-")
        .replace("\u2192", "->")
        .replace("\u2022", "*")
    )
    safe = safe.encode("latin-1", errors="replace").decode("latin-1")
    return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _wrap_text(text: str, max_chars: int) -> List[str]:
    """Simple word-wrapping for fixed-width layout calculations."""
    words = str(text or "").split()
    if not words:
        return [""]
    lines: List[str] = []
    current = words[0]
    for word in words[1:]:
        if len(current) + 1 + len(word) <= max_chars:
            current += " " + word
        else:
            lines.append(current)
            current = word
    lines.append(current)
    # Hard-break any single overly long token
    final_lines: List[str] = []
    for line in lines:
        while len(line) > max_chars:
            final_lines.append(line[:max_chars])
            line = line[max_chars:]
        final_lines.append(line)
    return final_lines


class SimpleAuditPDF:
    """Builds a multi-page Letter-size (612x792 pt) PDF 1.4 document."""

    PAGE_WIDTH = 612
    PAGE_HEIGHT = 792
    MARGIN_X = 44
    TOP_Y = 748
    BOTTOM_Y = 54

    def __init__(self, title: str, subtitle: str, report_id: str, generated_at: str):
        self.title = title
        self.subtitle = subtitle
        self.report_id = report_id
        self.generated_at = generated_at
        self.pages: List[List[str]] = []
        self.current_ops: List[str] = []
        self.y = self.TOP_Y
        self._new_page(first=True)

    def _new_page(self, first: bool = False) -> None:
        if self.current_ops:
            self.pages.append(self.current_ops)
        self.current_ops = []
        self.y = self.TOP_Y

        if first:
            # Dark header banner
            self.current_ops.append("0.07 0.09 0.12 rg")
            self.current_ops.append(f"{self.MARGIN_X} {self.y - 44} {self.PAGE_WIDTH - 2 * self.MARGIN_X} 54 re f")
            self.current_ops.append("1 1 1 rg")
            self._draw_text(self.MARGIN_X + 12, self.y - 16, self.title, font="F2", size=15)
            self.current_ops.append("0.75 0.85 0.92 rg")
            self._draw_text(self.MARGIN_X + 12, self.y - 34, self.subtitle, font="F1", size=9)
            self.y -= 62
        else:
            self.current_ops.append("0.35 0.38 0.42 rg")
            self._draw_text(
                self.MARGIN_X,
                self.y,
                f"{self.title}  |  Report ID: {self.report_id}",
                font="F2",
                size=8,
            )
            self.y -= 10
            self.current_ops.append("0.82 0.84 0.86 RG 0.5 w")
            self.current_ops.append(f"{self.MARGIN_X} {self.y} m {self.PAGE_WIDTH - self.MARGIN_X} {self.y} l S")
            self.y -= 16

    def _ensure_space(self, needed_height: float) -> None:
        if self.y - needed_height < self.BOTTOM_Y:
            self._new_page(first=False)

    def _draw_text(self, x: float, y: float, text: str, font: str = "F1", size: int = 9) -> None:
        escaped = _pdf_escape(text)
        self.current_ops.append(f"BT /{font} {size} Tf {x:.1f} {y:.1f} Td ({escaped}) Tj ET")

    def add_metadata_grid(self, pairs: Sequence[Tuple[str, str]]) -> None:
        self._ensure_space(len(pairs) * 14 + 16)
        self.current_ops.append("0.15 0.17 0.20 rg")
        for label, value in pairs:
            self._draw_text(self.MARGIN_X, self.y, f"{label}:", font="F2", size=9)
            self._draw_text(self.MARGIN_X + 130, self.y, str(value), font="F1", size=9)
            self.y -= 13
        self.y -= 8

    def add_section_heading(self, heading: str) -> None:
        self._ensure_space(28)
        self.y -= 6
        self.current_ops.append("0.93 0.95 0.97 rg")
        self.current_ops.append(f"{self.MARGIN_X} {self.y - 4} {self.PAGE_WIDTH - 2 * self.MARGIN_X} 16 re f")
        self.current_ops.append("0.05 0.10 0.18 rg")
        self._draw_text(self.MARGIN_X + 6, self.y, heading.upper(), font="F2", size=9)
        self.y -= 20

    def add_paragraph(self, text: str, size: int = 9) -> None:
        lines = _wrap_text(text, max_chars=94)
        self.current_ops.append("0.15 0.17 0.20 rg")
        for line in lines:
            self._ensure_space(14)
            self._draw_text(self.MARGIN_X, self.y, line, font="F1", size=size)
            self.y -= 12
        self.y -= 4

    def add_table(
        self,
        headers: Sequence[str],
        rows: Sequence[Sequence[str]],
        col_widths: Sequence[int],
        empty_message: str = "No records found in the selected date range.",
    ) -> None:
        if not rows:
            self.add_paragraph(empty_message, size=9)
            return

        # Draw header row
        self._ensure_space(22)
        self.current_ops.append("0.12 0.15 0.20 rg")
        x = float(self.MARGIN_X)
        for header, width in zip(headers, col_widths):
            max_c = max(4, int(width / 5.2))
            self._draw_text(x, self.y, str(header)[:max_c], font="F2", size=8)
            x += width
        self.y -= 5
        self.current_ops.append("0.75 0.78 0.82 RG 0.5 w")
        self.current_ops.append(f"{self.MARGIN_X} {self.y} m {self.PAGE_WIDTH - self.MARGIN_X} {self.y} l S")
        self.y -= 12

        # Draw rows
        self.current_ops.append("0.20 0.22 0.25 rg")
        for row in rows:
            self._ensure_space(16)
            if self.y == self.TOP_Y - 26:
                # Re-draw table header on new page
                self.current_ops.append("0.12 0.15 0.20 rg")
                hx = float(self.MARGIN_X)
                for header, width in zip(headers, col_widths):
                    max_c = max(4, int(width / 5.2))
                    self._draw_text(hx, self.y, str(header)[:max_c], font="F2", size=8)
                    hx += width
                self.y -= 5
                self.current_ops.append("0.75 0.78 0.82 RG 0.5 w")
                self.current_ops.append(f"{self.MARGIN_X} {self.y} m {self.PAGE_WIDTH - self.MARGIN_X} {self.y} l S")
                self.y -= 12
                self.current_ops.append("0.20 0.22 0.25 rg")

            x = float(self.MARGIN_X)
            for cell, width in zip(row, col_widths):
                max_c = max(4, int(width / 4.8))
                val = str(cell if cell is not None else "-")
                if len(val) > max_c:
                    val = val[: max_c - 2] + ".."
                self._draw_text(x, self.y, val, font="F1", size=8)
                x += width
            self.y -= 12

        self.y -= 6

    def build(self) -> bytes:
        if self.current_ops:
            self.pages.append(self.current_ops)
            self.current_ops = []

        total_pages = len(self.pages)
        # Add footers to each page
        for idx, ops in enumerate(self.pages, start=1):
            ops.append("0.45 0.48 0.52 rg")
            footer = f"SentriX SIEM Audit Export  |  Generated {self.generated_at}  |  Page {idx} of {total_pages}"
            ops.append(f"BT /F1 8 Tf {self.MARGIN_X} 28 Td ({_pdf_escape(footer)}) Tj ET")

        # Assemble PDF 1.4 objects
        # 1: Catalog, 2: Pages, 3: F1 (Helvetica), 4: F2 (Helvetica-Bold)
        objects: List[bytes] = []
        page_obj_nums: List[int] = []

        # Placeholder indices for catalog & pages
        objects.append(b"")  # obj 1
        objects.append(b"")  # obj 2
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")  # obj 3
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")  # obj 4

        for ops in self.pages:
            stream_data = "\n".join(ops).encode("latin-1", errors="replace")
            content_obj_num = len(objects) + 1
            objects.append(
                f"<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
                + stream_data
                + b"\nendstream"
            )
            page_obj_num = len(objects) + 1
            page_obj_nums.append(page_obj_num)
            objects.append(
                (
                    f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {self.PAGE_WIDTH} {self.PAGE_HEIGHT}] "
                    f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                    f"/Contents {content_obj_num} 0 R >>"
                ).encode("ascii")
            )

        kids = " ".join(f"{num} 0 R" for num in page_obj_nums)
        objects[0] = b"<< /Type /Catalog /Pages 2 0 R >>"
        objects[1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_obj_nums)} >>".encode("ascii")

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: List[int] = [0]
        for idx, obj in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f"{idx} 0 obj\n".encode("ascii"))
            out.extend(obj)
            out.extend(b"\nendobj\n")

        xref_offset = len(out)
        out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

        out.extend(
            (
                f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
                f"startxref\n{xref_offset}\n%%EOF\n"
            ).encode("ascii")
        )
        return bytes(out)
