  function renderTab(name) {
    if (name === 'shows') renderShows();
    else if (name === 'pools') renderPools();
    else renderSearch();
  }

  // ---------- start from whatever booru page the bookmarklet was opened on ----------
  // On a post page, that post's tags are loaded in as search chips; on a
  // search/listing page, the page's own search is carried over and run. Done
  // before first render so the Search tab opens already filled in, instead of
  // making the person retype what they were just looking at.
  var pageSearchTags = null;   // listing / post page: tags to search immediately
  var pagePostId = null;       // post page without a readable tag sidebar: post whose tags to look up

  // A post's animator, show and character tags (in that order, at most 6), taken from the tag sidebar
  // of the post page. Only these are used for a starting search: matching needs every tag, and a post's
  // full set (animated, effects, smears…) matches nothing but that one post.
  function postPageIdentityTags() {
    var out = [[], [], []];
    try {
      var items = document.querySelectorAll('#tag-sidebar li');
      for (var i = 0; i < items.length; i++) {
        var li = items[i];
        var tm = /tag-type-(artist|copyright|character)\b/.exec(li.className || '');
        if (!tm) continue;
        var name = li.getAttribute('data-name');
        if (!name) {
          var links = li.getElementsByTagName('a');
          name = links.length ? links[links.length - 1].textContent : '';
          if (links.length > 1) name = links[1].textContent;
        }
        name = (name || '').trim().replace(/\s+/g, '_').toLowerCase();
        if (name) out[tm[1] === 'artist' ? 0 : tm[1] === 'copyright' ? 1 : 2].push(name);
      }
    } catch (e) { /* convenience only */ }
    return out[0].concat(out[1], out[2]).slice(0, 6);
  }
  (function readPageContext() {
    try {
      var path = location.pathname;
      var m = /^\/post\/show\/(\d+)/.exec(path);
      if (m) {
        pagePostId = m[1];
        // The page's own tag sidebar already says which tags are the animator, show and characters, so
        // read them from there: instant, no request, and no wait for the tag dictionary to download.
        pageSearchTags = postPageIdentityTags();
        if (pageSearchTags.length) pagePostId = null; // nothing more to look up
        else pageSearchTags = null;
        return;
      }
      if (path === '/post' || path === '/post/' || path.indexOf('/post/index') === 0) {
        var raw = new URLSearchParams(location.search).get('tags') || '';
        var tokens = safeFilter(raw.split(/\s+/), function (t) { return !!t; });
        var keep = [];
        tokens.forEach(function (t) {
          var om = /^order:(.+)$/.exec(t);
          if (om) {
            // Carry over the page's sort if the dropdown supports it; drop
            // any other order: token so it can't linger as a bogus tag chip.
            if (/^(score|score_asc|id|random)$/.test(om[1])) searchState.order = om[1];
            else if (om[1] === 'date') searchState.order = 'date';
            return;
          }
          keep.push(t);
        });
        if (keep.length) pageSearchTags = keep;
      }
    } catch (e) { /* page context is a convenience — never block startup on it */ }
  })();
  if (pageSearchTags) searchState.tags = pageSearchTags.slice();

  renderTab('search');
  panel.style.display = 'flex';
  if (pageSearchTags) runSearch();
  if (pagePostId) {
    // No usable tag sidebar on this page: look the post up and sort its tags by type with the tag
    // dictionary (which can take a moment the first time). Same idea — start on its animator, show
    // and characters, and search them.
    Promise.all([
      getJSON('/post.json?limit=1&tags=' + encodeURIComponent('id:' + pagePostId)),
      ensureTagTypes()
    ]).then(function (res) {
      var post = res[0] && res[0][0];
      var types = res[1] || {};
      if (!post || !post.tags || searchState.tags.length) return; // nothing found, or the person already started typing
      var all = safeFilter(post.tags.split(/\s+/), function (t) { return !!t; });
      var buckets = [[], [], []];
      all.forEach(function (t) {
        var ty = types[t];
        if (ty === 1) buckets[0].push(t); else if (ty === 3) buckets[1].push(t); else if (ty === 4) buckets[2].push(t);
      });
      var keep = buckets[0].concat(buckets[1], buckets[2]).slice(0, 6);
      if (!keep.length || !body.querySelector('#sk-search-view')) return; // nothing to go on, or the person left the Search tab
      searchState.tags = keep;
      renderChips();
      searchNow(false);
    }).catch(function () { /* convenience only — fail silently */ });
  }
  // Warms the tag-dictionary cache in the background so chip colors are
  // usually already available by the time someone actually adds a tag,
  // rather than only fetching reactively the first time it's needed.
  ensureTagTypes().then(function () { renderChips(); });
