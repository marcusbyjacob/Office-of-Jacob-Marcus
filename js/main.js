/* Builds the page from content/site.json and content/projects.json,
   then runs the navigation / gallery behaviour. You should not need to edit this file. */
(function () {
  'use strict';

  var MIN_ROWS = 7;   // rows per column in the desktop project index (grows automatically if needed)
  var MAX_COLS = 5;   // columns in the desktop project index
  var DEFAULT_RATIO = '17/22';
  var filterHandler = null;   // set by init(); called when the All Work / Client Work toggle is used

  function isClient(p) {      // a project is client work if its "workType" is "Client Work"
    return String(p.workType || '').trim().toLowerCase() === 'client work';
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fail(msg) {
    if (location.protocol === 'file:') {
      msg += ' (Opening index.html straight from your computer does not work. Preview the site on GitHub Pages, or see "Previewing on your computer" in the README.)';
    }
    document.body.appendChild(el('div', 'error', msg));
    if (window.console) console.error(msg);
  }

  function load(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load ' + path + ' (status ' + r.status + ').');
      return r.text();
    }).then(function (text) {
      try { return JSON.parse(text); }
      catch (e) {
        var m = /position (\d+)/.exec(e.message), where = '';
        if (m) {
          var at = +m[1];
          where = ' Near: ' + text.slice(Math.max(0, at - 45), at).replace(/\s+/g, ' ') + ' <<< PROBLEM HERE >>> ' + text.slice(at, at + 45).replace(/\s+/g, ' ') + '.';
        }
        throw new Error('There is a typo in ' + path + ': ' + e.message + '.' + where + ' Check for a missing or extra comma, or a missing quote mark.');
      }
    });
  }

  var layoutApi = null;   // filled in by init(); keeps the scroll position steady when a panel changes size

  function fitPanel(panel, img) {   // size the frame to the image's own shape once it has loaded
    var r = img.naturalWidth / img.naturalHeight;
    if (!isFinite(r) || r <= 0) return;
    var before = layoutApi && layoutApi.measure(panel);
    panel.style.setProperty('--r', r.toFixed(5));
    if (layoutApi) layoutApi.after(panel, before);
  }

  function loadOptional(path) {   // content/images.json is made by scripts/make-image-list.py; fine if it's missing
    return fetch(path, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  }

  function loadProjects() {   // content/sheet-data.json (from the Google Sheet) wins; projects.json is the fallback
    return loadOptional('content/sheet-data.json').then(function (d) {
      return (d && Array.isArray(d.groups)) ? d : load('content/projects.json');
    });
  }

  function cleanRatio(v) {
    if (v == null || v === '') return DEFAULT_RATIO;
    var s = String(v).trim().replace(':', '/');
    if (/^\d+(\.\d+)?(\s*\/\s*\d+(\.\d+)?)?$/.test(s)) return s;
    if (window.console) console.warn('Ignoring unreadable ratio "' + v + '". Use a form like "4/3".');
    return DEFAULT_RATIO;
  }

  /* ---------- landing text ---------- */
  function renderSite(site) {
    document.getElementById('bio').textContent = site.bio || '';
    var c = document.getElementById('contact');
    if (site.email) {
      var m = el('a', null, site.email);
      m.href = 'mailto:' + site.email;
      c.appendChild(m);
    }
    [site.instagram, site.resume].forEach(function (x) {
      if (!x || !x.label || !x.url) return;
      var a = el('a', null, x.label);
      a.href = x.url; a.target = '_blank'; a.rel = 'noopener';
      c.appendChild(a);
    });
  }

  /* ---------- project index ---------- */
  function buildColumns(groups) {
    for (var rows = MIN_ROWS; ; rows++) {
      var cols = [];
      groups.forEach(function (g, gi) {
        var rest = g.projects.slice(), first = true;
        while (first || rest.length) {
          cols.push({ head: first ? g.label : null, groupStart: first && gi > 0, items: rest.splice(0, first ? rows - 1 : rows) });
          first = false;
        }
      });
      if (cols.length <= MAX_COLS || rows > 60) return cols;
    }
  }

  function buildFilter() {
    var box = el('div', 'filter');
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-label', 'Filter work');
    [['all', 'All Work'], ['client', 'Client Work']].forEach(function (o) {
      var b = el('button', null, o[1]);
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.filter = o[0];
      b.addEventListener('click', function () { if (filterHandler) filterHandler(o[0]); });
      box.appendChild(b);
    });
    return box;
  }

  function renderIndex(groups, mode) {
    var lists = document.getElementById('lists');
    var box = lists.querySelector('.filter');
    if (!box) { box = buildFilter(); lists.appendChild(box); }
    [].slice.call(lists.querySelectorAll('ul')).forEach(function (u) { lists.removeChild(u); });
    [].slice.call(box.querySelectorAll('button')).forEach(function (b) {
      b.setAttribute('aria-checked', b.dataset.filter === mode ? 'true' : 'false');
    });

    var shown = groups.map(function (g) {   // in Client Work mode, keep only client projects (and drop empty groups)
      return { label: g.label, projects: g.projects.filter(function (p) { return mode !== 'client' || isClient(p); }) };
    }).filter(function (g) { return g.projects.length; });

    buildColumns(shown).forEach(function (col) {
      var ul = el('ul', col.groupStart ? 'gs' : null);
      if (col.head) {
        var h = el('li', 'head');
        h.appendChild(el('span', null, col.head));
        ul.appendChild(h);
      }
      col.items.forEach(function (p) {
        var li = el('li');
        var a = el('a', null, p.title);
        a.href = '#' + p.slug; a.dataset.slug = p.slug;
        li.appendChild(a); ul.appendChild(li);
      });
      lists.appendChild(ul);
    });
  }

  /* ---------- gallery ---------- */
  function detail(d) {
    var span = el('span');
    if (d && typeof d === 'object') {
      if (d.url) {
        var a = el('a', null, d.text || d.url);
        a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
        span.appendChild(a);
      } else span.textContent = d.text || '';
    } else span.textContent = d == null ? '' : d;
    return span;
  }

  function renderGallery(groups, auto) {
    var track = document.getElementById('track');
    groups.forEach(function (g) {
      g.projects.forEach(function (p) {
        var sec = el('section', 'sec');
        sec.dataset.slug = p.slug;
        sec.dataset.client = isClient(p) ? '1' : '0';
        sec.setAttribute('aria-label', p.title);

        var copy = el('div', 'copy');
        copy.appendChild(el('p', null, p.description || ''));
        if (p.details && p.details.length) {
          var meta = el('p', 'meta');
          p.details.forEach(function (d) { meta.appendChild(detail(d)); });
          copy.appendChild(meta);
        }
        sec.appendChild(copy);

        var imgs = (p.images && p.images.length) ? p.images : (auto[p.slug] || []);   // a list in projects.json wins; otherwise use the folder's contents
        if (!imgs.length) {                       // no images yet: three checkerboard placeholders
          for (var i = 0; i < 3; i++) sec.appendChild(el('div', 'panel ph'));
        } else {
          imgs.forEach(function (item, n) {
            var o = typeof item === 'string' ? { file: item } : item;
            var panel = el('div', 'panel');
            panel.style.setProperty('--r', cleanRatio(o.ratio));
            var img = new Image();
            img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
            img.alt = o.alt || (p.title + ', image ' + (n + 1));
            if (!o.ratio) img.addEventListener('load', function () { fitPanel(panel, img); });
            img.src = 'images/' + p.slug + '/' + encodeURI(o.file);
            panel.appendChild(img);
            sec.appendChild(panel);
          });
        }
        track.appendChild(sec);
      });
    });
  }

  function validate(data) {
    if (!data || !Array.isArray(data.groups)) throw new Error('content/projects.json needs a "groups" list at the top level.');
    var seen = {};
    data.groups.forEach(function (g) {
      if (!Array.isArray(g.projects)) throw new Error('A group in content/projects.json is missing its "projects" list.');
      g.projects.forEach(function (p, i) {
        if (!p.title || !p.slug) throw new Error('Project number ' + (i + 1) + ' in group "' + g.label + '" needs both a "title" and a "slug".');
        if (!/^[a-z0-9-]+$/.test(p.slug)) throw new Error('The slug "' + p.slug + '" may only use lowercase letters, numbers and hyphens.');
        if (seen[p.slug]) throw new Error('The slug "' + p.slug + '" is used twice. Each project needs its own.');
        seen[p.slug] = 1;
      });
    });
  }

  /* ---------- navigation and gallery behaviour ---------- */
  function init(groups) {
    var body = document.body, top = document.querySelector('.top'), btn = document.querySelector('.dd'),
        landing = document.getElementById('landing'), gallery = document.getElementById('gallery'),
        track = document.getElementById('track'), lists = document.getElementById('lists'),
        secs = [].slice.call(track.querySelectorAll('.sec')),
        mq = window.matchMedia('(max-width:700px)'), activeLink = null, mode = 'all', currentSlug = null;

    function vert() { return mq.matches; }
    function find(slug) { return secs.filter(function (s) { return s.dataset.slug === slug; })[0]; }
    function vis() { return secs.filter(function (s) { return !s.hidden; }); }   // sections not hidden by the filter
    function links() { return [].slice.call(lists.querySelectorAll('a')); }
    function start(s) { return vert() ? s.offsetTop : s.offsetLeft; }
    function size(s) { return vert() ? s.offsetHeight : s.offsetWidth; }
    function view() { return vert() ? track.clientHeight : track.clientWidth; }
    function pos() { return vert() ? track.scrollTop : track.scrollLeft; }
    function setPos(v) { if (vert()) track.scrollTop = v; else track.scrollLeft = v; }
    function padS() { var c = getComputedStyle(track); return parseFloat(vert() ? c.paddingTop : c.paddingLeft) || 0; }
    function showView(v) { body.dataset.view = v; landing.hidden = v !== 'landing'; gallery.hidden = v !== 'gallery'; }
    function setOpen(o) { top.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); label(activeLink); }

    function pad() {   // lets the last visible section scroll all the way to the start position
      track.style.paddingRight = ''; track.style.paddingBottom = '';
      var v = vis(); if (!v.length) return;
      var p = Math.max(0, view() - padS() - size(v[v.length - 1]));
      track.style[vert() ? 'paddingBottom' : 'paddingRight'] = p + 'px';
    }

    function label(a) {   // dropdown button: current project when closed, "Work" otherwise
      activeLink = a;
      var show = a && !top.classList.contains('open');
      btn.textContent = show ? a.textContent : 'Work';
      btn.classList.toggle('on', !!show);
    }

    function sync() {     // highlight the project currently on screen
      var v = vis(); if (!v.length) return;
      var probe = pos() + view() * 0.25, cur = v[0];
      v.forEach(function (s) { if (start(s) <= probe) cur = s; });
      var slug = cur.dataset.slug, active = null;
      currentSlug = slug;
      links().forEach(function (a) { var on = a.dataset.slug === slug; a.classList.toggle('on', on); if (on) active = a; });
      label(active);
      try { if (location.hash !== '#' + slug) history.replaceState(null, '', '#' + slug); } catch (e) {}
    }

    function applyFilter(m) {   // hide/show gallery sections and rebuild the project list
      mode = m;
      secs.forEach(function (s) { s.hidden = m === 'client' && s.dataset.client !== '1'; });
      renderIndex(groups, mode);
    }

    function go(slug) {
      var s = find(slug); if (!s) return;
      if (s.hidden) applyFilter('all');   // e.g. a link to a project the current filter hides
      showView('gallery'); pad(); setPos(start(s) - padS()); sync();
    }

    function route() {
      var h = location.hash.slice(1);
      if (h && find(h)) go(h);
      else { showView('landing'); links().forEach(function (a) { a.classList.remove('on'); }); label(null); }
    }

    filterHandler = function (m) {
      if (m === mode) return;
      applyFilter(m);
      if (gallery.hidden) { label(null); return; }
      var cur = find(currentSlug), v = vis();
      var target = (cur && !cur.hidden) ? cur : v[0];   // stay on the same project if the filter keeps it
      if (target) go(target.dataset.slug);
      else { showView('landing'); label(null); }
    };

    function push() {     // on the mobile landing page the open list pushes the content down
      var m = parseFloat(getComputedStyle(lists).marginTop) || 0;
      document.documentElement.style.setProperty('--push', (lists.offsetHeight ? lists.offsetHeight + m : 0) + 'px');
    }

    btn.addEventListener('click', function () { setOpen(!top.classList.contains('open')); });
    lists.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a') : null;
      if (a && a.dataset.slug) { setOpen(false); go(a.dataset.slug); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

    var raf = 0;
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; sync(); });
    });
    track.addEventListener('wheel', function (e) {   // desktop: a mouse wheel scrolls the gallery sideways
      if (vert()) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        track.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
        e.preventDefault();
      }
    }, { passive: false });

    layoutApi = {
      measure: function (pn) { return { start: start(pn), size: size(pn) }; },
      after: function (pn, b) {
        if (gallery.hidden) return;
        var d = size(pn) - b.size;
        pad();
        if (d && b.start + b.size <= pos() + 1) setPos(pos() + d);   // panel is off-screen before the view: don't let the view jump
      }
    };

    window.addEventListener('hashchange', function () { setOpen(false); route(); });
    window.addEventListener('resize', function () { if (!gallery.hidden) pad(); });
    mq.addEventListener('change', function () { setOpen(false); route(); });
    if (window.ResizeObserver) new ResizeObserver(push).observe(lists);

    route();
  }

  Promise.all([load('content/site.json'), loadProjects(), loadOptional('content/images.json')]).then(function (r) {
    validate(r[1]);
    renderSite(r[0]);
    renderIndex(r[1].groups, 'all');
    renderGallery(r[1].groups, r[2] || {});
    init(r[1].groups);
  }).catch(function (e) { fail(e.message); });
})();
