"""Guard: secrets, agent tooling and uploaded photos stay out of the public repo.

AGENTS.md forbids committing `.agents/`, `skills-lock.json` and `.env*`
(except `.env.example`); `uploads/` holds licence/bill photo uploads.
The root .gitignore must enforce that, not agent memory (issue #130).
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

REQUIRED_PATTERNS = [".env", ".env.*", "!.env.example", ".agents/", "skills-lock.json", "uploads/"]
MUST_BE_IGNORED = [
    ".env",
    ".env.production",
    "apps/farmer/.env.local",
    ".agents/probe.txt",
    "skills-lock.json",
    "uploads/probe-licence.jpg",
]
MUST_NOT_BE_IGNORED = [".env.example", "apps/admin/.env.example"]


def _patterns() -> list[str]:
    lines = (ROOT / ".gitignore").read_text().splitlines()
    return [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]


def test_gitignore_has_required_patterns_in_order():
    patterns = _patterns()
    for required in REQUIRED_PATTERNS:
        assert required in patterns, f".gitignore is missing {required!r}"
    # The example negation only works if it comes after the .env.* glob.
    assert patterns.index("!.env.example") > patterns.index(".env.*")


def test_git_actually_ignores_sensitive_paths():
    if not (ROOT / ".git").exists():
        return  # pattern test above still guards; no git metadata to probe
    for path in MUST_BE_IGNORED:
        result = subprocess.run(
            ["git", "check-ignore", "-q", path], cwd=ROOT, capture_output=True
        )
        assert result.returncode == 0, f"{path} should be git-ignored but is not"
    for path in MUST_NOT_BE_IGNORED:
        result = subprocess.run(
            ["git", "check-ignore", "-q", path], cwd=ROOT, capture_output=True
        )
        assert result.returncode == 1, f"{path} must stay trackable but is git-ignored"
