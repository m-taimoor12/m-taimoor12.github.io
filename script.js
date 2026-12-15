(function () {
  'use strict';

  var USER = 'm-taimoor12';
  var API = 'https://api.github.com';
  var FEATURED_TOPIC = 'portfolio-project';
  // Repos that have their own section or are this site itself.
  var HIDDEN = [USER + '.github.io', USER, 'problem-solving'];
  var CACHE_MS = 15 * 60 * 1000;
  // Personal repos that never appear anywhere on the site (projects, counts, languages).
  var EXCLUDE = /birthday/i;

  var LANG_COLORS = {
    'Python': '#3572A5', 'C++': '#f34b7d', 'C': '#555555', 'JavaScript': '#f1e05a', 'TypeScript': '#3178c6',
    'HTML': '#e34c26', 'CSS': '#663399', 'Java': '#b07219', 'C#': '#178600', 'PHP': '#4F5D95',
    'Shell': '#89e051', 'Dart': '#00B4AB', 'Kotlin': '#A97BFF', 'Go': '#00ADD8', 'Rust': '#dea584',
    'Jupyter Notebook': '#DA5B0B', 'SCSS': '#c6538c', 'Vue': '#41b883', 'PowerShell': '#012456',
    'Batchfile': '#C1F12E', 'CMake': '#DA3434', 'Makefile': '#427819', 'Dockerfile': '#384d54'
  };
  function langColor(l) { return LANG_COLORS[l] || '#8b949e'; }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { var p = new URL(u); return (p.protocol === 'https:' || p.protocol === 'http:') ? p.href : ''; } catch (e) { return ''; }
  }
  function prettyName(n) { return n.replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

  /* ---------- Cached fetch (GitHub allows 60 unauthenticated requests/hour) ---------- */
  function cachedJson(url, maxAge) {
    var key = 'gh:' + url, hit = null;
    try { hit = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (hit && Date.now() - hit.t < maxAge) return Promise.resolve(hit.d);
    return fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
        return d;
      })
      .catch(function (err) {
        if (hit) return hit.d; // stale data beats nothing
        throw err;
      });
  }

  /* ---------- Theme ---------- */
  var root = document.documentElement;
  $('.theme-toggle').addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0b0f17' : '#f8fafc');
  });

  /* ---------- Mobile menu ---------- */
  var menuBtn = $('.menu-btn'), links = $('#nav-links');
  menuBtn.addEventListener('click', function () {
    var open = links.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  $$('#nav-links a').forEach(function (a) {
    a.addEventListener('click', function () {
      links.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  /* ---------- Nav state & reveal ---------- */
  var nav = $('.nav');
  window.addEventListener('scroll', function () { nav.classList.toggle('scrolled', window.scrollY > 8); }, { passive: true });

  if ('IntersectionObserver' in window) {
    var navMap = {};
    $$('#nav-links a').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && navMap[e.target.id]) {
          $$('#nav-links a').forEach(function (a) { a.classList.remove('active'); });
          navMap[e.target.id].classList.add('active');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });

    var rev = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } });
    }, { threshold: 0.12 });
    $$('.section .container > *').forEach(function (el) { el.classList.add('reveal'); rev.observe(el); });
  }

  $('#year').textContent = new Date().getFullYear();

  /* ---------- Projects ---------- */
  var ICON_STAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .41 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.33l-3.75 1.97a.75.75 0 0 1-1.09-.8l.72-4.17L.84 6.37a.75.75 0 0 1 .41-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25z"/></svg>';
  var ICON_FORK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 5.37a2.25 2.25 0 1 0-1.5 0v.88A2.25 2.25 0 0 0 5.75 8.5h1.5v2.13a2.25 2.25 0 1 0 1.5 0V8.5h1.5a2.25 2.25 0 0 0 2.25-2.25v-.88a2.25 2.25 0 1 0-1.5 0v.88a.75.75 0 0 1-.75.75h-4.5A.75.75 0 0 1 5 6.25v-.88z"/></svg>';

  var grid = $('#projects-grid'), filters = $('#filters');
  var allProjects = [];

  function demoUrl(r) {
    var h = safeUrl(r.homepage);
    if (h) return h;
    if (r.has_pages) return 'https://' + USER + '.github.io/' + encodeURIComponent(r.name) + '/';
    return '';
  }

  function card(r) {
    var featured = (r.topics || []).indexOf(FEATURED_TOPIC) !== -1;
    var topics = (r.topics || []).filter(function (t) { return t !== FEATURED_TOPIC; }).slice(0, 5);
    var demo = demoUrl(r);
    var updated = new Date(r.pushed_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
    return '<article class="card project-card">' +
      '<div class="project-top"><h3><a href="' + esc(r.html_url) + '" target="_blank" rel="noopener">' + esc(prettyName(r.name)) + '</a></h3>' +
      (featured ? '<span class="badge">Featured</span>' : '') + '</div>' +
      '<p>' + esc(r.description || 'No description yet.') + '</p>' +
      (topics.length ? '<ul class="chips small">' + topics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="project-meta">' +
        (r.language ? '<span><i class="lang-dot" style="background:' + langColor(r.language) + '"></i>' + esc(r.language) + '</span>' : '') +
        '<span title="Stars">' + ICON_STAR + r.stargazers_count + '</span>' +
        '<span title="Forks">' + ICON_FORK + r.forks_count + '</span>' +
        '<span title="Last update">Updated ' + esc(updated) + '</span>' +
      '</div>' +
      '<div class="project-links">' +
        (demo ? '<a class="demo" href="' + esc(demo) + '" target="_blank" rel="noopener">Live demo ↗</a>' : '') +
        '<a href="' + esc(r.html_url) + '" target="_blank" rel="noopener">Source code</a>' +
      '</div></article>';
  }

  var showOthers = false, currentLang = 'All';
  function isFeatured(r) { return (r.topics || []).indexOf(FEATURED_TOPIC) !== -1; }

  function render(lang) {
    currentLang = lang;
    var list = lang === 'All' ? allProjects : allProjects.filter(function (r) { return r.language === lang; });
    // Once tagged projects exist, other repos stay behind a toggle.
    var hasFeatured = allProjects.some(isFeatured);
    var hiddenCount = 0;
    if (hasFeatured && !showOthers) {
      hiddenCount = list.filter(function (r) { return !isFeatured(r); }).length;
      list = list.filter(isFeatured);
    }
    var more = hiddenCount ? '<div class="more-wrap"><button type="button" class="btn btn-ghost" id="show-others">Show ' +
      hiddenCount + ' other repositor' + (hiddenCount === 1 ? 'y' : 'ies') + '</button></div>' : '';
    grid.innerHTML = list.length ? list.map(card).join('') + more : more ||
      '<div class="card notice"><strong>New projects are on the way.</strong>Check back soon, or browse <a href="https://github.com/' + USER + '" target="_blank" rel="noopener">my GitHub</a>.</div>';
  }

  grid.addEventListener('click', function (e) {
    if (e.target.id === 'show-others') { showOthers = true; render(currentLang); }
  });

  function buildFilters() {
    var langs = [];
    allProjects.forEach(function (r) { if (r.language && langs.indexOf(r.language) === -1) langs.push(r.language); });
    if (langs.length < 2) { filters.hidden = true; return; }
    filters.innerHTML = ['All'].concat(langs).map(function (l, i) {
      return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-lang="' + esc(l) + '">' + esc(l) + '</button>';
    }).join('');
    filters.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $$('button', filters).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      render(b.getAttribute('data-lang'));
    });
  }

  function showError() {
    filters.hidden = true;
    grid.innerHTML = '<div class="card notice"><strong>Couldn\'t load projects from GitHub right now.</strong>' +
      'This can happen if the GitHub API rate limit is reached. Please see them directly on ' +
      '<a href="https://github.com/' + USER + '?tab=repositories" target="_blank" rel="noopener">github.com/' + USER + '</a>.</div>';
    $('#lang-legend').innerHTML = '<li class="muted">Language data unavailable right now.</li>';
  }

  /* ---------- Language breakdown & skills ---------- */
  function renderLanguages(totals) {
    var entries = Object.keys(totals).map(function (k) { return [k, totals[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; });
    var sum = entries.reduce(function (s, e) { return s + e[1]; }, 0);
    if (!sum) { $('#lang-legend').innerHTML = '<li class="muted">No language data yet.</li>'; return; }
    // Keep the top 7, fold the rest into "Other".
    var top = entries.slice(0, 7), rest = entries.slice(7).reduce(function (s, e) { return s + e[1]; }, 0);
    if (rest) top.push(['Other', rest]);
    $('#lang-bar').innerHTML = top.map(function (e) {
      return '<span style="width:' + (e[1] / sum * 100).toFixed(2) + '%;background:' + langColor(e[0]) + '" title="' + esc(e[0]) + '"></span>';
    }).join('');
    $('#lang-legend').innerHTML = top.map(function (e) {
      return '<li><i class="lang-dot" style="background:' + langColor(e[0]) + '"></i>' + esc(e[0]) +
        ' <span class="muted">' + (e[1] / sum * 100).toFixed(1) + '%</span></li>';
    }).join('');
    $('#lang-bar').setAttribute('aria-label', 'Language breakdown: ' + top.map(function (e) {
      return e[0] + ' ' + (e[1] / sum * 100).toFixed(1) + '%';
    }).join(', '));

    // Add any language from the repos that isn't listed in Skills yet.
    var ul = $('#skill-languages');
    var have = $$('li', ul).map(function (li) { return li.textContent.toLowerCase(); });
    entries.forEach(function (e) {
      if (have.indexOf(e[0].toLowerCase()) === -1 && e[1] / sum > 0.01) {
        var li = document.createElement('li'); li.textContent = e[0]; ul.appendChild(li);
        have.push(e[0].toLowerCase());
      }
    });
  }

  function loadLanguages(repos) {
    // Per-repo language bytes; capped to stay well under the API rate limit.
    var subset = repos.slice(0, 15);
    return Promise.all(subset.map(function (r) {
      return cachedJson(r.languages_url, 60 * 60 * 1000).catch(function () {
        var o = {}; if (r.language) o[r.language] = r.size || 1; return o;
      });
    })).then(function (results) {
      var totals = {};
      results.forEach(function (obj) { Object.keys(obj).forEach(function (k) { totals[k] = (totals[k] || 0) + obj[k]; }); });
      renderLanguages(totals);
    });
  }

  cachedJson(API + '/users/' + USER + '/repos?per_page=100&sort=pushed', CACHE_MS)
    .then(function (repos) {
      if (!Array.isArray(repos)) throw new Error('Unexpected response');
      var pub = repos.filter(function (r) { return !r.fork && !r.private && !r.archived && !EXCLUDE.test(r.name); });

      $('#repo-count').textContent = pub.length;

      var ps = pub.filter(function (r) { return r.name === 'problem-solving'; })[0];
      if (ps && ps.description) $('#ps-desc').textContent = ps.description;
      if (ps && safeUrl(ps.homepage)) $('#ps-demo').href = safeUrl(ps.homepage);

      allProjects = pub.filter(function (r) { return HIDDEN.indexOf(r.name) === -1; })
        .sort(function (a, b) {
          var fa = (a.topics || []).indexOf(FEATURED_TOPIC) !== -1 ? 1 : 0;
          var fb = (b.topics || []).indexOf(FEATURED_TOPIC) !== -1 ? 1 : 0;
          if (fa !== fb) return fb - fa;
          if (b.stargazers_count !== a.stargazers_count) return b.stargazers_count - a.stargazers_count;
          return new Date(b.pushed_at) - new Date(a.pushed_at);
        });

      buildFilters();
      render('All');
      return loadLanguages(pub.filter(function (r) { return r.name !== USER + '.github.io' && r.name !== USER; }));
    })
    .catch(showError);
})();
