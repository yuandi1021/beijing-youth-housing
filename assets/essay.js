/* ============================================================
   气泡图两种视图的交互引导联动
   只负责提示文案随标签状态切换；标签切换与图表逻辑仍由 story.js
   统一管理，本文件不重复实现、不触碰数据。
   ============================================================ */
(() => {
  'use strict';
  const hint = document.getElementById('subway-hint');
  const tabMono = document.getElementById('tab-mono');
  const tabDistrict = document.getElementById('tab-district');
  const analysisMono = document.getElementById('analysis-mono');
  const analysisDistrict = document.getElementById('analysis-district');
  if (!hint || !tabMono || !tabDistrict) return;

  const template = view => view === 'district'
    ? '这些项目分别位于哪里？<button type="button" data-switch="mono">返回总体关系视图 ←</button>'
    : '这些距离相近、租金不同的项目，分别位于哪里？<button type="button" data-switch="mono">按行政区查看 →</button>';

  function render(view, force = false) {
    if (!force && hint.dataset.view === view) return;
    hint.dataset.view = view;
    // 图后分析随视图切换，确保每段文字对应正确的图表
    if (analysisMono && analysisDistrict) {
      analysisMono.hidden = view !== 'mono';
      analysisDistrict.hidden = view !== 'district';
    }
    hint.innerHTML = template(view);
    hint.querySelector('button')?.addEventListener('click', () => {
      (view === 'mono' ? tabDistrict : tabMono).click(); // 复用 story.js 的切换
    });
  }

  const currentView = () => tabDistrict.getAttribute('aria-selected') === 'true' ? 'district' : 'mono';
  render(currentView(), true);

  const observer = new MutationObserver(() => render(currentView()));
  for (const tab of [tabMono, tabDistrict]) {
    observer.observe(tab, {attributes: true, attributeFilter: ['aria-selected']});
  }
})();

/* ============================================================
   城市列车章节隔断：进入视口时播放一次列车驶过
   只加一次性 class 并按容器宽度设定行程，不重复触发、不劫持滚动。
   ============================================================ */
(() => {
  'use strict';
  const scenes = document.querySelectorAll('.scene-break, .interlude, .two-ledgers');
  if (!scenes.length) return;

  const activate = scene => {
    const train = scene.querySelector('.sb-train, .train');
    if (train) {
      // 行程 = 容器宽度 + 列车宽 + 余量，确保列车驶出右侧后消失
      const w = Math.max(scene.clientWidth, 320);
      scene.style.setProperty('--sb-travel', `${w + 160}px`);
    }
    scene.classList.add('in-view');
  };

  if (!('IntersectionObserver' in window)) {
    scenes.forEach(activate);
    return;
  }
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        activate(entry.target);
        io.unobserve(entry.target); // 只播放一次
      }
    }
  }, {threshold: 0.35});
  scenes.forEach(scene => io.observe(scene));
})();
