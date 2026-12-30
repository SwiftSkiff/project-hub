#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
new_project.py — 用一条命令新建项目档案

用法：
  python tools/new_project.py --title "我的新项目" --slug my-project --status 迭代中 \
      --tags "Web,Python" --stack "Django,SQLite" --period "2027.01 – 至今"

会在 projects/<slug>/README.md 生成带 front-matter 的骨架，写完正文后执行
  python tools/build_index.py
页面即可看到新项目。
"""

from __future__ import annotations

import argparse
import datetime as dt
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = ROOT / "projects"

TEMPLATE = """---
title: {title}
subtitle: 一句话副标题（项目定位）
slug: {slug}
status: {status}
year: {year}
period: {period}
role: 独立开发
featured: false
order: 90
tags: [{tags}]
stack: [{stack}]
summary: 用两三句话讲清楚：解决谁的什么问题、你做了什么、结果如何。
links: []
updated: {today}
---

# {title}

> 一句话说明这个项目是什么、现在处于什么状态。

## 1. 背景与目标

- 谁在用，或者谁会用到它？
- 要解决的具体问题是什么？
- 做到什么程度算成功？

## 2. 现在做到了什么

- 功能一：
- 功能二：
- 功能三：

## 3. 技术方案

| 层次 | 选型 | 为什么 |
| --- | --- | --- |
| 前端 |  |  |
| 后端 |  |  |
| 数据 |  |  |
| 部署 |  |  |

## 4. 关键难点与解决

### 难点一：写清楚卡在哪里

怎么发现的、试过什么、最后怎么解决。

### 难点二：写清楚卡在哪里

同上。

## 5. 复盘与后续

- 做得好的地方：
- 已知限制：
- 如果有下一步，先做什么：

## 6. 相关链接

- 仓库：
- 在线地址：
- 文档：
"""


def main():
    ap = argparse.ArgumentParser(description="新建项目档案")
    ap.add_argument("--title", required=True)
    ap.add_argument("--slug", required=True, help="目录名，小写字母/数字/连字符")
    ap.add_argument("--status", default="迭代中", choices=["已上线", "迭代中", "已完成", "归档"])
    ap.add_argument("--period", default="")
    ap.add_argument("--tags", default="", help="逗号分隔，如 Web,Python")
    ap.add_argument("--stack", default="", help="逗号分隔，如 Django,SQLite")
    args = ap.parse_args()

    slug = args.slug.strip().lower()
    if not slug or any(c in slug for c in " /\\"):
        print("slug 不合法，请使用小写字母、数字和连字符", file=sys.stderr)
        return 1

    target = PROJECTS_DIR / slug / "README.md"
    if target.exists():
        print(f"已存在：{target}，未覆盖。", file=sys.stderr)
        return 1

    today = dt.date.today().isoformat()
    text = TEMPLATE.format(
        title=args.title.strip(),
        slug=slug,
        status=args.status,
        year=today[:4],
        period=args.period or f"{today[:7]} – 至今",
        tags=", ".join(x.strip() for x in args.tags.split(",") if x.strip()),
        stack=", ".join(x.strip() for x in args.stack.split(",") if x.strip()),
        today=today,
    )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    print(f"✓ 已创建 {target.relative_to(ROOT)}")
    print("  下一步：填写正文 → python tools/build_index.py → git add/commit/push")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
