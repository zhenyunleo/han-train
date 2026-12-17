/* ============================================================
 * 火车资料库（中国 + 亚洲） · 前端逻辑（纯前端，数据来自 data.js）
 * ============================================================ */
(function () {
  "use strict";

  const state = {
    tab: "trains",          // trains | asian | services | stations
    keyword: "",
    filter: "all"           // 按分类/国家筛选
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  /* 图片加载失败时的占位图（Wikimedia Commons 个别图片可能因网络/版权失效） */
  const PH = "data:image/svg+xml;utf8," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='1280' height='720'>" +
    "<rect width='100%' height='100%' fill='#eef1f6'/>" +
    "<text x='50%' y='50%' font-size='46' fill='#9aa6b2' text-anchor='middle' " +
    "dominant-baseline='middle' font-family='sans-serif'>🚄 图片加载中 / 来源 Wikimedia Commons</text>" +
    "</svg>"
  );
  window.__PH = PH;

  /* 国旗 emoji（中国台湾不使用旗帜，直接显示地区名） */
  const FLAG = {
    "日本": "🇯🇵", "韩国": "🇰🇷", "印度": "🇮🇳", "印度尼西亚": "🇮🇩",
    "泰国": "🇹🇭", "马来西亚": "🇲🇾", "新加坡": "🇸🇬", "越南": "🇻🇳", "老挝": "🇱🇦"
  };

  /* ---------- 工具：按当前 tab 取数据 ---------- */
  function currentList() {
    if (state.tab === "trains") return TRAIN_DATA.trains;
    if (state.tab === "asian") return TRAIN_DATA.asian;
    if (state.tab === "services") return TRAIN_DATA.services;
    return TRAIN_DATA.stations;
  }

  /* ---------- 筛选选项（依据当前数据动态生成） ---------- */
  function filterOptions() {
    const list = currentList();
    if (state.tab === "trains") {
      const set = {};
      list.forEach(t => { set[t.category] = true; });
      return Object.keys(set);
    }
    if (state.tab === "asian") {
      const set = {};
      list.forEach(t => { set[t.country] = true; });
      return Object.keys(set);
    }
    if (state.tab === "services") {
      const set = {};
      list.forEach(s => { set[s.type] = true; });
      return Object.keys(set);
    }
    // stations -> 按城市
    const set = {};
    list.forEach(s => { set[s.city] = true; });
    return Object.keys(set);
  }

  /* ---------- 关键词匹配 ---------- */
  function match(item) {
    const kw = state.keyword.trim().toLowerCase();
    if (!kw) return true;
    const hay = JSON.stringify(item).toLowerCase();
    return hay.includes(kw);
  }

  /* ---------- 渲染筛选条 ---------- */
  function renderFilters() {
    const box = $("#filters");
    const opts = filterOptions();
    const allLabel = state.tab === "asian" ? "全部国家" : "全部";
    let html = `<span class="chip ${state.filter === "all" ? "active" : ""}" data-f="all">${allLabel}</span>`;
    opts.forEach(o => {
      const label = state.tab === "asian" ? `${FLAG[o] || ""} ${o}`.trim() : o;
      html += `<span class="chip ${state.filter === o ? "active" : ""}" data-f="${o}">${label}</span>`;
    });
    box.innerHTML = html;
    $$("#filters .chip").forEach(c => {
      c.addEventListener("click", () => {
        state.filter = c.getAttribute("data-f");
        render();
      });
    });
  }

  /* ---------- 应用筛选 ---------- */
  function applyFilter(list) {
    if (state.filter === "all") return list;
    if (state.tab === "trains") return list.filter(t => t.category === state.filter);
    if (state.tab === "asian") return list.filter(t => t.country === state.filter);
    if (state.tab === "services") return list.filter(s => s.type === state.filter);
    return list.filter(s => s.city === state.filter);
  }

  /* ---------- 渲染卡片列表（亚洲车按国家分区） ---------- */
  function renderGrid() {
    const grid = $("#grid");
    let list = currentList().filter(match);
    list = applyFilter(list);

    if (list.length === 0) {
      grid.innerHTML = `<div class="empty">没有匹配的资料，换个关键词试试 🚄</div>`;
      return;
    }

    if (state.tab === "asian" && state.filter === "all") {
      // 国家分区：按国家聚合渲染
      const groups = {};
      list.forEach(item => { (groups[item.country] = groups[item.country] || []).push(item); });
      let html = "";
      Object.keys(groups).forEach(country => {
        html += `<div class="country-head">
          <span class="flag">${FLAG[country] || "🌏"}</span>
          <span class="cname">${country}</span>
          <span class="ccnt">${groups[country].length} 型</span>
        </div>
        <div class="grid subgroup">${groups[country].map(item => cardHTML(item)).join("")}</div>`;
      });
      grid.innerHTML = html;
    } else {
      grid.innerHTML = list.map(item => cardHTML(item)).join("");
    }

    $$("#grid .card").forEach(card => {
      card.addEventListener("click", () => openDetail(card.getAttribute("data-id")));
    });
  }

  /* ---------- 卡片模板：高清图 + 名称入口 ---------- */
  function thumbHTML(item, alt) {
    if (!item.image) return "";
    return `<div class="thumb">
      <img src="${item.image}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=window.__PH">
      <span class="imgnote">Wikimedia Commons</span>
    </div>`;
  }

  /* 六维能力雷达图（内联 SVG，无外部依赖） */
  function radarSVG(s) {
    if (!s) return "";
    const dims = [["动力", "power"], ["速度", "speed"], ["舒适", "comfort"], ["运力", "capacity"], ["经济", "economy"], ["科技", "tech"]];
    const cx = 130, cy = 118, R = 86, n = dims.length;
    const ang = i => -Math.PI / 2 + i * (2 * Math.PI / n);
    const pt = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
    const ring = f => dims.map((_, i) => { const p = pt(i, R * f); return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    let g = "";
    [0.25, 0.5, 0.75, 1].forEach(f => { g += `<polygon points="${ring(f)}" fill="none" stroke="#dde3ec" stroke-width="1"/>`; });
    let ax = "";
    dims.forEach((d, i) => {
      const [x, y] = pt(i, R);
      ax += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#dde3ec" stroke-width="1"/>`;
      const [lx, ly] = pt(i, R + 16);
      const anchor = Math.abs(lx - cx) < 1 ? "middle" : (lx > cx ? "start" : "end");
      ax += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" font-size="11" fill="#5b6775" text-anchor="${anchor}">${d[0]}</text>`;
    });
    const val = k => Math.max(8, Math.min(100, s[k]));
    const vp = dims.map((d, i) => { const p = pt(i, R * val(d[1]) / 100); return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    const poly = `<polygon points="${vp}" fill="rgba(200,16,46,.16)" stroke="#c8102e" stroke-width="2"/>` +
      dims.map((d, i) => { const p = pt(i, R * val(d[1]) / 100); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="#c8102e"/>`; }).join("");
    return `<svg class="radar" viewBox="0 0 260 244" width="260" height="244" role="img" aria-label="六维能力图">${g}${ax}${poly}</svg>`;
  }

  /* 六维分数图例（数值） */
  function scoreLegend(s) {
    const dims = [["动力", "power"], ["速度", "speed"], ["舒适", "comfort"], ["运力", "capacity"], ["经济", "economy"], ["科技", "tech"]];
    return dims.map(d => `<span class="sl"><b>${s[d[1]]}</b>${d[0]}</span>`).join("");
  }

  function cardHTML(item) {
    if (state.tab === "trains") {
      const tagCls = item.series.includes("复兴") ? "r" : (item.series.includes("和谐") ? "" : "g");
      return `<div class="card" data-id="${item.id}">
        ${thumbHTML(item, item.name)}
        <div class="top">
          <div><h3>${item.name}</h3><div class="alias">${item.alias}</div></div>
          <span class="tag ${tagCls}">${item.speed} km/h</span>
        </div>
        <div class="meta">${item.category} · ${item.series} · ${item.manufacturer}</div>
        <div class="tagrow">${(item.tags || []).slice(0, 3).map(t => `<span class="tag">${t}</span>`).join("")}</div>
      </div>`;
    }
    if (state.tab === "asian") {
      return `<div class="card" data-id="${item.id}">
        ${thumbHTML(item, item.name)}
        <div class="top">
          <div><h3>${item.name}</h3><div class="alias">${item.alias}</div></div>
          <span class="tag a">${FLAG[item.country] || ""} ${item.country}</span>
        </div>
        <div class="meta">${item.category} · ${item.series} · ${item.manufacturer}</div>
        <div class="tagrow"><span class="tag r">${item.speed} km/h</span>${(item.tags || []).slice(0, 2).map(t => `<span class="tag">${t}</span>`).join("")}</div>
      </div>`;
    }
    if (state.tab === "services") {
      return `<div class="card" data-id="${item.id}">
        ${thumbHTML(item, item.code)}
        <div class="top">
          <div><h3>${item.from} → ${item.to}</h3><div class="alias">${item.line}</div></div>
          <span class="code ${item.type}">${item.code}</span>
        </div>
        <div class="meta">${item.model} · ${item.distance} km · ${item.duration}</div>
        <div class="tagrow"><span class="tag r">${item.type}字头</span><span class="tag">${item.operator}</span></div>
      </div>`;
    }
    // stations
    return `<div class="card station" data-id="${item.id}">
      ${thumbHTML(item, item.name)}
      <div class="grade">${item.grade}</div>
      <div class="top"><div><h3>${item.name}</h3><div class="alias">${item.city} · ${item.opened} 年启用</div></div></div>
      <div class="lines">${item.lines.map(l => `<span>${l}</span>`).join("")}</div>
    </div>`;
  }

  /* ---------- 详情弹层 ---------- */
  function openDetail(id) {
    const item = currentList().find(x => x.id === id);
    if (!item) return;
    const modal = $("#modal");
    modal.querySelector(".modal").innerHTML = detailHTML(item);
    $("#mask").classList.add("show");
    modal.querySelector(".close").addEventListener("click", closeDetail);
  }
  function closeDetail() { $("#mask").classList.remove("show"); }

  function detailHTML(item) {
    const img = item.image
      ? `<div class="modal-img"><img src="${item.image}" alt="${item.name || item.code}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=window.__PH"></div>`
      : "";
    const creditBlock = item.sourceUrl
      ? `<div class="block"><div class="k">图片来源</div><div class="v src"><a href="${item.sourceUrl}" target="_blank" rel="noopener">Wikimedia Commons</a> · ${item.credit || "贡献者"} · ${item.license || ""}</div></div>`
      : "";
    const radarBlock = (state.tab === "trains" || state.tab === "asian") && item.scores
      ? `<div class="radarbox"><div class="k center">六维能力图 · 满分 100</div><div class="radarwrap">${radarSVG(item.scores)}</div><div class="scorelegend">${scoreLegend(item.scores)}</div></div>`
      : "";
    const fold = (title, inner) =>
      `<details class="d-fold"><summary>${title}<span class="chev">▾</span></summary><div class="d-fold-body">${inner}</div></details>`;
    if (state.tab === "trains" || state.tab === "asian") {
      const countryRow = item.country ? `<div class="block"><div class="k">国家 / 地区</div><div class="v">${FLAG[item.country] || ""} ${item.country}</div></div>` : "";
      const specBlocks = `
        ${countryRow}
        <div class="block"><div class="k">系列</div><div class="v">${item.series}</div></div>
        <div class="block"><div class="k">设计时速</div><div class="v hl">${item.speed} km/h</div></div>
        <div class="block"><div class="k">制造厂</div><div class="v">${item.manufacturer}</div></div>
        <div class="block"><div class="k">标签</div><div class="tagrow">${(item.tags || []).map(t => `<span class="tag">${t}</span>`).join("")}</div></div>
        ${creditBlock}`;
      return `<button class="close">×</button>
        <div class="d-hero"><h2>${item.name}</h2><div class="sub">${item.alias} · ${item.category}</div></div>
        ${radarBlock}
        ${img}
        <div class="intro">${item.intro}</div>
        ${fold("详细数据", specBlocks)}`;
    }
    if (state.tab === "services") {
      const specBlocks = `
        <div class="block"><div class="k">线路</div><div class="v">${item.line}</div></div>
        <div class="block"><div class="k">使用车型</div><div class="v">${item.model}</div></div>
        <div class="block"><div class="k">里程 / 时长</div><div class="v hl">${item.distance} km · ${item.duration}</div></div>
        <div class="block"><div class="k">担当局</div><div class="v">${item.operator}</div></div>
        ${creditBlock}`;
      return `<button class="close">×</button>
        <div class="d-hero"><h2><span class="code ${item.type}" style="margin-right:8px">${item.code}</span>${item.from} → ${item.to}</h2><div class="sub">${item.line}</div></div>
        ${img}
        <div class="intro">${item.intro}</div>
        ${fold("详细数据", specBlocks)}`;
    }
    const stationBlocks = `
      <div class="block"><div class="k">途经线路</div><div class="lines" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${item.lines.map(l => `<span class="tag" style="background:var(--blue-soft);color:var(--blue)">${l}</span>`).join("")}</div></div>
      <div class="block"><div class="k">车站特点</div><ul>${item.features.map(f => `<li>${f}</li>`).join("")}</ul></div>
      ${creditBlock}`;
    return `<button class="close">×</button>
      <div class="d-hero"><h2>${item.name}</h2><div class="sub">${item.city} · ${item.grade} · ${item.opened} 年启用</div></div>
      ${img}
      <div class="intro">${item.intro}</div>
      ${fold("详细数据", stationBlocks)}`;
  }

  /* ---------- Tab 切换 ---------- */
  function renderTabs() {
    const tabs = [
      { key: "trains", label: "中国车型", list: TRAIN_DATA.trains },
      { key: "asian", label: "亚洲车", list: TRAIN_DATA.asian },
      { key: "services", label: "车次", list: TRAIN_DATA.services },
      { key: "stations", label: "车站", list: TRAIN_DATA.stations }
    ];
    $("#tabs").innerHTML = tabs.map(t =>
      `<div class="tab ${state.tab === t.key ? "active" : ""}" data-t="${t.key}">${t.label}<span class="cnt">${t.list.length} 条</span></div>`
    ).join("");
    $$("#tabs .tab").forEach(tab => {
      tab.addEventListener("click", () => {
        state.tab = tab.getAttribute("data-t");
        state.filter = "all";
        render();
      });
    });
  }

  /* ---------- 总渲染 ---------- */
  function render() {
    renderTabs();
    renderFilters();
    renderGrid();
  }

  /* ---------- Hero 统计徽章 ---------- */
  function renderHeroStats() {
    const box = $("#heroStats");
    if (!box || typeof TRAIN_DATA === "undefined") return;
    const D = TRAIN_DATA;
    const items = [
      ["🚄", D.trains.length, "款中国车型"],
      ["🌏", D.asian.length, "款亚洲车"],
      ["🎫", D.services.length, "趟车次"],
      ["🚉", D.stations.length, "座车站"]
    ];
    box.innerHTML = items.map(i =>
      `<span class="hs">${i[0]} <b>${i[1]}</b> ${i[2]}</span>`
    ).join("");
  }

  /* ---------- 返回顶部圆钮 ---------- */
  function initToTop() {
    const btn = $("#toTop");
    if (!btn) return;
    const onScroll = () => {
      btn.classList.toggle("show", window.scrollY > 300);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    render();
    renderHeroStats();
    initToTop();
    $("#searchInput").addEventListener("input", (e) => {
      state.keyword = e.target.value;
      renderGrid();
    });
    $("#mask").addEventListener("click", (e) => {
      if (e.target.id === "mask") closeDetail();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDetail();
      // 按 / 快速聚焦搜索（不在输入框时）
      if (e.key === "/" && document.activeElement !== $("#searchInput")) {
        e.preventDefault();
        $("#searchInput").focus();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
