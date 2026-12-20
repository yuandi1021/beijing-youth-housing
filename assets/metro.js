/* ============================================================
   地铁线路式阅读导航 / metro reading line
   只做阅读进度提示与跳转，不劫持滚动、不改变原有图表与交互。
   ============================================================ */
(() => {
  'use strict';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 站点与正文锚点的对应关系。
     03 / 04 同属 #subway 章节，靠原有标签切换区分，不复制图表。 */
  /* name 为导航短站名；正文中的新闻结论型标题保持原样，不受影响。 */
  const stations = [
    {key: 'start',    num: '始发', name: '在北京安家', target: '#top',          kind: 'origin'},
    {key: 's1',       num: '01',   name: '房源分布',   target: '#distribution'},
    {key: 's2',       num: '02',   name: '租金差异',   target: '#rent'},
    {key: 's3',       num: '03',   name: '地铁距离',   target: '#subway', tab: 'mono'},
    {key: 's4',       num: '04',   name: '区位与租金', target: '#subway', tab: 'district'},
    {key: 's5',       num: '05',   name: '通勤时间',   target: '#commute'},
    {key: 'transfer', num: '换乘', name: '项目对照',   target: '#compare', kind: 'transfer'},
    {key: 'terminal', num: '终点', name: '生活成本',   target: '#methods', kind: 'terminal'},
  ];

  const rail = document.getElementById('metro-rail');
  const railLine = rail?.querySelector('.metro-rail__line');
  const railList = rail?.querySelector('.metro-stations');
  const header = document.getElementById('site-header');
  const mobileNum = document.getElementById('mobile-station-num');
  const mobileName = document.getElementById('mobile-station-name');
  const mobileBar = document.querySelector('.mobile-progress');
  const tabMono = document.getElementById('tab-mono');
  const tabDistrict = document.getElementById('tab-district');
  if (!rail || !railList) return;

  /* 生成站点 */
  const stopLinks = stations.map(station => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'metro-stop';
    a.href = station.target;
    a.dataset.stop = station.key;
    a.title = `${station.num} ${station.name}`;   // 精简模式下悬停/键盘聚焦可看清站名
    a.setAttribute('aria-label', `${station.num}站，${station.name}`);
    if (station.kind) a.dataset.kind = station.kind;

    const dot = document.createElement('span');
    dot.className = 'metro-stop__dot';
    dot.setAttribute('aria-hidden', 'true');

    const num = document.createElement('span');
    num.className = 'metro-stop__num';
    num.textContent = station.num;

    const name = document.createElement('span');
    name.className = 'metro-stop__name';
    name.textContent = station.name;

    a.append(dot, num, name);
    li.append(a);
    railList.append(li);

    a.addEventListener('click', event => {
      event.preventDefault();
      if (station.tab) {
        const button = station.tab === 'district' ? tabDistrict : tabMono;
        button?.click();               // 沿用 story.js 中已有的标签切换逻辑
      }
      const target = document.querySelector(station.target);
      if (!target) return;
      target.scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block: 'start'});
      history.replaceState(null, '', station.target);
    });
    return a;
  });

  const absoluteTop = element => element.getBoundingClientRect().top + scrollY;
  const anchorTops = () => stations.map(station => {
    const element = document.querySelector(station.target);
    return element ? absoluteTop(element) : 0;
  });

  let frame = 0;
  let currentIndex = -1;

  function render() {
    frame = 0;
    const y = scrollY;
    const threshold = y + Math.min(180, innerHeight * 0.28);
    const tops = anchorTops();
    const districtActive = tabDistrict?.getAttribute('aria-selected') === 'true';

    let index = 0;
    for (let i = 0; i < stations.length; i++) {
      const station = stations[i];
      if (station.tab === 'mono' && districtActive) continue;
      if (station.tab === 'district' && !districtActive) continue;
      if (tops[i] <= threshold) index = i;
    }
    currentIndex = index;
    stopLinks.forEach((link, i) => {
      link.classList.toggle('is-past', i < index);
      link.classList.toggle('is-current', i === index);
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

    /* 顶部横向进度条：按首末章节之间的滚动比例连续推进 */
    const start = tops[0] || 0;
    const end = Math.max(start + 1, tops[tops.length - 1]);
    const fraction = Math.max(0, Math.min(1, (y - start) / (end - start)));
    document.documentElement.style.setProperty('--metro-progress', (fraction * 100).toFixed(2) + '%');

    /* 桌面通勤线：车头精确覆盖当前站点圆心，已读轨道停在车头处。
       位置取站点真实 DOM 坐标，不依赖视口百分比或负 margin。 */
    if (railLine && getComputedStyle(rail).display !== 'none') {
      const active = stopLinks[index];
      if (active) {
        const lineRect = railLine.getBoundingClientRect();
        const stopRect = active.getBoundingClientRect();
        const trainY = stopRect.top - lineRect.top + stopRect.height / 2 - 15;
        document.documentElement.style.setProperty('--train-y', `${trainY.toFixed(1)}px`);
        document.documentElement.style.setProperty('--rail-fill', `${active.offsetTop - stopLinks[0].offsetTop}px`);
      }
    }

    if (mobileNum && mobileName) {
      mobileNum.textContent = stations[index].num;
      mobileName.textContent = stations[index].name;
    }
    /* 封面阶段不显示导航；接近正文时自然淡入 */
    const story = document.getElementById('start-story');
    const storyTop = story ? absoluteTop(story) : innerHeight;
    document.body.classList.toggle('in-story', y > storyTop - innerHeight * 0.18);
    if (header) header.classList.toggle('is-scrolled', y > 48);
    document.body.classList.toggle('has-scrolled', y > 48);
  }

  function onScroll() {
    if (frame) return;
    frame = requestAnimationFrame(render);
  }
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', onScroll, {passive: true});
  for (const tab of [tabMono, tabDistrict]) tab?.addEventListener('click', onScroll);
  render();

  /* 首屏三个数字：一次性计数动画，最终值与原文完全一致 */
  if (!reduceMotion) {
    const original = new Intl.NumberFormat('zh-CN');
    for (const el of document.querySelectorAll('.facts-grid [data-count]')) {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target)) continue;
      const finalText = el.dataset.display || original.format(target);
      const duration = 950;
      const began = performance.now();
      const step = now => {
        const t = Math.min(1, (now - began) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = original.format(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(step);
        else el.textContent = finalText;
      };
      requestAnimationFrame(step);
    }
  }

  /* 向下滚动提示使用原生锚点，这里只保证目标位置不被导航遮挡 */
  document.querySelector('.scroll-cue')?.addEventListener('click', event => {
    const target = document.getElementById('start-story');
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block: 'start'});
  });
})();
