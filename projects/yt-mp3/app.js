(() => {
  const urlInput = document.getElementById("url-input");
  const clearBtn = document.getElementById("clear-btn");
  const pasteBtn = document.getElementById("paste-btn");
  const submitBtn = document.getElementById("submit-btn");
  const convertForm = document.getElementById("convert-form");
  const formError = document.getElementById("form-error");
  const demoNotice = document.getElementById("demo-notice");
  const sampleButtons = Array.from(document.querySelectorAll(".sample-btn"));
  const optTags = document.getElementById("opt-tags");
  const optAutoDownload = document.getElementById("opt-autodownload");
  const segButtons = Array.from(document.querySelectorAll(".seg-btn"));

  const previewStrip = document.getElementById("preview-strip");
  const previewThumb = document.getElementById("preview-thumb");
  const previewTitle = document.getElementById("preview-title");
  const previewUploader = document.getElementById("preview-uploader");
  const previewDuration = document.getElementById("preview-duration");

  const jobsList = document.getElementById("jobs-list");
  const emptyState = document.getElementById("empty-state");
  const clearDoneBtn = document.getElementById("clear-done-btn");

  const engineStatus = document.getElementById("engine-status");
  const engineStatusText = document.getElementById("engine-status-text");

  let apiBase = null; // string when live backend detected, null in static demo mode
  let selectedBitrate = "320";
  let previewTimer = null;
  let previewController = null;
  let lastPreviewedUrl = "";

  const jobStore = new Map();
  const eventSources = new Map();
  const pollTimers = new Map();
  const autoDownloaded = new Set();
  const audioPlayers = new Map();
  const demoBlobUrls = new Map();
  let activeAudioId = null;

  const ICONS = {
    download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
    trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    retry: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    pause: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
    music: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  };

  function isLikelyYoutubeUrl(value) {
    const trimmed = value.trim();
    if (!trimmed) return false;
    return /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/[A-Za-z0-9_-]{5,}|music\.youtube\.com\/watch)/i.test(trimmed);
  }

  function extractVideoId(url) {
    try {
      const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
      if (parsed.hostname.includes("youtu.be")) {
        return parsed.pathname.replace("/", "").split("/")[0] || "";
      }
      if (parsed.pathname.startsWith("/shorts/") || parsed.pathname.startsWith("/live/")) {
        return parsed.pathname.split("/")[2] || "";
      }
      return parsed.searchParams.get("v") || "";
    } catch {
      return "";
    }
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  function formatBytes(bytes) {
    const num = Number(bytes) || 0;
    if (num <= 0) return "—";
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(0)} КБ`;
    return `${(num / (1024 * 1024)).toFixed(1)} МБ`;
  }

  function formatSpeed(bytesPerSec) {
    const num = Number(bytesPerSec) || 0;
    if (num <= 0) return "";
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(0)} КБ/с`;
    return `${(num / (1024 * 1024)).toFixed(1)} МБ/с`;
  }

  function showError(message) {
    if (!message) {
      formError.classList.add("hidden");
      formError.textContent = "";
      return;
    }
    formError.textContent = message;
    formError.classList.remove("hidden");
  }

  function hidePreview() {
    previewStrip.classList.add("hidden");
    lastPreviewedUrl = "";
  }

  function getDownloadHref(job) {
    if (job._demoBlobUrl) return job._demoBlobUrl;
    return `${apiBase}/api/jobs/${encodeURIComponent(job.id)}/download`;
  }

  function getAudioStreamSrc(job) {
    if (job._demoBlobUrl) return job._demoBlobUrl;
    return `${apiBase}/api/jobs/${encodeURIComponent(job.id)}/download?inline=1`;
  }

  function triggerDownload(job) {
    const link = document.createElement("a");
    link.href = getDownloadHref(job);
    if (job.filename) link.download = job.filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function probeBackend(base) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    try {
      const res = await fetch(`${base}/api/health`, { signal: controller.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && typeof data.ok === "boolean") return data;
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkHealth() {
    const candidates = [""];
    if (window.location.origin !== "http://127.0.0.1:8765") {
      candidates.push("http://127.0.0.1:8765");
    }

    for (const base of candidates) {
      const data = await probeBackend(base);
      if (data && data.ok) {
        apiBase = base;
        engineStatus.classList.remove("demo", "fail");
        engineStatus.classList.add("ready");
        engineStatusText.textContent = `FFmpeg + yt-dlp ${data.yt_dlp_version}`;
        demoNotice.classList.add("hidden");
        return;
      }
    }

    apiBase = null;
    engineStatus.classList.remove("ready", "fail");
    engineStatus.classList.add("demo");
    engineStatusText.textContent = "Демо-режим (портфолио)";
    demoNotice.classList.remove("hidden");
  }

  async function fetchYoutubeOEmbed(url) {
    const videoId = extractVideoId(url);
    const fallbackThumb = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "";
    try {
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
      if (res.ok) {
        const data = await res.json();
        return {
          title: data.title || "YouTube Audio Track",
          uploader: data.author_name || "YouTube",
          thumbnail: data.thumbnail_url || fallbackThumb,
          duration: 215,
        };
      }
    } catch {
      // Fallback below
    }
    return {
      title: videoId ? `YouTube Track (${videoId})` : "YouTube Audio Track",
      uploader: "YouTube",
      thumbnail: fallbackThumb,
      duration: 185,
    };
  }

  async function fetchPreview(url) {
    const trimmed = url.trim();
    if (!isLikelyYoutubeUrl(trimmed)) {
      hidePreview();
      return;
    }
    if (trimmed === lastPreviewedUrl) return;

    if (previewController) previewController.abort();
    previewController = new AbortController();

    try {
      let info;
      if (apiBase !== null) {
        const res = await fetch(`${apiBase}/api/info`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: trimmed }),
          signal: previewController.signal,
        });
        if (!res.ok) {
          hidePreview();
          return;
        }
        info = await res.json();
      } else {
        info = await fetchYoutubeOEmbed(trimmed);
      }

      if (urlInput.value.trim() !== trimmed) return;

      lastPreviewedUrl = trimmed;
      previewThumb.src = info.thumbnail || "";
      previewThumb.alt = info.title || "Обложка видео";
      previewTitle.textContent = info.title || "Видео YouTube";
      previewUploader.textContent = info.uploader || "YouTube";
      previewDuration.textContent = info.duration ? formatDuration(info.duration) : "—";
      previewStrip.classList.remove("hidden");
    } catch (err) {
      if (err.name !== "AbortError") hidePreview();
    }
  }

  function syncInputButtons() {
    const hasVal = urlInput.value.trim().length > 0;
    clearBtn.classList.toggle("hidden", !hasVal);
  }

  function syncQueueChrome() {
    const hasJobs = jobStore.size > 0;
    emptyState.classList.toggle("hidden", hasJobs);
    const hasFinished = Array.from(jobStore.values()).some(
      (j) => j.status === "ready" || j.status === "error"
    );
    clearDoneBtn.classList.toggle("hidden", !hasFinished);
  }

  function stopAudio(jobId) {
    const entry = audioPlayers.get(jobId);
    if (!entry) return;
    entry.audio.pause();
    entry.playBtn.innerHTML = ICONS.play;
    entry.playBtn.setAttribute("aria-label", "Воспроизвести");
    if (activeAudioId === jobId) activeAudioId = null;
  }

  function cleanupAudio(jobId) {
    const entry = audioPlayers.get(jobId);
    if (entry) {
      entry.audio.pause();
      entry.audio.src = "";
      audioPlayers.delete(jobId);
    }
    const blobUrl = demoBlobUrls.get(jobId);
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      demoBlobUrls.delete(jobId);
    }
    if (activeAudioId === jobId) activeAudioId = null;
  }

  function renderJobCard(job) {
    let li = document.getElementById(`job-${job.id}`);
    const isNew = !li;
    if (!li) {
      li = document.createElement("li");
      li.id = `job-${job.id}`;
      li.className = "job-card";
      jobsList.prepend(li);
    }

    li.classList.toggle("is-ready", job.status === "ready");
    li.classList.toggle("is-error", job.status === "error");

    const titleText = job.title || job.url;
    const uploaderText = job.uploader || "YouTube";

    let badgeClass = "working";
    let badgeText = "Обработка";
    if (job.status === "ready") {
      badgeClass = "ready";
      badgeText = job._isDemo ? "Демо-превью" : "MP3 готов";
    } else if (job.status === "error") {
      badgeClass = "error";
      badgeText = "Ошибка";
    } else if (job.status === "converting") {
      badgeText = "Конвертация";
    } else if (job.status === "downloading") {
      badgeText = "Загрузка";
    }

    let topEl = li.querySelector(".job-top");
    if (!topEl) {
      topEl = document.createElement("div");
      topEl.className = "job-top";
      topEl.innerHTML = `
        <div class="job-thumb">${ICONS.music}</div>
        <div class="job-main">
          <div class="job-title"></div>
          <div class="job-meta">
            <span class="job-uploader"></span>
            <span class="badge job-bitrate"></span>
            <span class="badge job-status-badge"></span>
            <span class="job-size mono"></span>
          </div>
        </div>
        <div class="job-actions"></div>
      `;
      li.appendChild(topEl);
    }

    const thumbWrap = topEl.querySelector(".job-thumb");
    if (job.thumbnail && !thumbWrap.querySelector("img")) {
      const img = document.createElement("img");
      img.src = job.thumbnail;
      img.alt = titleText;
      thumbWrap.innerHTML = "";
      thumbWrap.appendChild(img);
    }

    topEl.querySelector(".job-title").textContent = titleText;
    topEl.querySelector(".job-uploader").textContent = uploaderText;
    topEl.querySelector(".job-bitrate").textContent = `${job.bitrate} kbps`;

    const statusBadge = topEl.querySelector(".job-status-badge");
    statusBadge.className = `badge job-status-badge ${badgeClass}`;
    statusBadge.textContent = badgeText;

    const sizeEl = topEl.querySelector(".job-size");
    if (job.status === "ready" && job.file_size > 0) {
      const durStr = job.duration ? `${formatDuration(job.duration)} · ` : "";
      sizeEl.textContent = `${durStr}${formatBytes(job.file_size)}`;
    } else if (job.duration) {
      sizeEl.textContent = formatDuration(job.duration);
    } else {
      sizeEl.textContent = "";
    }

    const actionsEl = topEl.querySelector(".job-actions");
    const renderedState = actionsEl.dataset.state;
    if (renderedState !== job.status) {
      actionsEl.dataset.state = job.status;
      actionsEl.innerHTML = "";

      if (job.status === "ready") {
        const dlLink = document.createElement("a");
        dlLink.className = "btn-download";
        dlLink.href = getDownloadHref(job);
        dlLink.download = job.filename || "audio.mp3";
        dlLink.innerHTML = `${ICONS.download}<span>${job._isDemo ? "Скачать демо" : "Скачать MP3"}</span>`;
        actionsEl.appendChild(dlLink);
      } else if (job.status === "error") {
        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "btn-secondary";
        retryBtn.innerHTML = `${ICONS.retry}<span>Повторить</span>`;
        retryBtn.addEventListener("click", () => {
          startConversion(job.url, job.bitrate, job.embed_metadata, job.embed_thumbnail);
          removeJob(job.id);
        });
        actionsEl.appendChild(retryBtn);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn-remove";
      removeBtn.title = "Убрать из списка";
      removeBtn.setAttribute("aria-label", "Убрать из списка");
      removeBtn.innerHTML = ICONS.trash;
      removeBtn.addEventListener("click", () => removeJob(job.id));
      actionsEl.appendChild(removeBtn);
    }

    let progressWrap = li.querySelector(".job-progress-wrap");
    if (job.status === "queued" || job.status === "fetching" || job.status === "downloading" || job.status === "converting") {
      if (!progressWrap) {
        progressWrap = document.createElement("div");
        progressWrap.className = "job-progress-wrap";
        progressWrap.innerHTML = `
          <div class="progress-head">
            <span class="progress-stage"></span>
            <div class="progress-stats">
              <span class="progress-speed"></span>
              <span class="progress-eta"></span>
              <span class="progress-pct"></span>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill"></div>
          </div>
        `;
        li.appendChild(progressWrap);
      }

      progressWrap.querySelector(".progress-stage").textContent = job.stage_label || "Обработка…";
      progressWrap.querySelector(".progress-speed").textContent =
        job.status === "downloading" ? formatSpeed(job.speed) : "";
      progressWrap.querySelector(".progress-eta").textContent =
        job.status === "downloading" && job.eta ? `~${formatDuration(job.eta)}` : "";
      progressWrap.querySelector(".progress-pct").textContent = `${Math.round(job.percent || 0)}%`;

      const fill = progressWrap.querySelector(".progress-fill");
      fill.style.width = `${Math.min(100, Math.max(0, job.percent || 0))}%`;
      fill.classList.toggle("converting", job.status === "converting");
    } else if (progressWrap) {
      progressWrap.remove();
    }

    let errEl = li.querySelector(".job-error-msg");
    if (job.status === "error") {
      if (!errEl) {
        errEl = document.createElement("div");
        errEl.className = "job-error-msg";
        li.appendChild(errEl);
      }
      errEl.textContent = job.error || "Не удалось конвертировать видео.";
    } else if (errEl) {
      errEl.remove();
    }

    if (job.status === "ready" && !li.querySelector(".player-bar")) {
      const playerBar = document.createElement("div");
      playerBar.className = "player-bar";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "play-toggle";
      playBtn.setAttribute("aria-label", "Воспроизвести");
      playBtn.innerHTML = ICONS.play;

      const seekRange = document.createElement("input");
      seekRange.type = "range";
      seekRange.className = "seek-range";
      seekRange.min = "0";
      seekRange.max = "100";
      seekRange.value = "0";
      seekRange.step = "0.1";
      seekRange.setAttribute("aria-label", "Позиция воспроизведения");

      const timeDisplay = document.createElement("span");
      timeDisplay.className = "player-time";
      timeDisplay.textContent = `00:00 / ${job.duration ? formatDuration(job.duration) : "00:00"}`;

      const audio = new Audio(getAudioStreamSrc(job));
      audio.preload = "metadata";

      audioPlayers.set(job.id, { audio, playBtn });

      playBtn.addEventListener("click", () => {
        if (audio.paused) {
          if (activeAudioId && activeAudioId !== job.id) {
            stopAudio(activeAudioId);
          }
          activeAudioId = job.id;
          audio.play().catch(() => {});
          playBtn.innerHTML = ICONS.pause;
          playBtn.setAttribute("aria-label", "Пауза");
        } else {
          stopAudio(job.id);
        }
      });

      audio.addEventListener("loadedmetadata", () => {
        const total = Number.isFinite(audio.duration) ? audio.duration : job.duration || 0;
        timeDisplay.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(total)}`;
      });

      audio.addEventListener("timeupdate", () => {
        const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : job.duration || 1;
        seekRange.value = String((audio.currentTime / total) * 100);
        timeDisplay.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(total)}`;
      });

      audio.addEventListener("ended", () => {
        stopAudio(job.id);
        seekRange.value = "0";
      });

      seekRange.addEventListener("input", () => {
        const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : job.duration || 0;
        if (total > 0) {
          audio.currentTime = (Number(seekRange.value) / 100) * total;
        }
      });

      playerBar.append(playBtn, seekRange, timeDisplay);
      li.appendChild(playerBar);
    }

    if (isNew) syncQueueChrome();
  }

  function stopTracking(jobId) {
    const es = eventSources.get(jobId);
    if (es) {
      es.close();
      eventSources.delete(jobId);
    }
    const timer = pollTimers.get(jobId);
    if (timer) {
      clearInterval(timer);
      pollTimers.delete(jobId);
    }
  }

  function handleJobUpdate(job) {
    if (!job || !job.id) return;
    jobStore.set(job.id, job);
    renderJobCard(job);
    syncQueueChrome();

    if (job.status === "ready" || job.status === "error") {
      stopTracking(job.id);
      if (job.status === "ready" && optAutoDownload.checked && !autoDownloaded.has(job.id) && !job._isDemo) {
        autoDownloaded.add(job.id);
        triggerDownload(job);
      }
    }
  }

  function trackJob(jobId) {
    if (typeof EventSource !== "undefined") {
      const es = new EventSource(`${apiBase}/api/jobs/${encodeURIComponent(jobId)}/events`);
      eventSources.set(jobId, es);

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleJobUpdate(data);
        } catch {
          // Ignore malformed chunk
        }
      };

      es.onerror = () => {
        es.close();
        eventSources.delete(jobId);
        const existing = jobStore.get(jobId);
        if (existing && (existing.status === "ready" || existing.status === "error")) {
          return;
        }
        startPolling(jobId);
      };
    } else {
      startPolling(jobId);
    }
  }

  function startPolling(jobId) {
    if (pollTimers.has(jobId)) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${apiBase}/api/jobs/${encodeURIComponent(jobId)}`);
        if (!res.ok) {
          stopTracking(jobId);
          return;
        }
        const data = await res.json();
        handleJobUpdate(data);
      } catch {
        // Keep polling
      }
    }, 600);
    pollTimers.set(jobId, timer);
  }

  function buildDemoWavUrl(durationSec = 8) {
    const sampleRate = 22050;
    const numSamples = sampleRate * durationSec;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    const chord = [220, 277.18, 329.63, 440];
    for (let i = 0; i < numSamples; i += 1) {
      const t = i / sampleRate;
      const env = Math.min(1, t * 4) * Math.min(1, (durationSec - t) * 2);
      const wave = chord.reduce((acc, f) => acc + Math.sin(2 * Math.PI * f * t), 0) / chord.length;
      const sample = Math.max(-1, Math.min(1, wave * 0.25 * env));
      view.setInt16(44 + i * 2, sample * 32767, true);
    }

    const blob = new Blob([buffer], { type: "audio/wav" });
    return URL.createObjectURL(blob);
  }

  async function runDemoConversion(url, bitrate, embedMeta, embedThumb) {
    const id = `demo-${Date.now().toString(36)}`;
    const job = {
      id,
      url,
      bitrate,
      embed_metadata: embedMeta,
      embed_thumbnail: embedThumb,
      status: "fetching",
      stage_label: "Получаем информацию о видео… (демо)",
      percent: 4,
      title: url,
      uploader: "YouTube",
      duration: 8,
      thumbnail: "",
      speed: 0,
      eta: null,
      _isDemo: true,
    };
    handleJobUpdate(job);

    const info = await fetchYoutubeOEmbed(url);
    Object.assign(job, {
      title: info.title,
      uploader: info.uploader,
      thumbnail: info.thumbnail,
      status: "downloading",
      stage_label: "Скачиваем аудиопоток… (демо)",
      percent: 16,
      speed: 1850000,
      eta: 2,
    });
    handleJobUpdate({ ...job });

    const steps = [
      { delay: 320, status: "downloading", stage: "Скачиваем аудиопоток… (демо)", pct: 48, speed: 2400000, eta: 1 },
      { delay: 680, status: "downloading", stage: "Скачиваем аудиопоток… (демо)", pct: 79, speed: 2100000, eta: 1 },
      { delay: 1050, status: "converting", stage: `Конвертируем в MP3 (${bitrate} кбит/с)… (демо)`, pct: 88, speed: 0, eta: 0 },
      { delay: 1450, status: "converting", stage: "Записываем ID3-теги и обложку… (демо)", pct: 95, speed: 0, eta: 0 },
    ];

    steps.forEach((step) => {
      setTimeout(() => {
        if (!jobStore.has(id)) return;
        Object.assign(job, {
          status: step.status,
          stage_label: step.stage,
          percent: step.pct,
          speed: step.speed,
          eta: step.eta,
        });
        handleJobUpdate({ ...job });
      }, step.delay);
    });

    setTimeout(() => {
      if (!jobStore.has(id)) return;
      const blobUrl = buildDemoWavUrl(8);
      demoBlobUrls.set(id, blobUrl);
      const safeTitle = (info.title || "youtube-demo").replace(/[\\/:*?"<>|]+/g, " ").trim();
      Object.assign(job, {
        status: "ready",
        stage_label: "Демо готово",
        percent: 100,
        duration: 8,
        file_size: 352844,
        filename: `${safeTitle}-demo.wav`,
        _demoBlobUrl: blobUrl,
      });
      handleJobUpdate({ ...job });
    }, 1850);
  }

  async function removeJob(jobId) {
    stopTracking(jobId);
    cleanupAudio(jobId);
    jobStore.delete(jobId);
    const el = document.getElementById(`job-${jobId}`);
    if (el) el.remove();
    syncQueueChrome();

    if (apiBase !== null && !String(jobId).startsWith("demo-")) {
      try {
        await fetch(`${apiBase}/api/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
      } catch {
        // Ignore cleanup error
      }
    }
  }

  async function startConversion(url, bitrate, embedMeta, embedThumb) {
    showError("");
    if (!isLikelyYoutubeUrl(url)) {
      showError("Вставьте корректную ссылку на видео YouTube (youtube.com, youtu.be, music.youtube.com).");
      return;
    }

    if (apiBase === null) {
      urlInput.value = "";
      syncInputButtons();
      hidePreview();
      await runDemoConversion(url, bitrate, embedMeta, embedThumb);
      return;
    }

    submitBtn.disabled = true;
    try {
      const res = await fetch(`${apiBase}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          bitrate,
          embed_metadata: embedMeta,
          embed_thumbnail: embedThumb,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.detail || "Не удалось запустить конвертацию.");
        return;
      }
      handleJobUpdate(data);
      trackJob(data.id);
      urlInput.value = "";
      syncInputButtons();
      hidePreview();
    } catch {
      showError("Не удалось связаться с локальным сервером.");
    } finally {
      submitBtn.disabled = false;
    }
  }

  segButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedBitrate = btn.dataset.bitrate || "320";
      segButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
    });
  });

  sampleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sampleUrl = btn.dataset.url || "";
      if (!sampleUrl) return;
      urlInput.value = sampleUrl;
      syncInputButtons();
      showError("");
      fetchPreview(sampleUrl);
      urlInput.focus();
    });
  });

  urlInput.addEventListener("input", () => {
    showError("");
    syncInputButtons();
    clearTimeout(previewTimer);
    const val = urlInput.value;
    if (!isLikelyYoutubeUrl(val)) {
      hidePreview();
      return;
    }
    previewTimer = setTimeout(() => fetchPreview(val), 350);
  });

  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      urlInput.value = "";
      syncInputButtons();
      hidePreview();
      showError("");
    }
  });

  clearBtn.addEventListener("click", () => {
    urlInput.value = "";
    syncInputButtons();
    hidePreview();
    showError("");
    urlInput.focus();
  });

  pasteBtn.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text.trim();
        syncInputButtons();
        showError("");
        fetchPreview(urlInput.value);
      }
      urlInput.focus();
    } catch {
      urlInput.focus();
      showError("Браузер не разрешил чтение буфера обмена — вставьте ссылку через Cmd+V / Ctrl+V.");
    }
  });

  convertForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const url = urlInput.value.trim();
    if (!url) {
      showError("Вставьте ссылку на видео с YouTube.");
      urlInput.focus();
      return;
    }
    const embedTags = optTags.checked;
    startConversion(url, selectedBitrate, embedTags, embedTags);
  });

  clearDoneBtn.addEventListener("click", () => {
    for (const [id, job] of Array.from(jobStore.entries())) {
      if (job.status === "ready" || job.status === "error") {
        removeJob(id);
      }
    }
  });

  checkHealth();
  syncInputButtons();
  syncQueueChrome();
})();
