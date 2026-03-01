#!/usr/bin/env python3
"""Parse registry PDF/text into normalized JSON for auto-fill."""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass
from io import BytesIO
from typing import Any


def load_payload() -> dict[str, Any]:
    raw = sys.stdin.read()
    if not raw.strip():
        return {}
    return json.loads(raw)


def try_extract_pdf_text(pdf_bytes: bytes) -> tuple[str, str | None]:
    if not pdf_bytes:
        return "", None

    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(BytesIO(pdf_bytes))
        text_chunks = []
        for page in reader.pages:
            text_chunks.append(page.extract_text() or "")
        return "\n".join(text_chunks), None
    except ModuleNotFoundError:
        return "", "pypdf 모듈이 없어 PDF 텍스트 추출은 건너뛰었습니다. (pip install -r python/requirements.txt)"
    except Exception as exc:  # pragma: no cover
        return "", f"PDF 텍스트 추출 실패: {exc}"


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def find_address(text: str) -> str:
    m = re.search(r"\[(?:집합건물|건물|토지)\]\s*([^\n\r]+)", text)
    if not m:
        return ""
    addr = re.split(r"고유번호|표제부|1\.\s*소유지분|주요\s*등기사항\s*요약", m.group(1))[0]
    return normalize_space(addr)


def find_owner_names(text: str) -> str:
    names: set[str] = set()

    summary_idx = text.find("주요 등기사항 요약")
    summary = text[summary_idx:] if summary_idx != -1 else text[:2500]

    for m in re.finditer(r"([가-힣]{2,10})\s*\(?(?:소유자|공유자|합유자)", summary):
        cand = m.group(1).strip()
        if cand not in {"대상", "등기", "기록", "지분", "소유자"}:
            names.add(cand)

    if not names:
        for m in re.finditer(r"소유자\s+([가-힣]{2,10})", summary):
            cand = m.group(1).strip()
            if cand not in {"대상", "등기", "기록", "지분", "소유자"}:
                names.add(cand)

    return ", ".join(sorted(names))


def find_exclusive_area(text: str) -> str:
    dense = re.sub(r"\s+", "", text)

    parts = dense.split("전유부분")
    if len(parts) > 1:
        m = re.search(r"(\d+\.\d+)", parts[1])
        if m:
            return m.group(1)

    area_patterns = [
        r"면적[^\d]*(\d+\.\d+)[㎡m²]",
        r"(\d+\.\d+)[㎡m²]",
        r"면적[^\d]*(\d+\.\d+)",
    ]
    for pattern in area_patterns:
        m = re.search(pattern, text)
        if m:
            return m.group(1)

    return ""


def detect_gapgu_alert(text: str) -> bool:
    summary_idx = text.find("주요 등기사항 요약")
    if summary_idx == -1:
        return False

    start_key = "2. 소유지분을 제외한 소유권에 관한 사항"
    end_key = "3. (근)저당권"
    start = text.find(start_key, summary_idx)
    if start == -1:
        return False

    end = text.find(end_key, start)
    section = text[start:end] if end != -1 else text[start : start + 1200]
    return "기록사항없음" not in re.sub(r"\s+", "", section)


@dataclass
class LoanRow:
    rank: int
    bank: str
    bond_manwon: int
    ratio_percent: int
    principal_manwon: int


def clean_holder(text: str) -> str:
    holder = normalize_space(text)
    holder = re.sub(r"\s*(금|보증금|임차보증금).*?$", "", holder)
    holder = re.sub(r"\s+\d[\d,]*.*?$", "", holder)
    holder = re.sub(r"\s*\([^)]*\)\s*$", "", holder)
    return holder.strip()


def parse_loans(text: str) -> list[LoanRow]:
    summary_idx = text.find("주요 등기사항 요약")
    body = text[summary_idx:] if summary_idx != -1 else text
    body = body.replace("\n", " ")

    entry_pattern = re.compile(
        r"(\d+(?:-\d+)?)\s+"
        r"(근저당권설정|근저당권변경|근저당권이전|전세권설정|임차권설정)"
        r"(.*?)"
        r"(?=(?:\d+(?:-\d+)?\s+(?:근저당권설정|근저당권변경|근저당권이전|전세권설정|임차권설정))|$)"
    )

    parsed: dict[int, LoanRow] = {}

    for m in entry_pattern.finditer(body):
        rank_raw = m.group(1)
        base_rank = int(rank_raw.split("-")[0])
        kind = m.group(2)
        chunk = m.group(3)

        amount_match = re.search(r"(?:임차보증금|보증금|금)\s*([0-9,]{3,})\s*원", chunk)
        if not amount_match:
            amount_match = re.search(r"금\s*([0-9,]{3,})\s*원", chunk)
        if not amount_match:
            continue

        amount_won = int(amount_match.group(1).replace(",", ""))
        bond_manwon = int(round(amount_won / 10000))

        holder = ""
        if kind == "임차권설정":
            h = re.search(r"임차권자\s+([^\d\[\]\(\)]+)", chunk)
            if h:
                clean_name = clean_holder(h.group(1))
                holder = "[임차권자] " + clean_name[:25] if clean_name else ""
        else:
            h = re.search(r"근저당권자\s+([^\d\[\]\(\)]+)", chunk)
            if h:
                holder = clean_holder(h.group(1))[:25]

        ratio = 100 if kind == "임차권설정" else 120
        principal = bond_manwon if ratio <= 0 else int(round(bond_manwon / (ratio / 100)))

        parsed[base_rank] = LoanRow(
            rank=base_rank,
            bank=holder or ("임차권자" if kind == "임차권설정" else "은행"),
            bond_manwon=bond_manwon,
            ratio_percent=ratio,
            principal_manwon=principal,
        )

    rows = sorted(parsed.values(), key=lambda x: x.rank)
    return rows[:4]


def main() -> None:
    payload = load_payload()
    pdf_hex = (payload.get("pdfHex") or "").strip()
    pdf_text_hint = payload.get("pdfText") or ""

    warnings: list[str] = []
    pdf_bytes = b""

    if pdf_hex:
        try:
            pdf_bytes = bytes.fromhex(pdf_hex)
        except ValueError:
            warnings.append("pdfHex 디코딩에 실패했습니다.")

    extracted_pdf_text = ""
    if pdf_bytes:
        extracted_pdf_text, err = try_extract_pdf_text(pdf_bytes)
        if err:
            warnings.append(err)

    text = extracted_pdf_text or pdf_text_hint
    text = text or ""

    if not text.strip():
        result = {
            "ok": False,
            "error": "파싱할 텍스트가 없습니다. pdfText를 전달하거나 pypdf를 설치해 주세요.",
            "warnings": warnings,
        }
        sys.stdout.write(json.dumps(result, ensure_ascii=False))
        return

    parsed_loans = parse_loans(text)
    result = {
        "ok": True,
        "owner_name": find_owner_names(text),
        "address": find_address(text),
        "exclusive_area": find_exclusive_area(text),
        "gapgu_alert": detect_gapgu_alert(text),
        "loans": [loan.__dict__ for loan in parsed_loans],
        "warnings": warnings,
        "source": {
            "used_pdf_bytes": bool(extracted_pdf_text),
            "used_pdf_text_hint": bool(pdf_text_hint),
        },
    }

    sys.stdout.write(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
