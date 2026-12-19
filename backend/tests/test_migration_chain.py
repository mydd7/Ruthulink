"""Guard the Alembic migration chain.

Two PRs developed in parallel can both claim the next revision id (this
happened with 0016 in PRs #117 and #120). A duplicate id or a branched
chain would otherwise only fail at container start, after merge. These
tests parse the version files with ``ast`` (never importing them, so no
app/env side effects) and fail in pytest/CI instead, naming the files.
"""

import ast
import pathlib

VERSIONS_DIR = pathlib.Path(__file__).parents[1] / "alembic" / "versions"


def _literal_assignments(path: pathlib.Path) -> dict:
    tree = ast.parse(path.read_text(), filename=str(path))
    values = {}
    for node in tree.body:
        if not isinstance(node, ast.Assign) or len(node.targets) != 1:
            continue
        target = node.targets[0]
        if isinstance(target, ast.Name) and target.id in ("revision", "down_revision"):
            values[target.id] = ast.literal_eval(node.value)
    return values


def _migrations() -> list[dict]:
    migrations = []
    for path in sorted(VERSIONS_DIR.glob("*.py")):
        values = _literal_assignments(path)
        assert "revision" in values, f"{path.name}: no literal `revision = ...` found"
        assert "down_revision" in values, f"{path.name}: no literal `down_revision = ...` found"
        migrations.append(
            {
                "file": path.name,
                "revision": values["revision"],
                "down_revision": values["down_revision"],
            }
        )
    assert migrations, f"no migration files found in {VERSIONS_DIR}"
    return migrations


def test_revision_ids_are_unique_and_match_filenames():
    seen: dict[str, str] = {}
    for migration in _migrations():
        revision = migration["revision"]
        assert isinstance(revision, str) and revision, (
            f"{migration['file']}: revision must be a non-empty string, got {revision!r}"
        )
        assert revision not in seen, (
            f"duplicate revision id {revision!r} in {seen[revision]} and "
            f"{migration['file']} — renumber one of them (and its down_revision chain)"
        )
        seen[revision] = migration["file"]
        assert migration["file"].startswith(f"{revision}_"), (
            f"{migration['file']}: filename must start with its revision id {revision!r}"
        )


def test_chain_is_linear_with_one_root_and_one_head():
    migrations = _migrations()
    by_revision = {m["revision"]: m for m in migrations}

    roots = [m for m in migrations if m["down_revision"] is None]
    assert len(roots) == 1, (
        "expected exactly one root migration (down_revision = None), found "
        + ", ".join(m["file"] for m in roots)
    )

    children: dict[str, list[dict]] = {}
    for migration in migrations:
        down = migration["down_revision"]
        if down is None:
            continue
        assert down in by_revision, (
            f"{migration['file']}: down_revision {down!r} does not match any migration"
        )
        children.setdefault(down, []).append(migration)

    branched = {rev: kids for rev, kids in children.items() if len(kids) > 1}
    assert not branched, "branched migration chain: " + "; ".join(
        f"{rev} is followed by " + ", ".join(k["file"] for k in kids)
        for rev, kids in sorted(branched.items())
    )

    heads = [m for m in migrations if m["revision"] not in children]
    assert len(heads) == 1, (
        "expected exactly one head migration, found "
        + ", ".join(m["file"] for m in heads)
    )

    # Walking from the root must visit every migration exactly once.
    visited = []
    current = roots[0]
    while current is not None:
        visited.append(current["revision"])
        kids = children.get(current["revision"], [])
        current = kids[0] if kids else None
    assert len(visited) == len(migrations), (
        f"chain from root visits {len(visited)} of {len(migrations)} migrations; "
        f"unreachable: {sorted(set(by_revision) - set(visited))}"
    )
