"""Check the Play submission pack stays internally consistent.

Verifies, from the repo root:
- listing character counts in docs/play-store/listings.md are within Play
  limits (title <=30, short <=80, full <=4000) and stated counts are true;
- store graphics exist at exact Play dimensions (512x512, 1024x500);
- privacy/deletion page source exists in apps/admin/public/, cross-links,
  and still carries the TODO-SUPPORT-CONTACT placeholder + draft banner
  (so it cannot be mistaken for publishable before issues #4/#5);
- no demo/example support contact or credential placeholder leaks into the
  declarations pack as if real;
- every docs/play-store/*.md file referenced from README.md exists.

Run: python3 scripts/check-play-pack.py   (exit 1 on any failure)
"""
import os
import re
import struct
import sys

FAIL = []


def check(ok, label):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok:
        FAIL.append(label)


def png_size(path):
    with open(path, "rb") as fh:
        head = fh.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


# --- listing counts -------------------------------------------------------
listings = open("docs/play-store/listings.md", encoding="utf-8").read()
for m in re.finditer(r"^- (Title|Short EN|Short TE draft) (?:\((\d+)\): )?`([^`]+)`",
                     listings, re.M):
    kind, stated, text = m.groups()
    limit = 30 if kind == "Title" else 80
    check(len(text) <= limit, f"{kind} {text[:28]!r} {len(text)}/{limit}")
    if stated:
        check(int(stated) == len(text), f"{kind} stated count {stated} == actual {len(text)}")

for section in re.split(r"^## ", listings, flags=re.M)[1:]:
    name = section.split("\n")[0]
    for label in ("Full EN:", "Full TE draft (review required):"):
        if label not in section:
            continue
        lines = []
        for line in section.split(label)[1].splitlines()[1:]:
            if line.startswith(">"):
                lines.append(line[2:] if line.startswith("> ") else "")
            elif lines:
                break
        text = "\n".join(lines).strip()
        check(0 < len(text) <= 4000, f"{name} {label} {len(text)}/4000")

# --- graphics -------------------------------------------------------------
for app in ("farmer", "shop"):
    icon = f"docs/play-store/assets/{app}-icon-512.png"
    feat = f"docs/play-store/assets/{app}-feature-graphic-1024x500.png"
    check(os.path.exists(icon) and png_size(icon) == (512, 512),
          f"{icon} is 512x512 ({os.path.getsize(icon) if os.path.exists(icon) else 'missing'} bytes)")
    check(os.path.exists(feat) and png_size(feat) == (1024, 500),
          f"{feat} is 1024x500 ({os.path.getsize(feat) if os.path.exists(feat) else 'missing'} bytes)")

# --- privacy / deletion source -------------------------------------------
for page, other in (("privacy.html", "delete-account.html"),
                    ("delete-account.html", "privacy.html")):
    path = f"apps/admin/public/{page}"
    html = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
    check(bool(html), f"{path} exists")
    check("TODO-SUPPORT-CONTACT" in html, f"{page} support placeholder present (not publishable)")
    check("DRAFT" in html and "NOT YET PUBLISHED" in html, f"{page} draft banner present")
    check(f'href="./{other}"' in html, f"{page} links to {other}")
    check("9000000099" not in html and ".example" not in html,
          f"{page} has no demo/example contact")

privacy = open("apps/admin/public/privacy.html", encoding="utf-8").read()
for phrase in ("never holds your money", "Aadhaar", "Cloudflare", "Neon",
               "Delete account", "18+"):
    check(phrase in privacy, f"privacy.html mentions {phrase!r}")

# Account deletion clears login identity but does not anonymise past orders:
# DELETE /me leaves order address/drop pin/photos/dispute records linked to
# the internal account ID. Guard the pages against overclaiming otherwise.
for page in ("privacy.html", "delete-account.html"):
    html = open(f"apps/admin/public/{page}", encoding="utf-8").read()
    flat = " ".join(html.split())
    check("anonymised form" not in flat
          and "without your name or contact" not in flat,
          f"{page} does not claim past orders are anonymised")
    for phrase in ("not anonymised", "internal account ID",
                   "delivery address and landmark", "drop pin", "handover",
                   "bill photo", "dispute"):
        check(phrase in flat, f"{page} deletion wording mentions {phrase!r}")

# --- declarations pack hygiene -------------------------------------------
for doc in ("console-declarations.md", "app-access-template.md",
            "closed-test-log-template.md",
            "production-access-evidence-template.md", "release-runbook.md",
            "release-audit-2026-12-23.md"):
    path = f"docs/play-store/{doc}"
    text = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
    check(bool(text), f"{path} exists")
    check("9000000099" not in text and "support@rythulink.example" not in text,
          f"{doc} contains no demo support contact")

# --- README links ----------------------------------------------------------
readme = open("docs/play-store/README.md", encoding="utf-8").read()
for ref in sorted(set(re.findall(r"`([\w./-]+\.(?:md|png|html|py))`", readme))):
    candidates = [ref, os.path.join("docs/play-store", ref)]
    check(any(os.path.exists(c) for c in candidates), f"README reference {ref} exists")

print(f"\n{len(FAIL)} failure(s)")
sys.exit(1 if FAIL else 0)
