"""Conservative checks for explicit mathematics. Identifiers and specifications can contain digits."""

import re
import unicodedata

RULE = """Use qualitative concepts only. In both languages omit formulas, equations, arithmetic,
worked calculations, numerical exercises, numerical problem solving and unit conversions.
Keep ordinary names, model numbers, labels and page citations. Use qualitative comparisons.
Never reproduce formulas from source text or figures."""

MATH = re.compile(
    r"[=≠≈≤≥∑∫√]|"
    r"\d\s*[+×÷*/−]\s*\d|\d\s*[xX]\s*\d|\d\s+-\s+\d|"
    r"\b(?:formula(?:s|e)?|equation(?:s)?|arithmetic|calculate|calculation(?:s)?|"
    r"compute|computations?|unit\s+conversion(?:s)?|work\s+out\s+the|"
    r"how\s+many\s+\w+\s+(?:are\s+in|equal)|"
    r"(?:add|subtract|multiply|divide|convert)\s+\d|solve\s+(?:for|the)|find\s+the\s+value)\b|"
    r"সূত্র|সমীকরণ|গাণিতিক|হিস[াে]ব\s*কর|গণনা\s*কর|"
    r"মান\s*নির্ণয়|একক\s*(?:পরিবর্তন|রূপান্তর)|সংখ্যা\s*গুণ",
    re.IGNORECASE,
)


def has_math(text):
    return bool(MATH.search(unicodedata.normalize("NFKC", text)))


def conceptual_text(text):
    # Keep sentences and table lines intact. An excluded calculation remains visible in source review.
    pieces = re.split(r"\n+|(?<=[।!?;])\s+|(?<=[a-zA-Z]\.)\s+(?=[A-Z\u0980-\u09ff])", text)
    return "\n".join(piece.strip() for piece in pieces if piece.strip() and not has_math(piece))


def verify_texts(values):
    if any(value and has_math(value) for value in values):
        raise ValueError("mathematical_content")
