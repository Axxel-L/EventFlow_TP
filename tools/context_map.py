#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

SKIP_DIRS = {
    ".git",
    ".context",
    ".idea",
    ".vscode",
    ".angular",
    ".cache",
    "node_modules",
    "vendor",
    "var",
    "dist",
    "build",
    "coverage",
    "bundles",
}
SKIP_FILES = {
    "api/config/reference.php",
    "api/composer.lock",
    "api/symfony.lock",
    "front/package-lock.json",
    "repomix-output.xml",
}
TEXT_SUFFIXES = {
    ".md",
    ".php",
    ".ts",
    ".js",
    ".mjs",
    ".cjs",
    ".html",
    ".css",
    ".yaml",
    ".yml",
    ".json",
    ".xml",
    ".twig",
    ".sh",
    ".ini",
    ".conf",
    ".txt",
}
NAMED_FILES = {
    "Makefile",
    "Dockerfile",
    ".gitignore",
    ".gitattributes",
    ".ignore",
}
SECRET_SUFFIXES = {".pem", ".key", ".p12", ".pfx"}

HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
SEPARATOR_RE = re.compile(r"^:?-{3,}:?$")


@dataclass(frozen=True)
class FileInfo:
    path: str
    size: int
    lines: int
    tokens: int
    sha256: str


def project_root() -> Path:
    return Path(__file__).resolve().parents[1]


def is_secret(path: Path) -> bool:
    name = path.name
    if name == ".env":
        return True
    if name.startswith(".env.") and name not in {".env.example", ".env.dev", ".env.test"}:
        return True
    return path.suffix.lower() in SECRET_SUFFIXES


def is_text(path: Path) -> bool:
    if path.name in NAMED_FILES:
        return True
    return path.suffix.lower() in TEXT_SUFFIXES


def token_count(text: str) -> int:
    return max(1, math.ceil(len(text) / 4))


def iter_files(root: Path, max_bytes: int):
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if rel.as_posix() in SKIP_FILES:
            continue
        if is_secret(path) or not is_text(path):
            continue
        try:
            size = path.stat().st_size
        except OSError:
            continue
        if size == 0 or size > max_bytes:
            continue
        yield rel, path, size


def scan(root: Path, max_bytes: int) -> list[FileInfo]:
    files: list[FileInfo] = []
    for rel, path, size in iter_files(root, max_bytes):
        data = path.read_bytes()
        text = data.decode("utf-8", errors="replace")
        lines = text.count("\n") + (0 if text.endswith("\n") else 1)
        files.append(
            FileInfo(
                path=rel.as_posix(),
                size=size,
                lines=lines,
                tokens=token_count(text),
                sha256=hashlib.sha256(data).hexdigest(),
            )
        )
    return files


def duplicate_groups(files: list[FileInfo]) -> dict[str, list[FileInfo]]:
    groups: dict[str, list[FileInfo]] = defaultdict(list)
    for item in files:
        groups[item.sha256].append(item)
    return {
        digest: sorted(items, key=lambda item: item.path)
        for digest, items in groups.items()
        if len(items) > 1
    }


def directory_summary(files: list[FileInfo]) -> list[tuple[str, int, int]]:
    groups: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for item in files:
        top = item.path.split("/", 1)[0] if "/" in item.path else "."
        groups[top][0] += 1
        groups[top][1] += item.tokens
    return [
        (name, count, tokens)
        for name, (count, tokens) in sorted(
            groups.items(), key=lambda pair: pair[1][1], reverse=True
        )
    ]


def render_markdown(root: Path, files: list[FileInfo], full: bool) -> str:
    duplicates = duplicate_groups(files)
    total_tokens = sum(item.tokens for item in files)
    largest = sorted(files, key=lambda item: item.tokens, reverse=True)[:15]
    lines = [
        "# Context map",
        "",
        f"Root: `{root}`",
        "",
        f"- Files: {len(files)}",
        f"- Estimated tokens: {total_tokens:,} (bytes/4 heuristic)",
        f"- Duplicate groups: {len(duplicates)}",
        "",
        "## Largest files",
        "",
        "| Path | Tokens~ | Lines | SHA-256 |",
        "| --- | ---: | ---: | --- |",
    ]
    for item in largest:
        lines.append(
            f"| `{item.path}` | {item.tokens:,} | {item.lines:,} | `{item.sha256[:12]}` |"
        )
    lines.extend(
        [
            "",
            "## By top-level directory",
            "",
            "| Directory | Files | Tokens~ |",
            "| --- | ---: | ---: |",
        ]
    )
    for name, count, tokens in directory_summary(files):
        lines.append(f"| `{name}` | {count:,} | {tokens:,} |")
    lines.extend(["", "## Duplicates (SHA-256)", ""])
    if duplicates:
        lines.extend(["| SHA-256 | Bytes | Paths |", "| --- | ---: | --- |"])
        for digest, items in duplicates.items():
            paths = "<br>".join(f"`{item.path}`" for item in items)
            lines.append(f"| `{digest[:12]}` | {items[0].size:,} | {paths} |")
    else:
        lines.append("No duplicate files.")
    if full:
        lines.extend(
            [
                "",
                "## All files",
                "",
                "| Path | Tokens~ | Lines | SHA-256 |",
                "| --- | ---: | ---: | --- |",
            ]
        )
        for item in sorted(files, key=lambda item: item.path):
            lines.append(
                f"| `{item.path}` | {item.tokens:,} | {item.lines:,} | `{item.sha256[:12]}` |"
            )
    lines.append("")
    return "\n".join(lines)


def render_json(root: Path, files: list[FileInfo]) -> str:
    duplicates = duplicate_groups(files)
    payload = {
        "root": str(root),
        "files": [item.__dict__ for item in files],
        "totalTokens": sum(item.tokens for item in files),
        "duplicates": {
            digest: [item.path for item in items]
            for digest, items in duplicates.items()
        },
        "directories": [
            {"name": name, "files": count, "tokens": tokens}
            for name, count, tokens in directory_summary(files)
        ],
    }
    return json.dumps(payload, indent=2, ensure_ascii=False)


def write_output(path: Path | None, text: str) -> None:
    if path is None or path == Path("-"):
        sys.stdout.write(text)
        if not text.endswith("\n"):
            sys.stdout.write("\n")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def map_command(args: argparse.Namespace) -> int:
    root = Path(args.root).resolve() if args.root else project_root()
    files = scan(root, args.max_file_bytes)
    text = render_json(root, files) if args.json else render_markdown(root, files, args.full)
    output = Path(args.output)
    if not output.is_absolute() and str(output) != "-":
        output = root / output
    write_output(output, text)
    return 0


def dupes_command(args: argparse.Namespace) -> int:
    root = Path(args.root).resolve() if args.root else project_root()
    files = scan(root, args.max_file_bytes)
    duplicates = duplicate_groups(files)
    if args.json:
        text = json.dumps(
            {digest: [item.path for item in items] for digest, items in duplicates.items()},
            indent=2,
            ensure_ascii=False,
        )
    elif duplicates:
        lines = [
            f"{digest[:12]}  {items[0].size:,} bytes",
            *[f"  {item.path}" for item in items],
            "",
        ]
        text = "\n".join(lines)
    else:
        text = "No duplicate files.\n"
    write_output(Path(args.output) if args.output else None, text)
    return 1 if args.fail_on_dupes and duplicates else 0


def split_sections(lines: list[str], level: int) -> list[tuple[str, list[str]]]:
    sections: list[tuple[str, list[str]]] = []
    title = "(préambule)"
    current: list[str] = []
    for line in lines:
        match = HEADING_RE.match(line)
        if match and len(match.group(1)) <= level:
            if current:
                sections.append((title, current))
            title = f"{match.group(1)} {match.group(2).strip()}"
            current = [line]
        else:
            current.append(line)
    if current:
        sections.append((title, current))
    return sections


def split_block(lines: list[str], max_tokens: int) -> list[list[str]]:
    chunks: list[list[str]] = []
    current: list[str] = []
    current_tokens = 0
    in_fence = False
    for line in lines:
        was_in_fence = in_fence
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
        can_split = not in_fence and not was_in_fence
        line_tokens = token_count(line)
        if current and can_split and current_tokens + line_tokens > max_tokens:
            chunks.append(current)
            current = []
            current_tokens = 0
        current.append(line)
        current_tokens += line_tokens
    if current:
        chunks.append(current)
    return chunks


def split_document(text: str, max_tokens: int, level: int) -> list[str]:
    sections = split_sections(text.splitlines(keepends=True), level)
    chunks: list[list[str]] = []
    current: list[str] = []
    current_tokens = 0
    for _, section in sections:
        section_tokens = sum(token_count(line) for line in section)
        if section_tokens > max_tokens:
            if current:
                chunks.append(current)
                current = []
                current_tokens = 0
            chunks.extend(split_block(section, max_tokens))
            continue
        if current and current_tokens + section_tokens > max_tokens:
            chunks.append(current)
            current = []
            current_tokens = 0
        current.extend(section)
        current_tokens += section_tokens
    if current:
        chunks.append(current)
    return ["".join(chunk) for chunk in chunks if "".join(chunk).strip()]


def split_command(args: argparse.Namespace) -> int:
    source = Path(args.input).resolve()
    files = sorted(source.rglob("*.md")) if source.is_dir() else [source]
    output_dir = Path(args.output)
    if not output_dir.is_absolute():
        output_dir = project_root() / output_dir
    total_chunks = 0
    for path in files:
        text = path.read_text(encoding="utf-8")
        chunks = split_document(text, args.max_tokens, args.level)
        total_chunks += len(chunks)
        sizes = [token_count(chunk) for chunk in chunks]
        print(f"{path.name}: {len(chunks)} chunk(s), tokens={sizes}")
        if args.dry_run:
            continue
        output_dir.mkdir(parents=True, exist_ok=True)
        for index, chunk in enumerate(chunks, start=1):
            target = output_dir / f"{path.stem}-{index:02d}.md"
            target.write_text(chunk, encoding="utf-8")
    if not args.dry_run:
        print(f"Written to {output_dir} ({total_chunks} chunk(s))")
    return 0


def split_cells(line: str) -> list[str]:
    value = line.strip()
    if value.startswith("|"):
        value = value[1:]
    if value.endswith("|"):
        value = value[:-1]
    return [cell.strip() for cell in value.split("|")]


def is_separator(line: str) -> bool:
    cells = split_cells(line)
    return bool(cells) and all(SEPARATOR_RE.match(cell.replace(" ", "")) for cell in cells)


def compact_table(block: list[str], max_cell: int) -> list[str]:
    rows = [split_cells(line) for line in block]
    if len(rows) < 2:
        return block
    rows = [rows[0], *rows[2:]]
    columns = max(len(row) for row in rows)
    normalized: list[list[str]] = []
    for row in rows:
        cells = row + [""] * (columns - len(row))
        output = []
        for cell in cells:
            value = " ".join(cell.split())
            if len(value) > max_cell:
                value = value[: max_cell - 1].rstrip() + "…"
            output.append(value)
        normalized.append(output)
    lines = []
    for index, row in enumerate(normalized):
        lines.append("|" + "|".join(row) + "|")
        if index == 0:
            lines.append("|" + "|".join(["---"] * columns) + "|")
    return lines


def compact_markdown(text: str, max_cell: int) -> tuple[str, int]:
    lines = text.splitlines()
    output: list[str] = []
    tables = 0
    index = 0
    while index < len(lines):
        if (
            "|" in lines[index]
            and index + 1 < len(lines)
            and is_separator(lines[index + 1])
        ):
            end = index
            block = []
            while end < len(lines) and lines[end].strip() and "|" in lines[end]:
                block.append(lines[end])
                end += 1
            output.extend(compact_table(block, max_cell))
            tables += 1
            index = end
        else:
            output.append(lines[index])
            index += 1
    suffix = "\n" if text.endswith("\n") else ""
    return "\n".join(output) + suffix, tables


def compact_tables_command(args: argparse.Namespace) -> int:
    source = Path(args.input).resolve()
    files = sorted(source.rglob("*.md")) if source.is_dir() else [source]
    output_dir = Path(args.output)
    if not output_dir.is_absolute():
        output_dir = project_root() / output_dir
    total_before = 0
    total_after = 0
    total_tables = 0
    for path in files:
        text = path.read_text(encoding="utf-8")
        compacted, tables = compact_markdown(text, args.max_cell)
        total_before += len(text.encode("utf-8"))
        total_after += len(compacted.encode("utf-8"))
        total_tables += tables
        if args.in_place:
            path.write_text(compacted, encoding="utf-8")
        else:
            output_dir.mkdir(parents=True, exist_ok=True)
            (output_dir / path.name).write_text(compacted, encoding="utf-8")
    saved = total_before - total_after
    print(
        f"{len(files)} file(s), {total_tables} table(s), "
        f"{total_before:,} -> {total_after:,} bytes ({saved:+,})"
    )
    if not args.in_place:
        print(f"Written to {output_dir}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Token-budget helpers: inventory, duplicates, markdown split, table compaction."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    map_parser = subparsers.add_parser("map", help="Write a compact repository context map.")
    map_parser.add_argument("--root", help="Repository root (default: project root).")
    map_parser.add_argument(
        "--output", default=".context/context-map.md", help="Output path or '-' for stdout."
    )
    map_parser.add_argument("--full", action="store_true", help="Include the full file list.")
    map_parser.add_argument("--json", action="store_true", help="Emit JSON instead of Markdown.")
    map_parser.add_argument(
        "--max-file-bytes", type=int, default=1_000_000, help="Skip files larger than this."
    )
    map_parser.set_defaults(func=map_command)

    dupes_parser = subparsers.add_parser("dupes", help="Report SHA-256 duplicate files.")
    dupes_parser.add_argument("--root", help="Repository root (default: project root).")
    dupes_parser.add_argument("--output", help="Output path (default: stdout).")
    dupes_parser.add_argument("--json", action="store_true", help="Emit JSON.")
    dupes_parser.add_argument("--fail-on-dupes", action="store_true", help="Exit 1 on duplicates.")
    dupes_parser.add_argument("--max-file-bytes", type=int, default=1_000_000)
    dupes_parser.set_defaults(func=dupes_command)

    split_parser = subparsers.add_parser(
        "split", help="Split Markdown by headings under a token budget."
    )
    split_parser.add_argument("--input", required=True, help="Markdown file or directory.")
    split_parser.add_argument("--max-tokens", type=int, default=800)
    split_parser.add_argument("--level", type=int, default=3, help="Heading level used to cut.")
    split_parser.add_argument("--output", default=".context/split")
    split_parser.add_argument("--dry-run", action="store_true")
    split_parser.set_defaults(func=split_command)

    table_parser = subparsers.add_parser(
        "compact-tables", help="Trim Markdown table padding and long cells."
    )
    table_parser.add_argument("--input", required=True, help="Markdown file or directory.")
    table_parser.add_argument("--max-cell", type=int, default=80)
    table_parser.add_argument("--output", default=".context/compacted")
    table_parser.add_argument("--in-place", action="store_true")
    table_parser.set_defaults(func=compact_tables_command)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
