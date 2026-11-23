  // ===========================================================================
  // Export Composer
  //
  // One modal for building a pool export. The centrepiece is a live preview
  // that draws the real layout — the actual thumbnails in the actual cells,
  // numbered, with each clip's real label text where it will land — so the
  // person arranges the thing itself instead of filling in a form about it.
  // Everything is visible at once: five aligned settings rows under the
  // preview, the clip list beside it (reorder by dragging, open a row for
  // trim / custom text / duplicate / remove). No panel toggles, no sub-screens.
  //
  // onStart(cfg) receives exactly what performGridExport needs.
  // ===========================================================================
  var COMPOSER_MAX_MUSIC = 5;

  // ---------- Export Composer: static pieces ----------
  // Pure helpers and the window markup, kept out of openExportComposer so that
  // function is only the interactive part.

  // A segmented control (one row of mutually exclusive buttons).
  function composerSeg(key, opts) {
    var h = '<span class="sk-xc-seg" data-seg="' + key + '">';
    for (var i = 0; i < opts.length; i++) h += '<button type="button" data-v="' + opts[i][0] + '">' + opts[i][1] + '</button>';
    return h + '</span>';
  }

  // Human name for a label position given as fractions of the free room
  // (0,1 = bottom-left). Anything off the 3x3 snap points is "custom position".
  function labelPosName(labelPos) {
    var fx = labelPos.fx, fy = labelPos.fy;
    var xs = fx === 0 ? 'left' : fx === 1 ? 'right' : fx === 0.5 ? 'centre' : null;
    var ys = fy === 0 ? 'top' : fy === 1 ? 'bottom' : fy === 0.5 ? 'middle' : null;
    if (!xs || !ys) return 'custom position';
    if (xs === 'centre' && ys === 'middle') return 'centre';
    if (xs === 'centre') return ys + ' centre';
    if (ys === 'middle') return 'middle ' + xs;
    return ys + ' ' + xs;
  }

  function pct(f) { return (Math.round(f * 10000) / 100) + '%'; }

  function composerMarkup(poolName) {
    var seg = composerSeg;
    return '<div class="sk-media-box sk-xc-box" role="dialog" aria-label="Export clips">' +
        '<div class="sk-media-top"><span class="sk-xc-title">Export <span>' + esc(poolName) + '</span></span>' +
          '<span class="sk-media-close" data-close style="margin-left:auto" title="close (Esc)">&times;</span></div>' +
        '<div class="sk-xc-body">' +
          '<div class="sk-xc-left">' +
            '<div class="sk-xc-stage" id="xc-stage"><div class="sk-xc-canvas" id="xc-canvas"></div></div>' +
            '<div class="sk-xc-player" id="xc-player">' +
              '<button class="sk-nav-btn" id="xc-play" type="button" title="play the result as it will export (muted preview; Space also plays and pauses)">&#9654; Play preview</button>' +
              '<div class="sk-xc-bar" id="xc-bar" title="click to jump"><i id="xc-barfill"></i></div>' +
              '<span class="sk-xc-time" id="xc-time"></span>' +
              '<div class="sk-xc-frames" id="xc-frames">' +
                '<button class="sk-frame-btn" data-step="-24" type="button" title="back 1 second (24 frames)">&laquo;</button>' +
                '<button class="sk-frame-btn" data-step="-10" type="button" title="back 10 frames (Shift + &larr;)">&lsaquo;&lsaquo;</button>' +
                '<button class="sk-frame-btn" data-step="-1" type="button" title="previous frame ( , or &larr; )">&lsaquo;</button>' +
                '<span class="sk-xc-fcount" id="xc-fcount" title="frame of the exported video (24 frames a second)"></span>' +
                '<button class="sk-frame-btn" data-step="1" type="button" title="next frame ( . or &rarr; )">&rsaquo;</button>' +
                '<button class="sk-frame-btn" data-step="10" type="button" title="forward 10 frames (Shift + &rarr;)">&rsaquo;&rsaquo;</button>' +
                '<button class="sk-frame-btn" data-step="24" type="button" title="forward 1 second (24 frames)">&raquo;</button>' +
              '</div>' +
            '</div>' +
            '<div class="sk-xc-film" id="xc-film" style="display:none"></div>' +
            '<div class="sk-xc-hint" id="xc-hint"></div>' +
            '<div class="sk-xc-set">' +
              '<div class="sk-xc-line"><span class="k">Layout</span>' +
                seg('format', [['grid', 'Grid'], ['serial', 'Back to back']]) + ' ' +
                seg('orientation', [['landscape', 'Landscape'], ['portrait', 'Portrait']]) + '</div>' +
              '<div class="sk-xc-line" data-gridonly><span class="k">First clip</span>' +
                seg('featured', [['no', 'Same size'], ['yes', 'Featured']]) + '</div>' +
              '<div class="sk-xc-line" data-gridonly><span class="k">Shorter clips</span>' +
                seg('loopMode', [['replay', 'Replay'], ['stop', 'Hold last frame']]) + '</div>' +
              '<div class="sk-xc-line"><span class="k">Labels</span>' +
                seg('labels', [['off', 'Off'], ['on', 'Animator names']]) +
                '<span id="xc-style-wrap"> ' + seg('labelStyle', [['outline', 'Outline'], ['box', 'Box']]) + '</span></div>' +
              '<div class="sk-xc-line" id="xc-posline"><span class="k">Label position</span>' +
                '<span class="sk-xc-pos" id="xc-pos"></span>' +
                '<span class="sk-xc-poshint" id="xc-poshint">or drag the label in the preview</span></div>' +
              '<div class="sk-xc-line" id="xc-music-line"><span class="k">Music <span class="sk-mad-tag">Sakuga MAD</span></span>' +
                '<span class="sk-xc-tracks" id="xc-tracks"></span>' +
                '<button class="sk-nav-btn" id="xc-addaudio" type="button">+ Add audio</button>' +
                '<span id="xc-musicloop-wrap"> ' + seg('musicLoop', [['once', 'Play once'], ['loop', 'Loop']]) + '</span>' +
                '<input type="file" id="xc-audiofile" accept="audio/*" multiple style="display:none"></div>' +
              '<div class="sk-xc-cap" id="xc-music-cap"></div>' +
            '</div>' +
          '</div>' +
          '<div class="sk-xc-right">' +
            '<div class="sk-xc-listhead"><span>Clips <b id="xc-count"></b></span>' +
              '<span class="sk-xc-listctl">' +
                '<button class="sk-nav-btn" id="xc-addlocal" type="button" title="add video files from your computer (or drop them on the list)">+ Local clips</button>' +
                '<select class="sk-select" id="xc-add"></select></span></div>' +
            '<div class="sk-xc-cap" id="xc-localmsg" style="display:none"></div>' +
            '<div class="sk-xc-list" id="xc-list"></div>' +
            '<input type="file" id="xc-localfile" accept="video/*,.mkv,.mov,.mp4,.m4v,.webm,.avi" multiple style="display:none">' +
          '</div>' +
        '</div>' +
        '<div class="sk-xc-foot">' +
          '<span class="sk-xc-sum" id="xc-sum"></span>' +
          '<button class="sk-xc-reset" id="xc-reset" type="button" title="forget the saved setup for this pool and begin again">Start over</button>' +
          '<button class="sk-nav-btn" data-close type="button">Close</button>' +
          '<button class="sk-btn" id="xc-go" type="button">Export</button>' +
        '</div>' +
      '</div>';
  }

  // The setup of each pool's last export window (order, trims, labels, layout, music, local clips), kept for
  // as long as the page stays open, so closing the window or finishing an export and coming back picks up
  // where it was left. "Start over" clears it.
  var composerMemory = {};

  function openExportComposer(pool, videoPosts, onStart) {
    var memKey = String(pool.id);
    var st = {
      format: 'grid',            // 'grid' | 'serial'
      orientation: 'landscape',
      featured: false,           // first clip larger above the rest (grid only)
      loopMode: 'replay',        // 'replay' | 'stop'
      labelsOn: false,
      labelStyle: 'outline',     // 'outline' | 'box'
      labelPos: { fx: 0, fy: 1 },// fractions of the free room inside a clip; 0,1 = bottom-left
      musicFiles: [],
      musicLoop: false,
      clips: [],                 // [{post, instId}]
      trims: {},                 // instId -> {start, end}
      overrides: {},             // instId -> custom label text
      expanded: null,            // instId of the open row
      focus: null                // instId shown in the frame in Back to back mode
    };
    var nextInst = 0;
    function mk(post) { return { post: post, instId: 'inst' + (nextInst++) }; }
    st.clips = safeMap(videoPosts.slice(0, MAX_GRID_CLIPS), mk);
    var restored = false;
    (function restoreMemory() {
      var m = composerMemory[memKey];
      if (!m) return;
      var current = {};
      videoPosts.forEach(function (p) { current[p.id] = p; });
      var kept = [], have = {};
      m.clips.forEach(function (c) {
        var post = c.post.local ? c.post : current[c.post.id]; // booru clips: use the pool's own copy; skip ones since removed from it
        if (!post) return;
        kept.push({ post: post, instId: c.instId });
        have[post.id] = true;
      });
      videoPosts.forEach(function (p) {
        if (!have[p.id] && !m.known[p.id]) kept.push(mk(p)); // added to the pool since last time
      });
      if (kept.length < 1) return;
      ['format', 'orientation', 'featured', 'loopMode', 'labelsOn', 'labelStyle', 'musicLoop'].forEach(function (k) { st[k] = m.st[k]; });
      st.labelPos = { fx: m.st.labelPos.fx, fy: m.st.labelPos.fy };
      st.musicFiles = m.st.musicFiles.slice();
      st.clips = kept;
      kept.forEach(function (c) {
        if (m.st.trims[c.instId]) st.trims[c.instId] = m.st.trims[c.instId];
        if (m.st.overrides[c.instId] != null) st.overrides[c.instId] = m.st.overrides[c.instId];
      });
      st.focus = kept[0].instId;
      nextInst = m.nextInst;
      restored = true;
    })();

    var backdrop = document.createElement('div');
    backdrop.className = 'sk-media-backdrop';
    backdrop.innerHTML = composerMarkup(pool.name);

    function $(sel) { return backdrop.querySelector(sel); }
    var stageEl = $('#xc-stage'), canvasEl = $('#xc-canvas'), listEl = $('#xc-list'), filmEl = $('#xc-film'), boxEl = $('.sk-xc-box');
    var tagsReady = false;

    // ---------- derived layout ----------
    function effectiveMode() { return st.format === 'grid' && st.featured && st.clips.length >= 3 ? 'stretch' : 'center'; }
    function frameInfo() { return computeFrame(st.format, st.orientation, effectiveMode(), st.clips.length); }
    function posName() { return labelPosName(st.labelPos); }

    // ---------- preview ----------
    // The order on screen right now: the in-flight drag order while one is
    // happening, otherwise the committed one.
    function liveIds() {
      return drag && drag.live ? drag.live : safeMap(st.clips, function (c) { return c.instId; });
    }
    function focusInst() {
      for (var i = 0; i < st.clips.length; i++) if (st.clips[i].instId === st.focus) return st.clips[i];
      return st.clips[0];
    }
    function renderFilm() {
      var show = st.format === 'serial' && st.clips.length > 0;
      filmEl.style.display = show ? 'flex' : 'none';
      filmEl.className = 'sk-xc-film' + (st.orientation === 'portrait' ? ' port' : '');
      if (!show) { filmEl.innerHTML = ''; return; }
      var fi = focusInst();
      filmEl.innerHTML = safeMap(st.clips, function (c, i) {
        return '<div class="sk-xc-fr' + (c === fi ? ' on' : '') + '" data-inst="' + c.instId + '" title="' + esc(rowName(c.post)) + '">' +
          '<img src="' + esc(c.post.preview_url || '') + '" alt="" draggable="false"><span class="sk-xc-frn">' + (i + 1) + '</span></div>';
      }).join('');
    }
    // ---------- live preview ----------
    // Plays the result as it will be exported: every clip in its cell at once (Grid) or one after another
    // (Back to back), each within its trim range, with the labels and layout on top. It runs the same
    // timeline the export uses — in Grid mode the whole thing lasts as long as the longest clip, and shorter
    // ones replay or hold their last frame per the setting — and loops. It's a muted preview: the browser
    // plays the clips directly, so sync is close rather than frame-exact, but the cuts are the real ones.
    var EXPORT_FPS = 24; // the export's frame rate (performGridExport's fps=24), so a step here is a step in the result
    var SEEK_EPS = 0.01; // paused seeks aim just inside the frame so rounding can't land on the one before
    var pv = { state: 'off', token: 0, raf: 0, t: 0, t0: 0, L: 0, spans: [], cum: [], jobs: [], idx: 0 };

    function spanFor(inst) {
      return clipDuration(inst.post).then(function (dur) {
        var tr = st.trims[inst.instId];
        var start = tr ? tr.start : 0;
        var end = tr ? (dur > 0 ? Math.min(tr.end, dur) : tr.end) : dur;
        if (!(end > start)) end = start + 0.1;
        return { start: start, end: end, d: Math.max(0.1, end - start) };
      });
    }
    function updatePlayerUI() {
      var btn = $('#xc-play');
      btn.innerHTML = pv.state === 'playing' ? '&#10074;&#10074; Pause' : '&#9654; Play preview';
      $('#xc-player').style.display = st.clips.length ? 'flex' : 'none';
      var L = pv.L || 0;
      $('#xc-barfill').style.width = (L > 0 ? Math.min(100, pv.t / L * 100) : 0) + '%';
      $('#xc-time').textContent = pv.state === 'off' ? '' : formatVideoTime(pv.t) + ' / ' + formatVideoTime(L);
      $('#xc-fcount').textContent = pv.state === 'off' ? '' : (Math.round(pv.t * EXPORT_FPS) + 1) + ' / ' + Math.max(1, Math.round(L * EXPORT_FPS));
    }
    function syncVideo(v, desired, play) {
      if (v.readyState < 1) return;
      if (!play) {
        if (!v.paused) v.pause();
        var aim = desired + SEEK_EPS;
        if (Math.abs(v.currentTime - aim) > 0.004) v.currentTime = aim;
        return;
      }
      if (v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { /* autoplay refused: stays on the poster */ }); }
      if (Math.abs(v.currentTime - desired) > 0.3) v.currentTime = desired;
    }
    // Put every video where the timeline says it should be at time t.
    function driveVideos(t, playing) {
      if (st.format === 'serial') {
        var k = 0;
        for (var i = 0; i < pv.spans.length; i++) if (t >= pv.cum[i]) k = i;
        if (k !== pv.idx) { // next clip: rebuild the frame on it (this restarts the loop in attachPreview)
          if (pv.raf) cancelAnimationFrame(pv.raf);
          pv.raf = 0;
          st.focus = st.clips[k].instId;
          renderPreview();
          return 'rebuilt';
        }
        var j = pv.jobs[0];
        if (j) syncVideo(j.v, pv.spans[k].start + (t - pv.cum[k]), playing);
        return;
      }
      pv.jobs.forEach(function (j) {
        var sp = j.span;
        var hold = st.loopMode === 'stop' && t >= sp.d;
        var local = st.loopMode === 'stop' ? Math.min(t, sp.d) : t % sp.d;
        syncVideo(j.v, hold ? Math.max(sp.start, sp.end - 0.04) : sp.start + local, playing && !hold);
      });
    }
    function previewTick(now) {
      pv.raf = 0;
      if (pv.state !== 'playing') return;
      var t = (now - pv.t0) / 1000;
      if (t >= pv.L) { t = 0; pv.t0 = now; }
      pv.t = t;
      if (driveVideos(t, true) === 'rebuilt') return; // a new clip's frame is being built; it restarts the loop
      if (pv.state !== 'playing') return;
      updatePlayerUI();
      if (!pv.raf) pv.raf = requestAnimationFrame(previewTick);
    }
    // Called after every canvas rebuild while a preview is on: bind the fresh <video> elements to their clips.
    function attachPreview() {
      var token = ++pv.token;
      Promise.all(safeMap(st.clips, spanFor)).then(function (spans) {
        if (token !== pv.token || pv.state === 'off' || !backdrop.parentNode) return;
        pv.spans = spans;
        pv.cum = [];
        var total = 0, longest = 0;
        spans.forEach(function (sp) { pv.cum.push(total); total += sp.d; if (sp.d > longest) longest = sp.d; });
        pv.L = st.format === 'serial' ? total : longest;
        var vids = canvasEl.querySelectorAll('video[data-v]');
        pv.jobs = [];
        if (st.format === 'serial') {
          pv.idx = Math.max(0, st.clips.indexOf(focusInst()));
          // choosing a different clip while playing jumps the timeline to it
          if (pv.t < pv.cum[pv.idx] || pv.t >= pv.cum[pv.idx] + spans[pv.idx].d) pv.t = pv.cum[pv.idx];
          if (vids[0]) pv.jobs.push({ v: vids[0], span: spans[pv.idx] });
        } else {
          if (pv.t >= pv.L) pv.t = 0;
          for (var i = 0; i < vids.length && i < spans.length; i++) pv.jobs.push({ v: vids[i], span: spans[i] });
        }
        pv.jobs.forEach(function (j, i) {
          var inst = st.format === 'serial' ? st.clips[pv.idx] : st.clips[i];
          j.v.muted = true;
          j.v.src = inst.post.file_url;
        });
        pv.t0 = performance.now() - pv.t * 1000;
        if (pv.raf) cancelAnimationFrame(pv.raf);
        pv.raf = 0;
        var ready = 0;
        function begin() {
          if (token !== pv.token) return;
          driveVideos(pv.t, pv.state === 'playing');
          updatePlayerUI();
          if (pv.state === 'playing' && !pv.raf) { pv.t0 = performance.now() - pv.t * 1000; pv.raf = requestAnimationFrame(previewTick); }
        }
        // start once the videos know their size/length, so the first seek lands
        if (!pv.jobs.length) { begin(); return; }
        pv.jobs.forEach(function (j) {
          function one() { if (++ready === pv.jobs.length) begin(); }
          if (j.v.readyState >= 1) one(); else { j.v.addEventListener('loadedmetadata', one); j.v.addEventListener('error', one); }
        });
      });
    }
    function stopPreview(noRender) {
      var was = pv.state !== 'off';
      pv.state = 'off';
      pv.token++;
      if (pv.raf) cancelAnimationFrame(pv.raf);
      pv.raf = 0;
      pv.jobs = [];
      pv.t = 0;
      if (backdrop.parentNode) updatePlayerUI();
      if (was && !noRender && backdrop.parentNode) renderPreview();
    }
    function togglePreview() {
      if (!st.clips.length) return;
      if (pv.state === 'playing') {
        pv.state = 'paused';
        if (pv.raf) cancelAnimationFrame(pv.raf);
        pv.raf = 0;
        pv.jobs.forEach(function (j) { j.v.pause(); });
        updatePlayerUI();
        return;
      }
      var resume = pv.state === 'paused' && pv.jobs.length;
      pv.state = 'playing';
      if (resume) {
        pv.t0 = performance.now() - pv.t * 1000;
        driveVideos(pv.t, true);
        updatePlayerUI();
        if (!pv.raf) pv.raf = requestAnimationFrame(previewTick);
      } else {
        if (pv.t >= pv.L) pv.t = 0;
        updatePlayerUI();
        renderPreview();
      }
    }
    // Frame by frame, in the frames of the exported video: pauses, then moves the whole timeline by n frames
    // (every clip in its cell, or the current one in Back to back). Stops at the last frame rather than wrapping.
    function stepPreview(n) {
      if (!st.clips.length) return;
      var wasOff = pv.state === 'off';
      if (pv.state === 'playing') {
        if (pv.raf) cancelAnimationFrame(pv.raf);
        pv.raf = 0;
        pv.jobs.forEach(function (j) { j.v.pause(); });
      }
      pv.state = 'paused';
      var target = pv.t + n / EXPORT_FPS;
      if (wasOff) {
        pv.t = Math.max(0, n > 0 ? n / EXPORT_FPS : 0); // first step from rest: begin at the start
        renderPreview(); // builds the videos; attachPreview seeks them to pv.t, paused
        return;
      }
      var last = Math.max(0, pv.L - 1 / EXPORT_FPS);
      pv.t = Math.max(0, Math.min(last, target));
      if (st.format === 'serial') {
        var k = 0;
        for (var i = 0; i < pv.cum.length; i++) if (pv.t >= pv.cum[i]) k = i;
        if (k !== pv.idx) { st.focus = st.clips[k].instId; renderPreview(); return; }
      }
      driveVideos(pv.t, false);
      updatePlayerUI();
    }
    $('#xc-frames').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-step]') : null;
      if (b) stepPreview(parseInt(b.getAttribute('data-step'), 10));
    });
    $('#xc-play').onclick = togglePreview;
    $('#xc-bar').onclick = function (e) {
      if (pv.state === 'off' || !(pv.L > 0)) return;
      var r = e.currentTarget.getBoundingClientRect();
      pv.t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * pv.L - 0.0001;
      if (pv.t < 0) pv.t = 0;
      pv.t0 = performance.now() - pv.t * 1000;
      if (st.format === 'serial') {
        var k = 0;
        for (var i = 0; i < pv.cum.length; i++) if (pv.t >= pv.cum[i]) k = i;
        if (k !== pv.idx) { st.focus = st.clips[k].instId; renderPreview(); return; }
      }
      driveVideos(pv.t, pv.state === 'playing');
      updatePlayerUI();
    };

    var previewScale = 0.4;
    function renderPreview() {
      var n = st.clips.length;
      updatePlayerUI();
      var f = frameInfo();
      var availW = Math.max(160, (stageEl.clientWidth || 440) - 20);
      var maxH = Math.max(180, Math.round((window.innerHeight || 700) * 0.46));
      var aspect = f.W / f.H;
      var boxW = Math.min(availW, maxH * aspect);
      var boxH = boxW / aspect;
      canvasEl.style.width = Math.round(boxW) + 'px';
      canvasEl.style.height = Math.round(boxH) + 'px';
      var s = boxW / f.W;
      previewScale = s;
      if (n < 1) { canvasEl.innerHTML = ''; return; }

      var html = '';
      var cells = st.format === 'serial' ? 1 : n;
      for (var i = 0; i < cells; i++) {
        var inst = st.format === 'serial' ? focusInst() : st.clips[i];
        var pz = f.positions[i];
        var p = inst.post;
        html += '<div class="sk-xc-cell" data-inst="' + inst.instId + '" style="left:' + pct(pz.x / f.W) + ';top:' + pct(pz.y / f.H) +
          ';width:' + pct(pz.w / f.W) + ';height:' + pct(pz.h / f.H) + '">' +
          '<img src="' + esc(p.preview_url || '') + '" alt="" draggable="false">' +
          (pv.state !== 'off' ? '<video data-v muted playsinline preload="auto"></video>' : '') +
          '<span class="sk-xc-num">' + (st.format === 'serial' ? (st.clips.indexOf(inst) + 1) + ' of ' + n : (i + 1)) + '</span>';
        if (st.labelsOn) {
          var built = buildLabelFor(p, st.overrides[inst.instId], pz.w, pz.h);
          if (built) {
            var lines = built.text.split(String.fromCharCode(10));
            var fs = built.fontSize * s;
            var chipStyle = 'font-size:' + fs.toFixed(2) + 'px;line-height:' + ((built.fontSize + 4) / built.fontSize).toFixed(3) + ';' +
              (st.labelStyle === 'box'
                ? 'background:rgba(0,0,0,.5);padding:' + (6 * s).toFixed(2) + 'px;'
                : '-webkit-text-stroke:' + (4 * s).toFixed(2) + 'px #000;paint-order:stroke fill;text-shadow:0 0 ' + (2 * s).toFixed(2) + 'px #000;');
            html += '<div class="sk-xc-lblwrap" style="inset:' + (10 * s).toFixed(2) + 'px">' +
              '<div class="sk-xc-chip" data-chip style="' + chipStyle + '">' + safeMap(lines, esc).join('<br>') + '</div></div>';
          }
        }
        html += '</div>';
      }
      canvasEl.innerHTML = html;
      renderFilm();
      applyChipPos();
      hlRow(st.expanded);
      if (pv.state !== 'off') attachPreview();
    }
    // 3x3 position picker: the nine snap points as buttons. Highlights the
    // one in use; a dragged-to custom position leaves all nine unlit.
    (function buildPosPicker() {
      var box = $('#xc-pos'), h = '';
      [0, 0.5, 1].forEach(function (fy) {
        [0, 0.5, 1].forEach(function (fx) {
          h += '<button type="button" data-fx="' + fx + '" data-fy="' + fy + '" title="' +
            (fy === 0 ? 'top' : fy === 1 ? 'bottom' : 'middle') + ' ' + (fx === 0 ? 'left' : fx === 1 ? 'right' : 'centre') + '"></button>';
        });
      });
      box.innerHTML = h;
      box.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button') : null;
        if (!b) return;
        st.labelPos = { fx: parseFloat(b.getAttribute('data-fx')), fy: parseFloat(b.getAttribute('data-fy')) };
        applyChipPos();
      });
    })();
    function syncPosPicker() {
      var btns = $('#xc-pos').querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('on', parseFloat(btns[i].getAttribute('data-fx')) === st.labelPos.fx && parseFloat(btns[i].getAttribute('data-fy')) === st.labelPos.fy);
      }
    }
    function applyChipPos() {
      var chips = canvasEl.querySelectorAll('.sk-xc-chip');
      var fx = st.labelPos.fx, fy = st.labelPos.fy;
      for (var i = 0; i < chips.length; i++) {
        chips[i].style.left = pct(fx);
        chips[i].style.top = pct(fy);
        chips[i].style.transform = 'translate(' + pct(-fx) + ',' + pct(-fy) + ')';
      }
      syncPosPicker();
      renderHint();
    }
    function renderHint() {
      var h = $('#xc-hint');
      var parts = [];
      if (st.format === 'serial') {
        parts.push('Clip ' + (liveIds().indexOf(focusInst().instId) + 1) + ' of ' + st.clips.length + ' &middot; drag the strip to reorder');
      } else if (st.clips.length > 1) {
        parts.push('Drag a clip to rearrange');
      }
      if (st.labelsOn) {
        var any = canvasEl.querySelector('.sk-xc-chip');
        var moved = st.labelPos.fx !== 0 || st.labelPos.fy !== 1;
        parts.push(any
          ? 'label: ' + esc(posName()) + ' on every clip' + (moved ? ' <a href="#" id="xc-resetpos">reset</a>' : '')
          : 'no animator tag on this clip: open it and type a label');
      }
      h.innerHTML = parts.join(' &middot; ');
      var r = $('#xc-resetpos');
      if (r) r.onclick = function (e) { e.preventDefault(); st.labelPos = { fx: 0, fy: 1 }; applyChipPos(); };
    }

    // Dragging a chip: movement is measured against the free room inside its
    // own clip (the same maths the export uses), applied to every clip at once.
    var chipDrag = null;
    function snap(v) {
      var t = [0, 0.5, 1];
      for (var i = 0; i < t.length; i++) if (Math.abs(v - t[i]) < 0.06) return t[i];
      return v;
    }
    canvasEl.addEventListener('pointerdown', function (e) {
      var chip = e.target.closest ? e.target.closest('.sk-xc-chip') : null;
      if (!chip) return;
      var wrap = chip.parentNode;
      chipDrag = {
        x: e.clientX, y: e.clientY, fx: st.labelPos.fx, fy: st.labelPos.fy,
        freeW: wrap.clientWidth - chip.offsetWidth, freeH: wrap.clientHeight - chip.offsetHeight, moved: false
      };
      try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { /* non-fatal */ }
      e.preventDefault();
    });
    canvasEl.addEventListener('pointermove', function (e) {
      if (!chipDrag) return;
      var d = chipDrag;
      var fx = d.freeW > 1 ? d.fx + (e.clientX - d.x) / d.freeW : d.fx;
      var fy = d.freeH > 1 ? d.fy + (e.clientY - d.y) / d.freeH : d.fy;
      d.moved = d.moved || Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 2;
      st.labelPos = { fx: snap(Math.max(0, Math.min(1, fx))), fy: snap(Math.max(0, Math.min(1, fy))) };
      applyChipPos();
    });
    function endChipDrag() { chipDrag = null; }
    canvasEl.addEventListener('pointerup', endChipDrag);
    canvasEl.addEventListener('pointercancel', endChipDrag);
    canvasEl.addEventListener('mouseover', function (e) {
      var cell = e.target.closest ? e.target.closest('.sk-xc-cell') : null;
      var cid = cell ? cell.getAttribute('data-inst') : null;
      hlCell(cid);
      if (!drag) hlListRow(cid);
    });
    canvasEl.addEventListener('mouseleave', function () { hlCell(st.expanded); hlListRow(null); });

    function hlCell(id) {
      var cells = canvasEl.querySelectorAll('.sk-xc-cell');
      for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('hl', id != null && cells[i].getAttribute('data-inst') === id);
    }
    function hlListRow(id) {
      var rows = listEl.children;
      for (var i = 0; i < rows.length; i++) rows[i].classList.toggle('hl', id != null && rows[i].getAttribute('data-inst') === id);
    }
    function hlRow(id) { hlCell(id); }

    // ---------- clip list ----------
    function rowName(p) {
      if (p.local) return p.localName;
      var names = clipAnimatorNames(p);
      if (names.length) return names.join(', ');
      return safeFilter((p.tags || '').split(/\s+/), function (t) { return !!t; }).slice(0, 3).join(' ') || ('post ' + p.id);
    }
    // Second line under a clip's name, so clips by the same animator can be
    // told apart: the show, the episode/OP/ED when the source says so, a
    // "repeat" marker for a second showing of the same post, and always the
    // post number (the one thing that is unique).
    function rowSub(inst) {
      var p = inst.post, parts = [];
      if (p.local) {
        parts.push('Local file');
        parts.push(formatFileSize(p.localSize));
        var again = 0;
        for (var li = 0; li < st.clips.length && st.clips[li] !== inst; li++) if (st.clips[li].post.id === p.id) again++;
        if (again) parts.push('repeat');
        return parts.join(' &middot; ');
      }
      var shows = safeMap(
        safeFilter((p.tags || '').split(/\s+/), function (t) { return t && tagTypeMap && tagTypeMap[t] === 3; }),
        function (t) { return titleCase(t.replace(/_/g, ' ')); }
      ).slice(0, 2);
      if (shows.length) parts.push(esc(shows.join(', ')));
      var ep = parseEpisodeKey(p.source);
      if (ep.key !== 'unsorted' && ep.key !== 'other') parts.push(esc(ep.key.indexOf('ep:') === 0 ? 'Ep ' + ep.sortNum : ep.label));
      var seen = 0;
      for (var i = 0; i < st.clips.length && st.clips[i] !== inst; i++) if (st.clips[i].post.id === p.id) seen++;
      if (seen) parts.push('repeat');
      parts.push('<span class="id">#' + esc(String(p.id)) + '</span>');
      return parts.join(' &middot; ');
    }
    function compactTime(t) { return formatTimeFine(t).replace(/\.?0+$/, ''); } // 0:01.375, 0:02.5, 0:03
    function badgeText(inst) {
      var parts = [];
      var tr = st.trims[inst.instId];
      if (tr) parts.push(compactTime(tr.start) + '–' + compactTime(tr.end));
      if (st.overrides[inst.instId]) parts.push('own label');
      return parts.join(' · ');
    }
    var durCache = {};
    function clipDuration(p) {
      if (durCache[p.id] != null) return Promise.resolve(durCache[p.id]);
      return probeVideoDuration(p.file_url).then(function (d) { durCache[p.id] = d; return d; });
    }

    function renderList() {
      listEl.innerHTML = '';
      st.clips.forEach(function (inst, i) {
        var p = inst.post, id = inst.instId;
        var open = st.expanded === id;
        var row = document.createElement('div');
        row.className = 'sk-xc-row' + (open ? ' open' : '');
        row.setAttribute('data-inst', id);
        row.innerHTML =
          '<div class="sk-xc-rowhead" data-toggle>' +
            '<span class="sk-xc-grip" tabindex="0" title="drag to reorder, or focus and press Up / Down. Enter opens the clip">&#8942;&#8942;</span>' +
            '<span class="sk-xc-n">' + (i + 1) + '</span>' +
            '<img src="' + esc(p.preview_url || '') + '" alt="" draggable="false">' +
            '<span class="sk-xc-who"><span class="sk-xc-name">' + esc(rowName(p)) + '</span>' +
              '<span class="sk-xc-sub">' + rowSub(inst) + '</span></span>' +
            '<span class="sk-xc-badge" data-badge>' + esc(badgeText(inst)) + '</span>' +
            '<span class="sk-xc-chev">' + (open ? '&#9662;' : '&#9656;') + '</span>' +
          '</div>' +
          (open
            ? '<div class="sk-xc-edit">' +
                '<div class="sk-xc-field"><span class="k">Trim</span>' +
                  '<input class="sk-input" data-s placeholder="0:00.000" value="' + (st.trims[id] ? esc(formatTimeFine(st.trims[id].start)) : '') + '">' +
                  '<span class="dash">&ndash;</span>' +
                  '<input class="sk-input" data-e placeholder="end" value="' + (st.trims[id] ? esc(formatTimeFine(st.trims[id].end)) : '') + '">' +
                  '<button class="sk-nav-btn" data-pick type="button" title="open the clip, mark a range, send it back here">Pick in video</button>' +
                  (st.trims[id] ? '<span class="sk-close" data-cleartrim title="clear trim">&times;</span>' : '') +
                '</div>' +
                '<div class="sk-xc-field"><span class="k">Label</span>' +
                  '<input class="sk-input" data-text placeholder="' + esc(clipAnimatorNames(p).join(', ') || 'no animator tag — type a label') + '" value="' + esc(st.overrides[id] || '') + '">' +
                '</div>' +
                '<div class="sk-xc-actions">' +
                  '<button class="sk-nav-btn" data-dup type="button" title="add this clip again right after, e.g. to show a different segment">Duplicate</button>' +
                  '<button class="sk-nav-btn" data-rm type="button"' + (st.clips.length <= 2 ? ' disabled title="an export needs at least 2 clips"' : '') + '>Remove</button>' +
                '</div>' +
              '</div>'
            : '');
        listEl.appendChild(row);

        row.onmouseenter = function () { if (!drag) hlCell(id); };
        row.onmouseleave = function () { if (!drag) hlCell(st.expanded); };
        var grip = row.querySelector('.sk-xc-grip');
        grip.onkeydown = function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectClip(id, true); return; }
          var to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
          if (to < 0 || to >= st.clips.length) return;
          e.preventDefault();
          moveClip(i, to);
          var g = listEl.querySelectorAll('.sk-xc-grip')[to];
          if (g) g.focus();
        };

        if (!open) return;
        var sEl = row.querySelector('[data-s]'), eEl = row.querySelector('[data-e]');
        if (!st.trims[id]) clipDuration(p).then(function (d) { if (d > 0) eEl.placeholder = 'end (' + formatTimeFine(d) + ')'; });
        // A field left as it was shown keeps the exact stored time; only a field that was typed in is re-read.
        var shownS = sEl.value, shownE = eEl.value, was = st.trims[id];
        function commitTrim() {
          var a = was && sEl.value === shownS ? was.start : parseTimeInput(sEl.value);
          var b = was && eEl.value === shownE ? was.end : parseTimeInput(eEl.value);
          if (a == null && b == null) delete st.trims[id];
          else {
            a = a || 0;
            if (b == null || b <= a) delete st.trims[id]; else st.trims[id] = { start: a, end: b };
          }
          row.querySelector('[data-badge]').textContent = badgeText(inst);
          was = st.trims[id]; shownS = sEl.value; shownE = eEl.value;
          renderPreview();
        }
        sEl.onchange = commitTrim;
        eEl.onchange = commitTrim;
        row.querySelector('[data-pick]').onclick = function () {
          stopPreview();
          openVideoModal(p, function (start, end) {
            st.trims[id] = { start: start, end: end };
            renderList();
            renderPreview();
          }, st.trims[id]);
        };
        var clr = row.querySelector('[data-cleartrim]');
        if (clr) clr.onclick = function () { delete st.trims[id]; renderList(); };
        row.querySelector('[data-text]').oninput = function (e) {
          var v = e.currentTarget.value.trim();
          if (v) st.overrides[id] = v; else delete st.overrides[id];
          // Typing a label is a clear sign you want labels shown.
          if (v && !st.labelsOn) { st.labelsOn = true; renderSettings(); }
          row.querySelector('[data-badge]').textContent = badgeText(inst);
          renderPreview();
        };
        row.querySelector('[data-dup]').onclick = function () {
          var copy = mk(p);
          st.clips.splice(i + 1, 0, copy);
          st.expanded = copy.instId;
          renderAll();
        };
        row.querySelector('[data-rm]').onclick = function () {
          if (st.clips.length <= 2) return;
          st.clips.splice(i, 1);
          delete st.trims[id]; delete st.overrides[id];
          st.expanded = null;
          renderAll();
        };
      });
      renderAddSelect();
      $('#xc-count').textContent = '(' + st.clips.length + ')';
    }

    // Only offered when there is something to add: clips beyond the first 9
    // or ones that were removed.
    function renderAddSelect() {
      var sel = $('#xc-add');
      var used = {};
      st.clips.forEach(function (c) { used[c.post.id] = true; });
      var rest = safeFilter(videoPosts, function (p) { return !used[p.id]; });
      var html = '<option value="">+ Add clip (' + rest.length + ' left)</option>';
      rest.forEach(function (p) {
        var showNames = safeMap(safeFilter((p.tags || '').split(/\s+/), function (t) { return t && tagTypeMap && tagTypeMap[t] === 3; }), function (t) { return titleCase(t.replace(/_/g, ' ')); })[0];
        html += '<option value="' + esc(String(p.id)) + '">' + esc(rowName(p) + (showNames ? ' \u2013 ' + showNames : '') + ' #' + p.id) + '</option>';
      });
      sel.innerHTML = html;
      sel.style.display = rest.length ? '' : 'none';
    }
    $('#xc-add').onchange = function (e) {
      var v = e.currentTarget.value;
      if (!v) return;
      var hit = safeFilter(videoPosts, function (p) { return String(p.id) === v; })[0];
      if (hit) { var inst = mk(hit); st.clips.push(inst); st.expanded = inst.instId; renderAll(); listEl.scrollTop = listEl.scrollHeight; }
    };

    // ---------- local video files ----------
    var localMsgTimer = null;
    function localMsg(text) {
      var el = $('#xc-localmsg');
      el.textContent = text;
      el.style.display = text ? '' : 'none';
      clearTimeout(localMsgTimer);
      if (text) localMsgTimer = setTimeout(function () { el.style.display = 'none'; }, 7000);
    }
    function addLocalClips(fileList) {
      var added = 0, notVideo = 0, tooBig = 0;
      for (var i = 0; i < fileList.length; i++) {
        var f = fileList[i];
        if (!isLocalVideoFile(f)) { notVideo++; continue; }
        if (f.size > LOCAL_MAX_BYTES) { tooBig++; continue; }
        var post = makeLocalPost(f);
        st.clips.push(mk(post));
        added++;
        (function (po) {
          grabLocalPoster(po, function (url) {
            if (!url) return;
            po.preview_url = url;
            if (backdrop.parentNode) renderAll();
          });
        })(post);
      }
      var skipped = [];
      if (notVideo) skipped.push(notVideo + ' not a video');
      if (tooBig) skipped.push(tooBig + ' over ' + formatFileSize(LOCAL_MAX_BYTES));
      localMsg(skipped.length ? 'Skipped ' + skipped.join(', ') + '.' : '');
      if (added) { renderAll(); listEl.scrollTop = listEl.scrollHeight; }
    }
    var localInput = $('#xc-localfile');
    $('#xc-addlocal').onclick = function () { localInput.click(); };
    localInput.onchange = function (e) { addLocalClips(e.currentTarget.files); localInput.value = ''; };
    function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1; }
    listEl.addEventListener('dragover', function (e) { if (hasFiles(e)) { e.preventDefault(); listEl.classList.add('is-dragover'); } });
    listEl.addEventListener('dragleave', function () { listEl.classList.remove('is-dragover'); });
    listEl.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      listEl.classList.remove('is-dragover');
      addLocalClips(e.dataTransfer.files);
    });

    function moveClip(from, to) {
      var item = st.clips.splice(from, 1)[0];
      st.clips.splice(to, 0, item);
      renderAll();
    }

    // ---------- drag to reorder ----------
    // One drag session serves all three views of the order: the preview
    // (grid cells), the clip list, and the filmstrip shown in Back to back
    // mode. While you drag, a lifted copy follows the pointer and the
    // others slide aside live in every view; the order is committed on
    // release. A press that never moves is a click (select / open the clip).
    var drag = null;
    function startPending(e, id, src, el) {
      if (e.button) return;
      var r = el.getBoundingClientRect();
      drag = {
        id: id, src: src, x: e.clientX, y: e.clientY, started: false, ghost: null, live: null,
        offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, h: r.height,
        noDrag: e.pointerType === 'touch' && src === 'list' && !(e.target.closest && e.target.closest('.sk-xc-grip'))
      };
      document.addEventListener('pointermove', onDragMove, true);
      document.addEventListener('pointerup', onDragEnd, true);
      document.addEventListener('pointercancel', onDragEnd, true);
    }
    function viewEl(src) { return src === 'stage' ? canvasEl : src === 'list' ? listEl : filmEl; }
    function elFor(view, id) { return view.querySelector('[data-inst="' + id + '"]'); }
    function inRect(r, x, y) { return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }

    function beginDrag() {
      var d = drag;
      d.started = true;
      if (st.expanded) { st.expanded = null; renderList(); } // every row the same height while dragging
      d.live = safeMap(st.clips, function (c) { return c.instId; });
      var srcEl = elFor(viewEl(d.src), d.id);
      var g = document.createElement('div');
      var inner = srcEl ? (d.src === 'list' ? srcEl.querySelector('.sk-xc-rowhead').innerHTML : srcEl.innerHTML) : '';
      g.className = 'sk-xc-ghost ' + (d.src === 'stage' ? 'sk-xc-cell' : d.src === 'list' ? 'sk-xc-rowhead' : 'sk-xc-fr');
      g.innerHTML = inner;
      g.style.width = d.w + 'px';
      g.style.height = d.h + 'px';
      boxEl.appendChild(g);
      d.ghost = g;
      [canvasEl, listEl, filmEl].forEach(function (v) {
        if (v === canvasEl && st.format === 'serial') return; // the frame there is a viewer, not a slot
        var el = elFor(v, d.id);
        if (el) el.classList.add('ph');
      });
      backdrop.classList.add('xc-dragging');
    }

    // Index (in the order without the dragged clip's old slot) the pointer
    // is asking for, or -1 when it is over none of the views.
    function hitIndex(x, y) {
      var d = drag, n = d.live.length;
      if (st.format === 'grid') {
        var cr = canvasEl.getBoundingClientRect();
        if (inRect(cr, x, y)) {
          var f = frameInfo();
          var fx = (x - cr.left) / cr.width * f.W, fy = (y - cr.top) / cr.height * f.H;
          var best = -1, bd = Infinity;
          for (var i = 0; i < n && i < f.positions.length; i++) {
            var p = f.positions[i];
            if (fx >= p.x && fx <= p.x + p.w && fy >= p.y && fy <= p.y + p.h) return i;
            var dd = Math.pow(fx - (p.x + p.w / 2), 2) + Math.pow(fy - (p.y + p.h / 2), 2);
            if (dd < bd) { bd = dd; best = i; }
          }
          return best;
        }
      }
      var lr = listEl.getBoundingClientRect();
      if (inRect(lr, x, y)) {
        var rows = Array.prototype.slice.call(listEl.children), idx = 0;
        for (var j = 0; j < rows.length; j++) {
          if (rows[j].getAttribute('data-inst') === d.id) continue;
          var mid = lr.top - listEl.scrollTop + rows[j].offsetTop + rows[j].offsetHeight / 2;
          if (y > mid) idx++;
        }
        return idx;
      }
      if (st.format === 'serial') {
        var fr = filmEl.getBoundingClientRect();
        if (inRect(fr, x, y)) {
          var items = safeFilter(Array.prototype.slice.call(filmEl.children), function (c) { return c.getAttribute('data-inst') !== d.id; });
          var bestI = 0, bestD = Infinity;
          for (var k = 0; k < items.length; k++) {
            var r = items[k].getBoundingClientRect();
            var dist = Math.pow(x - (r.left + r.width / 2), 2) + Math.pow(y - (r.top + r.height / 2), 2);
            if (dist < bestD) { bestD = dist; bestI = k + (x > r.left + r.width / 2 ? 1 : 0); }
          }
          return bestI;
        }
      }
      return -1;
    }

    // Re-flow every view to a new order without rebuilding anything:
    // grid cells slide via CSS transitions, rows and filmstrip frames via FLIP.
    function flipReorder(container, order, numSel) {
      var nodes = {}, before = {};
      Array.prototype.forEach.call(container.children, function (c) { nodes[c.getAttribute('data-inst')] = c; });
      order.forEach(function (id) { if (nodes[id]) before[id] = nodes[id].getBoundingClientRect(); });
      order.forEach(function (id) { if (nodes[id]) container.appendChild(nodes[id]); });
      order.forEach(function (id, j) {
        var nd = nodes[id];
        if (!nd) return;
        var num = nd.querySelector(numSel);
        if (num) num.textContent = j + 1;
        if (id === drag.id || !nd.animate) return;
        var b = nd.getBoundingClientRect();
        var dx = before[id].left - b.left, dy = before[id].top - b.top;
        if (dx || dy) nd.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
      });
    }
    function applyLive(order) {
      if (st.format === 'grid') {
        var f = frameInfo();
        order.forEach(function (id, j) {
          var c = elFor(canvasEl, id), pz = f.positions[j];
          if (!c || !pz) return;
          c.style.left = pct(pz.x / f.W); c.style.top = pct(pz.y / f.H);
          c.style.width = pct(pz.w / f.W); c.style.height = pct(pz.h / f.H);
          var num = c.querySelector('.sk-xc-num');
          if (num) num.textContent = j + 1;
        });
      }
      flipReorder(listEl, order, '.sk-xc-n');
      if (st.format === 'serial') {
        flipReorder(filmEl, order, '.sk-xc-frn');
        var fnum = canvasEl.querySelector('.sk-xc-num');
        if (fnum) fnum.textContent = (order.indexOf(focusInst().instId) + 1) + ' of ' + order.length;
        renderHint();
      }
      // the lifted copy shows its own new number too
      if (drag && drag.ghost) {
        var gn = drag.ghost.querySelector('.sk-xc-num, .sk-xc-n, .sk-xc-frn');
        if (gn) gn.textContent = order.indexOf(drag.id) + 1;
      }
    }

    function onDragMove(e) {
      var d = drag;
      if (!d || d.noDrag) return;
      if (!d.started) {
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 6) return;
        beginDrag();
      }
      d.ghost.style.left = (e.clientX - d.offX) + 'px';
      d.ghost.style.top = (e.clientY - d.offY) + 'px';
      var to = hitIndex(e.clientX, e.clientY);
      var from = d.live.indexOf(d.id);
      if (to < 0 || to === from) return;
      d.live.splice(from, 1);
      d.live.splice(to, 0, d.id);
      applyLive(d.live);
    }

    function selectClip(id, toggle) {
      st.expanded = toggle && st.expanded === id ? null : id;
      st.focus = id;
      renderList();
      if (st.format === 'serial') renderPreview();
      hlRow(st.expanded);
      var row = elFor(listEl, id);
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    }

    function onDragEnd(e) {
      var d = drag;
      drag = null;
      document.removeEventListener('pointermove', onDragMove, true);
      document.removeEventListener('pointerup', onDragEnd, true);
      document.removeEventListener('pointercancel', onDragEnd, true);
      if (!d) return;
      if (!d.started) {
        if (e.type !== 'pointercancel') selectClip(d.id, d.src === 'list');
        return;
      }
      var byId = {};
      st.clips.forEach(function (c) { byId[c.instId] = c; });
      st.clips = safeMap(d.live, function (id) { return byId[id]; });
      backdrop.classList.remove('xc-dragging');
      renderAll();
      // The lifted copy settles into its new slot, then goes.
      var g = d.ghost;
      var home = st.format === 'grid' ? elFor(canvasEl, d.id) : d.src === 'film' ? elFor(filmEl, d.id) : elFor(listEl, d.id);
      if (home && d.src === 'list' && st.format !== 'grid') home = home.querySelector('.sk-xc-rowhead');
      var r = home ? home.getBoundingClientRect() : null;
      if (g && r && r.width > 0) {
        g.classList.add('settling');
        g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
        g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
        setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 200);
      } else if (g && g.parentNode) {
        g.parentNode.removeChild(g);
      }
    }

    canvasEl.addEventListener('pointerdown', function (e) {
      if (st.format !== 'grid') return;
      if (e.target.closest && e.target.closest('.sk-xc-chip')) return;
      var cell = e.target.closest ? e.target.closest('.sk-xc-cell') : null;
      if (!cell) return;
      startPending(e, cell.getAttribute('data-inst'), 'stage', cell);
      e.preventDefault();
    });
    listEl.addEventListener('pointerdown', function (e) {
      var head = e.target.closest ? e.target.closest('.sk-xc-rowhead') : null;
      if (!head || e.target.closest('input,button,select,textarea')) return;
      startPending(e, head.parentNode.getAttribute('data-inst'), 'list', head);
      if (e.pointerType !== 'touch') e.preventDefault();
    });
    filmEl.addEventListener('pointerdown', function (e) {
      var fr = e.target.closest ? e.target.closest('.sk-xc-fr') : null;
      if (!fr) return;
      startPending(e, fr.getAttribute('data-inst'), 'film', fr);
      e.preventDefault();
    });

    // ---------- settings ----------
    function segValue(key) {
      if (key === 'format') return st.format;
      if (key === 'orientation') return st.orientation;
      if (key === 'featured') return st.featured && st.clips.length >= 3 ? 'yes' : 'no';
      if (key === 'loopMode') return st.loopMode;
      if (key === 'labels') return st.labelsOn ? 'on' : 'off';
      if (key === 'labelStyle') return st.labelStyle;
      if (key === 'musicLoop') return st.musicLoop ? 'loop' : 'once';
      return '';
    }
    function setSeg(key, v) {
      if (key === 'format') st.format = v === 'serial' ? 'serial' : 'grid';
      else if (key === 'orientation') st.orientation = v === 'portrait' ? 'portrait' : 'landscape';
      else if (key === 'featured') st.featured = v === 'yes';
      else if (key === 'loopMode') st.loopMode = v === 'stop' ? 'stop' : 'replay';
      else if (key === 'labels') st.labelsOn = v === 'on';
      else if (key === 'labelStyle') st.labelStyle = v === 'box' ? 'box' : 'outline';
      else if (key === 'musicLoop') st.musicLoop = v === 'loop';
    }
    backdrop.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.sk-xc-seg button') : null;
      if (!b) return;
      setSeg(b.parentNode.getAttribute('data-seg'), b.getAttribute('data-v'));
      renderSettings();
      renderPreview();
      renderSummary();
    });

    function renderSettings() {
      var segs = backdrop.querySelectorAll('.sk-xc-seg');
      for (var i = 0; i < segs.length; i++) {
        var key = segs[i].getAttribute('data-seg');
        var val = segValue(key);
        var btns = segs[i].querySelectorAll('button');
        for (var j = 0; j < btns.length; j++) btns[j].classList.toggle('on', btns[j].getAttribute('data-v') === val);
        if (key === 'featured') segs[i].classList.toggle('dis', st.clips.length < 3);
      }
      var gridOnly = backdrop.querySelectorAll('[data-gridonly]');
      for (var g = 0; g < gridOnly.length; g++) gridOnly[g].style.display = st.format === 'serial' ? 'none' : 'flex';
      $('#xc-style-wrap').style.display = st.labelsOn ? '' : 'none';
      $('#xc-posline').style.display = st.labelsOn ? 'flex' : 'none';
      $('#xc-musicloop-wrap').style.display = st.musicFiles.length ? '' : 'none';
      $('#xc-addaudio').style.display = st.musicFiles.length >= COMPOSER_MAX_MUSIC ? 'none' : '';
      $('#xc-music-cap').textContent = st.musicFiles.length
        ? 'Played back to back from the start, cut to the length of the video' + (st.musicFiles.length >= COMPOSER_MAX_MUSIC ? ' (5 tracks max)' : '') + '.'
        : '';
      renderTracks();
    }

    function renderTracks() {
      var box = $('#xc-tracks');
      box.innerHTML = '';
      st.musicFiles.forEach(function (f, i) {
        var chip = document.createElement('span');
        chip.className = 'sk-xc-track';
        chip.innerHTML = '<span class="nm">' + (i + 1) + '. ' + esc(f.name) + '</span><span class="sk-close" title="remove this track">&times;</span>';
        chip.querySelector('.sk-close').onclick = function () {
          st.musicFiles.splice(i, 1);
          if (!st.musicFiles.length) st.musicLoop = false;
          renderSettings();
        };
        box.appendChild(chip);
      });
    }
    function addAudio(fileList) {
      var files = fileList || [];
      for (var i = 0; i < files.length; i++) {
        if (st.musicFiles.length >= COMPOSER_MAX_MUSIC) break;
        var f = files[i];
        if (f.type && f.type.indexOf('audio/') !== 0) continue;
        st.musicFiles.push(f);
      }
      renderSettings();
    }
    var audioInput = $('#xc-audiofile');
    $('#xc-addaudio').onclick = function () { audioInput.click(); };
    audioInput.onchange = function (e) { addAudio(e.currentTarget.files); audioInput.value = ''; };
    var musicLine = $('#xc-music-line');
    musicLine.ondragover = function (e) { e.preventDefault(); musicLine.classList.add('is-dragover'); };
    musicLine.ondragleave = function () { musicLine.classList.remove('is-dragover'); };
    musicLine.ondrop = function (e) { e.preventDefault(); musicLine.classList.remove('is-dragover'); addAudio(e.dataTransfer.files); };

    // ---------- summary + export ----------
    function renderSummary() {
      var n = st.clips.length;
      var f = frameInfo();
      var text;
      if (st.format === 'serial') {
        text = n + ' clips back to back';
      } else if (effectiveMode() === 'stretch') {
        var rl = computeGridLayout(n - 1, st.orientation);
        text = n + ' clips: 1 featured + ' + rl.cols + '×' + rl.rows;
      } else {
        var l = computeGridLayout(Math.max(n, 1), st.orientation);
        text = n + ' clips in a ' + l.cols + '×' + l.rows + ' grid';
      }
      text += ' · ' + f.W + '×' + f.H;
      if (n > MAX_GRID_CLIPS) text += ' · more than ' + MAX_GRID_CLIPS + ' clips gets slow and memory-heavy';
      $('#xc-sum').textContent = text;
      $('#xc-go').disabled = n < 2;
    }

    function renderAll() {
      renderSettings();
      renderList();
      renderPreview();
      renderSummary();
    }

    function close() {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointermove', onDragMove, true);
      document.removeEventListener('pointerup', onDragEnd, true);
      document.removeEventListener('pointercancel', onDragEnd, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      stopPreview(true);
      saveMemory();
      // Local files are deliberately not released here: an export reads them after the window is gone,
      // and reopening the window shows them again. "Start over" releases them.
    }
    function saveMemory() {
      var known = {};
      videoPosts.forEach(function (p) { known[p.id] = true; });
      composerMemory[memKey] = { st: st, clips: st.clips.slice(), known: known, nextInst: nextInst };
    }
    function onKey(e) {
      var all = document.querySelectorAll('.sk-media-backdrop');
      if (all[all.length - 1] !== backdrop) return; // a clip viewer is open on top; let it handle keys
      if (e.key === 'Escape') { close(); return; }
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === ' ' || e.code === 'Space') {
        if (tag === 'BUTTON' || (e.target.hasAttribute && e.target.hasAttribute('tabindex'))) return; // those handle Space themselves
        e.preventDefault();
        togglePreview();
      } else if (e.key === ',' || e.key === '.') {
        e.preventDefault();
        stepPreview(e.key === ',' ? -1 : 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepPreview((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1));
      }
    }
    var resizeTimer = null;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderPreview, 80);
    }
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);

    var closers = backdrop.querySelectorAll('[data-close]');
    for (var ci = 0; ci < closers.length; ci++) closers[ci].onclick = close;

    $('#xc-reset').onclick = function () {
      if (!confirm('Start over? This clears the order, trims, labels, music and local clips set up for this pool.')) return;
      st.clips.forEach(function (c) { if (c.post.local) URL.revokeObjectURL(c.post.file_url); });
      close();
      delete composerMemory[memKey];
      openExportComposer(pool, videoPosts, onStart);
    };

    $('#xc-go').onclick = function () {
      if (st.clips.length < 2) return;
      var cfg = {
        clips: st.clips.slice(),
        orientation: st.orientation,
        mode: effectiveMode(),
        trims: JSON.parse(JSON.stringify(st.trims)),
        loopMode: st.loopMode,
        labelMode: st.labelsOn ? 'on' : 'off',
        format: st.format,
        labelStyle: st.labelStyle,
        labelOverrides: JSON.parse(JSON.stringify(st.overrides)),
        musicFiles: st.musicFiles.slice(),
        musicLoop: st.musicLoop,
        labelPos: { fx: st.labelPos.fx, fy: st.labelPos.fy }
      };
      close();
      onStart(cfg);
    };

    document.body.appendChild(backdrop);
    renderAll();
    renderPreview(); // second pass: the first measured the stage before it was in the page
    if (restored) localMsg('Picked up where you left off. Start over (bottom) clears it.');
    // Animator names come from the site's tag types; once they arrive the
    // list names and label previews fill in.
    ensureTagTypes().then(function () { tagsReady = true; if (backdrop.parentNode) renderAll(); });
  }

