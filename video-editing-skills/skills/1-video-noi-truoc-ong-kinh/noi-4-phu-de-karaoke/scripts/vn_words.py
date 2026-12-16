"""Gom từ Whisper (mỗi âm tiết một "từ") thành cụm đọc được cho phụ đề tiếng Việt.

Whisper tách "rủi ro" thành hai từ; phụ đề ngắt giữa hai âm tiết đó trông sai. Hai cách:
- `chunks` trong file kế hoạch: danh sách cụm viết tay, ví dụ ["shadow booking", "và", "rủi ro"]. Ghép lần lượt
  với words, phải khớp đủ số âm tiết.
- Không có `chunks`: tự gom theo danh sách từ ghép hay gặp + dấu câu + khoảng nghỉ, tối đa `max_words` âm tiết.
"""
import re
import unicodedata

COMPOUNDS = set("""
rủi ro|nền tảng|biên giới|nếu như|phụ thuộc|hoàn toàn|giống như|người khác|khách hàng|thực sự|dòng tiền|dữ liệu|
kiểm soát|đánh mất|xây nhà|du lịch|khách sạn|chương trình|sự kiện|đặc biệt|ưu đãi|chất lượng|chi phí|dịch vụ|
trải nghiệm|hôm nay|ngày mai|tháng này|năm nay|mọi người|tất cả|chúng ta|chúng tôi|bởi vì|vì vậy|cho nên|tuy nhiên|
nhưng mà|thế nhưng|quan trọng|đầu tiên|thứ hai|thứ ba|cuối cùng|kinh doanh|doanh nghiệp|doanh thu|lợi nhuận|
quảng cáo|nội dung|khoá học|học viên|kết quả|hiệu quả|giải pháp|vấn đề|thị trường|sản phẩm|thương hiệu|
nghỉ dưỡng|bãi biển|hồ bơi|phòng ngủ|đặt phòng|đặt tour|lịch trình|việt nam|hà nội|sài gòn|đà nẵng|hạ long|
nước ngoài|quốc tế|trong nước|miễn phí|giá rẻ|tiết kiệm|an toàn|uy tín|chuyên nghiệp|hướng dẫn|tư vấn|liên hệ
""".replace("\n", "").split("|"))

norm = lambda s: re.sub(r"[^\w]", "", unicodedata.normalize("NFC", s).lower())


def from_chunks(words, chunks):
    out, i = [], 0
    for c in chunks:
        n = len(c.split())
        ws = words[i:i + n]
        if [norm(w["w"]) for w in ws] != [norm(x) for x in c.split()]:
            raise SystemExit(f"Cụm '{c}' không khớp lời tại từ {i}: {' '.join(w['w'] for w in ws)}")
        out.append({"text": c, "start": ws[0]["start"], "end": ws[-1]["end"], "words": ws})
        i += n
    if i != len(words):
        raise SystemExit(f"chunks mới phủ {i}/{len(words)} từ; còn: {' '.join(w['w'] for w in words[i:i + 8])}")
    return out


def units(words):
    """Gộp các cặp từ ghép thành một đơn vị (để đổi màu/nhấn cả cụm)."""
    out, i = [], 0
    while i < len(words):
        if i + 1 < len(words) and f"{norm(words[i]['w'])} {norm(words[i + 1]['w'])}" in COMPOUNDS:
            out.append({"w": f"{words[i]['w']} {words[i + 1]['w']}", "start": words[i]["start"], "end": words[i + 1]["end"]})
            i += 2
        else:
            out.append(dict(words[i]))
            i += 1
    return out


def auto(words, max_words=3, gap=0.35):
    us, out, cur = units(words), [], []
    for k, u in enumerate(us):
        n = sum(len(x["w"].split()) for x in cur) + len(u["w"].split())
        if cur and n > max_words:
            out.append(cur); cur = []
        cur.append(u)
        end = u["w"][-1:] in ".,?!:;"
        brk = k + 1 < len(us) and us[k + 1]["start"] - u["end"] > gap
        if end or brk:
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return [{"text": " ".join(x["w"] for x in g).strip(" ,."), "start": g[0]["start"], "end": g[-1]["end"],
             "words": g} for g in out]


def group(words, chunks=None, max_words=3):
    return from_chunks(words, chunks) if chunks else auto(words, max_words)
