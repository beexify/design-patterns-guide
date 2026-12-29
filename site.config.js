/**
 * Knowledge Atlas Child Site Configuration for Design Patterns Atlas.
 * Bridges `window.DESIGN_PATTERNS` (from `data/patterns.js`) into `window.KA_SITE`.
 */
(function () {
  var patterns = Array.isArray(window.DESIGN_PATTERNS) ? window.DESIGN_PATTERNS : [];
  var pages = [{ id: 'home', title: '模式總覽', shortTitle: '模式總覽', path: 'index.html' }].concat(
    patterns.map(function (p, idx) {
      var ch = idx + 1;
      return {
        id: p.slug,
        title: '第 ' + ch + ' 章：' + p.title + '（' + p.zhTitle + '）',
        shortTitle: ch + '. ' + p.title,
        path: p.path
      };
    })
  );

  window.KA_SITE = {
    id: 'design-patterns-guide',
    title: 'Design Patterns Atlas',
    zhTitle: '軟體設計模式互動圖解',
    accent: 'teal',
    repoUrl: 'https://github.com/beexify/design-patterns-guide',
    navMode: 'dropdown',
    showPager: true,
    pages: pages
  };
})();
