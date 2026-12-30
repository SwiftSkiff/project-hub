/* Project Hub — 前端逻辑（零依赖）
   数据来自 assets/projects-data.js（由 tools/build_index.py 生成），
   页面也可回退到 fetch('projects.json')。 */
(function () {
  'use strict';

  var FALLBACK = {
    meta: {
      owner: 'SwiftSkiff',
      name: 'Project Hub',
      repo: 'https://github.com/SwiftSkiff/project-hub',
      rawBase: 'https://raw.githubusercontent.com/SwiftSkiff/project-hub/main',
      pages: 'https://swiftskiff.github.io/project-hub',
      generated: '2026-12-30'
    },
    projects: []
  };

  var DATA = window.PROJECT_DATA || null;
  var state = { tag: '全部', q: '', activeSlug: null, open: false };

  /* ---------------- 基础工具 ---------------- */

  function $(sel) { return document.querySelector(sel); }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* 忽略 */ }
    document.body.removeChild(ta);
  }

  /* ---------------- 极简 Markdown 渲染 ----------------
     支持：h1-h4 / 段落 / 无序与有序列表 / 代码块 / 行内代码 /
     加粗 / 斜体 / 链接 / 引用 / 表格 / 分隔线 */

  function inline(s) {
    var out = esc(s);
    out = out.replace(/`([^`]+)`/g, function (_, c) { return '<code>' + c + '</code>'; });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, t, u) {
      return '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>';
    });
    return out;
  }

  function isList(line) { return /^\s*([-*]|\d+\.)\s+/.test(line); }

  function mdToHtml(md) {
    var lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    var html = '', i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }

      // 代码块
      if (/^```/.test(line.trim())) {
        var buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) { buf.push(lines[i]); i++; }
        i++;
        html += '<pre><code>' + esc(buf.join('\n')) + '</code></pre>';
        continue;
      }

      // 标题
      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        var lv = h[1].length;
        html += '<h' + lv + '>' + inline(h[2]) + '</h' + lv + '>';
        i++; continue;
      }

      // 分隔线
      if (/^(\*\*\*|---|___)\s*$/.test(line.trim())) { html += '<hr>'; i++; continue; }

      // 引用
      if (/^>\s?/.test(line)) {
        var qb = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { qb.push(lines[i].replace(/^>\s?/, '')); i++; }
        html += '<blockquote><p>' + inline(qb.join(' ')) + '</p></blockquote>';
        continue;
      }

      // 表格
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|/.test(lines[i + 1]) && lines[i + 1].indexOf('-') !== -1) {
        var cells = function (row) {
          return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
        };
        var head = cells(lines[i]); i += 2;
        var rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i]) && lines[i].trim()) { rows.push(cells(lines[i])); i++; }
        html += '<table><thead><tr>' + head.map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + rows.map(function (r) {
            return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table>';
        continue;
      }

      // 列表（不处理嵌套）
      if (isList(line)) {
        var ordered = /^\s*\d+\.\s+/.test(line);
        var items = [];
        while (i < lines.length && (isList(lines[i]) || (lines[i].trim() === '' && i + 1 < lines.length && isList(lines[i + 1])))) {
          if (lines[i].trim() === '') { i++; continue; }
          items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
          i++;
        }
        var tag = ordered ? 'ol' : 'ul';
        html += '<' + tag + '>' + items.map(function (t) { return '<li>' + inline(t) + '</li>'; }).join('') + '</' + tag + '>';
        continue;
      }

      // 段落
      var pb = [line]; i++;
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,4}\s|```|>|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) { pb.push(lines[i]); i++; }
      html += '<p>' + inline(pb.join(' ')) + '</p>';
    }
    return html;
  }

  /* ---------------- 视图 ---------------- */

  var STATUS_CLASS = { '已上线': 'live', '迭代中': 'wip', '已完成': 'done', '归档': 'archive' };

  function meta() { return (DATA && DATA.meta) || FALLBACK.meta; }
  function list() { return (DATA && DATA.projects) || []; }

  function renderChrome() {
    var m = meta();
    var repo = m.repo;
    var set = function (id, href, text) {
      var n = document.getElementById(id);
      if (!n) return;
      if (href) n.href = href;
      if (text) n.textContent = text;
    };
    set('repoLink', repo);
    set('profileLink', repo.replace(/\/[^\/]+$/, ''));
    set('footReadme', repo + '/blob/main/README.md');
    set('footAgents', repo + '/blob/main/AGENTS.md');
    set('footJson', repo + '/blob/main/projects.json');
    var stamp = document.getElementById('buildStamp');
    if (stamp) stamp.textContent = 'build ' + (m.generated || '');

    var endpoints = [
      { name: 'projects.json', desc: '全部项目索引（机器可读）', url: m.rawBase + '/projects.json' },
      { name: 'AGENTS.md', desc: '给 AI 的阅读与协作说明', url: m.rawBase + '/AGENTS.md' },
      { name: 'README.md', desc: '仓库总览', url: m.rawBase + '/README.md' }
    ];
    var ul = document.getElementById('endpointList');
    if (ul) {
      ul.innerHTML = endpoints.map(function (ep) {
        return '<li><div style="min-width:0"><a class="ep-name" href="' + esc(ep.url) + '" target="_blank" rel="noopener" style="text-decoration:none">' +
          esc(ep.name) + '</a><span class="ep-desc">' + esc(ep.desc) + '</span></div>' +
          '<button class="copy-btn" data-copy="' + esc(ep.url) + '">复制</button></li>';
      }).join('');
    }
  }

  function renderStats() {
    var ps = list();
    var tech = {}, statuses = {};
    ps.forEach(function (p) {
      (p.stack || []).forEach(function (t) { tech[t] = true; });
      statuses[p.status || '未标注'] = (statuses[p.status || '未标注'] || 0) + 1;
    });
    var techCount = Object.keys(tech).length;
    var live = statuses['已上线'] || 0;
    var latest = ps.map(function (p) { return p.updated || ''; }).sort().pop() || '—';
    var stats = [
      { n: ps.length, unit: '项', label: '收录项目' },
      { n: techCount, unit: '种', label: '技术栈' },
      { n: live, unit: '项', label: '正在线上运行' },
      { n: latest, unit: '', label: '最近一次更新', small: true }
    ];
    var box = document.getElementById('stats');
    if (!box) return;
    box.innerHTML = '<div class="stats-inner">' + stats.map(function (s) {
      return '<div class="stat"><span class="stat-num"' + (s.small ? ' style="font-size:clamp(20px,2.2vw,26px);font-family:var(--mono);font-weight:600"' : '') + '>' +
        esc(s.n) + (s.unit ? '<small>' + s.unit + '</small>' : '') + '</span><span class="stat-label">' + esc(s.label) + '</span></div>';
    }).join('') + '</div>';
  }

  function allTags() {
    var map = {};
    list().forEach(function (p) {
      (p.tags || []).forEach(function (t) { map[t] = (map[t] || 0) + 1; });
    });
    return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }).map(function (t) { return { t: t, n: map[t] }; });
  }

  function renderChips() {
    var box = document.getElementById('chips');
    if (!box) return;
    var tags = allTags();
    var items = [{ t: '全部', n: list().length }].concat(tags);
    box.innerHTML = items.map(function (x) {
      return '<button class="chip' + (state.tag === x.t ? ' active' : '') + '" data-tag="' + esc(x.t) + '">' +
        esc(x.t) + '<span class="n">' + x.n + '</span></button>';
    }).join('');
  }

  function matches(p) {
    if (state.tag !== '全部' && (p.tags || []).indexOf(state.tag) === -1) return false;
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    var hay = [p.title, p.subtitle, p.summary, p.role, (p.tags || []).join(' '), (p.stack || []).join(' ')].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function renderGrid() {
    var grid = document.getElementById('grid');
    if (!grid) return;
    var ps = list().filter(matches);
    var countAll = document.getElementById('countAll');
    if (countAll) countAll.textContent = list().length;
    var empty = document.getElementById('empty');
    if (empty) empty.hidden = ps.length > 0;

    grid.innerHTML = ps.map(function (p, i) {
      var no = String(p.order || i + 1).padStart(2, '0');
      var cls = STATUS_CLASS[p.status] || 'done';
      var tags = (p.tags || []).slice(0, 4).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
      return '<button class="card reveal' + (p.featured ? ' featured' : '') + '" data-slug="' + esc(p.slug) + '" style="transition-delay:' + (i * 45) + 'ms">' +
        '<div class="card-top"><span class="card-no">' + no + ' / ' + esc(p.year || '') + '</span>' +
        '<span class="pill ' + cls + '">' + esc(p.status || '进行中') + '</span></div>' +
        '<h3>' + esc(p.title) + '</h3>' +
        (p.subtitle ? '<p class="sub">' + esc(p.subtitle) + '</p>' : '') +
        '<p class="summary">' + esc(p.summary || '') + '</p>' +
        '<ul class="tags">' + tags + '</ul>' +
        '<div class="card-foot"><span>' + esc(p.period || '') + (p.role ? ' · ' + esc(p.role) : '') + '</span>' +
        '<span class="more">查看档案 <span class="arrow">→</span></span></div>' +
        '</button>';
    }).join('');

    // 入场动效
    var nodes = grid.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
      nodes.forEach(function (n) { io.observe(n); });
    } else {
      nodes.forEach(function (n) { n.classList.add('in'); });
    }
  }

  /* ---------------- 抽屉 ---------------- */

  function findProject(slug) {
    var ps = list();
    for (var i = 0; i < ps.length; i++) if (ps[i].slug === slug) return ps[i];
    return null;
  }

  function openDrawer(slug, push) {
    var p = findProject(slug);
    if (!p) return;
    var m = meta();
    var drawer = document.getElementById('drawer');
    var overlay = document.getElementById('overlay');
    var body = document.getElementById('drawerBody');
    if (!drawer || !body) return;

    state.activeSlug = slug; state.open = true;

    var kicker = document.getElementById('drawerKicker');
    if (kicker) kicker.textContent = '项目档案 · ' + p.slug;

    var cls = STATUS_CLASS[p.status] || 'done';
    var linksHtml = (p.links || []).map(function (l) {
      return '<a class="pill-link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' <span class="arr">↗</span></a>';
    }).join('');

    var metaHtml = '<ul class="doc-meta">' +
      '<li><b>状态</b> <span class="pill ' + cls + '">' + esc(p.status || '') + '</span></li>' +
      (p.period ? '<li><b>周期</b> ' + esc(p.period) + '</li>' : '') +
      (p.role ? '<li><b>角色</b> ' + esc(p.role) + '</li>' : '') +
      (p.stack && p.stack.length ? '<li><b>技术栈</b> ' + esc(p.stack.join(' / ')) + '</li>' : '') +
      '</ul>';

    var rawUrl = m.rawBase + '/' + p.raw;
    body.innerHTML =
      '<article class="doc">' +
      '<h1>' + esc(p.title) + '</h1>' +
      (p.subtitle ? '<p class="doc-sub">' + esc(p.subtitle) + '</p>' : '') +
      metaHtml +
      (linksHtml ? '<div class="doc-links" style="margin-top:18px">' + linksHtml + '</div>' : '') +
      mdToHtml(p.body || '') +
      '<p class="doc-raw">Markdown 原文：<a href="' + esc(rawUrl) + '" target="_blank" rel="noopener">' + esc(rawUrl) + '</a></p>' +
      '</article>';

    body.scrollTop = 0;
    overlay.hidden = false;
    requestAnimationFrame(function () {
      overlay.classList.add('open');
      drawer.classList.add('open');
    });
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (push !== false && location.hash !== '#p/' + slug) history.replaceState(null, '', '#p/' + slug);
  }

  function closeDrawer() {
    var drawer = document.getElementById('drawer');
    var overlay = document.getElementById('overlay');
    if (!drawer) return;
    state.open = false; state.activeSlug = null;
    overlay.classList.remove('open');
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(function () { overlay.hidden = true; }, 300);
    if (location.hash.indexOf('#p/') === 0) history.replaceState(null, '', location.pathname + location.search + '#projects');
  }

  /* ---------------- 事件绑定 ---------------- */

  function bind() {
    // 主题切换（记住选择）
    var themeBtn = document.getElementById('themeBtn');
    var saved = null;
    try { saved = localStorage.getItem('ph-theme'); } catch (e) { /* file:// 下可能受限 */ }
    if (saved === 'dark' || saved === 'light') document.documentElement.setAttribute('data-theme', saved);
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var root = document.documentElement;
        var current = root.getAttribute('data-theme');
        if (!current) {
          current = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        var next = current === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('ph-theme', next); } catch (e) { /* 忽略 */ }
      });
    }

    // 标签筛选
    var chips = document.getElementById('chips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        var btn = e.target.closest('.chip');
        if (!btn) return;
        state.tag = btn.getAttribute('data-tag');
        renderChips(); renderGrid();
      });
    }

    // 搜索
    var input = document.getElementById('searchInput');
    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { state.q = input.value; renderGrid(); }, 120);
      });
    }

    // 卡片 → 抽屉
    var grid = document.getElementById('grid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var card = e.target.closest('.card');
        if (card) openDrawer(card.getAttribute('data-slug'));
      });
    }

    // 复制按钮（事件委托）
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-copy]');
      if (!btn) return;
      var url = btn.getAttribute('data-copy');
      copyText(url).then(function () {
        var old = btn.textContent;
        btn.textContent = '已复制'; btn.classList.add('done');
        setTimeout(function () { btn.textContent = old; btn.classList.remove('done'); }, 1500);
      });
    });

    // 抽屉关闭
    var overlay = document.getElementById('overlay');
    var closeBtn = document.getElementById('closeDrawer');
    if (overlay) overlay.addEventListener('click', closeDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) closeDrawer(); });

    // 复制当前项目 MD 地址
    var mdBtn = document.getElementById('copyMdBtn');
    if (mdBtn) {
      mdBtn.addEventListener('click', function () {
        var p = findProject(state.activeSlug);
        if (!p) return;
        var url = meta().rawBase + '/' + p.raw;
        copyText(url).then(function () {
          mdBtn.textContent = '已复制'; mdBtn.classList.add('done');
          setTimeout(function () { mdBtn.textContent = '复制 MD 地址'; mdBtn.classList.remove('done'); }, 1500);
        });
      });
    }

    // 浏览器前进后退
    window.addEventListener('hashchange', function () {
      var h = location.hash || '';
      if (h.indexOf('#p/') === 0) openDrawer(h.slice(3), false);
      else if (state.open) closeDrawer();
    });
  }

  /* ---------------- 启动 ---------------- */

  function boot(data) {
    if (data) DATA = data;
    renderChrome();
    renderStats();
    renderChips();
    renderGrid();
    bind();
    var h = location.hash || '';
    if (h.indexOf('#p/') === 0) openDrawer(h.slice(3), false);
  }

  if (DATA) {
    boot(DATA);
  } else if (window.fetch) {
    fetch('projects.json').then(function (r) { return r.json(); }).then(boot).catch(function () { boot(null); });
  } else {
    boot(null);
  }
})();
