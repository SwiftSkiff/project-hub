#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_index.py — 扫描 projects/*/README.md，生成：
  1. projects.json            给机器 / AI / 外部工具读取的完整索引（含正文）
  2. assets/projects-data.js  给静态页面直接 <script> 加载（支持 file:// 预览）

用法：
  python tools/build_index.py
  python tools/build_index.py --owner SwiftSkiff --repo project-hub

约定：
  - 每个项目一个目录 projects/<slug>/README.md
  - 以下划线开头的目录（如 _template）会被跳过
  - 文件开头用 --- 包围的 YAML 风格 front-matter 描述结构化字段
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = ROOT / "projects"
OUT_JSON = ROOT / "projects.json"
OUT_JS = ROOT / "assets" / "projects-data.js"

DEFAULT_OWNER = "SwiftSkiff"
DEFAULT_REPO = "project-hub"

# 粗略的敏感信息启发式检查：命中只在终端提示，不阻塞构建
SECRET_PATTERNS = [
    (re.compile(r"(?i)\b(password|passwd|pwd|secret|token|api[_-]?key)\b\s*[:=]\s*\S+"), "疑似口令/密钥赋值"),
    (re.compile(r"\b(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b"), "疑似密钥字符串"),
]


# ---------------------------------------------------------------- front-matter

def strip_quotes(v: str) -> str:
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in ("'", '"'):
        return v[1:-1]
    return v


def coerce(v: str):
    v = strip_quotes(v)
    low = v.lower()
    if low in ("true", "yes"):
        return True
    if low in ("false", "no"):
        return False
    if low in ("null", "~", ""):
        return None
    if re.fullmatch(r"-?\d+", v):
        return int(v)
    return v


def split_inline_list(v: str):
    inner = v.strip()[1:-1]
    if not inner.strip():
        return []
    return [strip_quotes(x) for x in inner.split(",") if x.strip()]


def parse_front_matter(text: str):
    """返回 (meta: dict, body: str)。仅实现本仓库用到的 YAML 子集。"""
    if not text.startswith("---"):
        return {}, text
    lines = text.replace("\r\n", "\n").split("\n")
    end = None
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            end = i
            break
    if end is None:
        return {}, text

    fm_lines = lines[1:end]
    body = "\n".join(lines[end + 1:]).strip("\n") + "\n"

    meta: dict = {}
    i = 0
    while i < len(fm_lines):
        raw = fm_lines[i]
        if not raw.strip() or raw.lstrip().startswith("#"):
            i += 1
            continue
        if raw.startswith((" ", "\t")):
            # 不属于任何已知块的缩进行，跳过
            i += 1
            continue
        m = re.match(r"^([A-Za-z0-9_-]+)\s*:\s*(.*)$", raw)
        if not m:
            i += 1
            continue
        key, val = m.group(1), m.group(2).strip()
        if val == "":
            # 可能是块列表：收集后续以 "- " 开头的行
            items = []
            j = i + 1
            while j < len(fm_lines):
                line = fm_lines[j]
                if not line.strip():
                    j += 1
                    continue
                if not line.startswith((" ", "\t")):
                    break
                stripped = line.strip()
                if stripped.startswith("- "):
                    content = stripped[2:].strip()
                    pair = re.match(r"^([A-Za-z0-9_-]+)\s*:\s*(.*)$", content)
                    if pair and not content.startswith(("http://", "https://")):
                        item = {pair.group(1): coerce(pair.group(2))}
                        j += 1
                        # 继续收集同一项的其余键（缩进更深）
                        while j < len(fm_lines):
                            nxt = fm_lines[j]
                            if not nxt.strip():
                                j += 1
                                continue
                            if nxt.strip().startswith("- ") or not nxt.startswith(" "):
                                break
                            sub = re.match(r"^\s+([A-Za-z0-9_-]+)\s*:\s*(.*)$", nxt)
                            if sub:
                                item[sub.group(1)] = coerce(sub.group(2))
                            j += 1
                        items.append(item)
                    else:
                        items.append(coerce(content))
                        j += 1
                else:
                    # 非列表的续行，忽略
                    j += 1
            meta[key] = items if items else None
            i = j
            continue

        if val.startswith("[") and val.endswith("]"):
            meta[key] = split_inline_list(val)
        else:
            # 去掉行尾注释（值里不含 https:// 时）
            if " #" in val and "http" not in val:
                val = val.split(" #")[0].strip()
            meta[key] = coerce(val)
        i += 1
    return meta, body


# ---------------------------------------------------------------- 构建

def load_project(path: Path, rel_root: Path):
    text = path.read_text(encoding="utf-8")
    fm, body = parse_front_matter(text)
    # 正文开头的一级标题与 title 字段重复，页面会单独渲染标题，这里去掉
    body = re.sub(r"\A#\s+[^\n]*\n+", "", body)
    folder = path.parent.name

    raw_meta = fm.get("raw")
    raw_path = str(raw_meta).lstrip("/") if raw_meta else None

    proj = {
        "slug": str(fm.get("slug") or folder),
        "title": str(fm.get("title") or folder),
        "subtitle": str(fm.get("subtitle") or ""),
        "status": str(fm.get("status") or "迭代中"),
        "year": str(fm.get("year") or ""),
        "period": str(fm.get("period") or ""),
        "role": str(fm.get("role") or ""),
        "featured": bool(fm.get("featured") or False),
        "order": int(fm.get("order") or 999),
        "tags": list(fm.get("tags") or []),
        "stack": list(fm.get("stack") or []),
        "summary": str(fm.get("summary") or ""),
        "updated": str(fm.get("updated") or ""),
        "links": [l for l in (fm.get("links") or []) if isinstance(l, dict)],
        "raw": raw_path or (rel_root / "README.md").as_posix(),
        "body": body,
    }
    return proj


def warn_secrets(rel: Path, text: str):
    hits = []
    for pat, label in SECRET_PATTERNS:
        if pat.search(text):
            hits.append(label)
    if hits:
        print(f"  [提示] {rel.as_posix()} 命中 {', '.join(hits)}，请确认其中没有真实口令/密钥")


def build(owner: str, repo: str, pages_url: str):
    if not PROJECTS_DIR.exists():
        print("找不到 projects/ 目录", file=sys.stderr)
        return 1

    projects = []
    warnings = 0
    for folder in sorted(PROJECTS_DIR.iterdir()):
        if not folder.is_dir() or folder.name.startswith("_"):
            continue
        readme = folder / "README.md"
        if not readme.exists():
            print(f"  [跳过] projects/{folder.name}/ 下没有 README.md")
            continue
        proj = load_project(readme, Path("projects") / folder.name)
        if proj["slug"] != folder.name:
            print(f"  [提示] {folder.name}/README.md 的 slug={proj['slug']} 与目录名不一致，已按 slug 输出")
        warn_secrets(readme, readme.read_text(encoding="utf-8"))
        projects.append(proj)

    projects.sort(key=lambda p: (p["order"], p["slug"]))

    now = dt.date.today().isoformat()
    payload = {
        "meta": {
            "owner": owner,
            "name": "Project Hub",
            "repo": f"https://github.com/{owner}/{repo}",
            "rawBase": f"https://raw.githubusercontent.com/{owner}/{repo}/main",
            "pages": pages_url,
            "generated": now,
            "count": len(projects),
            "schema": "project-hub/1",
        },
        "projects": projects,
    }

    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "/* 自动生成，请勿手改：python tools/build_index.py */\n"
        "window.PROJECT_DATA = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    print(f"✓ 已收录 {len(projects)} 个项目：{', '.join(p['slug'] for p in projects) or '(空)'}")
    print(f"✓ 写出 {OUT_JSON.relative_to(ROOT)} 与 {OUT_JS.relative_to(ROOT)}")
    return 0


def main():
    ap = argparse.ArgumentParser(description="生成 Project Hub 索引")
    ap.add_argument("--owner", default=DEFAULT_OWNER)
    ap.add_argument("--repo", default=DEFAULT_REPO)
    ap.add_argument("--pages", default="")
    args = ap.parse_args()
    pages = args.pages or f"https://{args.owner.lower()}.github.io/{args.repo}"
    raise SystemExit(build(args.owner, args.repo, pages))


if __name__ == "__main__":
    main()
