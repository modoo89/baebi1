#!/usr/bin/env python3

import json
import re
import sys
from decimal import Decimal, InvalidOperation, ROUND_DOWN
from typing import Any, Dict, List


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def compact_text(text: str) -> str:
    return re.sub(r"\s+", "", text or "")


def format_area_2dp(value: str) -> str:
    try:
        dec = Decimal(str(value))
        truncated = dec.quantize(Decimal("0.00"), rounding=ROUND_DOWN)
        return format(truncated, "f")
    except (TypeError, ValueError, InvalidOperation):
        return ""


def normalize_area_token(token: str) -> str:
    """Normalize raw area token; recover if doc-number and area are concatenated."""
    raw = (token or "").strip()
    if not raw:
        return ""

    try:
        dec = Decimal(raw)
    except InvalidOperation:
        return ""

    if Decimal("5") <= dec < Decimal("1000"):
        return raw

    # 예: 0000752134.7183 -> 134.7183 (전산도면번호 + 면적이 붙은 경우)
    if "." in raw:
        int_part, frac_part = raw.split(".", 1)
        if len(int_part) >= 4 and frac_part:
            for digits in (3, 2, 4):
                if len(int_part) < digits:
                    continue
                candidate = f"{int_part[-digits:]}.{frac_part}"
                try:
                    c = Decimal(candidate)
                except InvalidOperation:
                    continue
                if Decimal("5") <= c < Decimal("1000"):
                    return candidate

    return ""


def extract_area_from_tokens(tokens: List[str]) -> str:
    for token in tokens:
        normalized = normalize_area_token(token)
        if normalized:
            return format_area_2dp(normalized)
    return ""


def slice_section(text: str, start_key: str, end_key: str, fallback_len: int = 1200) -> str:
    start = text.find(start_key)
    if start == -1:
        return ""
    end = text.find(end_key, start + len(start_key))
    if end == -1:
        return text[start : start + fallback_len]
    return text[start:end]


def parse_address(text: str) -> str:
    match = re.search(r"\[(?:집합건물|건물|토지)\]\s*([^\n\r]+)", text)
    if not match:
        return ""
    value = re.split(r"고유번호|표제부|1\.\s*소유지분|주요\s*등기사항\s*요약", match.group(1))[0]
    return normalize_space(value)


def parse_owner_name(text: str) -> str:
    # 1) "주요 등기사항 요약 > 1. 소유지분현황" 범위를 우선 사용
    summary_start = text.find("주요 등기사항 요약")
    summary = text[summary_start:] if summary_start != -1 else text
    owner_scope = slice_section(summary, "1. 소유지분현황", "2. 소유지분을 제외한 소유권에 관한 사항", 800)
    if not owner_scope:
        owner_scope = summary

    names: List[str] = []
    seen = set()
    blocked = {
        "대상", "등기", "기록", "지분", "소유자", "공유자", "합유자",
        "가진", "혹은", "유효한", "사항", "확인불가",
    }

    patterns = [
        r"([가-힣]{2,10})\s*\((?:소유자|공유자|합유자)\)",
        r"([가-힣]{2,10})\s*(?:소유자|공유자|합유자)",
        r"소유자\s+([가-힣]{2,10})",
    ]

    def push_name(candidate: str) -> None:
        cand = candidate.strip()
        if not cand:
            return
        if cand in blocked:
            return
        # 의미 없는 일반 단어/조사성 후보 제거
        if cand.endswith("사항") or cand.endswith("현황"):
            return
        if cand not in seen:
            seen.add(cand)
            names.append(cand)

    for pattern in patterns:
        for m in re.finditer(pattern, owner_scope):
            push_name(m.group(1))

    # 2) 백업: 갑구 본문에서 소유권이전/소유자 패턴
    if not names:
        gabgu_scope = slice_section(text, "【  갑", "【  을", 2500)
        for m in re.finditer(r"소유자\s+([가-힣]{2,10})", gabgu_scope):
            push_name(m.group(1))

    return ", ".join(names)


def parse_exclusive_area(text: str) -> str:
    # 우선순위 1: 표제부(전유부분의 건물의 표시) 구간 - 공백 제거 버전
    dense = compact_text(text)
    section_match = re.search(
        r"【표제부】\(전유부분의건물의표시\)(.*?)(?:\(대지권의표시\)|【갑구】|【을구】)",
        dense,
    )
    if section_match:
        area = extract_area_from_tokens(re.findall(r"(\d+\.\d+)㎡", section_match.group(1)))
        if area:
            return area

    # 우선순위 2: 표제부(전유부분의 건물의 표시) 구간 - 원문 버전
    section_match = re.search(
        r"전유부분의\s*건물의\s*표시(.{0,1400}?)(?:대지권의\s*표시|【\s*갑|【\s*을)",
        text,
        re.S,
    )
    if section_match:
        area = extract_area_from_tokens(re.findall(r"(\d+\.\d+)\s*[㎡m²]", section_match.group(1)))
        if area:
            return area

    # 우선순위 3: 전유부분 키워드 주변
    parts = dense.split("전유부분")
    if len(parts) > 1:
        area = extract_area_from_tokens(re.findall(r"(\d+\.\d+)㎡", parts[1]))
        if area:
            return area

    # 우선순위 4: 일반 패턴 fallback
    patterns = [
        r"면적[^\d]*(\d+\.\d+)[㎡m²]",
        r"(\d+\.\d+)[㎡m²]",
        r"면적[^\d]*(\d+\.\d+)",
    ]

    for pattern in patterns:
        matches = re.findall(pattern, text)
        area = extract_area_from_tokens(matches if isinstance(matches, list) else [matches])
        if area:
            return area

    return ""


def parse_gapgu_alert(text: str) -> bool:
    summary_idx = text.find("주요 등기사항 요약")
    if summary_idx == -1:
        return False

    start = text.find("2. 소유지분을 제외한 소유권에 관한 사항", summary_idx)
    if start == -1:
        return False

    end = text.find("3. (근)저당권", start)
    section = text[start:end] if end != -1 else text[start : start + 1200]
    compact = compact_text(section)
    return "기록사항없음" not in compact and "기록사항없음" not in compact.replace(" ", "")


def clean_holder(value: str) -> str:
    holder = normalize_space(value)
    holder = re.sub(r"\s*(금|보증금|임차보증금).*?$", "", holder)
    holder = re.sub(r"\s+\d[\d,]*.*?$", "", holder)
    holder = re.sub(r"\s*\([^)]*\)\s*$", "", holder)
    return holder.strip()


def infer_ratio_and_principal(kind: str, bond_won: int) -> tuple[int, int]:
    # 전세권/임차권은 항상 100%로 본다.
    if kind in ("전세권설정", "임차권설정"):
        return 100, bond_won

    # 후보 비율을 앞에서부터 적용해 원금이 정수로 떨어지는 첫 값을 사용한다.
    ratio_candidates = (120, 110, 125, 115, 130, 140, 150, 160)
    scaled = bond_won * 100
    for ratio in ratio_candidates:
        if scaled % ratio == 0:
            return ratio, scaled // ratio

    # 예외 케이스(오염된 금액값 등)에서는 기본 비율 120%로 내림 처리한다.
    return 120, scaled // 120


def default_holder_by_kind(kind: str) -> str:
    if kind == "임차권설정":
        return "임차권자"
    if kind == "전세권설정":
        return "[전세권자]"
    return "은행"


def parse_loans(text: str) -> List[Dict[str, Any]]:
    summary_idx = text.find("주요 등기사항 요약")
    scope = text[summary_idx:] if summary_idx != -1 else text
    scope = scope.replace("\n", " ")

    entry_pattern = re.compile(
        r"(\d+(?:-\d+)?)\s+"
        r"(근저당권설정|근저당권변경|근저당권이전|전세권설정|임차권설정)"
        r"(.*?)"
        r"(?=(?:\d+(?:-\d+)?\s+(?:근저당권설정|근저당권변경|근저당권이전|전세권설정|임차권설정))|$)"
    )

    by_rank: Dict[int, Dict[str, Any]] = {}

    for m in entry_pattern.finditer(scope):
        rank = int(m.group(1).split("-")[0])
        kind = m.group(2)
        chunk = m.group(3)

        amount_match = re.search(r"(?:임차보증금|보증금|금)\s*([0-9,]{3,})\s*원", chunk)
        if not amount_match:
            amount_match = re.search(r"금\s*([0-9,]{3,})\s*원", chunk)
        if not amount_match:
            continue

        bond_won = int(amount_match.group(1).replace(",", ""))
        ratio, principal_won = infer_ratio_and_principal(kind, bond_won)

        if kind == "임차권설정":
            hm = re.search(r"임차권자\s+([^\d\[\]\(\)]+)", chunk)
            holder = f"[임차권자] {clean_holder(hm.group(1))}" if hm else ""
        elif kind == "전세권설정":
            hm = re.search(r"전세권자\s+([^\d\[\]\(\)]+)", chunk)
            holder = f"[전세권자] {clean_holder(hm.group(1))}" if hm else ""
        else:
            hm = re.search(r"근저당권자\s+([^\d\[\]\(\)]+)", chunk)
            holder = clean_holder(hm.group(1)) if hm else ""

        previous = by_rank.get(rank)
        if holder:
            bank = holder
        elif previous and previous.get("bank"):
            # 같은 순위의 변경/이전 등기에서 기관명이 생략되면 기존 기관명을 유지한다.
            bank = str(previous.get("bank"))
        else:
            bank = default_holder_by_kind(kind)

        by_rank[rank] = {
            "rank": rank,
            "bank": bank,
            "bond_won": bond_won,
            "ratio_percent": ratio,
            "principal_won": principal_won,
        }

    rows = [by_rank[key] for key in sorted(by_rank.keys())]
    return rows[:5]


def main() -> None:
    raw = sys.stdin.read().strip()
    payload: Dict[str, Any] = json.loads(raw) if raw else {}
    text = payload.get("pdf_text") or payload.get("pdfText") or ""

    if not isinstance(text, str) or not text.strip():
        sys.stdout.write(json.dumps({"ok": False, "error": "pdf_text is empty"}, ensure_ascii=False))
        return

    parsed = {
        "ok": True,
        "owner_name": parse_owner_name(text),
        "address": parse_address(text),
        "exclusive_area": parse_exclusive_area(text),
        "gapgu_alert": parse_gapgu_alert(text),
        "loans": parse_loans(text),
    }
    sys.stdout.write(json.dumps(parsed, ensure_ascii=False))


if __name__ == "__main__":
    main()
