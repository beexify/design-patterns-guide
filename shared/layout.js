/**
 * Shared Header, Breadcrumb, Dynamic Pattern Switcher, and Footer Renderer.
 * Expects `data/patterns.js` to be loaded first, and reads `data-base-path`
 * and optional `data-pattern-slug` from `document.body.dataset`.
 */
(function () {
  var REPO_URL = 'https://github.com/beexify/design-patterns-guide';

  function resolveUrl(basePath, relativeTarget) {
    if (!basePath || basePath === '.') {
      return relativeTarget;
    }
    return basePath.replace(/\/+$/, '') + '/' + relativeTarget.replace(/^\.\//, '');
  }

  function renderHeader() {
    var mount = document.getElementById('site-header-mount');
    if (!mount) return;

    var basePath = document.body.dataset.basePath || '.';
    var currentSlug = document.body.dataset.patternSlug || '';
    var patterns = Array.isArray(window.DESIGN_PATTERNS) ? window.DESIGN_PATTERNS : [];
    var currentPattern = patterns.find(function (p) { return p.slug === currentSlug; });

    var homeUrl = resolveUrl(basePath, 'index.html');

    var optionsHtml = '<option value="">瀏覽所有模式（首頁）</option>' +
      patterns.map(function (p) {
        var selected = p.slug === currentSlug ? ' selected' : '';
        return '<option value="' + p.slug + '"' + selected + '>' +
          p.title + '（' + p.zhTitle + '）</option>';
      }).join('');

    var breadcrumbHtml = '';
    if (currentPattern) {
      breadcrumbHtml =
        '<nav class="site-breadcrumb" aria-label="麵包屑導覽">' +
          '<span aria-hidden="true">/</span>' +
          '<span class="site-breadcrumb__current">' + currentPattern.title + '</span>' +
        '</nav>';
    }

    mount.innerHTML =
      '<header class="site-header">' +
        '<div class="container site-header__inner">' +
          '<div class="site-header__left">' +
            '<a class="site-brand" href="' + homeUrl + '" id="nav-brand-home">' +
              '<span class="site-brand__mark" aria-hidden="true">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
                  '<rect x="3" y="3" width="7" height="7" rx="1.5"></rect>' +
                  '<rect x="14" y="3" width="7" height="7" rx="1.5"></rect>' +
                  '<rect x="14" y="14" width="7" height="7" rx="1.5"></rect>' +
                  '<path d="M10 6.5h4M17.5 10v4"></path>' +
                  '<rect x="3" y="14" width="7" height="7" rx="1.5"></rect>' +
                '</svg>' +
              '</span>' +
              '<span>Design Patterns Atlas</span>' +
            '</a>' +
            breadcrumbHtml +
          '</div>' +
          '<div class="site-header__right">' +
            '<div class="pattern-switcher">' +
              '<label class="pattern-switcher__label" for="global-pattern-select">切換模式</label>' +
              '<select class="pattern-switcher__select" id="global-pattern-select" aria-label="切換設計模式">' +
                optionsHtml +
              '</select>' +
            '</div>' +
            '<a class="header-repo-link" id="nav-github-repo" href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer" aria-label="開啟 GitHub Repository">' +
              '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
                '<path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.08 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.29 0 .32.22.7.82.58C20.57 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/>' +
              '</svg>' +
              '<span>GitHub</span>' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</header>';

    var select = document.getElementById('global-pattern-select');
    if (select) {
      select.addEventListener('change', function () {
        var slug = select.value;
        if (!slug) {
          window.location.href = homeUrl;
          return;
        }
        var target = patterns.find(function (p) { return p.slug === slug; });
        if (target && target.slug !== currentSlug) {
          window.location.href = resolveUrl(basePath, target.path);
        }
      });
    }
  }

  function renderFooter() {
    var mount = document.getElementById('site-footer-mount');
    if (!mount) return;

    var basePath = document.body.dataset.basePath || '.';
    var homeUrl = resolveUrl(basePath, 'index.html');

    mount.innerHTML =
      '<footer class="site-footer">' +
        '<div class="container site-footer__inner">' +
          '<div>' +
            '<strong>Design Patterns Atlas · 設計模式互動圖解手冊</strong> — 專注分散式系統、容器化可靠性與後端架構模式。' +
          '</div>' +
          '<div class="site-footer__links">' +
            '<a href="' + homeUrl + '">模式總覽</a>' +
            '<a href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer">GitHub 原始碼</a>' +
            '<a href="' + REPO_URL + '#readme" target="_blank" rel="noopener noreferrer">擴充指南</a>' +
          '</div>' +
        '</div>' +
      '</footer>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderHeader();
    renderFooter();
  });
})();
