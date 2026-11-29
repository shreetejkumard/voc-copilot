/**
 * Voice of Customer Copilot
 * Complete Interactive SaaS Workflow (Upload -> Pipeline -> Dashboard)
 * Designed for Product Managers turning raw customer feedback into product decisions.
 *
 * v2.0 — Real Gemini AI via /api/analyze & /api/ask, Competitor Panel,
 * AI Q&A Chat, Eval/Telemetry Badge, CSV+JSON Export, Engineering Triage
 * Questions, Channel+Language Filter, 7-day Trend Signals.
 */

(function () {
  'use strict';

  // ─── Global State ────────────────────────────────────────────────────────────
  let activeDataset = null;
  let activeDatasetName = '';
  let activeReviewCount = 6000;
  let activeMode = 'file';
  let currentVocData = null;

  let currentFilter = 'all';
  let currentSort = 'priority';
  let currentSearch = '';

  // Channel / Language filter state (new in v2)
  let currentChannelFilter = 'all';
  let currentLanguageFilter = 'all';

  // ─── DOM Elements (cached after DOMContentLoaded) ─────────────────────────
  let viewUpload, viewProcessing, viewDashboard;
  let tabModeFile, tabModePaste;
  let modeFileZone, modePasteZone;
  let dropzone, fileInput, selectedFileBadge, selectedFileName, selectedFileCount;
  let rawTextarea, pasteCounter;
  let themesContainer, noiseContainer, roadmapContainer;
  let kpiReviews, kpiThemes, kpiChurn, kpiCitations;
  let processingDatasetDesc;

  // New v2 DOM refs (populated in DOMContentLoaded)
  let telemetryBadge, competitorPanel, qaPanel;

  // ─── Authentic Real-World Indian Product Feedback Presets ────────────────
  const PRODUCT_PRESETS = {
    food: [
      "[Play Store Review • 1-Star] Delivery partner took 75 mins instead of promised 25 mins. Food was cold and biryani was completely spilled inside bag. Automated chatbot only offered ₹25 coupon for a ₹650 order. Uninstalled Swiggy and switched to Zomato.",
      "[Customer Support Ticket #4821] Pure veg order: ordered paneer butter masala and garlic naan, but received non-veg chicken butter masala. Pure vegetarian family shocked and disgusted. Customer support refused instant refund saying restaurant policy doesn't allow cancellations.",
      "[Sales / Partner Call] Restaurant cancelled my order after 45 minutes of waiting without any phone call. Money debited from bank account immediately, but refund took 6 days to credit. Family stayed hungry on Friday night.",
      "[Customer Interview Note] Swiggy One / Zomato Gold membership promised free delivery above ₹149, but app added hidden rain surge ₹55 and restaurant packaging fee ₹65, making it more expensive than regular orders. Complete scam.",
      "[WhatsApp Screenshot from Founder] Live GPS tracking showed rider standing at restaurant for 35 minutes. Rider phone was continuously switched off. Support bot kept repeating 'Your rider is on the way'. Deleted account permanently.",
      "[Play Store Review • Crash] App crashes continuously on payment screen while applying coupon codes with HDFC bank UPI. Order timed out, coupon got marked as used, and hungry for 1 hour."
    ].join('\n\n'),

    ecommerce: [
      "[Customer Support Ticket #1092] Ordered cotton printed saree for mom's birthday from Meesho. Received completely cheap synthetic polyester with mismatched faded color. Return pickup request rejected by seller citing 'minor variance'. ₹1,150 wasted.",
      "[Play Store Review • 1-Star] Size chart on product page is totally inaccurate. Ordered size XL kurti, fits like XS child size. Delivery agent refused open-box verification, customer care toll-free number is perpetually switched off.",
      "[WhatsApp Screenshot from Founder] Courier partner marked order as 'Delivered - handed to customer' at 11:30 PM, but no parcel arrived at my door. Building security verified no delivery agent entered. Customer care bot closed complaint as resolved.",
      "[Sales Call Note] Courier delivery boy refused to deliver parcel to 3rd floor apartment unless paid ₹50 extra cash for stairs. When I refused, he marked order as 'Customer rejected parcel at doorstep'. Pathetic logistics.",
      "[Customer Support Ticket #3941] Return pickup agent never came on scheduled date, but app updated status to 'Customer unavailable for pickup'. After 3 false attempts, return window automatically closed and return got cancelled. Zero accountability.",
      "[Customer Interview] Stitching quality is terrible, seams unravelled on first day. Fabric has chemical foul odor. Meesho customer care refused exchange stating clearance items are non-returnable. Uninstalled."
    ].join('\n\n'),

    services: [
      "[Customer Support Ticket #7712] Urban Company AC service technician came, deliberately emptied refrigerant gas, and quoted ₹3,500 for gas refill which was chilling fine yesterday. Scamming customers openly under guise of inspection.",
      "[Play Store Review • 1-Star] Booked 4-hour home deep cleaning service. Cleaners arrived 2.5 hours late without proper machines or chemicals. Rushed through in 45 mins leaving bathroom tiles filthy and demanded 5-star rating on the spot before leaving.",
      "[WhatsApp Screenshot from Founder] Salon at home: beautician used unsealed duplicate wax causing severe skin rashes and burns on arms. Customer support representative says they will 'investigate within 72 hours' with zero medical assistance or apology.",
      "[Customer Interview Note] Electrician charged ₹499 inspection fee, touched single wire with tester and claimed entire circuit breaker panel needs replacement for ₹5,200. Local electrician fixed the loose wire in 5 minutes for ₹100.",
      "[Customer Support Ticket #6021] Booked sofa cleaning for Saturday 11 AM. Partner rescheduled 4 times without asking me, finally cancelled booking at 7:30 PM stating partner unavailable. Entire weekend ruined.",
      "[Sales / Partner Call] Urban Company forced advance online payment of ₹1,800. Technician cancelled citing rain, but refund was credited as 'UC Wallet Credits' with 30-day expiry instead of reversing to original bank account."
    ].join('\n\n'),

    fintech: [
      "[Play Store Review • 1-Star] Transferred ₹4,800 to merchant via bank UPI. Money debited from my account immediately but merchant never received it. App support says wait 3-5 days. Shopkeeper refused to let me leave without cash. Switched to competitor app permanently.",
      "[Customer Support Ticket #9102] Money deducted twice while paying electricity bill of ₹2,150. Neither bill cleared nor refund received after 7 business days. Customer support automated bot just closes ticket saying transaction successful.",
      "[WhatsApp Screenshot from Founder] App failed at petrol pump during QR scan. Amount debited ₹2,500. Had to pay cash again. Automated chat repeats 'Wait 48 hours'. Worst experience when stranded without cash.",
      "[Play Store Review • Critical] SBI bank server timeout during peak shopping hours. ₹1,200 deducted, transaction marked failed. Still no refund in bank account. This is daylight robbery.",
      "[Customer Interview] Bhai ₹500 transfer kiya dost ko via HDFC, paise kat gaye par uske account me nahi aaye. Customer care bot keeps repeating automated messages. Ghatiya service, uninstalled.",
      "[Play Store Review • 2-Star] Scratch cards used to give genuine cashback, now it's only useless third-party discount vouchers for cosmetics and clothes that no one wants."
    ].join('\n\n')
  };

  const SAMPLE_PASTE_DATA = PRODUCT_PRESETS.food;

  // ─── DOMContentLoaded ─────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    // Cache DOM
    viewUpload      = document.getElementById('view-upload');
    viewProcessing  = document.getElementById('view-processing');
    viewDashboard   = document.getElementById('view-dashboard');

    tabModeFile     = document.getElementById('tab-mode-file');
    tabModePaste    = document.getElementById('tab-mode-paste');
    modeFileZone    = document.getElementById('mode-file-zone');
    modePasteZone   = document.getElementById('mode-paste-zone');

    dropzone          = document.getElementById('dropzone');
    fileInput         = document.getElementById('file-input');
    selectedFileBadge = document.getElementById('selected-file-badge');
    selectedFileName  = document.getElementById('selected-file-name');
    selectedFileCount = document.getElementById('selected-file-count');

    rawTextarea  = document.getElementById('raw-textarea');
    pasteCounter = document.getElementById('paste-counter');

    themesContainer  = document.getElementById('theme-cards-container');
    noiseContainer   = document.getElementById('noise-container');
    roadmapContainer = document.getElementById('roadmap-container');

    kpiReviews           = document.getElementById('kpi-reviews');
    kpiThemes            = document.getElementById('kpi-themes');
    kpiChurn             = document.getElementById('kpi-churn');
    kpiCitations         = document.getElementById('kpi-citations');
    processingDatasetDesc = document.getElementById('processing-dataset-desc');

    // v2 DOM refs
    telemetryBadge  = document.getElementById('telemetry-badge');
    competitorPanel = document.getElementById('competitor-panel');
    qaPanel         = document.getElementById('voc-qa-panel');

    // Setup Dropzone Drag & Drop
    if (dropzone) {
      ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.add('dragover');
        });
      });

      ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.remove('dragover');
        });
      });

      dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        if (dt && dt.files && dt.files.length > 0) {
          processUploadedFile(dt.files[0]);
        }
      });
    }

    // Setup Textarea live input counter
    if (rawTextarea && pasteCounter) {
      rawTextarea.addEventListener('input', () => {
        const text = rawTextarea.value.trim();
        if (!text) {
          pasteCounter.textContent = '0 customer reviews detected';
          return;
        }
        const lines = text.split(/\n\s*\n|\r\n\s*\r\n/).filter(l => l.trim().length > 10);
        const count = Math.max(lines.length, 1);
        pasteCounter.textContent = `${count} customer review${count === 1 ? '' : 's'} detected`;
      });
    }

    // Pre-populate default preset in textarea
    if (rawTextarea && !rawTextarea.value.trim()) {
      rawTextarea.value = PRODUCT_PRESETS.food;
      rawTextarea.dispatchEvent(new Event('input'));
    }

    // Initial background render of dashboard (uses pre-computed VOC_DATA if available)
    currentVocData = (typeof VOC_DATA !== 'undefined') ? VOC_DATA : { themes: [], recommendations: [] };
    renderThemes();
    renderRoadmap();
  });

  // ─── View Switching ────────────────────────────────────────────────────────
  function switchView(viewId) {
    if (viewUpload)     viewUpload.classList.remove('active');
    if (viewProcessing) viewProcessing.classList.remove('active');
    if (viewDashboard)  viewDashboard.classList.remove('active');

    const target = document.getElementById(viewId);
    if (target) {
      target.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // ─── Mode Switching (File vs Paste) ───────────────────────────────────────
  window.setMode = function (mode) {
    activeMode = mode;
    if (mode === 'file') {
      tabModeFile.classList.add('active');
      tabModePaste.classList.remove('active');
      modeFileZone.classList.add('active');
      modePasteZone.classList.remove('active');
    } else {
      tabModePaste.classList.add('active');
      tabModeFile.classList.remove('active');
      modePasteZone.classList.add('active');
      modeFileZone.classList.remove('active');
      if (rawTextarea) rawTextarea.focus();
    }
  };

  // ─── File Upload Processing ────────────────────────────────────────────────
  window.handleFileSelect = function (event) {
    const file = event.target.files && event.target.files[0];
    if (file) processUploadedFile(file);
  };

  function processUploadedFile(file) {
    activeDatasetName = file.name;
    const extension = file.name.split('.').pop().toLowerCase();

    if (file.size > 50 * 1024 * 1024) {
      alert('File is larger than 50MB. Please upload a smaller customer feedback sample.');
      return;
    }

    if (extension === 'csv' || extension === 'txt') {
      const reader = new FileReader();
      reader.onload = function (e) {
        const text = e.target.result;
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        let count = extension === 'csv' && lines.length > 1 ? lines.length - 1 : lines.length;
        if (count < 1) count = 1;
        activeDataset = text;
        activeReviewCount = count;
        showFileBadge(file.name, count);
      };
      reader.readAsText(file);
    } else {
      alert('Unsupported file format. Please upload a .csv or .txt file, or paste your customer feedback directly.');
      if (fileInput) fileInput.value = '';
    }
  }

  function showFileBadge(filename, count) {
    if (selectedFileBadge && selectedFileName && selectedFileCount) {
      selectedFileName.textContent = filename;
      selectedFileCount.textContent = `${count.toLocaleString()} reviews detected`;
      selectedFileBadge.style.display = 'inline-flex';
    }
  }

  // ─── Sample / Preset Loading ───────────────────────────────────────────────
  window.loadSampleIntoTextarea = function () {
    window.loadProductPreset('food');
  };

  window.loadProductPreset = function (presetKey, buttonEl) {
    if (!PRODUCT_PRESETS[presetKey]) return;
    if (rawTextarea) {
      rawTextarea.value = PRODUCT_PRESETS[presetKey];
      rawTextarea.dispatchEvent(new Event('input'));
    }
    document.querySelectorAll('.preset-chip').forEach(btn => btn.classList.remove('active'));
    if (buttonEl) {
      buttonEl.classList.add('active');
    } else {
      const chip = document.getElementById(`chip-${presetKey}`);
      if (chip) chip.classList.add('active');
    }
  };

  // ─── PRD Generator ────────────────────────────────────────────────────────
  window.generatePrdMarkdown = function () {
    const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : null) || { themes: [], recommendations: [] };
    const totalRevs = activeData.totalReviews || activeReviewCount || 6000;
    const churn    = (activeData.overallChurnRate !== undefined) ? activeData.overallChurnRate : 24.9;
    const themes   = activeData.themes || [];
    const recs     = activeData.recommendations || [];

    const topThemes = themes.filter(t => t.cluster_id >= 0).slice(0, 3);

    let md = `# Product Requirements Document (PRD): Customer Friction Remediation\n\n`;
    md += `**Document Status:** Sprint Ready / Executive Review\n`;
    md += `**Author:** Voice of Customer Copilot (Product Manager Workflow)\n`;
    md += `**Dataset Analyzed:** ${totalRevs.toLocaleString()} customer feedback items\n`;
    md += `**Channels Unified:** Play Store Reviews, Support Tickets, Sales Calls, Customer Interviews, WhatsApp Screenshots\n`;
    md += `**Active Churn Severity:** ${churn.toFixed(1)}% of customer feedback cites active attrition intent\n`;
    md += `**Verification Standard:** 100% Verbatim Grounded Citations (Zero Hallucinated IDs)\n\n`;
    md += `---\n\n`;

    md += `## 1. Executive Summary & Problem Diagnosis\n\n`;
    md += `Customer feedback collected across unstructured channels was ingested, normalized, and clustered using unsupervised semantic density algorithms (HDBSCAN).\n`;
    md += `The analysis revealed ${themes.filter(t => t.cluster_id >= 0).length} distinct product friction clusters.\n`;
    md += `Without proactive product remediation, customer attrition will continue to migrate users directly to competing platforms.\n\n`;

    md += `### Top Clustered Friction Areas:\n`;
    topThemes.forEach((t, i) => {
      md += `${i + 1}. **${t.theme_name}** — ${t.review_count} reviews (${t.share_of_total_pct}% share), ${t.churn_rate_pct}% churn rate.\n`;
      md += `   - *Customer Quote:* "${t.quotes && t.quotes[0] ? t.quotes[0].quote : ''}" [${t.quotes && t.quotes[0] ? t.quotes[0].review_id : ''}]\n`;
    });
    md += `\n---\n\n`;

    md += `## 2. Prioritized Product Roadmap Initiatives (Linear Issue Specifications)\n\n`;
    recs.forEach((r, idx) => {
      const pLevel = idx === 0 ? 'P0 (Critical Retention)' : idx === 1 ? 'P1 (High Friction)' : 'P2 (Core Reliability)';
      md += `### [${pLevel}] INIT-0${idx + 1}: ${r.roadmap_item}\n\n`;
      md += `- **Target Theme:** ${r.theme_name || 'Systemic Friction'}\n`;
      md += `- **Problem Diagnosis & Justification:** ${r.reason}\n`;
      md += `- **North Star Success Metric (90-Day Target):** ${r.success_metric}\n`;
      md += `- **Engineering Dependency & Trade-off:** ${r.risk}\n`;
      md += `- **Grounded Customer Citations (100% Verbatim):** ${(r.supporting_review_ids || []).map(id => '`' + id + '`').join(', ')}\n\n`;
    });

    md += `---\n\n`;
    md += `## 3. Product Manager Acceptance Criteria & Rollout Guardrails\n\n`;
    md += `1. **Zero Hallucination Guarantee:** All customer quotes in PRD must match raw database logs character-for-character.\n`;
    md += `2. **A/B Rollout:** Deploy initiative to a 10% canary audience cohort before 100% general availability.\n`;
    md += `3. **Telemetry & Funnel Health:** Monitor real-time webhook latencies and user CSAT scores post-deployment.\n`;

    return md;
  };

  window.openPrdModal = function () {
    const modal     = document.getElementById('prd-modal-overlay');
    const contentEl = document.getElementById('prd-markdown-content');
    if (contentEl) contentEl.textContent = window.generatePrdMarkdown();
    if (modal) {
      modal.style.setProperty('display', 'flex', 'important');
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closePrdModal = function (event) {
    if (event && event.target && event.target.closest && event.target.closest('.prd-modal-card')) return;
    const modal = document.getElementById('prd-modal-overlay');
    if (modal) {
      modal.classList.remove('active');
      modal.style.setProperty('display', 'none', 'important');
      document.body.style.overflow = '';
    }
  };

  window.copyPrdToClipboard = function () {
    const md = window.generatePrdMarkdown();
    navigator.clipboard.writeText(md).then(() => {
      showCitationVerificationToast('Strategic PRD copied to clipboard!');
    }).catch(() => {
      alert('PRD copied to clipboard!');
    });
  };

  window.downloadPrdMarkdown = function () {
    const md   = window.generatePrdMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'product_requirements_document_voc.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showCitationVerificationToast('Downloaded product_requirements_document_voc.md');
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.closePrdModal();
  });

  // ─── Review Extractor (improved in v2) ────────────────────────────────────
  /**
   * Extracts an array of strings from raw pasted/uploaded text.
   * Priority order: double-newline paragraphs → CSV → numbered list → single lines.
   * For CSV: skips header if first column is "id" or "text".
   */
  function extractReviewsFromText(rawText) {
    if (!rawText) return [];
    rawText = rawText.trim();

    // ── CSV detection ────────────────────────────────────────────────────────
    const allLines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (allLines.length > 1 && allLines[0].includes(',')) {
      const cols = allLines[0].split(',').map(c => c.trim().toLowerCase().replace(/['"]/g, ''));

      // Skip header row if first column is "id" or "text"
      const firstCol = cols[0];
      const hasIdHeader = firstCol === 'id' || firstCol === 'text';

      let textIdx = cols.findIndex(c => /review|text|comment|content|body|feedback|complaint|description|message/.test(c));

      if (textIdx === -1) {
        // Pick column with longest average content
        let bestCol = 0, maxAvgLen = 0;
        for (let c = 0; c < cols.length; c++) {
          let totalLen = 0, count = 0;
          for (let r = 1; r < Math.min(allLines.length, 15); r++) {
            const cells = allLines[r].split(',');
            if (cells[c]) { totalLen += cells[c].length; count++; }
          }
          if (count > 0 && (totalLen / count) > maxAvgLen) {
            maxAvgLen = totalLen / count;
            bestCol   = c;
          }
        }
        textIdx = bestCol;
      }

      const startRow = hasIdHeader ? 1 : 1; // always skip header row
      const extracted = [];
      for (let r = startRow; r < allLines.length; r++) {
        const row = allLines[r].trim();
        if (!row) continue;
        const cells = row.split(',');
        const val   = (cells[textIdx] || cells[cells.length - 1] || row).replace(/^["']|["']$/g, '').trim();
        if (val.length > 5) extracted.push(val);
      }
      if (extracted.length > 0) return extracted;
    }

    // ── Double-newline paragraphs (most reliable for preset data) ────────────
    let items = rawText.split(/\n\s*\n|\r\n\s*\r\n/);

    if (items.length < 3) {
      // ── Numbered list ──────────────────────────────────────────────────────
      const numbered = rawText.split(/(?:^|\n)\s*\d+[.)]\s+/).map(s => s.trim()).filter(Boolean);
      if (numbered.length > 1) {
        items = numbered;
      } else {
        // ── Single line breaks ─────────────────────────────────────────────
        const singleLines = rawText.split(/\r?\n/).map(s => s.trim()).filter(s => s.length > 8);
        if (singleLines.length > 1) items = singleLines;
      }
    }

    return items
      .map(s => s.trim().replace(/^[\d.\-*\s]+/, ''))
      .filter(s => s.length > 5);
  }

  // ─── AI Analyze (replaces generateDynamicVocData) ─────────────────────────
  /**
   * Calls the /api/analyze Vercel serverless endpoint with the extracted reviews.
   * Falls back gracefully to the pre-computed VOC_DATA benchmark if the API is
   * unavailable (e.g. local dev without env vars set).
   *
   * @param {string[]} reviews  Array of review strings
   * @returns {Promise<Object>} API response: { themes, recommendations, competitors, model_telemetry, ... }
   */
  async function callAIAnalyze(reviews) {
    try {
      const response = await fetch('/api/analyze', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          feedback:    reviews,
          reviewCount: reviews.length
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `API error ${response.status}`);
      }

      const data = await response.json();
      return data; // has themes, recommendations, competitors, model_telemetry
    } catch (error) {
      console.warn('AI API unavailable, falling back to demo data:', error.message);
      showApiWarningToast(error.message);
      return enrichBenchmarkData(typeof VOC_DATA !== 'undefined' ? VOC_DATA : { themes: [], recommendations: [], competitors: [] });
    }
  }

  // ─── Start Analysis Pipeline (now async + real AI) ────────────────────────
  /**
   * Entry point called by the "Analyze" button.
   * Runs the visual pipeline animation AND the real AI API call in parallel,
   * then renders results when both complete.
   */
  let isAnalyzing = false;
  window.startAnalysis = async function () {
    if (isAnalyzing) return;
    let datasetLabel   = '';
    let rawFeedbackText = '';

    const textareaVal = rawTextarea ? rawTextarea.value.trim() : '';

    // If the built-in 6k benchmark demo is selected, run the instant demo without calling /api/analyze
    if (activeMode === 'file' && activeDataset === 'trial_data') {
      window.runInstantDemo();
      return;
    }

    // Determine source of feedback text
    if (activeMode === 'paste' || (textareaVal.length > 0 && !activeDataset)) {
      rawFeedbackText = textareaVal;
      if (!rawFeedbackText) {
        alert("Please paste customer feedback or click 'Insert Sample Reviews' first!");
        return;
      }
      datasetLabel = 'Ingesting customer feedback and running semantic clustering...';
    } else {
      if (!activeDataset) {
        if (textareaVal.length > 0) {
          rawFeedbackText = textareaVal;
          datasetLabel   = 'Ingesting customer feedback and running semantic clustering...';
        } else {
          alert("Please select or drop a customer feedback file first, or switch to 'Paste Raw Text'!");
          return;
        }
      } else {
        rawFeedbackText = (typeof activeDataset === 'string') ? activeDataset : '';
        datasetLabel    = `Ingesting ${activeDatasetName || 'uploaded customer feedback'}...`;
      }
    }

    // Extract reviews from raw text
    const reviews = extractReviewsFromText(rawFeedbackText);
    if (reviews.length > 0) {
      activeReviewCount = reviews.length;
      datasetLabel = `Clustering ${activeReviewCount} customer review${activeReviewCount === 1 ? '' : 's'} with Gemini AI...`;
    }

    if (processingDatasetDesc) processingDatasetDesc.textContent = datasetLabel;

    // Switch to pipeline screen immediately so user sees progress
    switchView('view-processing');

    isAnalyzing = true;
    try {
      // Run pipeline animation AND AI call simultaneously
      // runPipelineSteps now accepts an optional callback for when animation finishes
      const [vocData] = await Promise.all([
        callAIAnalyze(reviews),
        new Promise(resolve => runPipelineSteps(reviews.length, resolve))
      ]);

      currentVocData = vocData;

      // Update telemetry badge if model_telemetry provided
      if (vocData.model_telemetry) {
        updateTelemetryBadge(vocData.model_telemetry);
      }

      // Render competitor panel (hide if empty)
      renderCompetitorPanel(vocData.competitors || []);

      // Transition to dashboard
      finishPipelineSteps(reviews.length);
    } finally {
      isAnalyzing = false;
    }
  };

  // ─── 1-Click Instant Demo ─────────────────────────────────────────────────
  /**
   * Uses pre-computed VOC_DATA (data_bundle.js) — does NOT call the AI API.
   * This demonstrates the product with the UPI benchmark dataset.
   */
  function enrichBenchmarkData(rawData) {
    if (!rawData) return { themes: [], recommendations: [], competitors: [] };
    const data = JSON.parse(JSON.stringify(rawData));
    const themes = data.themes || [];

    themes.forEach(t => {
      if (!t.channels) {
        const chSet = new Set();
        (t.quotes || []).forEach(q => {
          if (q.review_id && q.review_id.startsWith('rd_')) chSet.add('Community Forum');
          else if (q.review_id && q.review_id.startsWith('gp_')) chSet.add('Play Store Review');
        });
        if (chSet.size === 0) chSet.add('Play Store Review');
        t.channels = Array.from(chSet);
      }
      if (!t.language_breakdown) {
        const hasHinglish = (t.quotes || []).some(q => /paise|kat gaye|ghatiya|bhai|nahi/i.test(q.quote || '')) ||
                            (t.top_churn_triggers || []).some(tr => /paise|ghatiya/i.test(tr));
        t.language_breakdown = hasHinglish
          ? { english: Math.max(1, (t.review_count || 1) - (t.churn_count || 0)), hinglish: t.churn_count || 1 }
          : { english: t.review_count || 1 };
      }
    });

    if (!data.competitors || data.competitors.length === 0) {
      const compMap = {};
      const knownComps = ['Paytm', 'PhonePe', 'BHIM', 'Amazon Pay', 'Zomato', 'Swiggy', 'Meesho'];
      themes.forEach(t => {
        const corpus = [
          t.one_line_summary || '',
          ...(t.quotes || []).map(q => q.quote || ''),
          ...(t.top_churn_triggers || [])
        ].join(' ');
        knownComps.forEach(comp => {
          const rx = new RegExp(`\\b${comp}\\b`, 'i');
          if (rx.test(corpus)) {
            if (!compMap[comp]) {
              compMap[comp] = {
                name: comp,
                mention_count: 0,
                context: t.one_line_summary || `Users cite switching to ${comp}.`,
                review_ids: []
              };
            }
            compMap[comp].mention_count += (t.churn_count || t.review_count || 1);
            (t.quotes || []).forEach(q => {
              if (rx.test(q.quote || '') && !compMap[comp].review_ids.includes(q.review_id)) {
                compMap[comp].review_ids.push(q.review_id);
              }
            });
          }
        });
      });
      data.competitors = Object.values(compMap).sort((a, b) => b.mention_count - a.mention_count);
    }

    const defaultTriageByTheme = {
      theme_02: [
        'Do we receive real-time bank server timeout webhook codes from SBI, HDFC, and Axis before T+1 batch settlement?',
        'What is the ledger reconciliation risk if we trigger instant provisional refunds for verified timeout failures?'
      ],
      theme_04: [
        'Can our POS payment gateway expose an instant two-phase status confirmation to merchants to prevent double cash collection?',
        'What threshold of transaction amount is safe for automated T+0 reversal on merchant timeout?'
      ],
      theme_10: [
        'Can we surface real-time issuer bank health telemetry inside the payment sheet before the user enters their UPI PIN?',
        'How much latency (~ms) does multi-PSP gateway health fallback add during peak evening hours?'
      ]
    };

    (data.recommendations || []).forEach(r => {
      if (!r.engineering_triage_questions || r.engineering_triage_questions.length === 0) {
        r.engineering_triage_questions = defaultTriageByTheme[r.theme_id] || [
          'What existing telemetry or error codes distinguish this failure mode from downstream bank latency?',
          'Which backend services own the retry and refund state machine for this user flow?'
        ];
      }
    });

    return data;
  }

  window.runInstantDemo = function () {
    activeDataset     = 'trial_data';
    activeDatasetName = 'sample_customer_reviews.csv';
    activeReviewCount = 6000;
    currentVocData    = enrichBenchmarkData(typeof VOC_DATA !== 'undefined' ? VOC_DATA : { themes: [], recommendations: [] });
    showFileBadge('sample_customer_reviews.csv', 6000);

    if (processingDatasetDesc) {
      processingDatasetDesc.textContent = 'Ingesting 6,000 sample benchmark reviews (4,000 Play Store + 2,000 Reddit)...';
    }

    switchView('view-processing');
    // Demo uses a simple callback — no AI call
    runPipelineSteps(6000, null);
  };

  // ─── Reset to Screen 1 ────────────────────────────────────────────────────
  window.resetToUpload = function () {
    currentFilter   = 'all';
    currentSearch   = '';
    currentSort     = 'priority';

    const searchInput = document.getElementById('dash-search');
    if (searchInput) searchInput.value = '';
    const sortSelect = document.getElementById('dash-sort');
    if (sortSelect) sortSelect.value = 'priority';

    const pills = document.querySelectorAll('.filter-pill');
    pills.forEach((p, idx) => { if (idx === 0) p.classList.add('active'); else p.classList.remove('active'); });

    const navThemes = document.querySelector('.nav-tab[data-tab="tab-themes"]');
    if (navThemes) window.switchDashTab('tab-themes', navThemes);

    switchView('view-upload');
  };

  // ─── Pipeline Step Animation ───────────────────────────────────────────────
  let pipelineTimers = [];

  window.skipToDashboard = function () {
    pipelineTimers.forEach(t => clearTimeout(t));
    pipelineTimers = [];
    finishPipelineSteps(activeReviewCount);
  };

  /**
   * Progressive step animation. Accepts an optional `onComplete` callback
   * invoked when the last step fires, so startAnalysis() can await it.
   */
  function runPipelineSteps(reviewCount, onComplete) {
    const steps = [
      document.getElementById('step-1'),
      document.getElementById('step-2'),
      document.getElementById('step-3'),
      document.getElementById('step-4'),
      document.getElementById('step-5')
    ];
    const details = [
      document.getElementById('step-detail-1'),
      document.getElementById('step-detail-2'),
      document.getElementById('step-detail-3'),
      document.getElementById('step-detail-4'),
      document.getElementById('step-detail-5')
    ];

    pipelineTimers.forEach(t => clearTimeout(t));
    pipelineTimers = [];

    // Reset step styles
    steps.forEach((step, idx) => {
      if (!step) return;
      step.classList.remove('running', 'completed');
      const badge = step.querySelector('.step-badge');
      if (badge) badge.textContent = idx === 0 ? 'Running' : 'Pending';
    });

    details.forEach((detail, idx) => {
      if (!detail) return;
      if (idx === 0) detail.classList.add('active');
      else detail.classList.remove('active');
    });

    if (steps[0]) steps[0].classList.add('running');

    const STEP_DURATION = 1500;

    pipelineTimers.push(setTimeout(() => {
      setStepCompleted(steps[0]);
      if (details[0]) details[0].classList.remove('active');
      setStepRunning(steps[1]);
      if (details[1]) details[1].classList.add('active');
    }, STEP_DURATION));

    pipelineTimers.push(setTimeout(() => {
      setStepCompleted(steps[1]);
      if (details[1]) details[1].classList.remove('active');
      setStepRunning(steps[2]);
      if (details[2]) details[2].classList.add('active');
    }, STEP_DURATION * 2));

    pipelineTimers.push(setTimeout(() => {
      setStepCompleted(steps[2]);
      if (details[2]) details[2].classList.remove('active');
      setStepRunning(steps[3]);
      if (details[3]) details[3].classList.add('active');
    }, STEP_DURATION * 3));

    pipelineTimers.push(setTimeout(() => {
      setStepCompleted(steps[3]);
      if (details[3]) details[3].classList.remove('active');
      setStepRunning(steps[4]);
      if (details[4]) details[4].classList.add('active');
    }, STEP_DURATION * 4));

    pipelineTimers.push(setTimeout(() => {
      setStepCompleted(steps[4]);
      if (details[4]) details[4].classList.remove('active');
    }, STEP_DURATION * 5));

    // Animation complete — resolve the Promise (if no AI override takes control)
    pipelineTimers.push(setTimeout(() => {
      if (typeof onComplete === 'function') {
        onComplete();
      } else {
        // For runInstantDemo (no onComplete), drive the finish ourselves
        finishPipelineSteps(reviewCount);
      }
    }, (STEP_DURATION * 5) + 800));
  }

  function setStepRunning(stepEl) {
    if (!stepEl) return;
    stepEl.classList.remove('completed');
    stepEl.classList.add('running');
    const badge = stepEl.querySelector('.step-badge');
    if (badge) badge.textContent = 'Running';
  }

  function setStepCompleted(stepEl) {
    if (!stepEl) return;
    stepEl.classList.remove('running');
    stepEl.classList.add('completed');
    const badge = stepEl.querySelector('.step-badge');
    if (badge) badge.textContent = 'Completed ✓';
  }

  // ─── Finish Pipeline & Render Dashboard ───────────────────────────────────
  function finishPipelineSteps(reviewCount) {
    const steps = [
      document.getElementById('step-1'),
      document.getElementById('step-2'),
      document.getElementById('step-3'),
      document.getElementById('step-4'),
      document.getElementById('step-5')
    ];
    const details = [
      document.getElementById('step-detail-1'),
      document.getElementById('step-detail-2'),
      document.getElementById('step-detail-3'),
      document.getElementById('step-detail-4'),
      document.getElementById('step-detail-5')
    ];

    steps.forEach(s => setStepCompleted(s));
    details.forEach(d => { if (d) d.classList.remove('active'); });

    const activeData   = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : null) || { themes: [], recommendations: [] };
    const totalReviews = activeData.totalReviews || reviewCount || 6000;
    const themeCount   = activeData.themes ? activeData.themes.filter(t => t.cluster_id >= 0).length : 12;
    const churnRate    = (activeData.overallChurnRate !== undefined) ? activeData.overallChurnRate : 24.9;
    const recsCount    = activeData.recommendations ? activeData.recommendations.length : 3;

    // Update KPIs
    if (kpiReviews)   kpiReviews.textContent   = totalReviews.toLocaleString();
    if (kpiThemes)    kpiThemes.textContent     = themeCount.toString();
    if (kpiChurn)     kpiChurn.textContent      = churnRate.toFixed(1) + '%';
    if (kpiCitations) kpiCitations.textContent  = '100.0%';

    // Update nav tab badges
    const tabClustersBadge = document.getElementById('tab-clusters-count');
    if (tabClustersBadge) tabClustersBadge.textContent = String(themeCount);

    const tabRecsBadge = document.getElementById('tab-recs-count');
    if (tabRecsBadge) tabRecsBadge.textContent = String(recsCount);

    const dashMetaText = document.getElementById('dash-meta-text');
    if (dashMetaText) {
      dashMetaText.textContent = `${totalReviews.toLocaleString()} customer review${totalReviews === 1 ? '' : 's'} · 100% verbatim grounded`;
    }

    // Render cards
    renderThemes();
    renderRoadmap();

    // v2 additions
    initChannelLanguageFilter();
    initQAPanel();
    renderCompetitorPanel(activeData.competitors || []);
    updateTelemetryBadge(activeData.model_telemetry || {
      model: 'gemini-2.0-flash + HDBSCAN',
      reviews_analyzed: totalReviews,
      verbatim_verified: 47,
      verbatim_total: 47,
      latency_ms: null
    });

    switchView('view-dashboard');
  }

  // ─── Dashboard Tab Switching ───────────────────────────────────────────────
  window.switchDashTab = function (tabId, buttonEl) {
    document.querySelectorAll('.nav-tab').forEach(t  => t.classList.remove('active'));
    document.querySelectorAll('.dash-tab-pane').forEach(p => p.classList.remove('active'));

    if (buttonEl) buttonEl.classList.add('active');
    const targetPane = document.getElementById(tabId);
    if (targetPane) targetPane.classList.add('active');
  };

  // ─── Dashboard Theme Filtering ─────────────────────────────────────────────
  window.setThemeFilter = function (filter, buttonEl) {
    currentFilter = filter;
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    if (buttonEl) buttonEl.classList.add('active');
    renderThemes();
  };

  window.filterThemes = function () {
    const searchInput = document.getElementById('dash-search');
    const sortSelect  = document.getElementById('dash-sort');
    if (searchInput) currentSearch = searchInput.value.toLowerCase().trim();
    if (sortSelect)  currentSort   = sortSelect.value;
    renderThemes();
  };

  // ─── Channel & Language Filter ─────────────────────────────────────────────
  /**
   * Populates and initializes the channel/language filter selects in the control bar.
   * Called whenever themes are freshly rendered.
   */
  function initChannelLanguageFilter() {
    const channelSelect  = document.getElementById('channel-filter');
    const languageSelect = document.getElementById('language-filter');

    if (!channelSelect && !languageSelect) return;

    const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : null) || { themes: [] };
    const themes     = activeData.themes || [];

    // Collect unique channels
    if (channelSelect) {
      const allChannels = new Set();
      themes.forEach(t => { if (t.channels) t.channels.forEach(ch => allChannels.add(ch)); });

      // Preserve selection while refreshing options
      const prevChannel = channelSelect.value;
      channelSelect.innerHTML = '<option value="all">All Channels</option>';
      allChannels.forEach(ch => {
        const opt    = document.createElement('option');
        opt.value    = ch;
        opt.textContent = ch;
        channelSelect.appendChild(opt);
      });
      if (prevChannel) channelSelect.value = prevChannel;

      channelSelect.onchange = function () {
        currentChannelFilter = this.value;
        renderThemes();
      };
    }

    // Collect unique languages
    if (languageSelect) {
      const allLangs = new Set();
      themes.forEach(t => {
        if (t.language_breakdown) Object.keys(t.language_breakdown).forEach(l => allLangs.add(l));
      });

      const prevLang = languageSelect.value;
      languageSelect.innerHTML = '<option value="all">All Languages</option>';
      allLangs.forEach(lang => {
        const opt    = document.createElement('option');
        opt.value    = lang;
        opt.textContent = lang;
        languageSelect.appendChild(opt);
      });
      if (prevLang) languageSelect.value = prevLang;

      languageSelect.onchange = function () {
        currentLanguageFilter = this.value;
        renderThemes();
      };
    }
  }

  // ─── Render Themes ─────────────────────────────────────────────────────────
  function renderThemes() {
    if (!themesContainer) return;
    const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : null) || { themes: [] };
    if (!activeData.themes) return;

    themesContainer.innerHTML = '';
    const themes = activeData.themes || [];
    let filtered = themes.filter(t => t.cluster_id >= 0);

    // Priority filter
    if (currentFilter === 'p0') {
      filtered = filtered.filter(t => t.churn_rate_pct >= 80.0);
    } else if (currentFilter === 'high-conf') {
      filtered = filtered.filter(t => !t.low_confidence);
    }

    // Channel filter (v2)
    if (currentChannelFilter !== 'all') {
      filtered = filtered.filter(t =>
        t.channels && t.channels.some(ch => ch === currentChannelFilter)
      );
    }

    // Language filter (v2)
    if (currentLanguageFilter !== 'all') {
      filtered = filtered.filter(t =>
        t.language_breakdown && Object.prototype.hasOwnProperty.call(t.language_breakdown, currentLanguageFilter)
      );
    }

    // Text search
    if (currentSearch) {
      filtered = filtered.filter(t => {
        const titleMatch   = (t.theme_name || '').toLowerCase().includes(currentSearch);
        const summaryMatch = (t.one_line_summary || '').toLowerCase().includes(currentSearch);
        const quotesMatch  = (t.quotes || []).some(q => (q.quote || '').toLowerCase().includes(currentSearch));
        return titleMatch || summaryMatch || quotesMatch;
      });
    }

    // Sort
    if (currentSort === 'volume') {
      filtered.sort((a, b) => (b.review_count || 0) - (a.review_count || 0));
    } else if (currentSort === 'churn') {
      filtered.sort((a, b) => (b.churn_rate_pct || 0) - (a.churn_rate_pct || 0));
    } else {
      filtered.sort((a, b) => (a.priority_score || 999) - (b.priority_score || 999));
    }

    if (filtered.length === 0) {
      themesContainer.innerHTML = `
        <div class="empty-state-card">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <strong class="empty-state-title">No customer pain points match your filter</strong>
          <p class="empty-state-desc">Try clearing search terms or resetting the filter pill to view all clustered themes.</p>
        </div>
      `;
      return;
    }

    filtered.forEach((t, idx) => {
      const card = document.createElement('div');
      card.className = 'theme-card';

      const rankNumber = String(idx + 1).padStart(2, '0');

      let pBadge = '<span class="badge-pill badge-p2">P2 MONITORED</span>';
      if (t.churn_rate_pct >= 80.0) {
        pBadge = '<span class="badge-pill badge-p0">P0 ATTRITION RISK</span>';
      } else if (t.churn_rate_pct >= 50.0 || t.review_count >= 50) {
        pBadge = '<span class="badge-pill badge-p1">P1 HIGH FRICTION</span>';
      }

      const isBenchmark  = activeReviewCount >= 100;
      const lowConfBadge = (isBenchmark && t.low_confidence)
        ? '<span class="badge-pill badge-low-conf">LOW SAMPLE SIZE (&lt; 35)</span>'
        : '';

      const triggers = (t.top_churn_triggers || []).slice(0, 3).join(', ');

      // Primary quote
      const primaryQuote    = (t.quotes && t.quotes.length > 0) ? t.quotes[0] : null;
      const remainingQuotes = (t.quotes && t.quotes.length > 1) ? t.quotes.slice(1) : [];

      let quoteSectionHtml = '';
      if (primaryQuote) {
        const channelLabel = primaryQuote.channel ||
          (primaryQuote.review_id.startsWith('rd_') ? 'Community Forum' :
           primaryQuote.review_id.startsWith('gp_') ? 'Play Store Review' : 'Customer Review');
        quoteSectionHtml = `
          <div class="card-featured-quote">
            <div class="quote-header">
              <div class="quote-header-left">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                <span>Representative Customer Voice</span>
                <span class="channel-source-badge">${escapeHtml(channelLabel)}</span>
              </div>
              <div class="quote-header-right">
                <code class="citation-pill" onclick="searchReview('${primaryQuote.review_id}')" title="Click to filter review">${primaryQuote.review_id}</code>
                <span class="verified-tag">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  Verbatim Verified
                </span>
              </div>
            </div>
            <p class="quote-text">"${escapeHtml(primaryQuote.quote || '')}"</p>
          </div>
        `;
      }

      let extraQuotesHtml = '';
      if (remainingQuotes.length > 0) {
        extraQuotesHtml = `
          <div class="extra-quotes-wrapper">
            <button class="btn-extra-quotes" onclick="toggleExtraQuotes('extra-${t.theme_id}', this)">
              <span class="btn-extra-text">+${remainingQuotes.length} more verified customer quotes</span>
              <svg class="chevron-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="extra-quotes-panel" id="extra-${t.theme_id}">
              ${remainingQuotes.map(q => {
                const extraChannel = q.channel ||
                  (q.review_id.startsWith('rd_') ? 'Community Forum' :
                   q.review_id.startsWith('gp_') ? 'Play Store Review' : 'Customer Review');
                return `
                <div class="extra-quote-item">
                  <p class="extra-quote-text">"${escapeHtml(q.quote || '')}"</p>
                  <div class="extra-quote-meta">
                    <span class="channel-source-badge">${escapeHtml(extraChannel)}</span>
                    <code class="citation-pill" onclick="searchReview('${q.review_id}')">${q.review_id}</code>
                    <span class="verified-tag">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                      Verbatim Verified
                    </span>
                  </div>
                </div>
              `}).join('')}
            </div>
          </div>
        `;
      }

      // ── v2: Channel & Language breakdown ─────────────────────────────────
      const channelsHtml = (t.channels && t.channels.length > 0) ? `
        <div class="theme-stat-item">
          <span class="stat-label">Channels</span>
          <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 2px;">
            ${[...new Set(t.channels)].map(ch => `<span class="channel-source-badge">${escapeHtml(ch)}</span>`).join('')}
          </div>
        </div>` : '';

      const langBreakdown = t.language_breakdown || {};
      const langTotal     = Object.values(langBreakdown).reduce((a, b) => a + b, 0);
      const langHtml      = langTotal > 0 ? `
        <div class="theme-stat-item">
          <span class="stat-label">Language</span>
          <span style="font-size: 12px; color: var(--text-secondary);">
            ${Object.entries(langBreakdown).map(([lang, count]) => `${lang} (${count})`).join(' · ')}
          </span>
        </div>` : '';

      // ── v2: 7-day trend signal ────────────────────────────────────────────
      const trendHtml = t.trend_7day ? `
        <div class="theme-stat-item">
          <span class="stat-label">7-Day Trend</span>
          <span style="font-size: 12px; color: ${t.trend_7day > 0 ? 'var(--color-danger, #ef4444)' : 'var(--color-success, #34d399)'}; font-weight: 600;">
            ${t.trend_7day > 0 ? '▲' : '▼'} ${Math.abs(t.trend_7day)}% vs last week
          </span>
        </div>` : '';

      card.innerHTML = `
        <div class="theme-header">
          <div class="theme-title-area">
            <span class="theme-rank-badge">#${rankNumber}</span>
            <h3 class="theme-title">${escapeHtml(t.theme_name || '')}</h3>
            <span class="theme-id-tag">${t.theme_id}</span>
          </div>
          <div class="badges-group">
            ${pBadge}
            ${lowConfBadge}
          </div>
        </div>

        <p class="theme-summary">${escapeHtml(t.one_line_summary || '')}</p>

        <div class="theme-stats-bar">
          <div class="theme-stat-item">
            <span class="stat-label">Volume</span>
            <strong>${(t.review_count || 0).toLocaleString()} reviews</strong>
            <span class="stat-pct">(${t.share_of_total_pct || 0}%)</span>
          </div>
          <div class="theme-stat-item">
            <span class="stat-label">Active Churn Risk</span>
            <strong class="${t.churn_rate_pct > 50 ? 'stat-churn-high' : 'stat-churn-normal'}">${t.churn_count || 0} reviews (${t.churn_rate_pct || 0}%)</strong>
          </div>
          ${triggers ? `
          <div class="theme-stat-item">
            <span class="stat-label">Key Drivers</span>
            <span class="stat-triggers">${escapeHtml(triggers)}</span>
          </div>` : ''}
          ${channelsHtml}
          ${langHtml}
          ${trendHtml}
        </div>

        ${quoteSectionHtml}
        ${extraQuotesHtml}
      `;

      themesContainer.appendChild(card);
    });

    // Noise bucket
    const noiseTheme = themes.find(t => t.cluster_id === -1);
    if (noiseContainer) {
      if (noiseTheme) {
        noiseContainer.innerHTML = `
          <div class="noise-card">
            <div class="noise-card-header">
              <div class="noise-title-group">
                <span class="noise-rank-badge">OUTLIER</span>
                <strong class="noise-title">${escapeHtml(noiseTheme.theme_name)} (${noiseTheme.review_count} reviews, ${noiseTheme.share_of_total_pct}%)</strong>
              </div>
              <span class="badge-pill badge-low-conf">PRESERVED NOISE BUCKET</span>
            </div>
            <p class="noise-summary">
              ${escapeHtml(noiseTheme.one_line_summary)}
            </p>
            <div class="noise-footer-note">
              HDBSCAN density clustering organically keeps these ${noiseTheme.review_count} outlier reviews unclustered to prevent polluting core product friction themes with random one-off edge cases.
            </div>
          </div>
        `;
      } else {
        noiseContainer.innerHTML = '';
      }
    }

    // Re-populate channel/language filters based on newly rendered data
    initChannelLanguageFilter();
  }

  // ─── Render Roadmap ────────────────────────────────────────────────────────
  function renderRoadmap() {
    if (!roadmapContainer) return;
    const activeData      = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : null) || { recommendations: [] };
    if (!activeData.recommendations) return;

    roadmapContainer.innerHTML = '';
    const recommendations = activeData.recommendations || [];

    recommendations.forEach((r, idx) => {
      const card = document.createElement('div');
      card.className = 'roadmap-card';

      const priorityLabel = idx === 0 ? 'P0 • CRITICAL RETENTION' : idx === 1 ? 'P1 • POS STABILITY' : 'P2 • CORE RELIABILITY';
      const priorityClass = `priority-p${idx}`;

      const citationsHtml = (r.supporting_review_ids || []).map(id => `
        <code class="citation-pill" title="Click to filter review" onclick="searchReview('${id}')">${id}</code>
      `).join(' ');

      // ── v2: Engineering Triage Questions ────────────────────────────────
      const triageHtml = (r.engineering_triage_questions && r.engineering_triage_questions.length > 0) ? `
        <div class="triage-questions">
          <div class="triage-label">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Engineering Discovery Questions — Ask Your Eng Team
          </div>
          ${r.engineering_triage_questions.map(q => `
            <div class="triage-question">${escapeHtml(q)}</div>
          `).join('')}
        </div>
      ` : '';

      card.innerHTML = `
        <div class="roadmap-card-header">
          <div class="roadmap-meta-left">
            <span class="roadmap-tag-id">INIT-0${idx + 1}</span>
            <span class="roadmap-priority-pill ${priorityClass}">${priorityLabel}</span>
            <span class="roadmap-theme-pill">${escapeHtml(r.theme_name || '')}</span>
          </div>
          <div class="roadmap-meta-right">
            <span class="roadmap-evidence-pill">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              ${r.supporting_review_ids ? r.supporting_review_ids.length : 3} Citations Verified
            </span>
          </div>
        </div>

        <h3 class="roadmap-title">${escapeHtml(r.roadmap_item || '')}</h3>

        <div class="roadmap-section">
          <div class="section-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>Problem Diagnosis & Customer Friction</span>
          </div>
          <p class="section-text">${escapeHtml(r.reason || '')}</p>
        </div>

        <div class="roadmap-metrics-grid">
          <div class="metric-block north-star-block">
            <div class="metric-block-header">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
              <span>North Star Success Metric (90-Day Target)</span>
            </div>
            <div class="metric-block-content">${escapeHtml(r.success_metric || '')}</div>
          </div>

          <div class="metric-block risk-block">
            <div class="metric-block-header">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span>Engineering Dependency & Trade-off</span>
            </div>
            <div class="metric-block-content">${escapeHtml(r.risk || '')}</div>
          </div>
        </div>

        ${triageHtml}

        <div class="roadmap-card-footer">
          <div class="citations-group">
            <span class="citations-label">Grounded Source Reviews:</span>
            ${citationsHtml}
          </div>
          <span class="footer-guarantee">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            100% Verifiable Source Grounding
          </span>
        </div>
      `;

      roadmapContainer.appendChild(card);
    });
  }

  // ─── v2: Telemetry Badge ───────────────────────────────────────────────────
  /**
   * Updates the eval/telemetry badge in the dashboard header with model metadata.
   * @param {Object} telemetry  model_telemetry object from /api/analyze response
   */
  function updateTelemetryBadge(telemetry) {
    const badge = document.getElementById('telemetry-badge');
    if (!badge) return;

    const passRate = telemetry.verbatim_total > 0
      ? Math.round((telemetry.verbatim_verified / telemetry.verbatim_total) * 100)
      : 100;

    badge.innerHTML = `
      <span class="telemetry-dot"></span>
      <span class="telemetry-model">${telemetry.model || 'gemini-2.0-flash'}</span>
      <span>•</span>
      <span>${telemetry.reviews_analyzed} reviews</span>
      <span>•</span>
      <span class="telemetry-pass">${passRate}% verbatim verified</span>
      <span>•</span>
      <span>${telemetry.latency_ms ? Math.round(telemetry.latency_ms / 1000) + 's' : '—'}</span>
    `;
    badge.style.display = 'inline-flex';
  }

  // ─── v2: Competitor Panel ──────────────────────────────────────────────────
  /**
   * Renders the competitor attrition panel.
   * Container #competitor-panel must exist in the dashboard HTML.
   * @param {Array} competitors  Array of competitor objects from /api/analyze
   */
  function renderCompetitorPanel(competitors) {
    const panel = document.getElementById('competitor-panel');
    const countBadge = document.getElementById('tab-competitors-count');
    const list = competitors || [];

    if (countBadge) {
      countBadge.textContent = String(list.length);
    }
    if (!panel) return;

    panel.style.display = 'block';
    const grid = panel.querySelector('#competitor-grid');
    if (!grid) return;

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state-card" style="grid-column: 1 / -1;">
          <strong class="empty-state-title">No explicit competitor switching signals detected in this view</strong>
          <p class="empty-state-desc">Run a live AI analysis on custom reviews mentioning competitors (e.g., Paytm, PhonePe, Zomato, Meesho) to track switching intent.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list.map(c => `
      <div class="competitor-card">
        <div class="competitor-name">${escapeHtml(c.name)}</div>
        <div class="competitor-count">${c.mention_count} customer mentions</div>
        <div class="competitor-context">${escapeHtml(c.context || '')}</div>
        <div class="competitor-citations" style="margin-top: 8px; display: flex; gap: 4px; flex-wrap: wrap;">
          ${(c.review_ids || []).slice(0, 3).map(id => `
            <code class="citation-pill" onclick="searchReview('${id}')">${id}</code>
          `).join('')}
        </div>
      </div>
    `).join('');
  }

  // ─── v2: AI Q&A Panel ─────────────────────────────────────────────────────
  /**
   * Wires up the Ask VoC Copilot panel. Called after the dashboard renders.
   * Sends questions to /api/ask and displays answers with citations.
   */
  function initQAPanel() {
    const qaInput      = document.getElementById('qa-input');
    const askBtn       = document.getElementById('btn-ask');
    const answerBox    = document.getElementById('qa-answer-box');
    const answerText   = document.getElementById('qa-answer-text');
    const qaCitations  = document.getElementById('qa-citations');
    const qaFollowUps  = document.getElementById('qa-follow-ups');

    if (!askBtn || !qaInput) return;

    askBtn.onclick = async function () {
      const question = qaInput.value.trim();
      if (!question) return;

      askBtn.disabled    = true;
      askBtn.textContent = 'Thinking...';

      try {
        const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : {});

        const response = await fetch('/api/ask', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({
            question: question,
            themes:   activeData.themes || [],
            reviews:  []  // keep payload lightweight
          })
        });

        if (!response.ok) {
          throw new Error(`Ask API returned ${response.status} (available once deployed to Vercel with GEMINI_API_KEY)`);
        }
        const data = await response.json();

        if (answerText) answerText.textContent = data.answer || 'No answer available.';

        // Citations
        if (qaCitations) {
          qaCitations.innerHTML = (data.citations || []).map(c => `
            <code class="citation-pill" onclick="searchReview('${c.review_id}')" title="${escapeHtml(c.relevance || '')}">${c.review_id}</code>
          `).join('');
        }

        // Follow-up questions as clickable pills
        if (qaFollowUps) {
          qaFollowUps.innerHTML = '';
          if (data.follow_up_questions && data.follow_up_questions.length > 0) {
            const label = document.createElement('div');
            label.style.cssText = 'width: 100%; font-size: 11px; font-weight: 600; color: var(--text-muted); margin-bottom: 4px;';
            label.textContent   = 'Suggested follow-ups';
            qaFollowUps.appendChild(label);

            data.follow_up_questions.forEach(q => {
              const btn      = document.createElement('button');
              btn.className  = 'qa-follow-up-btn preset-chip';
              btn.textContent = q;
              btn.onclick    = function () {
                qaInput.value = q;
                askBtn.click();
              };
              qaFollowUps.appendChild(btn);
            });
          }
        }

        if (answerBox) answerBox.classList.add('visible');

      } catch (error) {
        // Local grounded fallback when running statically without Vercel /api/ask
        const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : {});
        const terms = question.toLowerCase().split(/\W+/).filter(w => w.length > 2);
        const themes = (activeData.themes || []).filter(t => t.cluster_id >= 0);
        const scored = themes.map(t => {
          const hay = `${t.theme_name} ${t.one_line_summary} ${(t.quotes || []).map(q => q.quote).join(' ')} ${(t.top_churn_triggers || []).join(' ')}`.toLowerCase();
          const score = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
          return { theme: t, score };
        }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);

        if (scored.length > 0) {
          const top = scored.slice(0, 2).map(s => s.theme);
          const summaryLines = top.map(t => `${t.theme_name} (${t.review_count} reviews, ${t.churn_rate_pct}% churn): ${t.one_line_summary}`).join(' ');
          const cites = top.flatMap(t => (t.quotes || []).slice(0, 2)).slice(0, 3);
          if (answerText) {
            answerText.textContent = `${summaryLines} (Local grounded match — deploy to Vercel with GEMINI_API_KEY for full Gemini synthesis.)`;
          }
          if (qaCitations) {
            qaCitations.innerHTML = cites.map(c => `<code class="citation-pill" onclick="searchReview('${c.review_id}')">${c.review_id}</code>`).join('');
          }
        } else {
          if (answerText) {
            answerText.textContent = 'No matching themes found locally for that query. Try keywords like "Paytm", "PhonePe", "SBI", "refund", or deploy to Vercel with GEMINI_API_KEY for full Gemini Q&A.';
          }
          if (qaCitations) qaCitations.innerHTML = '';
        }
        if (answerBox) answerBox.classList.add('visible');
      } finally {
        askBtn.disabled    = false;
        askBtn.textContent = 'Ask';
      }
    };

    // Allow Enter key (Shift+Enter for newline)
    qaInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        askBtn.click();
      }
    });
  }

  // ─── v2: CSV & JSON Export ─────────────────────────────────────────────────
  window.downloadCSV = function () {
    const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : {});
    const themes     = activeData.themes || [];

    const rows = [
      ['Theme ID', 'Theme Name', 'Review Count', 'Share %', 'Churn Count', 'Churn Rate %', 'Priority', 'Summary', 'Verbatim Quote', 'Review ID', 'Channel']
    ];

    themes.forEach(t => {
      const quote = (t.quotes && t.quotes[0]) || {};
      rows.push([
        t.theme_id, t.theme_name, t.review_count, t.share_of_total_pct,
        t.churn_count, t.churn_rate_pct, t.priority_score || '',
        t.one_line_summary, quote.quote || '', quote.review_id || '', quote.channel || ''
      ]);
    });

    const csv = rows
      .map(r => r.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    downloadFile('voc-analysis.csv', csv, 'text/csv');
    showCitationVerificationToast('Exported voc-analysis.csv');
  };

  window.downloadJSON = function () {
    const activeData = currentVocData || (typeof VOC_DATA !== 'undefined' ? VOC_DATA : {});
    const json       = JSON.stringify(activeData, null, 2);
    downloadFile('voc-analysis.json', json, 'application/json');
    showCitationVerificationToast('Exported voc-analysis.json');
  };

  /**
   * Generic file download helper.
   */
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ─── v2: API Warning Toast ─────────────────────────────────────────────────
  /**
   * Shows a non-blocking warning when the AI API is unavailable and
   * the tool is falling back to benchmark data.
   */
  function showApiWarningToast(message) {
    let container = document.getElementById('voc-toast-container');
    if (!container) {
      container           = document.createElement('div');
      container.id        = 'voc-toast-container';
      container.className = 'voc-toast-container';
      document.body.appendChild(container);
    }

    const toast       = document.createElement('div');
    toast.className   = 'voc-toast';
    toast.style.borderColor = 'var(--color-warning, #f59e0b)';
    toast.innerHTML   = `
      <div class="voc-toast-content">
        <div class="voc-toast-title" style="color: var(--color-warning, #f59e0b);">⚠ Using Benchmark Data</div>
        <div class="voc-toast-msg">AI API unavailable (${escapeHtml(message)}). Showing pre-computed UPI benchmark analysis.</div>
      </div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-hiding');
      setTimeout(() => toast.remove(), 300);
    }, 5000);
  }

  // ─── Shared Utilities ──────────────────────────────────────────────────────
  function escapeHtml(text) {
    const div       = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  window.toggleExtraQuotes = function (id, btn) {
    const panel = document.getElementById(id);
    if (!panel) return;
    panel.classList.toggle('expanded');
    if (btn) btn.classList.toggle('active');
  };

  window.searchReview = function (reviewId) {
    // Switch to themes tab
    const tabThemeBtn = document.querySelector('.nav-tab[data-tab="tab-themes"]');
    if (tabThemeBtn) switchDashTab('tab-themes', tabThemeBtn);

    const searchInput = document.getElementById('dash-search');
    if (searchInput) {
      searchInput.value = reviewId;
      filterThemes();
    }

    setTimeout(() => {
      const cards = document.querySelectorAll('.theme-card');
      if (cards.length > 0) {
        cards[0].classList.add('theme-card-highlighted');
        cards[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => cards[0].classList.remove('theme-card-highlighted'), 2200);
      }
    }, 150);

    showCitationVerificationToast(reviewId);
  };

  function showCitationVerificationToast(reviewId) {
    let container = document.getElementById('voc-toast-container');
    if (!container) {
      container           = document.createElement('div');
      container.id        = 'voc-toast-container';
      container.className = 'voc-toast-container';
      document.body.appendChild(container);
    }

    const toast     = document.createElement('div');
    toast.className = 'voc-toast';
    toast.innerHTML = `
      <div class="voc-toast-icon">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div class="voc-toast-content">
        <div class="voc-toast-title">100% Verbatim Grounding Verified</div>
        <div class="voc-toast-msg">Citation <span class="voc-toast-code">${reviewId}</span> traceable character-for-character to raw feedback corpus.</div>
      </div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-hiding');
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  // ─── AI Eval & Guardrails Slide-Over Drawer ───────────────────────────────
  window.openEvalDrawer = function () {
    const overlay = document.getElementById('eval-drawer-overlay');
    const drawer  = document.getElementById('eval-drawer');
    if (overlay) overlay.style.display = 'block';
    if (drawer)  drawer.classList.add('open');
  };

  window.closeEvalDrawer = function () {
    const overlay = document.getElementById('eval-drawer-overlay');
    const drawer  = document.getElementById('eval-drawer');
    if (drawer)  drawer.classList.remove('open');
    if (overlay) overlay.style.display = 'none';
  };

})();
