/* ============================================================
   第三轮三个编辑型视觉场景的轻量交互
   - 场景二：100 个"每扇10套"的完整窗 + 1 个"剩余7套"的部分窗 = 1007 套
   - 场景三：12 个月 × 22 个通勤日 = 264 色块，132 小时
   只负责视觉与交互，不改动任何数据文件、图表或统计口径。
   JS 失败时：场景二中央 0/1007 与条件为静态 HTML，场景三数字为静态，
   核心数据仍可见；窗格与日历为渐进增强。
   ============================================================ */
(() => {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const mk = (name, attrs) => {
    const el = document.createElementNS(svgNS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 场景二：城市亮灯 ---------- */
  const citylit = document.getElementById('citylit');
  const winGroup = document.getElementById('citylit-wins');
  const numEl = document.getElementById('citylit-num');
  const limitEl = document.getElementById('citylit-limit');
  const btn60 = document.getElementById('citylit-60');
  const btn90 = document.getElementById('citylit-90');
  const goBtn = document.getElementById('citylit-go');

  // 三层建筑窗格布局：[x, y, 宽, 高, 窗格数]，窗格按 10套/扇 映射。
  // 窗格按建筑均匀分布在全宽，合计 100 个完整窗；最后 1 个部分窗格承载剩余 7 套 → 1007 套。
  const zones = [
    // 远景（8 栋，合计 37）
    [30, 186, 130, 180, 5], [190, 218, 100, 150, 4],
    [312, 168, 148, 200, 6], [482, 210, 106, 160, 4],
    [632, 182, 138, 186, 5], [812, 214, 118, 155, 4],
    [972, 176, 146, 190, 5], [1130, 214, 64, 155, 4],
    // 中景（6 栋，合计 33）
    [12, 254, 176, 110, 6], [244, 278, 148, 96, 5],
    [460, 240, 184, 128, 7], [712, 266, 160, 104, 6],
    [944, 248, 152, 118, 6], [1140, 282, 50, 84, 3],
    // 近景（4 栋，合计 30）
    [52, 316, 206, 92, 8], [344, 334, 172, 76, 7],
    [614, 308, 222, 100, 8], [932, 328, 206, 82, 7]
  ];

  if (citylit && winGroup) {
    const windows = [];
    for (const [x, y, w, h, count] of zones) {
      // 按建筑高宽比自动决定行列，使窗格分布均匀
      const cols = Math.max(2, Math.round(Math.sqrt(count * w / h)));
      const rows = Math.ceil(count / cols);
      const gapX = w / cols;
      const gapY = h / rows;
      const ww = Math.min(gapX * 0.52, 13);
      const wh = Math.min(gapY * 0.55, 15);
      let placed = 0;
      for (let r = 0; r < rows && placed < count; r++) {
        for (let c = 0; c < cols && placed < count; c++) {
          windows.push([x + c * gapX + (gapX - ww) / 2, y + r * gapY + (gapY - wh) / 2, ww, wh]);
          placed++;
        }
      }
    }
    // 生成 100 个完整窗（布局总数已设计为 100）
    windows.slice(0, 100).forEach(([x, y, w, h], i) => {
      const rect = mk('rect', {
        class: 'citylit__win is-on',
        x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), rx: 1
      });
      // 从左到右、由下及上的节奏：用 x 位置决定延迟，1.5 秒内铺开
      rect.style.setProperty('--d', `${(x / 1200 * 1.25).toFixed(2)}s`);
      winGroup.appendChild(rect);
    });
    const fullCount = winGroup.querySelectorAll('.citylit__win.is-on').length;
    // 部分窗格：代表剩余 7 套，放在近景建筑中部空位
    const partial = mk('rect', {
      class: 'citylit__win is-partial',
      x: '880', y: '330', width: '13', height: '15', rx: 1
    });
    winGroup.appendChild(partial);
    // 数据一致性：100*10 + 7 = 1007，写入 data 供 QA 核验
    citylit.dataset.windows = String(fullCount);
    citylit.dataset.partial = '1';
    citylit.dataset.mapped = String(fullCount * 10 + 7);
  }

  function setCitylit(state) {
    if (!citylit) return;
    citylit.dataset.state = state;
    if (numEl) numEl.textContent = state === '90' ? '1,007' : '0';
    if (limitEl) limitEl.textContent = state === '90' ? '单程通勤不超过90分钟' : '单程通勤不超过60分钟';
    if (btn60) { btn60.classList.toggle('is-active', state === '60'); btn60.setAttribute('aria-pressed', String(state === '60')); }
    if (btn90) { btn90.classList.toggle('is-active', state === '90'); btn90.setAttribute('aria-pressed', String(state === '90')); }
    if (goBtn) goBtn.textContent = state === '90' ? '已放宽到90分钟' : '再给通勤半小时 →';
  }
  btn60?.addEventListener('click', () => setCitylit('60'));
  btn90?.addEventListener('click', () => setCitylit('90'));
  goBtn?.addEventListener('click', () => { if (citylit?.dataset.state !== '90') setCitylit('90'); });

  /* ---------- 场景三：132 小时日历 ---------- */
  const months = document.getElementById('timecal-months');
  if (months) {
    const labels = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    // 每月 22 个通勤日：11 列 × 2 行；每季度最后一个月末 2 格用暖黄作视觉节奏
    labels.forEach((label, mi) => {
      const box = document.createElement('div');
      box.className = 'timecal__month';
      box.style.setProperty('--d', `${(mi * 0.11).toFixed(2)}s`);
      const name = document.createElement('p');
      name.className = 'timecal__month-name';
      name.textContent = label;
      box.appendChild(name);
      const cells = document.createElement('div');
      cells.className = 'timecal__cells';
      for (let d = 0; d < 22; d++) {
        const cell = document.createElement('span');
        cell.className = 'timecal__cell' + (d % 11 === 10 ? ' is-accent' : ' is-on');
        cells.appendChild(cell);
      }
      box.appendChild(cells);
      months.appendChild(box);
    });
    const totalCells = months.querySelectorAll('.timecal__cell').length;
    // 264 色块 × 30 分钟 = 7920 分钟 ÷ 60 = 132 小时
    const timecal = document.getElementById('timecal');
    if (timecal) {
      timecal.dataset.cells = String(totalCells);
      timecal.dataset.hours = String((totalCells * 30) / 60);
    }
  }

  /* ---------- 结尾归家场景 / Homecoming ----------
     默认（含无 JS、reduced-motion）所有文字与插画为最终可见态；
     仅在允许动画时由 JS 加 .is-pending，进入视口后加 .is-playing 触发一次性暖场。
     快速滚动：IntersectionObserver 一旦命中即播放，动画总时长约 4 秒，不锁滚动。 */
  const homecoming = document.getElementById('homecoming');
  if (homecoming) {
    const play = () => {
      homecoming.classList.remove('is-pending');
      homecoming.classList.add('is-playing');
    };
    if (reduced || !('IntersectionObserver' in window)) {
      // 保持静态最终态：CSS 基础规则即完整可见，无需改动
      homecoming.classList.add('is-static');
    } else {
      homecoming.classList.add('is-pending');
      const io = new IntersectionObserver((entries, obs) => {
        for (const e of entries) {
          if (e.isIntersecting) { play(); obs.unobserve(e.target); }
        }
      }, {threshold: 0.28});
      io.observe(homecoming);
      // 兜底：4.5 秒后无论是否触发都展示完整画面，避免文字长时间透明
      window.setTimeout(() => {
        if (!homecoming.classList.contains('is-playing')) {
          homecoming.classList.remove('is-pending');
          homecoming.classList.add('is-playing');
        }
      }, 4500);
    }
  }

  /* ---------- 视口触发：场景一/三一次性淡入动画 ---------- */
  const fadeScenes = document.querySelectorAll('.sqm-scene, .timecal');
  if (!fadeScenes.length) return;
  if (!('IntersectionObserver' in window) || reduced) {
    fadeScenes.forEach(s => s.classList.add('in-view'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      }
    }
  }, {threshold: 0.25});
  fadeScenes.forEach(s => io.observe(s));
})();
