"""Guard the Alembic migration chain.

Two PRs developed in parallel can both claim the next revision id (this
happened with 0016 in PRs #117 and #120). A duplicate id or a branched
chain would otherwise only fail at container start, after merge. These
tests parse the version files with ``ast`` (never importing them, so no
app/env side effects) and fail in pytest/CI instead, naming the files.

A merge revision (``down_revision = ("0018", "0019")``) is the Alembic
way to join two branches back into one head, so the guard accepts a
tuple/list ``down_revision`` when the branches reconverge. Unmerged
branches (two heads), missing parents, cycles and unreachable
migrations still fail.
"""

import ast
import pathlib

import pytest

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


def _parents(migration: dict) -> list[str]:
    """Normalise ``down_revision`` to a list of parent revision ids."""
    down = migration["down_revision"]
    if down is None:
        return []
    if isinstance(down, str):
        parents = [down]
    elif isinstance(down, (tuple, list)):
        parents = list(down)
        assert len(parents) >= 2, (
            f"{migration['file']}: merge revision down_revision must name at "
            f"least two parents, got {down!r}"
        )
        assert len(set(parents)) == len(parents), (
            f"{migration['file']}: down_revision lists a parent twice: {down!r}"
        )
    else:
        raise AssertionError(
            f"{migration['file']}: down_revision must be None, a revision id, "
            f"or a tuple of ids for a merge revision, got {down!r}"
        )
    for parent in parents:
        assert isinstance(parent, str) and parent, (
            f"{migration['file']}: down_revision entries must be non-empty "
            f"strings, got {parent!r}"
        )
    return parents


def _validate_chain(migrations: list[dict]) -> None:
    """One root, one head, parents exist, acyclic, all reachable.

    A branch point is allowed only when the branches reconverge at a
    merge revision; otherwise there would be two heads and the head
    check fails, naming them.
    """
    by_revision = {m["revision"]: m for m in migrations}

    roots = [m for m in migrations if not _parents(m)]
    assert len(roots) == 1, (
        "expected exactly one root migration (down_revision = None), found "
        + (", ".join(m["file"] for m in roots) or "none")
    )

    children: dict[str, list[dict]] = {}
    for migration in migrations:
        for parent in _parents(migration):
            assert parent in by_revision, (
                f"{migration['file']}: down_revision {parent!r} does not match "
                "any migration"
            )
            children.setdefault(parent, []).append(migration)

    heads = [m for m in migrations if m["revision"] not in children]
    assert len(heads) == 1, (
        "expected exactly one head migration, found "
        + ", ".join(m["file"] for m in heads)
        + " — join branches with a merge revision "
        "(down_revision = ('<a>', '<b>')) or renumber"
    )

    # Walking from the root must reach every migration, without cycles.
    visited: set[str] = set()
    stack = [roots[0]]
    while stack:
        current = stack.pop()
        if current["revision"] in visited:
            continue
        visited.add(current["revision"])
        stack.extend(children.get(current["revision"], []))
    assert len(visited) == len(migrations), (
        f"chain from root reaches {len(visited)} of {len(migrations)} "
        f"migrations; unreachable: {sorted(set(by_revision) - visited)}"
    )

    # Reachability alone misses a cycle reachable from the root (a merge
    # revision naming its own descendant); a topological pass catches it.
    pending = {m["revision"]: set(_parents(m)) for m in migrations}
    ordered: set[str] = set()
    while pending:
        ready = [rev for rev, parents in pending.items() if parents <= ordered]
        assert ready, (
            "migration chain has a cycle involving "
            + ", ".join(by_revision[rev]["file"] for rev in sorted(pending))
        )
        for revision in ready:
            ordered.add(revision)
            del pending[revision]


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


def test_chain_has_one_root_one_head_and_reaches_every_migration():
    _validate_chain(_migrations())


def _synthetic(*specs: tuple[str, object]) -> list[dict]:
    return [
        {"file": f"{revision}_synthetic.py", "revision": revision, "down_revision": down}
        for revision, down in specs
    ]


def test_merge_revision_joining_two_branches_is_accepted():
    _validate_chain(
        _synthetic(
            ("0001", None),
            ("0002", "0001"),
            ("0003", "0001"),
            ("0004", ("0002", "0003")),
            ("0005", "0004"),
        )
    )


def test_unmerged_branch_fails_naming_both_heads():
    with pytest.raises(AssertionError, match="exactly one head"):
        _validate_chain(
            _synthetic(("0001", None), ("0002", "0001"), ("0003", "0001"))
        )


def test_merge_revision_with_missing_parent_fails():
    with pytest.raises(AssertionError, match="does not match any migration"):
        _validate_chain(
            _synthetic(
                ("0001", None),
                ("0002", "0001"),
                ("0003", ("0002", "9999")),
            )
        )


def test_cycle_reachable_from_root_fails():
    with pytest.raises(AssertionError, match="cycle"):
        _validate_chain(
            _synthetic(
                ("0001", None),
                ("0002", "0001"),
                ("0003", "0004"),
                ("0004", ("0002", "0003")),
                ("0005", "0002"),
            )
        )


def test_single_parent_tuple_and_duplicate_parents_fail():
    with pytest.raises(AssertionError, match="at least two parents"):
        _validate_chain(_synthetic(("0001", None), ("0002", ("0001",))))
    with pytest.raises(AssertionError, match="parent twice"):
        _validate_chain(
            _synthetic(("0001", None), ("0002", "0001"), ("0003", ("0002", "0002")))
        )
