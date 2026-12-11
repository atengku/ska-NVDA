/* Analysis with Maya & Devon + Guided Section Narration Studio (Client Controller)
 * Spreads 1 dedicated Analysis with Maya & Devon episode card across each of the 11 pages.
 * Communicates strictly with server-side /api/audio/* endpoints (no client SDK).
 */

interface TranscriptLine {
  speaker: string;
  text: string;
  sectionId: string;
}

interface EpisodeSummary {
  id: string;
  epNum: string;
  sectionId: string;
  title: string;
  subtitle: string;
  durationHint: string;
  sections: string[];
  transcript: TranscriptLine[];
}

interface ChapterSummary {
  id: string;
  num: string;
  title: string;
  subtitle: string;
}

interface CatalogResponse {
  hosts: Array<{ name: string; role: string; voice: string }>;
  voices: string[];
  episodes: EpisodeSummary[];
  chapters: ChapterSummary[];
}

interface AudioGenerationResponse {
  audioBase64: string;
  mimeType: string;
  title: string;
  model: string;
  transcript: TranscriptLine[];
  cached?: boolean;
  error?: string;
}

type StudioTab = 'analysis' | 'narration';

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

function fmtClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function readLiveBuybackContext(): Record<string, string> {
  const getText = (id: string): string => document.getElementById(id)?.textContent?.trim() || '';
  return {
    trancheLabel: getText('bbTrancheVal'),
    savedLabel: getText('bbKpiSaved'),
    sharesLabel: getText('bbKpiShares'),
    discountLabel: getText('bbKpiDiscount'),
    remainingLabel: getText('bbKpiAuth'),
  };
}

function jumpToSection(sectionId: string): void {
  const target = document.getElementById(sectionId);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function initAudioStudio(): void {
  const dock = document.getElementById('audioStudioDock');
  if (!dock) return;

  const headerBtn = document.getElementById('openAudioStudioBtn');
  const heroAnalysisBtn = document.getElementById('heroPlayPodcastBtn');
  const heroNarrateBtn = document.getElementById('heroPlayNarrationBtn');

  const toggleExpandBtn = document.getElementById('audioDockToggleBtn');
  const closeDockBtn = document.getElementById('audioDockCloseBtn');
  const tabAnalysisBtn = document.getElementById('audioTabPodcast');
  const tabNarrationBtn = document.getElementById('audioTabNarration');
  const analysisPane = document.getElementById('audioPanePodcast');
  const narrationPane = document.getElementById('audioPaneNarration');

  const episodeListEl = document.getElementById('audioEpisodeList');
  const chapterGridEl = document.getElementById('audioChapterGrid');
  const customForm = document.getElementById('audioCustomForm') as HTMLFormElement | null;
  const customInput = document.getElementById('audioCustomInput') as HTMLInputElement | null;
  const customSubmitBtn = document.getElementById('audioCustomSubmit') as HTMLButtonElement | null;
  const voiceSelect = document.getElementById('audioVoiceSelect') as HTMLSelectElement | null;
  const autoTourCheck = document.getElementById('audioAutoTour') as HTMLInputElement | null;

  const playPauseBtn = document.getElementById('audioPlayPauseBtn') as HTMLButtonElement | null;
  const back10Btn = document.getElementById('audioBack10Btn') as HTMLButtonElement | null;
  const fwd10Btn = document.getElementById('audioFwd10Btn') as HTMLButtonElement | null;
  const speedBtn = document.getElementById('audioSpeedBtn') as HTMLButtonElement | null;
  const downloadBtn = document.getElementById('audioDownloadBtn') as HTMLAnchorElement | null;
  const scrubber = document.getElementById('audioScrubber') as HTMLInputElement | null;
  const timeCurEl = document.getElementById('audioTimeCur');
  const timeDurEl = document.getElementById('audioTimeDur');
  const nowTitleEl = document.getElementById('audioNowTitle');
  const nowMetaEl = document.getElementById('audioNowMeta');
  const statusEl = document.getElementById('audioStatusBanner');
  const transcriptEl = document.getElementById('audioTranscriptHost');
  const canvas = document.getElementById('audioWaveCanvas') as HTMLCanvasElement | null;

  const audioEl = new Audio();
  audioEl.preload = 'auto';

  let catalog: CatalogResponse | null = null;
  let activeTab: StudioTab = 'analysis';
  let activeEpisodeId = 'ep-s01';
  let activeChapterId = 's01';
  let currentTranscript: TranscriptLine[] = [];
  let currentBlobUrl: string | null = null;
  let currentMode: 'analysis' | 'narration' | null = null;
  let isGenerating = false;
  const speeds = [1, 1.25, 1.5];
  let speedIdx = 0;

  const clientAudioCache = new Map<string, { url: string; data: AudioGenerationResponse }>();
  const pageEpisodeBtns = new Map<string, HTMLButtonElement>();

  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let freqData: Uint8Array<ArrayBuffer> | null = null;
  let rafId = 0;

  function unlockAudioContext(): void {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioCtxCtor();
      }
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
    } catch {
      audioCtx = null;
    }
  }

  function ensureAnalyser(): void {
    if (analyser || !canvas) return;
    try {
      // Only route HTMLAudioElement through WebAudio if the AudioContext is actively running,
      // preventing silent playback when iframe autoplay policies keep AudioContext suspended.
      if (!audioCtx || audioCtx.state !== 'running') return;
      const source = audioCtx.createMediaElementSource(audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      analyser = null;
    }
  }

  function drawVisualizer(): void {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--violet').trim() || '#D7141A';
    const rule = styles.getPropertyValue('--rule').trim() || '#B8B8B8';

    const bars = 24;
    const gap = 3;
    const barW = Math.max(2, (w - gap * (bars - 1)) / bars);

    const playing = !audioEl.paused && !audioEl.ended;
    if (analyser && freqData && playing) {
      analyser.getByteFrequencyData(freqData);
    }

    const now = performance.now() / 180;
    for (let i = 0; i < bars; i++) {
      let norm = 0.14;
      if (isGenerating) {
        norm = 0.22 + 0.48 * Math.abs(Math.sin(now + i * 0.45));
      } else if (playing) {
        if (freqData) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / bars) * (freqData.length * 0.75)));
          norm = Math.max(0.14, freqData[bin] / 255);
        } else {
          norm = 0.2 + 0.65 * Math.abs(Math.sin(now * 1.4 + i * 0.6));
        }
      }
      const bh = Math.max(3, Math.round(norm * (h - 4)));
      const x = i * (barW + gap);
      const y = h - bh;
      ctx.fillStyle = playing || isGenerating ? accent : rule;
      ctx.fillRect(x, y, barW, bh);
    }

    if (playing || isGenerating) {
      rafId = requestAnimationFrame(drawVisualizer);
    }
  }

  function setStatus(msg: string, kind: 'idle' | 'loading' | 'error' = 'idle'): void {
    if (!statusEl) return;
    if (!msg) {
      statusEl.textContent = '';
      statusEl.hidden = true;
      statusEl.removeAttribute('data-kind');
      return;
    }
    statusEl.hidden = false;
    statusEl.textContent = msg;
    statusEl.setAttribute('data-kind', kind);
  }

  function openDock(expand = true): void {
    if (!dock) return;
    dock.hidden = false;
    dock.setAttribute('data-expanded', expand ? 'true' : 'false');
    if (toggleExpandBtn) {
      toggleExpandBtn.setAttribute('aria-expanded', String(expand));
      toggleExpandBtn.textContent = expand ? 'Minimize ↓' : 'Expand Studio ↑';
    }
    if (headerBtn) {
      headerBtn.setAttribute('aria-expanded', 'true');
    }
  }

  function switchTab(tab: StudioTab): void {
    activeTab = tab;
    if (tabAnalysisBtn) tabAnalysisBtn.setAttribute('aria-pressed', String(tab === 'analysis'));
    if (tabNarrationBtn) tabNarrationBtn.setAttribute('aria-pressed', String(tab === 'narration'));
    if (analysisPane) analysisPane.hidden = tab !== 'analysis';
    if (narrationPane) narrationPane.hidden = tab !== 'narration';
  }

  function syncPlayStateUI(): void {
    const playing = !audioEl.paused && !audioEl.ended;
    if (playPauseBtn) {
      playPauseBtn.textContent = isGenerating ? 'Synthesizing…' : playing ? '❚❚ Pause' : '▶ Play';
      playPauseBtn.disabled = isGenerating;
    }
    if (headerBtn) {
      headerBtn.setAttribute('data-playing', String(playing));
    }

    // Update inline per-page episode cards across all 11 spreads
    pageEpisodeBtns.forEach((btn, epId) => {
      const card = btn.closest('.page-episode-card');
      const isThis = currentMode === 'analysis' && activeEpisodeId === epId;
      const epNum = btn.getAttribute('data-ep-num') || '';
      if (isThis && isGenerating) {
        btn.textContent = 'Synthesizing…';
        btn.disabled = true;
        card?.setAttribute('data-active', 'true');
      } else if (isThis && playing) {
        btn.textContent = `❚❚ Pause Ep. ${epNum}`;
        btn.disabled = false;
        card?.setAttribute('data-active', 'true');
      } else {
        btn.textContent = `▶ Play Ep. ${epNum}`;
        btn.disabled = false;
        if (isThis) {
          card?.setAttribute('data-active', 'true');
        } else {
          card?.removeAttribute('data-active');
        }
      }
    });

    cancelAnimationFrame(rafId);
    drawVisualizer();
  }

  function renderTranscript(lines: TranscriptLine[], activeIdx = -1): void {
    if (!transcriptEl) return;
    currentTranscript = lines;
    transcriptEl.innerHTML = '';

    if (lines.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'audio-empty-note';
      empty.textContent = 'Select any spread episode of Analysis with Maya & Devon or a narration chapter to follow the live transcript.';
      transcriptEl.appendChild(empty);
      return;
    }

    lines.forEach((line, idx) => {
      const row = document.createElement('div');
      row.className = 'audio-turn';
      row.setAttribute('data-turn-idx', String(idx));
      if (idx === activeIdx) row.setAttribute('data-active', 'true');

      const meta = document.createElement('div');
      meta.className = 'audio-turn-meta';

      const speaker = document.createElement('span');
      speaker.className = 'audio-turn-speaker';
      speaker.setAttribute('data-speaker', line.speaker.toLowerCase().includes('devon') ? 'devon' : 'maya');
      speaker.textContent = line.speaker.toUpperCase();

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'audio-turn-jump';
      const secNum = catalog?.chapters.find((c) => c.id === line.sectionId)?.num || '01';
      jumpBtn.textContent = `§${secNum} ↗`;
      jumpBtn.title = `Jump to Section ${secNum}`;
      jumpBtn.addEventListener('click', () => jumpToSection(line.sectionId));

      meta.appendChild(speaker);
      meta.appendChild(jumpBtn);

      const text = document.createElement('p');
      text.className = 'audio-turn-text';
      text.textContent = line.text;

      row.appendChild(meta);
      row.appendChild(text);
      transcriptEl.appendChild(row);
    });
  }

  function highlightActiveTurn(): void {
    if (!transcriptEl || currentTranscript.length === 0 || !audioEl.duration) return;
    const totalChars = currentTranscript.reduce((acc, l) => acc + l.text.length, 0) || 1;
    const progress = Math.min(0.999, Math.max(0, audioEl.currentTime / audioEl.duration));
    let running = 0;
    let activeIdx = 0;
    for (let i = 0; i < currentTranscript.length; i++) {
      running += currentTranscript[i].text.length / totalChars;
      if (progress <= running) {
        activeIdx = i;
        break;
      }
    }
    const rows = transcriptEl.querySelectorAll('.audio-turn');
    rows.forEach((r, idx) => {
      const wasActive = r.getAttribute('data-active') === 'true';
      const isNow = idx === activeIdx;
      if (isNow && !wasActive) {
        r.setAttribute('data-active', 'true');
      } else if (!isNow && wasActive) {
        r.removeAttribute('data-active');
      }
    });
  }

  async function playPayload(data: AudioGenerationResponse, cacheKey: string, mode: 'analysis' | 'narration'): Promise<void> {
    let url: string;
    const existing = clientAudioCache.get(cacheKey);
    if (existing) {
      url = existing.url;
    } else {
      url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      clientAudioCache.set(cacheKey, { url, data });
    }

    currentBlobUrl = url;
    currentMode = mode;
    audioEl.src = url;
    audioEl.load();
    audioEl.playbackRate = speeds[speedIdx];

    if (nowTitleEl) nowTitleEl.textContent = data.title;
    if (nowMetaEl) {
      nowMetaEl.textContent =
        mode === 'analysis'
          ? 'Analysis with Maya & Devon'
          : `Guided Narration · ${voiceSelect?.value || 'Kore'}`;
    }
    if (downloadBtn) {
      downloadBtn.href = url;
      downloadBtn.download = `${data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.wav`;
      downloadBtn.hidden = false;
    }

    renderTranscript(data.transcript || [], 0);
    setStatus('', 'idle');

    if (audioCtx && audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    ensureAnalyser();

    try {
      await audioEl.play();
    } catch {
      setStatus('Audio ready — click Play to start playback.', 'idle');
    }
    syncPlayStateUI();
  }

  async function runAnalysisEpisode(episodeId: string, customPrompt = '', expandDock = false): Promise<void> {
    unlockAudioContext();
    // If clicking the currently playing episode on a page card, toggle pause/resume cleanly
    if (
      !customPrompt &&
      currentMode === 'analysis' &&
      activeEpisodeId === episodeId &&
      currentBlobUrl &&
      !isGenerating
    ) {
      if (!audioEl.paused) {
        audioEl.pause();
        syncPlayStateUI();
        return;
      }
      openDock(expandDock);
      await audioEl.play().catch(() => {});
      syncPlayStateUI();
      return;
    }

    openDock(expandDock);
    switchTab('analysis');
    if (episodeId !== 'custom') {
      activeEpisodeId = episodeId;
      updateEpisodeButtons();
    }

    const liveContext = readLiveBuybackContext();
    const isBuybackEp = episodeId === 'ep-s01b';
    const cacheKey =
      episodeId === 'custom' || customPrompt
        ? `analysis:custom:${customPrompt}:${JSON.stringify(liveContext)}`
        : isBuybackEp
          ? `analysis:${episodeId}:${JSON.stringify(liveContext)}`
          : `analysis:${episodeId}`;

    const cached = clientAudioCache.get(cacheKey);
    if (cached) {
      await playPayload(cached.data, cacheKey, 'analysis');
      return;
    }

    currentMode = 'analysis';
    isGenerating = true;
    audioEl.pause();
    syncPlayStateUI();

    if (episodeId !== 'custom' && catalog) {
      const ep = catalog.episodes.find((e) => e.id === episodeId);
      if (ep) {
        if (nowTitleEl) nowTitleEl.textContent = `Ep. ${ep.epNum} — ${ep.title}`;
        if (nowMetaEl) nowMetaEl.textContent = 'Analysis with Maya & Devon';
        renderTranscript(ep.transcript, -1);
      }
    } else if (nowTitleEl) {
      nowTitleEl.textContent = customPrompt ? `Custom Analysis: ${customPrompt}` : 'Analysis with Maya & Devon';
    }

    setStatus(
      customPrompt
        ? 'Scripting custom discussion and synthesizing Analysis with Maya & Devon…'
        : 'Synthesizing Analysis with Maya & Devon…',
      'loading'
    );
    if (customSubmitBtn) customSubmitBtn.disabled = true;

    try {
      const resp = await fetch('/api/audio/podcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episodeId, customPrompt, liveContext }),
      });
      const data = (await resp.json()) as AudioGenerationResponse;
      if (!resp.ok || data.error) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }
      isGenerating = false;
      await playPayload(data, cacheKey, 'analysis');
    } catch (err: unknown) {
      isGenerating = false;
      setStatus(err instanceof Error ? err.message : 'Failed to generate audio briefing.', 'error');
      syncPlayStateUI();
    } finally {
      if (customSubmitBtn) customSubmitBtn.disabled = false;
    }
  }

  async function runNarration(sectionId: string, shouldScroll = true): Promise<void> {
    unlockAudioContext();
    openDock(true);
    switchTab('narration');
    activeChapterId = sectionId;
    updateChapterButtons();
    if (shouldScroll) {
      jumpToSection(sectionId);
    }

    const voiceName = voiceSelect?.value || 'Kore';
    const liveContext = sectionId === 's01b' ? readLiveBuybackContext() : undefined;
    const cacheKey = `narrate:${sectionId}:${voiceName}:${JSON.stringify(liveContext || {})}`;

    const cached = clientAudioCache.get(cacheKey);
    if (cached) {
      await playPayload(cached.data, cacheKey, 'narration');
      return;
    }

    currentMode = 'narration';
    isGenerating = true;
    audioEl.pause();
    syncPlayStateUI();

    const ch = catalog?.chapters.find((c) => c.id === sectionId);
    if (nowTitleEl && ch) nowTitleEl.textContent = `§${ch.num} — ${ch.title}`;
    if (nowMetaEl) nowMetaEl.textContent = `Guided Narration · ${voiceName}`;
    setStatus(`Synthesizing §${ch?.num || ''} narration (${voiceName})…`, 'loading');

    try {
      const resp = await fetch('/api/audio/narrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId, voiceName, liveContext }),
      });
      const data = (await resp.json()) as AudioGenerationResponse;
      if (!resp.ok || data.error) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }
      isGenerating = false;
      await playPayload(data, cacheKey, 'narration');
    } catch (err: unknown) {
      isGenerating = false;
      setStatus(err instanceof Error ? err.message : 'Failed to generate narration audio.', 'error');
      syncPlayStateUI();
    }
  }

  function updateEpisodeButtons(): void {
    episodeListEl?.querySelectorAll('[data-ep-id]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.getAttribute('data-ep-id') === activeEpisodeId));
    });
  }

  function updateChapterButtons(): void {
    chapterGridEl?.querySelectorAll('[data-ch-id]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.getAttribute('data-ch-id') === activeChapterId));
    });
  }

  /* Mount 1 inline "Analysis with Maya & Devon" Episode Strip onto EVERY spread (01..11) */
  function mountPerPageEpisodeCards(episodes: EpisodeSummary[]): void {
    pageEpisodeBtns.clear();
    episodes.forEach((ep) => {
      const sectionEl = document.getElementById(ep.sectionId);
      if (!sectionEl) return;
      sectionEl.querySelector('.page-episode-card')?.remove();

      const container = sectionEl.querySelector('.spread-container') || sectionEl;
      const card = document.createElement('div');
      card.className = 'page-episode-card';
      card.setAttribute('data-page-ep', ep.id);
      card.setAttribute('role', 'region');
      card.setAttribute('aria-label', `Analysis with Maya and Devon Episode ${ep.epNum}: ${ep.title}`);

      const left = document.createElement('div');
      left.className = 'page-ep-copy';

      const kicker = document.createElement('div');
      kicker.className = 'page-ep-kicker';
      const brand = document.createElement('span');
      brand.className = 'page-ep-brand';
      brand.textContent = `ANALYSIS WITH MAYA & DEVON · EP. ${ep.epNum}`;
      const dur = document.createElement('span');
      dur.className = 'page-ep-dur num';
      dur.textContent = ep.durationHint;
      kicker.appendChild(brand);
      kicker.appendChild(dur);

      const title = document.createElement('div');
      title.className = 'page-ep-title';
      title.textContent = ep.title;

      const sub = document.createElement('p');
      sub.className = 'page-ep-sub';
      sub.textContent = ep.subtitle;

      left.appendChild(kicker);
      left.appendChild(title);
      left.appendChild(sub);

      const actions = document.createElement('div');
      actions.className = 'page-ep-actions';

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'audio-cta-primary';
      playBtn.setAttribute('data-ep-id', ep.id);
      playBtn.setAttribute('data-ep-num', ep.epNum);
      playBtn.textContent = `▶ Play Ep. ${ep.epNum}`;
      playBtn.addEventListener('click', () => {
        void runAnalysisEpisode(ep.id, '', true);
      });

      const narrateBtn = document.createElement('button');
      narrateBtn.type = 'button';
      narrateBtn.className = 'audio-cta-secondary';
      narrateBtn.setAttribute('data-ch-id', ep.sectionId);
      narrateBtn.textContent = `Narrate §${ep.epNum}`;
      narrateBtn.addEventListener('click', () => {
        void runNarration(ep.sectionId, false);
      });

      actions.appendChild(playBtn);
      actions.appendChild(narrateBtn);

      card.appendChild(left);
      card.appendChild(actions);

      // Insert cleanly at the bottom of the spread container (just before scroll-cue on s01 if present)
      const scrollCue = container.querySelector('.scroll-cue');
      if (scrollCue && scrollCue.parentElement) {
        scrollCue.parentElement.insertBefore(card, scrollCue);
      } else {
        container.appendChild(card);
      }

      pageEpisodeBtns.set(ep.id, playBtn);
    });
  }

  function populateCatalogUI(cat: CatalogResponse): void {
    mountPerPageEpisodeCards(cat.episodes);

    if (episodeListEl) {
      episodeListEl.innerHTML = '';
      cat.episodes.forEach((ep) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'audio-ep-card';
        btn.setAttribute('data-ep-id', ep.id);
        btn.setAttribute('aria-pressed', String(ep.id === activeEpisodeId));

        const top = document.createElement('div');
        top.className = 'audio-ep-top';
        const title = document.createElement('span');
        title.className = 'audio-ep-title';
        title.textContent = `Ep. ${ep.epNum} · ${ep.title}`;
        const dur = document.createElement('span');
        dur.className = 'audio-ep-dur num';
        dur.textContent = ep.durationHint;
        top.appendChild(title);
        top.appendChild(dur);

        const sub = document.createElement('span');
        sub.className = 'audio-ep-sub';
        sub.textContent = ep.subtitle;

        btn.appendChild(top);
        btn.appendChild(sub);
        btn.addEventListener('click', () => {
          jumpToSection(ep.sectionId);
          void runAnalysisEpisode(ep.id, '', true);
        });
        episodeListEl.appendChild(btn);
      });

      if (cat.episodes[0] && currentTranscript.length === 0) {
        renderTranscript(cat.episodes[0].transcript, -1);
      }
    }

    if (chapterGridEl) {
      chapterGridEl.innerHTML = '';
      cat.chapters.forEach((ch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'audio-ch-btn';
        btn.setAttribute('data-ch-id', ch.id);
        btn.setAttribute('aria-pressed', String(ch.id === activeChapterId));

        const num = document.createElement('span');
        num.className = 'audio-ch-num num';
        num.textContent = ch.num;

        const title = document.createElement('span');
        title.className = 'audio-ch-title';
        title.textContent = ch.title;

        btn.appendChild(num);
        btn.appendChild(title);
        btn.addEventListener('click', () => {
          void runNarration(ch.id, true);
        });
        chapterGridEl.appendChild(btn);
      });
    }
  }

  /* Bind audio element events */
  audioEl.addEventListener('play', syncPlayStateUI);
  audioEl.addEventListener('pause', syncPlayStateUI);
  audioEl.addEventListener('error', () => {
    setStatus('Browser could not decode the generated audio clip. Click Play to retry.', 'error');
    syncPlayStateUI();
  });
  audioEl.addEventListener('loadedmetadata', () => {
    if (timeDurEl) timeDurEl.textContent = fmtClock(audioEl.duration);
    if (scrubber) scrubber.max = String(Math.floor(audioEl.duration || 100));
  });
  audioEl.addEventListener('timeupdate', () => {
    if (timeCurEl) timeCurEl.textContent = fmtClock(audioEl.currentTime);
    if (scrubber && audioEl.duration) {
      scrubber.value = String(audioEl.currentTime);
    }
    highlightActiveTurn();
  });
  audioEl.addEventListener('ended', () => {
    syncPlayStateUI();
    if (autoTourCheck?.checked && catalog) {
      if (currentMode === 'narration') {
        const idx = catalog.chapters.findIndex((c) => c.id === activeChapterId);
        if (idx >= 0 && idx < catalog.chapters.length - 1) {
          void runNarration(catalog.chapters[idx + 1].id, true);
        }
      } else if (currentMode === 'analysis') {
        const idx = catalog.episodes.findIndex((e) => e.id === activeEpisodeId);
        if (idx >= 0 && idx < catalog.episodes.length - 1) {
          const nextEp = catalog.episodes[idx + 1];
          jumpToSection(nextEp.sectionId);
          void runAnalysisEpisode(nextEp.id, '', false);
        }
      }
    }
  });

  /* Bind UI controls */
  headerBtn?.addEventListener('click', () => {
    const isHidden = dock.hidden;
    const isExpanded = dock.getAttribute('data-expanded') === 'true';
    if (isHidden) {
      openDock(true);
    } else {
      openDock(!isExpanded);
    }
  });

  heroAnalysisBtn?.addEventListener('click', () => {
    void runAnalysisEpisode('ep-s01', '', true);
  });

  heroNarrateBtn?.addEventListener('click', () => {
    void runNarration('s01', false);
  });

  toggleExpandBtn?.addEventListener('click', () => {
    const expanded = dock.getAttribute('data-expanded') === 'true';
    openDock(!expanded);
  });

  closeDockBtn?.addEventListener('click', () => {
    audioEl.pause();
    dock.hidden = true;
    if (headerBtn) headerBtn.setAttribute('aria-expanded', 'false');
    syncPlayStateUI();
  });

  tabAnalysisBtn?.addEventListener('click', () => switchTab('analysis'));
  tabNarrationBtn?.addEventListener('click', () => switchTab('narration'));

  playPauseBtn?.addEventListener('click', () => {
    if (isGenerating) return;
    if (!currentBlobUrl) {
      if (activeTab === 'analysis') {
        void runAnalysisEpisode(activeEpisodeId, '', true);
      } else {
        void runNarration(activeChapterId, false);
      }
      return;
    }
    if (audioEl.paused) {
      unlockAudioContext();
      ensureAnalyser();
      void audioEl.play().catch(() => {
        setStatus('Playback blocked by browser — click Play again to start audio.', 'error');
      });
    } else {
      audioEl.pause();
    }
  });

  back10Btn?.addEventListener('click', () => {
    if (!audioEl.duration) return;
    audioEl.currentTime = Math.max(0, audioEl.currentTime - 10);
  });

  fwd10Btn?.addEventListener('click', () => {
    if (!audioEl.duration) return;
    audioEl.currentTime = Math.min(audioEl.duration, audioEl.currentTime + 10);
  });

  speedBtn?.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    const rate = speeds[speedIdx];
    audioEl.playbackRate = rate;
    speedBtn.textContent = `${rate.toFixed(rate === 1 ? 1 : 2).replace(/\.00$/, '.0')}×`;
  });

  scrubber?.addEventListener('input', () => {
    const targetSec = parseFloat(scrubber.value);
    if (Number.isFinite(targetSec)) {
      audioEl.currentTime = targetSec;
    }
  });

  customForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const q = customInput?.value.trim() || '';
    if (!q) return;
    void runAnalysisEpisode('custom', q, true);
  });

  fetch('/api/audio/catalog')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Catalog unavailable'))))
    .then((data: CatalogResponse) => {
      catalog = data;
      populateCatalogUI(data);
      drawVisualizer();
    })
    .catch(() => {
      setStatus('Audio catalog unavailable — ensure the server is running.', 'error');
    });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAudioStudio);
} else {
  initAudioStudio();
}
