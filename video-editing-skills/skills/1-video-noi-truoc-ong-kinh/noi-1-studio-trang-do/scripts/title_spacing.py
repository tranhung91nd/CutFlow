"""Position Vietnamese display type by its visible ink, including stacked marks."""
from functools import lru_cache
from math import floor
import unicodedata

from PIL import ImageFont

LEAD_SIZE = 60
BASELINE = 0.835
LEAD_GAP = 38
LINE_GAP = 25


@lru_cache(maxsize=96)
def _font(path, size, weight):
    font = ImageFont.truetype(str(path), size)
    font.set_variation_by_axes([weight])
    return font


def _ink(font, text):
    return font.getbbox(unicodedata.normalize("NFC", text), anchor="ls")


def title_positions(path, lead, lines, size, lead_top=232, title_top=302):
    """Return CSS lead top and SVG line tops, keeping the existing last-row anchor.

    Lead CSS uses line-height:1. The SVG text baseline is BASELINE*size. Extra
    room between headline rows is taken from the top to protect the cards below.
    """
    if not lines:
        return lead_top, []
    bold = _font(path, size, 900)
    baseline = size * BASELINE
    ink = [_ink(bold, line) for line in lines]
    tops = [round(title_top + i * size * .96) for i in range(len(lines))]
    for i in range(len(lines) - 2, -1, -1):
        tops[i] = min(tops[i], floor(tops[i + 1] + ink[i + 1][1] - ink[i][3] - LINE_GAP))
    if lead:
        thin = _font(path, LEAD_SIZE, 300)
        asc, desc = thin.getmetrics()
        lead_baseline = (LEAD_SIZE + asc - desc) / 2
        lead_bottom = lead_baseline + _ink(thin, lead)[3]
        lead_top = min(lead_top, floor(tops[0] + baseline + ink[0][1] - LEAD_GAP - lead_bottom))
    return lead_top, tops
