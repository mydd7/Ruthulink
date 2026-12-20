"""Guard: GitHub Actions are pinned to commit SHAs, not mutable tags.

A retagged or compromised action would run with the workflow's token
(docker-image.yml holds packages:write and a registry login). Every
external ``uses:`` in .github/workflows must reference a full 40-char
commit SHA with a trailing ``# vX`` comment naming the tag it came
from (issue #167, split from #148). Local ``./`` actions are exempt:
they are this repo's own code, already pinned by the checkout.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"

USES_RE = re.compile(r"^\s*-?\s*uses:\s*(\S+)(?:\s+#\s*(v\S+))?\s*$")
SHA_RE = re.compile(r"^[\w.-]+/[\w./-]+@[0-9a-f]{40}$")


def _uses_lines() -> list[tuple[str, int, str, str | None]]:
    found = []
    for path in sorted(WORKFLOWS.glob("*.y*ml")):
        for lineno, line in enumerate(path.read_text().splitlines(), 1):
            match = USES_RE.match(line)
            if match:
                found.append((path.name, lineno, match.group(1), match.group(2)))
    return found


def test_workflows_exist_and_use_actions():
    # Guards against the scan silently matching nothing (renamed dir,
    # changed syntax) and the pinning check passing vacuously.
    assert _uses_lines(), "no uses: lines found under .github/workflows"


def test_every_external_action_is_sha_pinned_with_version_comment():
    offenders = [
        f"{name}:{lineno} {ref}"
        for name, lineno, ref, version in _uses_lines()
        if not ref.startswith("./") and not (SHA_RE.match(ref) and version)
    ]
    assert not offenders, (
        "pin these to a full commit SHA with a '# vX' comment: "
        + ", ".join(offenders)
    )
