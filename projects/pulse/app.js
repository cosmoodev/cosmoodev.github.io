(function () {
  const DEMO_TRACKS = [
    {
      id: "demo-midnight-pulse",
      title: "Midnight Pulse",
      artist: "Kairo & Nori",
      duration: 24,
      coverUrl: "assets/covers/midnight-pulse.svg",
      streamUrl: "assets/audio/midnight-pulse.wav",
      source: "local",
      sourceLabel: "Pulse Originals",
      genre: "Synthwave",
      moods: ["night", "energy"],
      lyrics:
        "[00:01.00] Midnight pulse across the neon skyline\n[00:06.50] City lights are drifting into focus\n[00:12.00] Keep the frequency alive tonight\n[00:18.00] Echoes fading through the quiet wire",
    },
    {
      id: "demo-velvet-rain",
      title: "Velvet Rain",
      artist: "Sora Lind",
      duration: 24,
      coverUrl: "assets/covers/velvet-rain.svg",
      streamUrl: "assets/audio/velvet-rain.wav",
      source: "local",
      sourceLabel: "Pulse Originals",
      genre: "Lo-Fi",
      moods: ["chill", "lofi", "focus"],
      lyrics:
        "[00:01.50] Velvet rain against the window glass\n[00:07.00] Slowing down the rhythm of the evening\n[00:13.00] Warm Rhodes drifting through the room\n[00:18.50] Stay inside the sound until the morning",
    },
    {
      id: "demo-deep-focus",
      title: "Suborbital Drift",
      artist: "Aether Unit",
      duration: 24,
      coverUrl: "assets/covers/suborbital-drift.svg",
      streamUrl: "assets/audio/suborbital-drift.wav",
      source: "local",
      sourceLabel: "Pulse Originals",
      genre: "Ambient Electronic",
      moods: ["focus", "night", "chill"],
    },
    {
      id: "demo-solar-flare",
      title: "Solar Flare 909",
      artist: "Mirek",
      duration: 24,
      coverUrl: "assets/covers/solar-flare.svg",
      streamUrl: "assets/audio/solar-flare.wav",
      source: "local",
      sourceLabel: "Pulse Originals",
      genre: "Electronic",
      moods: ["energy", "workout"],
    },
  ];

  const ICONS = {
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    prev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5" stroke="currentColor" stroke-width="2"/></svg>',
    next: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19" stroke="currentColor" stroke-width="2"/></svg>',
    heartOutline: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
    heartFilled: '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FF3B5C" stroke="#FF3B5C" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
    expand: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  };

  function makeWaveform(seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const arr = [];
    for (let i = 0; i < 48; i++) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      const r = ((h >>> 0) % 1000) / 1000;
      const arc = 0.48 + 0.34 * Math.sin((i / 48) * Math.PI);
      arr.push(Math.max(0.2, Math.min(1, arc + (r - 0.5) * 0.35)));
    }
    return arr;
  }

  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  const state = {
    tracks: [...DEMO_TRACKS, ...loadStorage("pulse_user_tracks", [])],
    likedIds: loadStorage("pulse_likes", ["demo-midnight-pulse", "demo-velvet-rain"]),
    playlists: loadStorage("pulse_playlists", [
      { id: "pl-night", name: "Ночной драйв", trackIds: ["demo-midnight-pulse", "demo-deep-focus"] },
      { id: "pl-focus", name: "Чистый фокус", trackIds: ["demo-velvet-rain", "demo-deep-focus"] },
    ]),
    queue: [],
    queueIdx: -1,
    isPlaying: false,
    waveActive: false,
    waveMood: "all",
    searchSource: "all",
    currentTime: 0,
    duration: 24,
    activeTab: "wave",
    activePlaylistId: null,
    lyricsLines: [],
    lyricsSynced: false,
    ytPlayer: null,
    ytReady: false,
    pendingYtId: null,
  };

  state.tracks.forEach((t) => {
    if (!t.waveform) t.waveform = makeWaveform(t.id);
  });

  const audio = document.getElementById("pulse-audio");
  const fmt = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  function getCurrentTrack() {
    return state.queueIdx >= 0 ? state.queue[state.queueIdx] : null;
  }

  function renderIconButtons() {
    document.getElementById("prev-btn").innerHTML = ICONS.prev;
    document.getElementById("next-btn").innerHTML = ICONS.next;
    document.getElementById("fs-prev-btn").innerHTML = ICONS.prev;
    document.getElementById("fs-next-btn").innerHTML = ICONS.next;
    document.getElementById("fs-expand-btn").innerHTML = ICONS.expand;
    updatePlayButtons();
  }

  function updatePlayButtons() {
    const icon = state.isPlaying ? ICONS.pause : ICONS.play;
    document.getElementById("play-pause-btn").innerHTML = icon;
    document.getElementById("fs-play-btn").innerHTML = icon;
    const waveHero = document.getElementById("wave-hero");
    const waveLabel = document.getElementById("wave-play-label");
    if (state.waveActive && state.isPlaying) {
      waveHero.classList.add("playing");
      waveLabel.textContent = "Пауза волны";
    } else {
      waveHero.classList.remove("playing");
      waveLabel.textContent = state.waveActive ? "Продолжить волну" : "Включить волну";
    }
  }

  function renderWaveform(containerId, track) {
    const el = document.getElementById(containerId);
    const wf = (track && track.waveform) || makeWaveform("default");
    const dur = state.duration > 0 ? state.duration : (track && track.duration) || 1;
    const ratio = Math.max(0, Math.min(1, state.currentTime / dur));

    if (el.childElementCount !== wf.length) {
      el.innerHTML = wf
        .map((v) => `<span class="wf-bar" style="height:${Math.round(v * 100)}%"></span>`)
        .join("");
    }
    Array.from(el.children).forEach((bar, idx) => {
      const played = (idx + 0.5) / wf.length <= ratio;
      bar.classList.toggle("played", played);
    });
  }

  function bindWaveformSeek(containerId) {
    const el = document.getElementById(containerId);
    el.addEventListener("click", (e) => {
      const cur = getCurrentTrack();
      if (!cur) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const dur = state.duration > 0 ? state.duration : cur.duration || 1;
      seekTo(ratio * dur);
    });
  }

  function seekTo(sec) {
    const cur = getCurrentTrack();
    if (!cur) return;
    if (cur.source === "youtube" && state.ytReady && state.ytPlayer) {
      state.ytPlayer.seekTo(sec, true);
    } else {
      audio.currentTime = sec;
    }
    state.currentTime = sec;
    updatePlayerUI();
  }

  function updatePlayerUI() {
    const cur = getCurrentTrack();
    document.getElementById("time-current").textContent = fmt(state.currentTime);
    document.getElementById("time-total").textContent = fmt(state.duration);
    document.getElementById("fs-time-cur").textContent = fmt(state.currentTime);
    document.getElementById("fs-time-dur").textContent = fmt(state.duration);
    renderWaveform("player-waveform", cur);
    renderWaveform("fs-waveform", cur);

    if (!cur) return;
    document.getElementById("player-cover").src = cur.coverUrl;
    document.getElementById("player-title-btn").textContent = cur.title;
    document.getElementById("player-artist").textContent = cur.artist;
    document.getElementById("fs-cover").src = cur.coverUrl;
    document.getElementById("fs-title").textContent = cur.title;
    document.getElementById("fs-artist").textContent = cur.artist;
    document.getElementById("fs-source-badge").textContent = cur.sourceLabel || cur.genre || "Pulse";
    document.getElementById("fs-backdrop").style.backgroundImage = `url(${cur.coverUrl})`;

    const liked = state.likedIds.includes(cur.id);
    const heartHtml = liked ? ICONS.heartFilled : ICONS.heartOutline;
    const pLike = document.getElementById("player-like-btn");
    const fLike = document.getElementById("fs-like-btn");
    pLike.innerHTML = heartHtml;
    fLike.innerHTML = heartHtml;
    pLike.classList.toggle("liked", liked);
    fLike.classList.toggle("liked", liked);

    if (state.waveActive) {
      document.getElementById("wave-subtitle").textContent = `Сейчас в потоке: ${cur.title} — ${cur.artist}`;
    }
    updateLyricsHighlight();
  }

  function startYoutube(youtubeId) {
    const run = (player) => {
      player.setVolume(Math.round(Number(document.getElementById("volume-slider").value) * 100));
      player.loadVideoById(youtubeId);
      player.playVideo();
    };
    if (state.ytReady && state.ytPlayer) {
      run(state.ytPlayer);
      return;
    }
    state.pendingYtId = youtubeId;
    const mount = () => {
      if (!window.YT || !window.YT.Player || state.ytPlayer) return;
      state.ytPlayer = new window.YT.Player("pulse-yt-player", {
        height: "90",
        width: "160",
        videoId: state.pendingYtId || youtubeId,
        playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
        events: {
          onReady: (e) => {
            state.ytReady = true;
            if (state.pendingYtId) {
              run(e.target);
              state.pendingYtId = null;
            }
          },
          onStateChange: (e) => {
            if (e.data === 0) nextTrack();
            if (e.data === 1) {
              state.isPlaying = true;
              updatePlayButtons();
            }
          },
        },
      });
    };
    if (window.YT && window.YT.Player) mount();
    else {
      window.onYouTubeIframeAPIReady = mount;
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  }

  function playTrack(track, queueList, fromWave) {
    state.waveActive = Boolean(fromWave);
    if (queueList && queueList.length) {
      state.queue = queueList;
      state.queueIdx = queueList.findIndex((t) => t.id === track.id);
      if (state.queueIdx < 0) state.queueIdx = 0;
    } else {
      const idx = state.queue.findIndex((t) => t.id === track.id);
      if (idx >= 0) state.queueIdx = idx;
      else {
        state.queue.unshift(track);
        state.queueIdx = 0;
      }
    }
    state.currentTime = 0;
    state.duration = track.duration || 30;
    state.isPlaying = true;

    if (track.source === "youtube" && track.youtubeId) {
      audio.pause();
      startYoutube(track.youtubeId);
    } else {
      if (state.ytReady && state.ytPlayer) {
        try { state.ytPlayer.pauseVideo(); } catch {}
      }
      audio.src = track.streamUrl;
      audio.volume = Number(document.getElementById("volume-slider").value);
      audio.play().catch(() => {
        state.isPlaying = false;
        updatePlayButtons();
      });
    }

    updatePlayerUI();
    updatePlayButtons();
    renderAllLists();
    renderFsQueue();
    loadLyricsForTrack(track);
  }

  function togglePlayPause() {
    const cur = getCurrentTrack();
    if (!cur) {
      startWave();
      return;
    }
    if (cur.source === "youtube" && state.ytReady && state.ytPlayer) {
      if (state.isPlaying) state.ytPlayer.pauseVideo();
      else state.ytPlayer.playVideo();
      state.isPlaying = !state.isPlaying;
    } else {
      if (state.isPlaying) {
        audio.pause();
        state.isPlaying = false;
      } else {
        audio.play().catch(() => {});
        state.isPlaying = true;
      }
    }
    updatePlayButtons();
  }

  function nextTrack() {
    if (!state.queue.length) return;
    const nextIdx = (state.queueIdx + 1) % state.queue.length;
    playTrack(state.queue[nextIdx], state.queue, state.waveActive);
  }

  function prevTrack() {
    if (!state.queue.length) return;
    const prevIdx = state.queueIdx > 0 ? state.queueIdx - 1 : state.queue.length - 1;
    playTrack(state.queue[prevIdx], state.queue, state.waveActive);
  }

  function toggleLike(track) {
    if (!track) return;
    const idx = state.likedIds.indexOf(track.id);
    if (idx >= 0) state.likedIds.splice(idx, 1);
    else state.likedIds.unshift(track.id);
    if (!state.tracks.some((t) => t.id === track.id)) {
      state.tracks.unshift(track);
    }
    saveStorage("pulse_likes", state.likedIds);
    updatePlayerUI();
    renderAllLists();
  }

  function renderTrackRows(containerId, list, fromWave) {
    const el = document.getElementById(containerId);
    const cur = getCurrentTrack();
    if (!list.length) {
      el.innerHTML = '<div class="empty-box">Треков пока нет.</div>';
      return;
    }
    el.innerHTML = list
      .map((t, idx) => {
        const isActive = cur && cur.id === t.id;
        const liked = state.likedIds.includes(t.id);
        return `
        <div class="track-row ${isActive ? "active" : ""}" data-id="${t.id}">
          <span class="track-idx">${idx + 1}</span>
          <button type="button" class="track-cover-btn" data-play="${idx}">
            <img src="${t.coverUrl}" alt="" loading="lazy" />
          </button>
          <div class="track-info">
            <div class="track-title">${escapeHtml(t.title)}</div>
            <div class="track-sub">${escapeHtml(t.artist)} · ${escapeHtml(t.genre || "Music")}</div>
          </div>
          <span class="src-badge">${escapeHtml(t.sourceLabel || t.source)}</span>
          <button type="button" class="heart-btn ${liked ? "liked" : ""}" data-like="${idx}" aria-label="Лайк">
            ${liked ? ICONS.heartFilled : ICONS.heartOutline}
          </button>
          <span class="track-dur">${fmt(t.duration)}</span>
        </div>`;
      })
      .join("");

    el.querySelectorAll("[data-play]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.getAttribute("data-play"));
        playTrack(list[i], list, Boolean(fromWave));
      });
    });
    el.querySelectorAll(".track-title").forEach((titleEl, i) => {
      titleEl.style.cursor = "pointer";
      titleEl.addEventListener("click", () => playTrack(list[i], list, Boolean(fromWave)));
    });
    el.querySelectorAll("[data-like]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.getAttribute("data-like"));
        toggleLike(list[i]);
      });
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAllLists() {
    document.getElementById("likes-count").textContent = state.likedIds.length;
    document.getElementById("catalog-count").textContent = `${state.tracks.length} треков доступно`;
    renderTrackRows("wave-track-list", state.tracks, false);

    const likedTracks = state.likedIds
      .map((id) => state.tracks.find((t) => t.id === id))
      .filter(Boolean);
    document.getElementById("likes-subtitle").textContent = `${likedTracks.length} треков · На основе лайков строится «Моя волна»`;
    renderTrackRows("likes-track-list", likedTracks, false);

    const plBox = document.getElementById("sidebar-playlists");
    plBox.innerHTML = state.playlists
      .map(
        (pl) =>
          `<button type="button" class="pl-btn ${
            state.activeTab === "playlist" && state.activePlaylistId === pl.id ? "active" : ""
          }" data-pl="${pl.id}"><span>${escapeHtml(pl.name)}</span><span>${pl.trackIds.length}</span></button>`
      )
      .join("");

    plBox.querySelectorAll("[data-pl]").forEach((b) => {
      b.addEventListener("click", () => {
        state.activePlaylistId = b.getAttribute("data-pl");
        switchTab("playlist");
        renderPlaylistView();
      });
    });
  }

  function renderPlaylistView() {
    const pl = state.playlists.find((p) => p.id === state.activePlaylistId);
    if (!pl) return;
    document.getElementById("pl-view-title").textContent = pl.name;
    document.getElementById("pl-view-desc").textContent = `${pl.trackIds.length} треков`;
    const list = pl.trackIds
      .map((id) => state.tracks.find((t) => t.id === id))
      .filter(Boolean);
    renderTrackRows("playlist-track-list", list, false);
    document.getElementById("play-pl-btn").onclick = () => {
      if (list.length) playTrack(list[0], list, false);
    };
  }

  function startWave(mood) {
    if (mood) state.waveMood = mood;
    const pool = state.tracks.filter(
      (t) => state.waveMood === "all" || (t.moods && t.moods.includes(state.waveMood))
    );
    const list = [...(pool.length ? pool : state.tracks)].sort(() => Math.random() - 0.5);
    if (list.length) playTrack(list[0], list, true);
  }

  function renderFsQueue() {
    const pane = document.getElementById("fs-queue-pane");
    pane.innerHTML = state.queue
      .map(
        (t, idx) => `
      <div class="track-row ${idx === state.queueIdx ? "active" : ""}" data-q="${idx}">
        <span class="track-idx">${idx + 1}</span>
        <div class="track-info">
          <div class="track-title">${escapeHtml(t.title)}</div>
          <div class="track-sub">${escapeHtml(t.artist)}</div>
        </div>
        <span class="track-dur">${fmt(t.duration)}</span>
      </div>`
      )
      .join("");
    pane.querySelectorAll("[data-q]").forEach((row) => {
      row.style.cursor = "pointer";
      row.addEventListener("click", () => {
        const i = Number(row.getAttribute("data-q"));
        playTrack(state.queue[i], state.queue, state.waveActive);
      });
    });
  }

  function parseLrc(raw) {
    const lines = [];
    let synced = false;
    const re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    for (const row of raw.split(/\r?\n/)) {
      const m = [...row.matchAll(re)];
      const txt = row.replace(re, "").trim();
      if (m.length && txt) {
        synced = true;
        const sec = Number(m[0][1]) * 60 + Number(m[0][2]) + Number((m[0][3] || "0").padEnd(3, "0").slice(0, 3)) / 1000;
        lines.push({ timeSec: sec, text: txt });
      } else if (txt) {
        lines.push({ timeSec: null, text: txt });
      }
    }
    return { lines, synced };
  }

  async function loadLyricsForTrack(track) {
    const pane = document.getElementById("fs-lyrics-pane");
    if (track.lyrics) {
      const p = parseLrc(track.lyrics);
      state.lyricsLines = p.lines;
      state.lyricsSynced = p.synced;
      renderLyricsPane();
      return;
    }
    pane.innerHTML = '<div class="empty-box">Ищем текст песни в LRCLIB...</div>';
    try {
      const res = await fetch(
        `https://lrclib.net/api/get?track_name=${encodeURIComponent(track.title)}&artist_name=${encodeURIComponent(track.artist)}`
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data.syncedLyrics || data.plainLyrics;
        if (raw) {
          const p = parseLrc(raw);
          state.lyricsLines = p.lines;
          state.lyricsSynced = p.synced;
          renderLyricsPane();
          return;
        }
      }
    } catch {}
    state.lyricsLines = [];
    pane.innerHTML = '<div class="empty-box">Текст для этого трека не найден.</div>';
  }

  function renderLyricsPane() {
    const pane = document.getElementById("fs-lyrics-pane");
    if (!state.lyricsLines.length) return;
    pane.innerHTML = state.lyricsLines
      .map(
        (l, idx) =>
          `<button type="button" class="lyric-line" data-lidx="${idx}">${escapeHtml(l.text)}</button>`
      )
      .join("");
    pane.querySelectorAll("[data-lidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const line = state.lyricsLines[Number(btn.getAttribute("data-lidx"))];
        if (line && line.timeSec !== null) seekTo(line.timeSec);
      });
    });
    updateLyricsHighlight();
  }

  function updateLyricsHighlight() {
    if (!state.lyricsSynced || !state.lyricsLines.length) return;
    let active = -1;
    for (let i = 0; i < state.lyricsLines.length; i++) {
      if (state.lyricsLines[i].timeSec !== null && state.lyricsLines[i].timeSec <= state.currentTime + 0.35) {
        active = i;
      }
    }
    document.querySelectorAll(".lyric-line").forEach((el, idx) => {
      el.classList.toggle("active", idx === active);
    });
  }

  async function fetchAudiusTrending() {
    try {
      const res = await fetch("https://api.audius.co/v1/tracks/trending?app_name=PULSE&limit=10");
      if (!res.ok) return;
      const json = await res.json();
      const mapped = (json.data || []).map((item) => {
        const id = `audius-${item.id}`;
        return {
          id,
          title: item.title || "Untitled",
          artist: (item.user && item.user.name) || "Audius Artist",
          duration: Math.max(15, Number(item.duration || 180)),
          coverUrl: (item.artwork && item.artwork["480x480"]) || "assets/covers/midnight-pulse.svg",
          streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=PULSE`,
          source: "audius",
          sourceLabel: "Audius",
          genre: item.genre || "Electronic",
          moods: ["energy", "chill"],
          waveform: makeWaveform(id),
        };
      });
      const seen = new Set(state.tracks.map((t) => t.id));
      mapped.forEach((t) => {
        if (!seen.has(t.id)) state.tracks.push(t);
      });
      renderAllLists();
    } catch {}
  }

  async function runSearch(q) {
    const box = document.getElementById("search-results");
    const query = q.trim();
    if (!query) {
      box.innerHTML = '<div class="empty-box">Введите артиста или трек (например: <strong>Daft Punk</strong>, <strong>Synthwave</strong>).</div>';
      return;
    }
    box.innerHTML = '<div class="empty-box">Ищем в открытых потоках и медиатеке...</div>';
    const lower = query.toLowerCase();
    const local = state.tracks.filter(
      (t) => t.title.toLowerCase().includes(lower) || t.artist.toLowerCase().includes(lower) || (t.genre || "").toLowerCase().includes(lower)
    );

    let audius = [];
    let itunes = [];
    try {
      if (state.searchSource === "all" || state.searchSource === "audius") {
        const r = await fetch(`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=PULSE&limit=10`);
        if (r.ok) {
          const j = await r.json();
          audius = (j.data || []).map((item) => {
            const id = `audius-${item.id}`;
            return {
              id,
              title: item.title || "Track",
              artist: (item.user && item.user.name) || "Artist",
              duration: Number(item.duration || 180),
              coverUrl: (item.artwork && item.artwork["480x480"]) || "assets/covers/midnight-pulse.svg",
              streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=PULSE`,
              source: "audius",
              sourceLabel: "Audius",
              genre: item.genre || "Electronic",
              waveform: makeWaveform(id),
            };
          });
        }
      }
      if (state.searchSource === "all" || state.searchSource === "itunes") {
        const r2 = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=10`);
        if (r2.ok) {
          const j2 = await r2.json();
          itunes = (j2.results || [])
            .filter((i) => i.previewUrl)
            .map((i) => {
              const id = `itunes-${i.trackId}`;
              return {
                id,
                title: i.trackName,
                artist: i.artistName,
                duration: 30,
                coverUrl: (i.artworkUrl100 || "").replace("100x100bb", "600x600bb") || "assets/covers/solar-flare.svg",
                streamUrl: i.previewUrl,
                source: "itunes",
                sourceLabel: "iTunes",
                genre: i.primaryGenreName || "Pop",
                waveform: makeWaveform(id),
              };
            });
        }
      }
    } catch {}

    const list =
      state.searchSource === "local"
        ? local
        : state.searchSource === "audius"
        ? audius
        : state.searchSource === "itunes"
        ? itunes
        : [...local, ...audius, ...itunes];
    renderTrackRows("search-results", list, false);
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById(`tab-${tab}`).classList.add("active");
    document.querySelectorAll(".nav-btn, .m-nav-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    renderAllLists();
  }

  // Event wiring
  document.querySelectorAll(".nav-btn, .m-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });
  document.getElementById("open-add-btn").addEventListener("click", () => switchTab("add"));

  document.getElementById("wave-play-btn").addEventListener("click", () => {
    if (state.waveActive) togglePlayPause();
    else startWave();
  });
  document.getElementById("wave-refresh-btn").addEventListener("click", () => startWave());

  document.querySelectorAll("#mood-chips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#mood-chips .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      startWave(chip.getAttribute("data-mood"));
    });
  });

  let searchTimer = null;
  document.getElementById("search-input").addEventListener("input", (e) => {
    switchTab("search");
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(e.target.value), 320);
  });

  document.querySelectorAll("#search-sources .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#search-sources .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.searchSource = chip.getAttribute("data-source");
      runSearch(document.getElementById("search-input").value);
    });
  });

  document.getElementById("play-likes-btn").addEventListener("click", () => {
    const liked = state.likedIds.map((id) => state.tracks.find((t) => t.id === id)).filter(Boolean);
    if (liked.length) playTrack(liked[0], liked, false);
  });

  document.getElementById("new-pl-toggle").addEventListener("click", () => {
    document.getElementById("new-pl-form").classList.toggle("hidden");
  });
  document.getElementById("new-pl-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("new-pl-input").value.trim();
    if (!val) return;
    const pl = { id: `pl-${Date.now().toString(36)}`, name: val, trackIds: [] };
    state.playlists.unshift(pl);
    saveStorage("pulse_playlists", state.playlists);
    document.getElementById("new-pl-input").value = "";
    document.getElementById("new-pl-form").classList.add("hidden");
    renderAllLists();
  });

  document.getElementById("local-audio-file").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (f) document.getElementById("local-file-label").textContent = f.name;
  });

  document.getElementById("add-track-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("add-feedback");
    fb.classList.remove("hidden", "err");
    const file = document.getElementById("local-audio-file").files[0];
    const url = document.getElementById("add-url-input").value.trim();
    const title = document.getElementById("add-title-input").value.trim();
    const artist = document.getElementById("add-artist-input").value.trim();

    if (!file && !url) {
      fb.classList.add("err");
      fb.textContent = "Выберите файл или вставьте ссылку.";
      return;
    }

    let newTrack = null;
    if (file) {
      const objUrl = URL.createObjectURL(file);
      const id = `local-file-${Date.now().toString(36)}`;
      newTrack = {
        id,
        title: title || file.name.replace(/\.[^.]+$/, ""),
        artist: artist || "Локальный трек",
        duration: 180,
        coverUrl: "assets/covers/suborbital-drift.svg",
        streamUrl: objUrl,
        source: "upload",
        sourceLabel: "Файл",
        genre: "Local Audio",
        moods: ["energy"],
        waveform: makeWaveform(id),
      };
    } else {
      const ytMatch = /(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,})/.exec(url);
      if (ytMatch) {
        const ytId = ytMatch[1];
        let ytTitle = title || `YouTube (${ytId})`;
        let ytArtist = artist || "YouTube";
        try {
          const oe = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
          if (oe.ok) {
            const meta = await oe.json();
            if (!title && meta.title) ytTitle = meta.title;
            if (!artist && meta.author_name) ytArtist = meta.author_name;
          }
        } catch {}
        const id = `yt-${ytId}`;
        newTrack = {
          id,
          title: ytTitle,
          artist: ytArtist,
          duration: 210,
          coverUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          streamUrl: url,
          youtubeId: ytId,
          source: "youtube",
          sourceLabel: "YouTube",
          genre: "YouTube Music",
          moods: ["energy"],
          waveform: makeWaveform(id),
        };
      } else {
        const id = `url-${Date.now().toString(36)}`;
        newTrack = {
          id,
          title: title || "Web Audio Stream",
          artist: artist || "URL",
          duration: 180,
          coverUrl: "assets/covers/solar-flare.svg",
          streamUrl: url,
          source: "url",
          sourceLabel: "URL",
          genre: "Stream",
          moods: ["energy"],
          waveform: makeWaveform(id),
        };
      }
    }

    state.tracks.unshift(newTrack);
    if (!file) {
      const saved = loadStorage("pulse_user_tracks", []);
      saved.unshift(newTrack);
      saveStorage("pulse_user_tracks", saved);
    }
    fb.textContent = `Трек «${newTrack.title}» добавлен и запущен!`;
    renderAllLists();
    playTrack(newTrack, state.tracks, false);
  });

  // Player controls
  document.getElementById("play-pause-btn").addEventListener("click", togglePlayPause);
  document.getElementById("fs-play-btn").addEventListener("click", togglePlayPause);
  document.getElementById("next-btn").addEventListener("click", nextTrack);
  document.getElementById("fs-next-btn").addEventListener("click", nextTrack);
  document.getElementById("prev-btn").addEventListener("click", prevTrack);
  document.getElementById("fs-prev-btn").addEventListener("click", prevTrack);
  document.getElementById("player-like-btn").addEventListener("click", () => toggleLike(getCurrentTrack()));
  document.getElementById("fs-like-btn").addEventListener("click", () => toggleLike(getCurrentTrack()));

  document.getElementById("volume-slider").addEventListener("input", (e) => {
    const v = Number(e.target.value);
    audio.volume = v;
    if (state.ytReady && state.ytPlayer) state.ytPlayer.setVolume(Math.round(v * 100));
  });

  const openFs = () => {
    if (!getCurrentTrack()) return;
    document.getElementById("fullscreen-modal").classList.remove("hidden");
  };
  const closeFs = () => document.getElementById("fullscreen-modal").classList.add("hidden");
  document.getElementById("fs-open-btn").addEventListener("click", openFs);
  document.getElementById("fs-expand-btn").addEventListener("click", openFs);
  document.getElementById("player-title-btn").addEventListener("click", openFs);
  document.getElementById("fs-close-btn").addEventListener("click", closeFs);

  document.querySelectorAll(".fs-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".fs-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".fs-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`fs-${tab.getAttribute("data-fstab")}-pane`).classList.add("active");
    });
  });

  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    if (e.code === "Space") { e.preventDefault(); togglePlayPause(); }
    if (e.key.toLowerCase() === "f") openFs();
    if (e.key === "Escape") closeFs();
  });

  audio.addEventListener("timeupdate", () => {
    const cur = getCurrentTrack();
    if (!cur || cur.source === "youtube") return;
    state.currentTime = audio.currentTime;
    if (audio.duration && Number.isFinite(audio.duration)) state.duration = audio.duration;
    updatePlayerUI();
  });
  audio.addEventListener("ended", nextTrack);

  setInterval(() => {
    const cur = getCurrentTrack();
    if (state.isPlaying && cur && cur.source === "youtube" && state.ytReady && state.ytPlayer) {
      try {
        state.currentTime = state.ytPlayer.getCurrentTime() || 0;
        const d = state.ytPlayer.getDuration();
        if (d > 0) state.duration = d;
        updatePlayerUI();
      } catch {}
    }
  }, 350);

  bindWaveformSeek("player-waveform");
  bindWaveformSeek("fs-waveform");
  renderIconButtons();
  renderAllLists();
  updatePlayerUI();
  fetchAudiusTrending();
})();
