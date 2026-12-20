"""Guard: every env var the backend reads must reach the container.

Production runs behind the Cloudflare Worker, which forwards only the
names in FORWARDED_ENV (cloudflare/src/index.ts). A backend env var that
is not forwarded can be set in the dashboard forever with no effect —
this already happened with the driver-trip vars (PR #34) and with
APP_MIN_VERSION/JWT_EXPIRE_DAYS/etc. (#126). This test fails when a new
os.getenv appears in backend/app without either forwarding it or adding
it to the allowlist below with a reason.
"""
import ast
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BACKEND_APP = REPO / "backend" / "app"
WORKER = REPO / "cloudflare" / "src" / "index.ts"

# Env vars the backend reads that deliberately do NOT come from the
# Cloudflare dashboard. Each needs a reason.
NOT_FORWARDED = {
    # Set by the Render platform itself on the fallback deploy; never a
    # dashboard value on Cloudflare.
    "RENDER": "platform-set on Render fallback",
    # Declared in Settings but nothing connects to Redis yet; forwarding
    # it would imply it works. Forward when a consumer lands.
    "REDIS_URL": "no Redis consumer yet",
    # Container-local filesystem paths; the image layout decides these,
    # not the dashboard.
    "UPLOAD_DIR": "container-local path",
    "SEED_DATA_DIR": "container-local path",
    # Payment adapter stays off (platform never holds money; enabling a
    # provider is Sathish's money decision). Only presence flags are read.
    "RAZORPAY_KEY_ID": "payment adapter off pending Sathish",
    "CASHFREE_APP_ID": "payment adapter off pending Sathish",
}


def backend_env_vars(root: Path = BACKEND_APP) -> set[str]:
    names: set[str] = set()
    # Recursive: a subpackage module must not escape the guard (#148).
    for path in root.rglob("*.py"):
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            if not isinstance(node, ast.Call) or not node.args:
                continue
            func = node.func
            is_getenv = (
                isinstance(func, ast.Attribute)
                and func.attr in ("getenv", "get")
                and isinstance(func.value, ast.Name)
                and func.value.id == "os"
            ) or (
                isinstance(func, ast.Attribute)
                and func.attr == "get"
                and isinstance(func.value, ast.Attribute)
                and func.value.attr == "environ"
            )
            if is_getenv and isinstance(node.args[0], ast.Constant):
                if isinstance(node.args[0].value, str):
                    names.add(node.args[0].value)
    return names


def forwarded_env_vars() -> set[str]:
    text = WORKER.read_text()
    match = re.search(r"FORWARDED_ENV = \[(.*?)\] as const", text, re.S)
    assert match, "FORWARDED_ENV list not found in cloudflare/src/index.ts"
    return set(re.findall(r'"([A-Z][A-Z0-9_]*)"', match.group(1)))


def test_every_backend_env_var_is_forwarded_or_allowlisted():
    missing = backend_env_vars() - forwarded_env_vars() - set(NOT_FORWARDED)
    assert not missing, (
        f"backend env vars not forwarded by the Cloudflare Worker: "
        f"{sorted(missing)} — add them to FORWARDED_ENV + Env in "
        f"cloudflare/src/index.ts, or allowlist with a reason in this test"
    )


def test_allowlist_has_no_stale_entries():
    stale = set(NOT_FORWARDED) - backend_env_vars()
    assert not stale, f"allowlisted vars no longer read by backend: {sorted(stale)}"
    forwarded = set(NOT_FORWARDED) & forwarded_env_vars()
    assert not forwarded, f"allowlisted vars are now forwarded, remove: {sorted(forwarded)}"


def test_scan_is_recursive(tmp_path):
    """A getenv in a subpackage must be found (old glob missed it)."""
    pkg = tmp_path / "subpkg"
    pkg.mkdir()
    (pkg / "nested.py").write_text(
        'import os\nVALUE = os.getenv("NESTED_ONLY_VAR", "")\n'
    )
    (tmp_path / "top.py").write_text(
        'import os\nVALUE = os.environ.get("TOP_LEVEL_VAR", "")\n'
    )
    assert backend_env_vars(tmp_path) == {"NESTED_ONLY_VAR", "TOP_LEVEL_VAR"}
