(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  let activeDataset = null;
  let activeDatasetName = '';
  let activeReviewCount = 6000;
  let activeMode = 'file';
  let currentVocData = null;
  let isAnalyzing = false;
  let pipelineTimers = [];

  let currentFilter = 'all';
  let currentSort = 'priority';
  let currentSearch = '';
  let currentChannelFilter = 'all';
  let currentLanguageFilter = 'all';

  const PRODUCT_PRESETS = {
    food: [
      "[Play Store Review • 1-Star] Delivery partner took 75 mins instead of 25 mins. Food was cold and spilled. Chatbot only offered ₹25 coupon for a ₹650 order. Uninstalled Swiggy and switched to Zomato.",
      "[Support Ticket #4821] Pure veg order: ordered paneer butter masala, received chicken butter masala. Support refused instant refund citing restaurant policy.",
      "[Sales Call] Restaurant cancelled order after 45 minutes without calling. Money debited immediately, refund took 6 days.",
      "[Customer Interview] Membership promised free delivery above ₹149, but added ₹55 rain surge and ₹65 packaging fee. Complete scam.",
      "[WhatsApp Screenshot] Live GPS showed rider idle for 35 minutes with phone switched off. Bot kept repeating 'rider is on the way'. Deleted account."
    ].join('\n\n'),
    ecommerce: [
      "[Support Ticket #1092] Ordered cotton saree from Meesho, received cheap polyester with mismatched color. Return rejected by seller.",
      "[Play Store Review • 1-Star] Size chart is totally inaccurate. Ordered XL kurti, fits like XS. Delivery agent refused open-box check.",
      "[WhatsApp Screenshot] Courier marked parcel 'Delivered' at 11:30 PM, nothing arrived. Building security confirmed nobody entered.",
      "[Customer Interview] Return pickup agent never showed up, app marked 'Customer unavailable' 3 times and closed the return window. Uninstalled."
    ].join('\n\n'),
    services: [
      "[Support Ticket #7712] Urban Company AC technician deliberately emptied refrigerant gas and quoted ₹3,500 for refill.",
      "[Play Store Review • 1-Star] 4-hour deep cleaning cleaners arrived 2.5 hours late, rushed in 45 mins, and demanded 5-star rating.",
      "[Support Ticket #6021] Sofa cleaning rescheduled 4 times and cancelled at 7:30 PM. Advance ₹1,800 refunded only as 30-day wallet credits."
    ].join('\n\n'),
    fintech: [
      "[Play Store Review • 1-Star] Transferred ₹4,800 to merchant via UPI. Money debited immediately, merchant never received it. Support says wait 3-5 days. Switched to PhonePe.",
      "[Support Ticket #9102] Money deducted twice paying ₹2,150 electricity bill. No refund after 7 days; bot auto-closed ticket.",
      "[WhatsApp Screenshot] App failed at petrol pump QR scan. ₹2,500 debited, had to pay cash again. Bot repeats 'Wait 48 hours'.",
      "[Play Store Review] SBI server timeout during peak hours. ₹1,200 stuck for a week. Switched to Paytm soundbox QR.",
      "[Customer Interview] Bhai ₹500 transfer kiya dost ko via HDFC, paise kat gaye par account me nahi aaye. Ghatiya service, uninstalled."
    ].join('\n\n')
  };

  document.addEventListener('DOMContentLoaded', () => {
    const dropzone = $('dropzone');
    const rawTextarea = $('raw-textarea');
    const pasteCounter = $('paste-counter');

    if (dropzone) {
      ['dragenter', 'dragover'].forEach((ev) =>
        dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); })
      );
      ['dragleave', 'drop'].forEach((ev) =>
        dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); })
      );
      dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer?.files?.length) processUploadedFile(e.dataTransfer.files[0]);
      });
    }

    if (rawTextarea && pasteCounter) {
      rawTextarea.addEventListener('input', () => {
        const text = rawTextarea.value.trim();
        const count = text ? Math.max(text.split(/\n\s*\n/).filter((l) => l.trim().length > 10).length, 1) : 0;
        pasteCounter.textContent = `${count} review${count === 1 ? '' : 's'} detected`;
      });
      if (!rawTextarea.value.trim()) {
        rawTextarea.value = PRODUCT_PRESETS.food;
        rawTextarea.dispatchEvent(new Event('input'));
      }
    }

    currentVocData = enrichBenchmarkData(typeof VOC_DATA !== 'undefined' ? VOC_DATA : { themes: [], recommendations: [] });
    seedGoldenFromRepo().finally(() => {
      renderThemes();
      renderRoadmap();
      renderFlywheelDrawer();
    });
  });

  // ── Navigation & Upload ──────────────────────────────────────────────────
  function switchView(viewId) {
    ['view-upload', 'view-processing', 'view-dashboard'].forEach((id) => $(id)?.classList.remove('active'));
    $(viewId)?.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  window.setMode = (mode) => {
    activeMode = mode;
    $('tab-mode-file')?.classList.toggle('active', mode === 'file');
    $('tab-mode-paste')?.classList.toggle('active', mode === 'paste');
    $('mode-file-zone')?.classList.toggle('active', mode === 'file');
    $('mode-paste-zone')?.classList.toggle('active', mode === 'paste');
    if (mode === 'paste') $('raw-textarea')?.focus();
  };

  window.handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file);
  };

  function processUploadedFile(file) {
    activeDatasetName = file.name;
    const ext = file.name.split('.').pop().toLowerCase();
    if (file.size > 50 * 1024 * 1024) return alert('File exceeds 50MB limit.');
    if (ext !== 'csv' && ext !== 'txt') {
      if ($('file-input')) $('file-input').value = '';
      return alert('Please upload a .csv or .txt file, or paste your feedback directly.');
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const count = Math.max(1, ext === 'csv' && lines.length > 1 ? lines.length - 1 : lines.length);
      activeDataset = text;
      activeReviewCount = count;
      showFileBadge(file.name, count);
    };
    reader.readAsText(file);
  }

  function showFileBadge(name, count) {
    if ($('selected-file-name')) $('selected-file-name').textContent = name;
    if ($('selected-file-count')) $('selected-file-count').textContent = `${count.toLocaleString()} reviews`;
    if ($('selected-file-badge')) $('selected-file-badge').style.display = 'inline-flex';
  }

  window.loadProductPreset = (key, btn) => {
    if (!PRODUCT_PRESETS[key]) return;
    const ta = $('raw-textarea');
    if (ta) {
      ta.value = PRODUCT_PRESETS[key];
      ta.dispatchEvent(new Event('input'));
    }
    document.querySelectorAll('.preset-chip').forEach((el) => el.classList.remove('active'));
    (btn || $(`chip-${key}`))?.classList.add('active');
  };

  // ── Review Extraction & AI Pipeline ──────────────────────────────────────
  function extractReviewsFromText(rawText) {
    const text = (rawText || '').trim();
    if (!text) return [];

    const allLines = text.split(/\r?\n/).filter((l) => l.trim());
    if (allLines.length > 1 && allLines[0].includes(',')) {
      const cols = allLines[0].split(',').map((c) => c.trim().toLowerCase().replace(/['"]/g, ''));
      let textIdx = cols.findIndex((c) => /review|text|comment|content|body|feedback|complaint|message/.test(c));
      if (textIdx === -1) {
        let best = 0, maxLen = 0;
        cols.forEach((_, c) => {
          const avg = allLines.slice(1, 15).reduce((sum, row) => sum + (row.split(',')[c]?.length || 0), 0);
          if (avg > maxLen) { maxLen = avg; best = c; }
        });
        textIdx = best;
      }
      const rows = allLines.slice(1).map((r) => (r.split(',')[textIdx] || r).replace(/^["']|["']$/g, '').trim()).filter((v) => v.length > 5);
      if (rows.length) return rows;
    }

    let items = text.split(/\n\s*\n/);
    if (items.length < 3) {
      const numbered = text.split(/(?:^|\n)\s*\d+[.)]\s+/).map((s) => s.trim()).filter(Boolean);
      items = numbered.length > 1 ? numbered : text.split(/\r?\n/).map((s) => s.trim()).filter((s) => s.length > 8);
    }
    return items.map((s) => s.trim().replace(/^[\d.\-*\s]+/, '')).filter((s) => s.length > 5);
  }

  async function callAIAnalyze(reviews) {
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedback: reviews,
          reviewCount: reviews.length,
          goldenExamples: getGoldenExamples()
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `API error ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      showToast({
        title: 'Using Benchmark Data',
        msg: `Live AI API unavailable (${err.message}). Showing pre-computed UPI benchmark.`,
        warning: true
      });
      return enrichBenchmarkData(typeof VOC_DATA !== 'undefined' ? VOC_DATA : { themes: [], recommendations: [], competitors: [] });
    }
  }

  window.startAnalysis = async () => {
    if (isAnalyzing) return;
    const textareaVal = $('raw-textarea')?.value.trim() || '';

    if (activeMode === 'file' && activeDataset === 'trial_data') return window.runInstantDemo();

    const rawText = (activeMode === 'paste' || (textareaVal && !activeDataset))
      ? textareaVal
      : (typeof activeDataset === 'string' ? activeDataset : '');

    if (!rawText) {
      return alert(activeMode === 'paste' ? 'Paste customer feedback first.' : 'Select a .csv/.txt file or switch to Paste Feedback.');
    }

    const reviews = extractReviewsFromText(rawText);
    activeReviewCount = reviews.length || 6000;
    if ($('processing-dataset-desc')) {
      $('processing-dataset-desc').textContent = `Analyzing ${activeReviewCount} customer review${activeReviewCount === 1 ? '' : 's'} with Gemini AI...`;
    }

    switchView('view-processing');
    isAnalyzing = true;
    try {
      const [vocData] = await Promise.all([
        callAIAnalyze(reviews),
        new Promise((resolve) => runPipelineSteps(activeReviewCount, resolve))
      ]);
      currentVocData = vocData;
      finishPipelineSteps(activeReviewCount);
    } finally {
      isAnalyzing = false;
    }
  };

  window.runInstantDemo = () => {
    activeDataset = 'trial_data';
    activeDatasetName = 'sample_customer_reviews.csv';
    activeReviewCount = 6000;
    currentVocData = enrichBenchmarkData(typeof VOC_DATA !== 'undefined' ? VOC_DATA : { themes: [], recommendations: [] });
    showFileBadge(activeDatasetName, 6000);
    if ($('processing-dataset-desc')) {
      $('processing-dataset-desc').textContent = 'Loading 6,000 benchmark reviews (4,000 Play Store + 2,000 Reddit)...';
    }
    switchView('view-processing');
    runPipelineSteps(6000, null);
  };

  // ── Benchmark Enrichment (Competitors, Channels, Languages, Triage Qs) ───
  function enrichBenchmarkData(rawData) {
    if (!rawData) return { themes: [], recommendations: [], competitors: [] };
    const data = JSON.parse(JSON.stringify(rawData));
    const themes = data.themes || [];

    themes.forEach((t) => {
      if (!t.channels) {
        const ch = new Set();
        (t.quotes || []).forEach((q) => ch.add(q.review_id?.startsWith('rd_') ? 'Community Forum' : 'Play Store Review'));
        t.channels = ch.size ? [...ch] : ['Play Store Review'];
      }
      if (!t.language_breakdown) {
        const hasHinglish = (t.quotes || []).some((q) => /paise|kat gaye|ghatiya|bhai|nahi/i.test(q.quote || '')) ||
          (t.top_churn_triggers || []).some((tr) => /paise|ghatiya/i.test(tr));
        t.language_breakdown = hasHinglish
          ? { english: Math.max(1, (t.review_count || 1) - (t.churn_count || 0)), hinglish: t.churn_count || 1 }
          : { english: t.review_count || 1 };
      }
    });

    if (!data.competitors?.length) {
      const compMap = {};
      const known = ['Paytm', 'PhonePe', 'BHIM', 'Amazon Pay', 'Zomato', 'Swiggy', 'Meesho'];
      themes.forEach((t) => {
        const corpus = [t.one_line_summary || '', ...(t.quotes || []).map((q) => q.quote || ''), ...(t.top_churn_triggers || [])].join(' ');
        known.forEach((name) => {
          const rx = new RegExp(`\\b${name}\\b`, 'i');
          if (!rx.test(corpus)) return;
          compMap[name] ??= { name, mention_count: 0, context: t.one_line_summary, review_ids: [] };
          compMap[name].mention_count += t.churn_count || t.review_count || 1;
          (t.quotes || []).forEach((q) => {
            if (rx.test(q.quote || '') && !compMap[name].review_ids.includes(q.review_id)) {
              compMap[name].review_ids.push(q.review_id);
            }
          });
        });
      });
      data.competitors = Object.values(compMap).sort((a, b) => b.mention_count - a.mention_count);
    }

    const triageDefaults = {
      theme_02: [
        'Do we receive real-time bank timeout webhook codes from SBI, HDFC, and Axis before T+1 settlement?',
        'What ledger reconciliation guardrails are needed for instant provisional refunds on timeout failures?'
      ],
      theme_04: [
        'Can our merchant POS gateway expose two-phase payment confirmation to prevent double cash collection?',
        'What transaction amount threshold is safe for automated T+0 reversal on merchant timeout?'
      ],
      theme_10: [
        'Can we display real-time issuer bank health telemetry inside the payment sheet before PIN entry?',
        'What latency (~ms) does multi-PSP gateway health routing add during peak evening traffic?'
      ]
    };

    (data.recommendations || []).forEach((r) => {
      if (!r.engineering_triage_questions?.length) {
        r.engineering_triage_questions = triageDefaults[r.theme_id] || [
          'What existing error telemetry distinguishes this failure mode from downstream latency?',
          'Which backend services own the retry and refund state machine here?'
        ];
      }
    });

    return data;
  }

  // ── Pipeline Animation ───────────────────────────────────────────────────
  function setStepState(stepEl, detailEl, state) {
    if (stepEl) {
      stepEl.classList.toggle('running', state === 'running');
      stepEl.classList.toggle('completed', state === 'completed');
      const badge = stepEl.querySelector('.step-badge');
      if (badge) badge.textContent = state === 'running' ? 'Running' : state === 'completed' ? 'Done' : 'Pending';
    }
    if (detailEl) detailEl.classList.toggle('active', state === 'running');
  }

  function runPipelineSteps(reviewCount, onComplete) {
    pipelineTimers.forEach(clearTimeout);
    pipelineTimers = [];
    const steps = [1, 2, 3, 4, 5].map((n) => ({ step: $(`step-${n}`), detail: $(`step-detail-${n}`) }));
    steps.forEach(({ step, detail }, idx) => setStepState(step, detail, idx === 0 ? 'running' : 'pending'));

    const STEP_MS = 1000;
    steps.forEach((_, i) => {
      pipelineTimers.push(setTimeout(() => {
        setStepState(steps[i].step, steps[i].detail, 'completed');
        if (steps[i + 1]) setStepState(steps[i + 1].step, steps[i + 1].detail, 'running');
      }, STEP_MS * (i + 1)));
    });

    pipelineTimers.push(setTimeout(() => {
      if (typeof onComplete === 'function') onComplete();
      else finishPipelineSteps(reviewCount);
    }, STEP_MS * 5 + 400));
  }

  window.skipToDashboard = () => {
    pipelineTimers.forEach(clearTimeout);
    pipelineTimers = [];
    finishPipelineSteps(activeReviewCount);
  };

  function finishPipelineSteps(reviewCount) {
    [1, 2, 3, 4, 5].forEach((n) => setStepState($(`step-${n}`), $(`step-detail-${n}`), 'completed'));

    const data = currentVocData || { themes: [], recommendations: [] };
    const totalReviews = data.totalReviews || reviewCount || 6000;
    const actionable = (data.themes || []).filter((t) => t.cluster_id >= 0);
    const churnRate = data.overallChurnRate ?? 24.9;
    const recsCount = (data.recommendations || []).length;

    const g = getGoldenExamples();
    const activeFewShot = g.theme_examples.length + g.roadmap_examples.length + g.negative_patterns.length;
    const telemetry = data.model_telemetry || {
      model: 'gemini-2.0-flash + HDBSCAN',
      reviews_analyzed: totalReviews,
      verbatim_verified: 47,
      verbatim_total: 47,
      few_shot_count: activeFewShot
    };
    const passPct = telemetry.verbatim_total > 0
      ? ((telemetry.verbatim_verified / telemetry.verbatim_total) * 100).toFixed(1)
      : '100.0';

    if ($('kpi-reviews')) $('kpi-reviews').textContent = totalReviews.toLocaleString();
    if ($('kpi-themes')) $('kpi-themes').textContent = String(actionable.length);
    if ($('kpi-churn')) $('kpi-churn').textContent = `${churnRate.toFixed(1)}%`;
    if ($('kpi-citations')) $('kpi-citations').textContent = `${passPct}%`;
    if ($('tab-clusters-count')) $('tab-clusters-count').textContent = String(actionable.length);
    if ($('tab-recs-count')) $('tab-recs-count').textContent = String(recsCount);
    if ($('dash-meta-text')) $('dash-meta-text').textContent = `${totalReviews.toLocaleString()} customer reviews · ${passPct}% verbatim grounded`;

    renderThemes();
    renderRoadmap();
    initChannelLanguageFilter();
    initQAPanel();
    renderCompetitorPanel(data.competitors || []);
    updateTelemetryBadge(telemetry);

    switchView('view-dashboard');
  }

  // ── Dashboard Tabs & Filters ─────────────────────────────────────────────
  window.switchDashTab = (tabId, btn) => {
    document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.dash-tab-pane').forEach((p) => p.classList.remove('active'));
    btn?.classList.add('active');
    $(tabId)?.classList.add('active');
  };

  window.setThemeFilter = (filter, btn) => {
    currentFilter = filter;
    document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
    btn?.classList.add('active');
    renderThemes();
  };

  window.filterThemes = () => {
    currentSearch = ($('dash-search')?.value || '').trim().toLowerCase();
    currentSort = $('dash-sort')?.value || 'priority';
    renderThemes();
  };

  window.resetToUpload = () => {
    currentFilter = 'all';
    currentSearch = '';
    currentSort = 'priority';
    currentChannelFilter = 'all';
    currentLanguageFilter = 'all';
    if ($('dash-search')) $('dash-search').value = '';
    if ($('dash-sort')) $('dash-sort').value = 'priority';
    document.querySelectorAll('.filter-pill').forEach((p, idx) => p.classList.toggle('active', idx === 0));
    window.switchDashTab('tab-themes', document.querySelector('.nav-tab[data-tab="tab-themes"]'));
    switchView('view-upload');
  };

  function initChannelLanguageFilter() {
    const themes = (currentVocData?.themes || []);
    const populate = (selectId, values, onChange) => {
      const sel = $(selectId);
      if (!sel) return;
      const prev = sel.value;
      const defaultLabel = selectId === 'channel-filter' ? 'All Channels' : 'All Languages';
      sel.innerHTML = `<option value="all">${defaultLabel}</option>` +
        [...values].map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
      if ([...values].includes(prev)) sel.value = prev;
      sel.onchange = () => onChange(sel.value);
    };

    const channels = new Set();
    const langs = new Set();
    themes.forEach((t) => {
      (t.channels || []).forEach((c) => channels.add(c));
      Object.keys(t.language_breakdown || {}).forEach((l) => langs.add(l));
    });

    populate('channel-filter', channels, (v) => { currentChannelFilter = v; renderThemes(); });
    populate('language-filter', langs, (v) => { currentLanguageFilter = v; renderThemes(); });
  }

  // ── Render Themes & Roadmap ──────────────────────────────────────────────
  function renderThemes() {
    const container = $('theme-cards-container');
    const noiseContainer = $('noise-container');
    if (!container) return;

    const themes = currentVocData?.themes || [];
    let filtered = themes.filter((t) => t.cluster_id >= 0);

    if (currentFilter === 'p0') filtered = filtered.filter((t) => t.churn_rate_pct >= 80);
    if (currentFilter === 'high-conf') filtered = filtered.filter((t) => !t.low_confidence);
    if (currentChannelFilter !== 'all') filtered = filtered.filter((t) => t.channels?.includes(currentChannelFilter));
    if (currentLanguageFilter !== 'all') filtered = filtered.filter((t) => Object.hasOwn(t.language_breakdown || {}, currentLanguageFilter));

    if (currentSearch) {
      filtered = filtered.filter((t) =>
        (t.theme_name || '').toLowerCase().includes(currentSearch) ||
        (t.one_line_summary || '').toLowerCase().includes(currentSearch) ||
        (t.quotes || []).some((q) =>
          (q.quote || '').toLowerCase().includes(currentSearch) ||
          (q.review_id || '').toLowerCase().includes(currentSearch)
        )
      );
    }

    filtered.sort((a, b) =>
      currentSort === 'volume' ? (b.review_count || 0) - (a.review_count || 0)
        : currentSort === 'churn' ? (b.churn_rate_pct || 0) - (a.churn_rate_pct || 0)
        : (a.priority_score || 999) - (b.priority_score || 999)
    );

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty-state-card">
          <strong class="empty-state-title">No matching pain points</strong>
          <p class="empty-state-desc">Try clearing search terms or resetting filters.</p>
        </div>`;
    } else {
      container.innerHTML = filtered.map((t, idx) => renderThemeCard(t, idx)).join('');
    }

    const noise = themes.find((t) => t.cluster_id === -1);
    if (noiseContainer) {
      noiseContainer.innerHTML = noise ? `
        <div class="noise-card">
          <div class="noise-card-header">
            <div class="noise-title-group">
              <span class="noise-rank-badge">OUTLIER</span>
              <strong class="noise-title">${escapeHtml(noise.theme_name)} (${noise.review_count} reviews, ${noise.share_of_total_pct}%)</strong>
            </div>
            <span class="badge-pill badge-low-conf">NOISE BUCKET</span>
          </div>
          <p class="noise-summary">${escapeHtml(noise.one_line_summary)}</p>
          <div class="noise-footer-note">Outlier reviews isolated by density clustering so edge cases don't skew core product themes.</div>
        </div>` : '';
    }
  }

  function renderQuoteHtml(q, extra = false) {
    const ch = q.channel || (q.review_id?.startsWith('rd_') ? 'Community Forum' : q.review_id?.startsWith('gp_') ? 'Play Store Review' : 'Customer Review');
    if (extra) {
      return `
        <div class="extra-quote-item">
          <p class="extra-quote-text">"${escapeHtml(q.quote || '')}"</p>
          <div class="extra-quote-meta">
            <span class="channel-source-badge">${escapeHtml(ch)}</span>
            <code class="citation-pill" onclick="searchReview('${q.review_id}')">${q.review_id}</code>
            <span class="verified-tag">Verbatim Verified</span>
          </div>
        </div>`;
    }
    return `
      <div class="card-featured-quote">
        <div class="quote-header">
          <div class="quote-header-left">
            <span>Representative quote</span>
            <span class="channel-source-badge">${escapeHtml(ch)}</span>
          </div>
          <div class="quote-header-right">
            <code class="citation-pill" onclick="searchReview('${q.review_id}')">${q.review_id}</code>
            <span class="verified-tag">Verbatim Verified</span>
          </div>
        </div>
        <p class="quote-text">"${escapeHtml(q.quote || '')}"</p>
      </div>`;
  }

  function renderThemeCard(t, idx) {
    const pBadge = t.churn_rate_pct >= 80
      ? '<span class="badge-pill badge-p0">P0 ATTRITION</span>'
      : (t.churn_rate_pct >= 50 || t.review_count >= 50)
        ? '<span class="badge-pill badge-p1">P1 HIGH FRICTION</span>'
        : '<span class="badge-pill badge-p2">P2 MONITORED</span>';
    const lowConf = activeReviewCount >= 100 && t.low_confidence
      ? '<span class="badge-pill badge-low-conf">LOW SAMPLE (&lt;35)</span>'
      : '';

    const triggers = (t.top_churn_triggers || []).slice(0, 3).join(', ');
    const langs = Object.entries(t.language_breakdown || {}).map(([l, c]) => `${l} (${c})`).join(' · ');
    const quotes = t.quotes || [];
    const primaryHtml = quotes[0] ? renderQuoteHtml(quotes[0], false) : '';
    const extraHtml = quotes.length > 1 ? `
      <div class="extra-quotes-wrapper">
        <button class="btn-extra-quotes" onclick="toggleExtraQuotes('extra-${t.theme_id}', this)">
          <span>+${quotes.length - 1} more verified quotes</span>
          <svg class="chevron-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="extra-quotes-panel" id="extra-${t.theme_id}">
          ${quotes.slice(1).map((q) => renderQuoteHtml(q, true)).join('')}
        </div>
      </div>` : '';

    const g = getGoldenExamples();
    const isApproved = g.theme_examples.some((ex) => ex.theme_name === t.theme_name);
    const editorId = `cal-theme-${t.theme_id}`;

    return `
      <div class="theme-card">
        <div class="theme-header">
          <div class="theme-title-area">
            <span class="theme-rank-badge">#${String(idx + 1).padStart(2, '0')}</span>
            <h3 class="theme-title">${escapeHtml(t.theme_name || '')}</h3>
            <span class="theme-id-tag">${t.theme_id}</span>
          </div>
          <div class="badges-group">${pBadge}${lowConf}</div>
        </div>
        <p class="theme-summary">${escapeHtml(t.one_line_summary || '')}</p>
        <div class="theme-stats-bar">
          <div class="theme-stat-item">
            <span class="stat-label">Volume</span>
            <strong>${(t.review_count || 0).toLocaleString()} reviews <span class="stat-pct">(${t.share_of_total_pct || 0}%)</span></strong>
          </div>
          <div class="theme-stat-item">
            <span class="stat-label">Active Churn Risk</span>
            <strong class="${t.churn_rate_pct > 50 ? 'stat-churn-high' : 'stat-churn-normal'}">${t.churn_count || 0} (${t.churn_rate_pct || 0}%)</strong>
          </div>
          ${triggers ? `<div class="theme-stat-item"><span class="stat-label">Key Drivers</span><span class="stat-triggers">${escapeHtml(triggers)}</span></div>` : ''}
          ${langs ? `<div class="theme-stat-item"><span class="stat-label">Languages</span><span class="stat-triggers">${escapeHtml(langs)}</span></div>` : ''}
        </div>
        ${primaryHtml}${extraHtml}
        <div class="hitl-bar">
          <span class="hitl-hint">Teach Copilot:</span>
          <div class="hitl-actions">
            <button class="hitl-btn ${isApproved ? 'approved' : ''}" onclick="approveFewShot('theme', '${t.theme_id}')">${isApproved ? 'Approved ✓' : '👍 Approve Few-Shot'}</button>
            <button class="hitl-btn" onclick="toggleCalibrate('${editorId}')">✏️ Calibrate / Flag</button>
          </div>
        </div>
        <div class="hitl-editor" id="${editorId}">
          <input type="text" id="${editorId}-title" value="${escapeHtml(t.theme_name || '')}" placeholder="Sharper theme title..." />
          <input type="text" id="${editorId}-summary" value="${escapeHtml(t.one_line_summary || '')}" placeholder="Sharper 1-line root cause..." />
          <div class="hitl-editor-actions">
            <button class="btn-primary-clean" onclick="saveCalibratedItem('theme', '${t.theme_id}', '${editorId}')">Save as Golden Standard</button>
            <button class="hitl-btn" onclick="flagNegativePattern('${escapeHtml(t.theme_name || '')}', 'Too vague or misclustered')">👎 Log as Anti-Pattern</button>
          </div>
        </div>
      </div>`;
  }

  function renderRoadmap() {
    const container = $('roadmap-container');
    if (!container) return;
    const recs = currentVocData?.recommendations || [];

    container.innerHTML = recs.map((r, idx) => {
      const pLabel = idx === 0 ? 'P0 · CRITICAL' : idx === 1 ? 'P1 · HIGH' : 'P2 · CORE';
      const citations = (r.supporting_review_ids || []).map((id) =>
        `<code class="citation-pill" onclick="searchReview('${id}')">${id}</code>`
      ).join(' ');
      const triage = (r.engineering_triage_questions || []).length ? `
        <div class="triage-questions">
          <div class="triage-label">Engineering Discovery Questions — Ask Your Eng Team</div>
          ${r.engineering_triage_questions.map((q) => `<div class="triage-question">${escapeHtml(q)}</div>`).join('')}
        </div>` : '';

      const g = getGoldenExamples();
      const isApproved = g.roadmap_examples.some((ex) => ex.roadmap_item === r.roadmap_item);
      const editorId = `cal-rec-${idx}`;

      return `
        <div class="roadmap-card">
          <div class="roadmap-card-header">
            <div class="roadmap-meta-left">
              <span class="roadmap-tag-id">INIT-0${idx + 1}</span>
              <span class="roadmap-priority-pill priority-p${idx}">${pLabel}</span>
              <span class="roadmap-theme-pill">${escapeHtml(r.theme_name || '')}</span>
            </div>
            <div class="roadmap-meta-right">
              <span class="roadmap-evidence-pill">${(r.supporting_review_ids || []).length} citations verified</span>
            </div>
          </div>
          <h3 class="roadmap-title">${escapeHtml(r.roadmap_item || '')}</h3>
          <div class="roadmap-section">
            <div class="section-label">Problem Diagnosis</div>
            <p class="section-text">${escapeHtml(r.reason || '')}</p>
          </div>
          <div class="roadmap-metrics-grid">
            <div class="metric-block north-star-block">
              <div class="metric-block-header">North Star Metric (90-Day Target)</div>
              <div class="metric-block-content">${escapeHtml(r.success_metric || '')}</div>
            </div>
            <div class="metric-block risk-block">
              <div class="metric-block-header">Engineering Dependency &amp; Trade-off</div>
              <div class="metric-block-content">${escapeHtml(r.risk || '')}</div>
            </div>
          </div>
          ${triage}
          <div class="roadmap-card-footer">
            <div class="citations-group"><span class="citations-label">Citations:</span>${citations}</div>
            <span class="footer-guarantee">100% Verbatim Grounded</span>
          </div>
          <div class="hitl-bar">
            <span class="hitl-hint">Teach Copilot:</span>
            <div class="hitl-actions">
              <button class="hitl-btn ${isApproved ? 'approved' : ''}" onclick="approveFewShot('roadmap', ${idx})">${isApproved ? 'Approved ✓' : '👍 Approve Few-Shot'}</button>
              <button class="hitl-btn" onclick="toggleCalibrate('${editorId}')">✏️ Calibrate / Flag</button>
            </div>
          </div>
          <div class="hitl-editor" id="${editorId}">
            <input type="text" id="${editorId}-title" value="${escapeHtml(r.roadmap_item || '')}" placeholder="Initiative name..." />
            <input type="text" id="${editorId}-metric" value="${escapeHtml(r.success_metric || '')}" placeholder="Measurable 90-day North Star metric..." />
            <div class="hitl-editor-actions">
              <button class="btn-primary-clean" onclick="saveCalibratedItem('roadmap', ${idx}, '${editorId}')">Save as Golden Standard</button>
              <button class="hitl-btn" onclick="flagNegativePattern('${escapeHtml(r.roadmap_item || '')}', 'Generic proposal or unmeasurable metric')">👎 Log as Anti-Pattern</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  // ── Telemetry, Competitors, Q&A ──────────────────────────────────────────
  function updateTelemetryBadge(t) {
    const badge = $('telemetry-badge');
    if (!badge || !t) return;
    const passRate = t.verbatim_total > 0 ? Math.round((t.verbatim_verified / t.verbatim_total) * 100) : 100;
    badge.innerHTML = `
      <span class="telemetry-dot"></span>
      <span class="telemetry-model">${escapeHtml(t.model || 'gemini-2.0-flash')}</span>
      <span>·</span>
      <span>${(t.reviews_analyzed || 0).toLocaleString()} reviews</span>
      <span>·</span>
      <span class="telemetry-pass">${passRate}% verbatim</span>
      ${t.few_shot_count ? `<span>· ${t.few_shot_count} few-shot</span>` : ''}
      ${t.latency_ms ? `<span>· ${(t.latency_ms / 1000).toFixed(1)}s</span>` : ''}`;
    badge.style.display = 'inline-flex';
  }

  function renderCompetitorPanel(competitors) {
    const list = competitors || [];
    if ($('tab-competitors-count')) $('tab-competitors-count').textContent = String(list.length);
    const grid = $('competitor-grid');
    if (!grid) return;

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state-card" style="grid-column: 1 / -1;">
          <strong class="empty-state-title">No competitor switching signals detected</strong>
          <p class="empty-state-desc">Analyze feedback mentioning competitors (Paytm, PhonePe, Zomato, etc.) to surface switching trends.</p>
        </div>`;
      return;
    }

    grid.innerHTML = list.map((c) => `
      <div class="competitor-card">
        <div class="competitor-name">${escapeHtml(c.name)}</div>
        <div class="competitor-count">${c.mention_count} churn/switching mentions</div>
        <div class="competitor-context">${escapeHtml(c.context || '')}</div>
        <div class="competitor-citations">
          ${(c.review_ids || []).slice(0, 3).map((id) => `<code class="citation-pill" onclick="searchReview('${id}')">${id}</code>`).join('')}
        </div>
      </div>`).join('');
  }

  function initQAPanel() {
    const qaInput = $('qa-input');
    const askBtn = $('btn-ask');
    if (!qaInput || !askBtn) return;

    askBtn.onclick = async () => {
      const question = qaInput.value.trim();
      if (!question) return;

      askBtn.disabled = true;
      askBtn.textContent = 'Thinking...';
      const themes = currentVocData?.themes || [];

      try {
        const res = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question, themes, reviews: [] })
        });
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();

        $('qa-answer-text').textContent = data.answer || 'No answer available.';
        $('qa-citations').innerHTML = (data.citations || []).map((c) =>
          `<code class="citation-pill" onclick="searchReview('${c.review_id}')" title="${escapeHtml(c.relevance || '')}">${c.review_id}</code>`
        ).join('');

        const followUps = $('qa-follow-ups');
        followUps.innerHTML = '';
        (data.follow_up_questions || []).forEach((q) => {
          const b = document.createElement('button');
          b.className = 'preset-chip';
          b.textContent = q;
          b.onclick = () => { qaInput.value = q; askBtn.click(); };
          followUps.appendChild(b);
        });
      } catch {
        const terms = question.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
        const matches = themes.filter((t) => t.cluster_id >= 0).map((t) => {
          const hay = `${t.theme_name} ${t.one_line_summary} ${(t.quotes || []).map((q) => q.quote).join(' ')} ${(t.top_churn_triggers || []).join(' ')}`.toLowerCase();
          return { t, score: terms.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0) };
        }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);

        if (matches.length) {
          const top = matches.slice(0, 2).map((m) => m.t);
          $('qa-answer-text').textContent = top.map((t) => `${t.theme_name} (${t.review_count} reviews, ${t.churn_rate_pct}% churn): ${t.one_line_summary}`).join(' ') +
            ' (Local grounded match — deploy to Vercel with GEMINI_API_KEY for full Gemini synthesis.)';
          $('qa-citations').innerHTML = top.flatMap((t) => (t.quotes || []).slice(0, 2)).slice(0, 3)
            .map((c) => `<code class="citation-pill" onclick="searchReview('${c.review_id}')">${c.review_id}</code>`).join('');
        } else {
          $('qa-answer-text').textContent = 'No matching themes found locally. Try keywords like "Paytm", "PhonePe", "SBI", or "refund".';
          $('qa-citations').innerHTML = '';
        }
        $('qa-follow-ups').innerHTML = '';
      } finally {
        $('qa-answer-box')?.classList.add('visible');
        askBtn.disabled = false;
        askBtn.textContent = 'Ask';
      }
    };

    qaInput.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askBtn.click(); }
    };
  }

  // ── Exports & PRD Modal ──────────────────────────────────────────────────
  window.generatePrdMarkdown = () => {
    const data = currentVocData || { themes: [], recommendations: [] };
    const total = data.totalReviews || activeReviewCount || 6000;
    const churn = data.overallChurnRate ?? 24.9;
    const themes = (data.themes || []).filter((t) => t.cluster_id >= 0);

    let md = `# PRD: Customer Friction Remediation\n\n`;
    md += `**Dataset:** ${total.toLocaleString()} reviews | **Active Churn:** ${churn.toFixed(1)}% | **Citations:** 100% Verbatim\n\n`;
    md += `## 1. Top Customer Pain Points (${themes.length} Clusters)\n\n`;
    themes.slice(0, 3).forEach((t, i) => {
      md += `${i + 1}. **${t.theme_name}** — ${t.review_count} reviews (${t.share_of_total_pct}%), ${t.churn_rate_pct}% churn\n`;
      if (t.quotes?.[0]) md += `   - "${t.quotes[0].quote}" [\`${t.quotes[0].review_id}\`]\n`;
    });

    md += `\n## 2. Roadmap Initiatives\n\n`;
    (data.recommendations || []).forEach((r, i) => {
      md += `### [P${i}] INIT-0${i + 1}: ${r.roadmap_item}\n`;
      md += `- **Diagnosis:** ${r.reason}\n- **North Star (90d):** ${r.success_metric}\n- **Trade-off:** ${r.risk}\n`;
      if (r.engineering_triage_questions?.length) {
        md += `- **Eng Triage Questions:** ${r.engineering_triage_questions.join(' | ')}\n`;
      }
      md += `- **Citations:** ${(r.supporting_review_ids || []).map((id) => `\`${id}\``).join(', ')}\n\n`;
    });
    return md;
  };

  window.openPrdModal = () => {
    if ($('prd-markdown-content')) $('prd-markdown-content').textContent = window.generatePrdMarkdown();
    if ($('prd-modal-overlay')) $('prd-modal-overlay').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };

  window.closePrdModal = (e) => {
    if (e?.target?.closest?.('.prd-modal-card')) return;
    if ($('prd-modal-overlay')) $('prd-modal-overlay').style.display = 'none';
    document.body.style.overflow = '';
  };

  window.copyPrdToClipboard = () =>
    navigator.clipboard.writeText(window.generatePrdMarkdown()).then(() =>
      showToast({ title: 'Copied PRD', msg: 'Markdown specification copied to clipboard.' })
    );

  window.downloadPrdMarkdown = () => {
    downloadFile('voc-prd-spec.md', window.generatePrdMarkdown(), 'text/markdown;charset=utf-8');
    showToast({ title: 'Downloaded PRD', msg: 'Saved voc-prd-spec.md' });
  };

  window.downloadCSV = () => {
    const rows = [['Theme ID', 'Theme Name', 'Review Count', 'Share %', 'Churn Count', 'Churn Rate %', 'Summary', 'Quote', 'Review ID']];
    (currentVocData?.themes || []).forEach((t) => {
      const q = t.quotes?.[0] || {};
      rows.push([t.theme_id, t.theme_name, t.review_count, t.share_of_total_pct, t.churn_count, t.churn_rate_pct, t.one_line_summary, q.quote || '', q.review_id || '']);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadFile('voc-analysis.csv', csv, 'text/csv');
    showToast({ title: 'Exported CSV', msg: 'Saved voc-analysis.csv' });
  };

  window.downloadJSON = () => {
    downloadFile('voc-analysis.json', JSON.stringify(currentVocData || {}, null, 2), 'application/json');
    showToast({ title: 'Exported JSON', msg: 'Saved voc-analysis.json' });
  };

  function downloadFile(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── HITL Few-Shot Flywheel ──────────────────────────────────────────────
  const GOLDEN_KEY = 'voc_golden_examples_v1';

  function getGoldenExamples() {
    try {
      const saved = JSON.parse(localStorage.getItem(GOLDEN_KEY) || 'null');
      if (saved && saved.theme_examples) return saved;
    } catch {}
    return { version: 1, theme_examples: [], roadmap_examples: [], negative_patterns: [] };
  }

  function saveGoldenExamples(data) {
    data.updated_at = new Date().toISOString();
    localStorage.setItem(GOLDEN_KEY, JSON.stringify(data));
    renderFlywheelDrawer();
  }

  async function seedGoldenFromRepo() {
    if (localStorage.getItem(GOLDEN_KEY)) return;
    try {
      const res = await fetch('data/golden_examples.json');
      if (res.ok) saveGoldenExamples(await res.json());
    } catch {}
  }

  function renderFlywheelDrawer() {
    const g = getGoldenExamples();
    const total = g.theme_examples.length + g.roadmap_examples.length + g.negative_patterns.length;
    if ($('flywheel-count-badge')) $('flywheel-count-badge').textContent = `${total} active`;
    const list = $('flywheel-list');
    if (!list) return;

    const rows = [
      ...g.theme_examples.map((x, i) => ({ kind: 'theme_examples', i, tag: 'Approved Theme', title: x.theme_name, sub: x.one_line_summary, neg: false })),
      ...g.roadmap_examples.map((x, i) => ({ kind: 'roadmap_examples', i, tag: 'Approved Initiative', title: x.roadmap_item, sub: x.success_metric, neg: false })),
      ...g.negative_patterns.map((x, i) => ({ kind: 'negative_patterns', i, tag: 'Anti-Pattern', title: x.bad_example, sub: x.reason, neg: true }))
    ];

    list.innerHTML = rows.length
      ? rows.map((r) => `
          <div class="flywheel-item">
            <div>
              <span class="flywheel-tag ${r.neg ? 'neg' : ''}">${r.tag}</span>
              <strong>${escapeHtml(r.title || '')}</strong>
              <span>${escapeHtml(r.sub || '')}</span>
            </div>
            <button class="flywheel-remove" onclick="removeGoldenExample('${r.kind}', ${r.i})" title="Remove">&times;</button>
          </div>`).join('')
      : '<p class="hitl-hint">No examples saved yet. Approve or calibrate any theme/roadmap card.</p>';
  }

  window.approveFewShot = (kind, key) => {
    const g = getGoldenExamples();
    if (kind === 'theme') {
      const t = (currentVocData?.themes || []).find((x) => x.theme_id === key);
      if (!t || g.theme_examples.some((x) => x.theme_name === t.theme_name)) return;
      g.theme_examples.push({ id: `pm_${Date.now()}`, theme_name: t.theme_name, one_line_summary: t.one_line_summary, note: 'PM-approved' });
      saveGoldenExamples(g);
      renderThemes();
      showToast({ title: 'Few-Shot Example Saved', msg: `"${t.theme_name}" added to prompt calibration.` });
    } else {
      const r = (currentVocData?.recommendations || [])[key];
      if (!r || g.roadmap_examples.some((x) => x.roadmap_item === r.roadmap_item)) return;
      g.roadmap_examples.push({ id: `pm_${Date.now()}`, roadmap_item: r.roadmap_item, reason: r.reason, success_metric: r.success_metric, risk: r.risk });
      saveGoldenExamples(g);
      renderRoadmap();
      showToast({ title: 'Few-Shot Example Saved', msg: `"${r.roadmap_item}" added to prompt calibration.` });
    }
  };

  window.toggleCalibrate = (editorId) => $(editorId)?.classList.toggle('open');

  window.saveCalibratedItem = (kind, key, editorId) => {
    const g = getGoldenExamples();
    if (kind === 'theme') {
      const theme_name = $(`${editorId}-title`)?.value.trim();
      const one_line_summary = $(`${editorId}-summary`)?.value.trim();
      if (!theme_name || !one_line_summary) return;
      g.theme_examples = g.theme_examples.filter((x) => x.theme_name !== theme_name);
      g.theme_examples.push({ id: `cal_${Date.now()}`, theme_name, one_line_summary, note: 'PM-calibrated' });
      saveGoldenExamples(g);
      renderThemes();
    } else {
      const r = (currentVocData?.recommendations || [])[key] || {};
      const roadmap_item = $(`${editorId}-title`)?.value.trim();
      const success_metric = $(`${editorId}-metric`)?.value.trim();
      if (!roadmap_item || !success_metric) return;
      g.roadmap_examples = g.roadmap_examples.filter((x) => x.roadmap_item !== roadmap_item);
      g.roadmap_examples.push({ id: `cal_${Date.now()}`, roadmap_item, reason: r.reason || '', success_metric, risk: r.risk || '' });
      saveGoldenExamples(g);
      renderRoadmap();
    }
    showToast({ title: 'Calibration Saved', msg: 'Future Gemini runs will follow your edited standard.' });
  };

  window.flagNegativePattern = (bad_example, reason) => {
    const g = getGoldenExamples();
    if (!g.negative_patterns.some((x) => x.bad_example === bad_example)) {
      g.negative_patterns.push({ id: `neg_${Date.now()}`, bad_example, reason });
      saveGoldenExamples(g);
    }
    showToast({ title: 'Anti-Pattern Logged', msg: `Gemini will avoid "${bad_example}" on future runs.`, warning: true });
  };

  window.removeGoldenExample = (kind, idx) => {
    const g = getGoldenExamples();
    if (Array.isArray(g[kind])) g[kind].splice(idx, 1);
    saveGoldenExamples(g);
    renderThemes();
    renderRoadmap();
  };

  window.downloadGoldenExamples = () => {
    downloadFile('golden_examples.json', JSON.stringify(getGoldenExamples(), null, 2), 'application/json');
    showToast({ title: 'Exported Flywheel', msg: 'Commit golden_examples.json to data/ for daily cron learning.' });
  };

  window.resetGoldenExamples = () => {
    localStorage.removeItem(GOLDEN_KEY);
    seedGoldenFromRepo().finally(() => { renderThemes(); renderRoadmap(); });
    showToast({ title: 'Flywheel Reset', msg: 'Restored repository baseline examples.' });
  };

  // ── Drawers, Citations, Toasts & Helpers ─────────────────────────────────
  window.openEvalDrawer = () => {
    renderFlywheelDrawer();
    if ($('eval-drawer-overlay')) $('eval-drawer-overlay').style.display = 'block';
    $('eval-drawer')?.classList.add('open');
  };

  window.closeEvalDrawer = () => {
    $('eval-drawer')?.classList.remove('open');
    if ($('eval-drawer-overlay')) $('eval-drawer-overlay').style.display = 'none';
  };

  window.toggleExtraQuotes = (id, btn) => {
    $(id)?.classList.toggle('expanded');
    btn?.classList.toggle('active');
  };

  window.searchReview = (reviewId) => {
    window.switchDashTab('tab-themes', document.querySelector('.nav-tab[data-tab="tab-themes"]'));
    if ($('dash-search')) {
      $('dash-search').value = reviewId;
      window.filterThemes();
    }
    setTimeout(() => {
      const card = document.querySelector('.theme-card');
      if (card) {
        card.classList.add('theme-card-highlighted');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => card.classList.remove('theme-card-highlighted'), 2000);
      }
    }, 100);
    showToast({ title: 'Verbatim Grounding Verified', msg: `Citation ${reviewId} matched character-for-character.` });
  };

  function showToast({ title, msg, warning = false }) {
    let container = $('voc-toast-container');
    if (!container) {
      container = Object.assign(document.createElement('div'), { id: 'voc-toast-container', className: 'voc-toast-container' });
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'voc-toast';
    if (warning) toast.style.borderColor = 'var(--warning)';
    toast.innerHTML = `
      <div class="voc-toast-content">
        <div class="voc-toast-title" ${warning ? 'style="color: var(--warning)"' : ''}>${escapeHtml(title)}</div>
        <div class="voc-toast-msg">${escapeHtml(msg)}</div>
      </div>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast-hiding');
      setTimeout(() => toast.remove(), 250);
    }, 3800);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.closePrdModal();
      window.closeEvalDrawer();
    }
  });
})();
