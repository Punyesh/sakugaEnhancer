  // =====================================================================
  // Local clips — video files picked from the person's own computer, used
  // in the export composer next to booru clips.
  //
  // The exporter already treats every clip as a post: it fetches
  // post.file_url, probes its duration, shows post.preview_url as the
  // thumbnail and reads post.file_ext for ffmpeg's input name. A picked file
  // is wrapped as a post with a temporary blob: URL in file_url, so trimming,
  // ordering, labels and the layout all work unchanged. Nothing is stored:
  // the files only live as long as the page does (pools hold booru post ids).
  // =====================================================================
  var LOCAL_MAX_BYTES = 500 * 1024 * 1024; // ffmpeg.wasm keeps every input in browser memory
  var localClipSeq = 0;
  var LOCAL_PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#242119"/>' +
    '<path d="M68 30l28 15-28 15z" fill="#7a5a1e"/></svg>'
  );

  function isLocalVideoFile(f) {
    return /^video\//.test(f.type || '') || /\.(mp4|m4v|mov|webm|mkv|avi)$/i.test(f.name || '');
  }

  function formatFileSize(bytes) {
    if (bytes >= 1024 * 1024) return (Math.round(bytes / 104857.6) / 10) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function makeLocalPost(file) {
    var m = /\.([A-Za-z0-9]{1,5})$/.exec(file.name || '');
    return {
      id: 'local-' + (++localClipSeq),
      local: true,
      localName: (file.name || 'clip').replace(/\.[^.]*$/, ''),
      localSize: file.size,
      file_url: URL.createObjectURL(file),
      file_ext: m ? m[1].toLowerCase() : 'mp4',
      preview_url: LOCAL_PLACEHOLDER,
      tags: '',
      source: ''
    };
  }

  // One small frame as the row's thumbnail. Calls done(dataUrl) or done(null)
  // when the browser can't decode the file (some codecs/containers) — the
  // placeholder stays, and the export itself doesn't depend on this.
  function grabLocalPoster(post, done) {
    var v = document.createElement('video');
    var finished = false;
    function finish(url) {
      if (finished) return;
      finished = true;
      v.removeAttribute('src');
      done(url);
    }
    v.muted = true;
    v.preload = 'auto';
    v.addEventListener('loadeddata', function () {
      var t = isFinite(v.duration) && v.duration > 0 ? Math.min(0.2, v.duration / 2) : 0;
      v.addEventListener('seeked', function () {
        try {
          var w = 160, h = Math.max(1, Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)));
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(v, 0, 0, w, h);
          finish(c.toDataURL('image/jpeg', 0.7));
        } catch (e) { finish(null); }
      });
      v.currentTime = t;
    });
    v.addEventListener('error', function () { finish(null); });
    setTimeout(function () { finish(null); }, 8000);
    v.src = post.file_url;
  }
