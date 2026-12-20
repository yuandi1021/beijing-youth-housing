/* ============================================================
   文献角标引用系统 / citation links
   原生 HTML/CSS/JS：点击角标 → 跳转并高亮文献；文献返回正文；
   自动展开折叠区；考虑固定导航高度；支持键盘与无障碍。
   不修改任何数据、图表与统计逻辑。
   ============================================================ */
(() => {
  'use strict';

  const FLASH_MS = 1900;

  // 展开目标元素的所有祖先 details（若文献位于折叠区域）
  function openAncestorDetails(el) {
    let node = el.parentElement;
    while (node) {
      if (node.tagName === 'DETAILS' && !node.open) node.open = true;
      node = node.parentElement;
    }
  }

  // 高亮并聚焦：短暂 class，结束后移除；focus 让键盘/读屏用户定位
  function flashFocus(el) {
    if (!el) return;
    openAncestorDetails(el);
    el.classList.remove('is-target');
    // 触发重排以便重复点击时动画重新开始
    void el.offsetWidth;
    el.classList.add('is-target');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
    window.clearTimeout(el._flashTimer);
    el._flashTimer = window.setTimeout(() => el.classList.remove('is-target'), FLASH_MS);
  }

  // 角标 → 文献
  document.querySelectorAll('sup.citation a[href^="#reference-"]').forEach(link => {
    link.addEventListener('click', event => {
      const id = link.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (!target) return; // 交还浏览器默认锚点行为
      event.preventDefault();
      openAncestorDetails(target);
      // scroll-margin-top 已在 CSS 设定，避免被固定导航遮挡
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // 等待滚动基本完成后再高亮，确保用户看到
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => flashFocus(target), reduce ? 0 : 420);
      if (history.replaceState) history.replaceState(null, '', '#' + id);
    });
  });

  // 文献 → 返回正文角标
  document.querySelectorAll('.academic-refs a[data-back]').forEach(link => {
    link.addEventListener('click', event => {
      const id = link.getAttribute('data-back');
      const cite = document.getElementById(id);
      if (!cite) return;
      event.preventDefault();
      cite.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => flashFocus(cite), reduce ? 0 : 420);
    });
  });
})();
