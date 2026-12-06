const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

(() => {
  const API_KEY_STORAGE = "apiKey";
  const LEADS_STORAGE = "leads";
  const ABOUT_ME_STORAGE = "aboutMe";
  const EXTRACTED_FIELDS = [
    "name",
    "nameArabic",
    "jobTitle",
    "company",
    "email",
    "phone",
    "website",
    "linkedin",
    "address",
    "language",
  ];

  const PRIORITY_LABELS = {
    Hot: "🔥 Hot",
    Warm: "☀️ Warm",
    Cold: "❄️ Cold",
  };

  const screens = {
    scan: document.getElementById("screen-scan"),
    leads: document.getElementById("screen-leads"),
    settings: document.getElementById("screen-settings"),
    review: document.getElementById("screen-review"),
    detail: document.getElementById("screen-detail"),
    followup: document.getElementById("screen-followup"),
    triage: document.getElementById("screen-triage"),
    me: document.getElementById("screen-me"),
  };

  const navTabs = document.querySelectorAll(".nav-tab");
  const navLeadsBadge = document.getElementById("nav-leads-badge");
  const headerSettingsBtn = document.getElementById("header-settings-btn");
  const apiStatusDot = document.getElementById("api-status-dot");
  const apiWarningBanner = document.getElementById("api-warning-banner");
  const bannerSettingsBtn = document.getElementById("banner-settings-btn");
  const emptyScanBtn = document.getElementById("empty-scan-btn");

  const statTotalLeads = document.getElementById("stat-total-leads");
  const statHotLeads = document.getElementById("stat-hot-leads");

  const cameraInput = document.getElementById("camera-input");
  const uploadInput = document.getElementById("upload-input");
  const previewCard = document.getElementById("preview-card");
  const previewImage = document.getElementById("preview-image");
  const previewFilename = document.getElementById("preview-filename");
  const clearPreviewBtn = document.getElementById("clear-preview-btn");
  const scanLoadingOverlay = document.getElementById("scan-loading-overlay");

  const leadsCountBadge = document.getElementById("leads-count-badge");
  const leadsControls = document.getElementById("leads-controls");
  const leadsSearchInput = document.getElementById("leads-search-input");
  const filterPills = document.querySelectorAll(".filter-pill");
  const leadsList = document.getElementById("leads-list");
  const leadsEmptyState = document.getElementById("leads-empty-state");
  const leadsNoMatches = document.getElementById("leads-no-matches");

  const reviewForm = document.getElementById("review-form");
  const reviewBackBtn = document.getElementById("review-back-btn");
  const reviewDiscardBtn = document.getElementById("review-discard-btn");
  const reviewThumbnail = document.getElementById("review-thumbnail");
  const reviewLanguageBadge = document.getElementById("review-language-badge");
  const reviewNotes = document.getElementById("review-notes");
  const priorityButtons = document.querySelectorAll(".priority-btn");

  const detailBackBtn = document.getElementById("detail-back-btn");
  const detailPriorityBadge = document.getElementById("detail-priority-badge");
  const detailThumbnail = document.getElementById("detail-thumbnail");
  const detailName = document.getElementById("detail-name");
  const detailNameArabic = document.getElementById("detail-name-arabic");
  const detailRole = document.getElementById("detail-role");
  const detailDate = document.getElementById("detail-date");
  const detailFields = document.getElementById("detail-fields");
  const detailNotesBox = document.getElementById("detail-notes-box");
  const detailNotes = document.getElementById("detail-notes");
  const detailFollowupBtn = document.getElementById("detail-followup-btn");
  const detailEditBtn = document.getElementById("detail-edit-btn");
  const detailDeleteBtn = document.getElementById("detail-delete-btn");

  const followupBackBtn = document.getElementById("followup-back-btn");
  const followupLeadName = document.getElementById("followup-lead-name");
  const followupLeadMeta = document.getElementById("followup-lead-meta");
  const channelButtons = document.querySelectorAll("[data-channel]");
  const toneButtons = document.querySelectorAll("[data-tone]");
  const followupLoading = document.getElementById("followup-loading");
  const followupSubjectGroup = document.getElementById("followup-subject-group");
  const followupSubject = document.getElementById("followup-subject");
  const followupMessage = document.getElementById("followup-message");
  const followupCounter = document.getElementById("followup-counter");
  const followupRegenerateBtn = document.getElementById("followup-regenerate-btn");
  const followupCopyBtn = document.getElementById("followup-copy-btn");
  const followupWhatsappBtn = document.getElementById("followup-whatsapp-btn");
  const followupEmailBtn = document.getElementById("followup-email-btn");

  const settingsForm = document.getElementById("settings-form");
  const apiKeyInput = document.getElementById("api-key-input");
  const toggleKeyBtn = document.getElementById("toggle-key-btn");
  const clearKeyBtn = document.getElementById("clear-key-btn");
  const settingsFeedback = document.getElementById("settings-feedback");

  const aboutForm = document.getElementById("about-form");
  const aboutNameInput = document.getElementById("about-name");
  const aboutCompanyRoleInput = document.getElementById("about-company-role");
  const aboutPitchInput = document.getElementById("about-pitch");
  const aboutFeedback = document.getElementById("about-feedback");

  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  let selectedPriority = "Warm";
  let currentThumbnailDataUrl = "";
  let editingLeadId = null;
  let activeDetailLeadId = null;
  let activeFilter = "All";
  let selectedChannel = "WhatsApp";
  let selectedTone = "Friendly";

  function getSavedApiKey() {
    return (localStorage.getItem(API_KEY_STORAGE) || "").trim();
  }

  // Leads live in IndexedDB (db.js). This in-memory copy keeps the screens synchronous;
  // every save is written through to IndexedDB.
  let leadsCache = [];

  function loadLeads() {
    return leadsCache.map((lead) => ({ ...lead }));
  }

  function saveLeads(leads) {
    leadsCache = leads.map((lead) => ({ ...lead }));
    window.LeadDB.replaceAll(leadsCache).catch(() =>
      showToast("Couldn't save to this device's storage. Export your leads to keep them.", "error")
    );
  }

  function loadAboutMe() {
    try {
      const raw = localStorage.getItem(ABOUT_ME_STORAGE);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        name: typeof parsed.name === "string" ? parsed.name : "",
        companyRole: typeof parsed.companyRole === "string" ? parsed.companyRole : "",
        pitch: typeof parsed.pitch === "string" ? parsed.pitch : "",
      };
    } catch {
      return { name: "", companyRole: "", pitch: "" };
    }
  }

  function generateLeadId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatDate(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function normalizeExternalUrl(rawUrl) {
    const trimmed = (rawUrl || "").trim();
    if (!trimmed) return "";
    if (/^javascript:/i.test(trimmed)) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }

  function showToast(message, variant = "info") {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastEl.textContent = message;
    toastEl.className = "toast";
    if (variant === "error") {
      toastEl.classList.add("toast-error");
    } else if (variant === "success") {
      toastEl.classList.add("toast-success");
    }
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, 3500);
  }

  function updateApiKeyUI() {
    const hasKey = getSavedApiKey().length > 0;

    apiStatusDot.classList.toggle("status-saved", hasKey);
    apiStatusDot.classList.toggle("status-missing", !hasKey);
    apiStatusDot.setAttribute(
      "aria-label",
      hasKey ? "API key saved" : "API key not set"
    );

    apiWarningBanner.classList.toggle("hidden", hasKey || window.CATCHY_SHARED_GEMINI === true);
  }

  function updateCounters() {
    const leads = loadLeads();
    const total = leads.length;
    const hotCount = leads.filter((lead) => lead.tag === "Hot").length;

    statTotalLeads.textContent = String(total);
    statHotLeads.textContent = String(hotCount);
    leadsCountBadge.textContent = `${total} saved`;

    navLeadsBadge.textContent = total > 99 ? "99+" : String(total);
    navLeadsBadge.classList.toggle("hidden", total === 0);
  }

  function renderLeadsList() {
    const allLeads = loadLeads().sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
    const query = leadsSearchInput.value.trim().toLowerCase();

    leadsList.textContent = "";

    if (allLeads.length === 0) {
      leadsControls.classList.add("hidden");
      leadsNoMatches.classList.add("hidden");
      leadsEmptyState.classList.remove("hidden");
      return;
    }

    leadsControls.classList.remove("hidden");
    leadsEmptyState.classList.add("hidden");

    const filtered = allLeads.filter((lead) => {
      if (activeFilter !== "All" && lead.tag !== activeFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        lead.name,
        lead.nameArabic,
        lead.company,
        lead.jobTitle,
        lead.email,
        lead.phone,
        lead.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });

    if (filtered.length === 0) {
      leadsNoMatches.classList.remove("hidden");
      return;
    }

    leadsNoMatches.classList.add("hidden");

    const fragment = document.createDocumentFragment();
    filtered.forEach((lead) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "lead-card";
      card.addEventListener("click", () => openLeadDetail(lead.id));

      const top = document.createElement("div");
      top.className = "lead-card-top";

      const namesWrap = document.createElement("div");
      namesWrap.className = "lead-card-names";

      const primaryName = document.createElement("span");
      primaryName.className = "lead-card-name";
      primaryName.textContent = lead.name || lead.nameArabic || lead.company || "Unnamed Contact";
      namesWrap.appendChild(primaryName);

      if (lead.name && lead.nameArabic) {
        const arabicName = document.createElement("span");
        arabicName.className = "lead-card-arabic";
        arabicName.dir = "auto";
        arabicName.textContent = lead.nameArabic;
        namesWrap.appendChild(arabicName);
      }

      const tag = lead.tag || "Warm";
      const badge = document.createElement("span");
      badge.className = `priority-pill tag-${tag.toLowerCase()}`;
      badge.textContent = PRIORITY_LABELS[tag] || tag;

      top.appendChild(namesWrap);
      top.appendChild(badge);
      card.appendChild(top);

      const roleParts = [lead.jobTitle, lead.company].filter(Boolean);
      if (roleParts.length > 0) {
        const roleEl = document.createElement("p");
        roleEl.className = "lead-card-role";
        roleEl.textContent = roleParts.join(" · ");
        card.appendChild(roleEl);
      }

      if (lead.notes) {
        const noteEl = document.createElement("p");
        noteEl.className = "lead-card-note";
        noteEl.textContent = `📍 ${lead.notes}`;
        card.appendChild(noteEl);
      }

      const dateText = formatDate(lead.createdAt);
      if (dateText) {
        const dateEl = document.createElement("span");
        dateEl.className = "lead-card-date";
        dateEl.textContent = dateText;
        card.appendChild(dateEl);
      }

      fragment.appendChild(card);
    });

    leadsList.appendChild(fragment);
  }

  function createDetailRow(label, value, href) {
    const row = document.createElement("div");
    row.className = "detail-row";

    const labelEl = document.createElement("span");
    labelEl.className = "detail-row-label";
    labelEl.textContent = label;
    row.appendChild(labelEl);

    if (href) {
      const link = document.createElement("a");
      link.className = "detail-row-value detail-link";
      link.href = href;
      link.textContent = value;
      if (/^https?:\/\//i.test(href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      row.appendChild(link);
    } else {
      const valueEl = document.createElement("span");
      valueEl.className = "detail-row-value";
      valueEl.textContent = value;
      row.appendChild(valueEl);
    }

    return row;
  }

  function openLeadDetail(leadId) {
    const lead = loadLeads().find((item) => item.id === leadId);
    if (!lead) {
      showToast("Lead not found.", "error");
      return;
    }

    activeDetailLeadId = lead.id;

    const tag = lead.tag || "Warm";
    detailPriorityBadge.className = `priority-pill tag-${tag.toLowerCase()}`;
    detailPriorityBadge.textContent = PRIORITY_LABELS[tag] || tag;

    if (lead.thumbnail) {
      detailThumbnail.src = lead.thumbnail;
      detailThumbnail.classList.remove("hidden");
    } else {
      detailThumbnail.removeAttribute("src");
      detailThumbnail.classList.add("hidden");
    }

    detailName.textContent = lead.name || lead.nameArabic || "Unnamed Contact";
    detailNameArabic.textContent = lead.name && lead.nameArabic ? lead.nameArabic : "";
    detailNameArabic.classList.toggle("hidden", !(lead.name && lead.nameArabic));

    const roleParts = [lead.jobTitle, lead.company].filter(Boolean);
    detailRole.textContent = roleParts.join(" · ");
    detailRole.classList.toggle("hidden", roleParts.length === 0);

    const createdLabel = formatDate(lead.createdAt);
    detailDate.textContent = createdLabel ? `Captured ${createdLabel}` : "";
    detailDate.classList.toggle("hidden", !createdLabel);

    detailFields.textContent = "";
    if (lead.phone) {
      detailFields.appendChild(createDetailRow("Phone", lead.phone, `tel:${lead.phone.replace(/\s+/g, "")}`));
    }
    if (lead.email) {
      detailFields.appendChild(createDetailRow("Email", lead.email, `mailto:${lead.email}`));
    }
    if (lead.website) {
      detailFields.appendChild(
        createDetailRow("Website", lead.website, normalizeExternalUrl(lead.website))
      );
    }
    if (lead.linkedin) {
      detailFields.appendChild(
        createDetailRow("LinkedIn", lead.linkedin, normalizeExternalUrl(lead.linkedin))
      );
    }
    if (lead.address) {
      detailFields.appendChild(createDetailRow("Address", lead.address, ""));
    }
    if (lead.language) {
      detailFields.appendChild(createDetailRow("Language", lead.language, ""));
    }

    if (lead.notes) {
      detailNotes.textContent = lead.notes;
      detailNotesBox.classList.remove("hidden");
    } else {
      detailNotes.textContent = "";
      detailNotesBox.classList.add("hidden");
    }

    switchScreen("detail");
  }

  function switchScreen(targetName) {
    Object.entries(screens).forEach(([name, el]) => {
      const isActive = name === targetName;
      el.classList.toggle("active", isActive);
      el.hidden = !isActive;
    });

    let activeTabName = targetName;
    if (targetName === "review") {
      activeTabName = editingLeadId ? "leads" : "scan";
    } else if (targetName === "detail" || targetName === "followup" || targetName === "triage") {
      activeTabName = "leads";
    }

    navTabs.forEach((tab) => {
      const isActive = tab.dataset.screen === activeTabName;
      tab.classList.toggle("active", isActive);
      if (isActive) {
        tab.setAttribute("aria-current", "page");
      } else {
        tab.removeAttribute("aria-current");
      }
    });

    if (targetName === "leads") {
      renderLeadsList();
    } else if (targetName === "settings") {
      settingsFeedback.textContent = "";
      settingsFeedback.className = "settings-feedback";
      aboutFeedback.textContent = "";
      aboutFeedback.className = "settings-feedback";
    }

    window.scrollTo(0, 0);
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not read the selected image."));
      };
      img.src = objectUrl;
    });
  }

  function renderResizedJpeg(img, maxDimension, quality) {
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const base64 = dataUrl.split(",")[1];
    return { dataUrl, base64, width, height };
  }

  async function callGemini(parts, responseSchema, apiKey) {
    const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiMessage = payload?.error?.message || `Gemini API error (${response.status})`;
      throw new Error(apiMessage);
    }

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Gemini did not return any response.");
    }

    return JSON.parse(rawText);
  }

  async function extractCardWithGemini(base64Jpeg, apiKey) {
    const prompt = [
      "Extract all contact details from this business card image.",
      "Support English, Arabic, and bilingual Arabic/English cards.",
      'If a name appears in Latin script, put it in "name". If a name appears in Arabic script, put it in "nameArabic".',
      'Format phone numbers in international format (e.g. "+971501234567").',
      'Use an empty string "" for any field that is not present on the card.',
      "NEVER invent, guess, or fabricate any information not clearly visible on the card.",
    ].join(" ");

    const responseSchema = {
      type: "OBJECT",
      required: EXTRACTED_FIELDS,
      properties: {
        name: { type: "STRING" },
        nameArabic: { type: "STRING" },
        jobTitle: { type: "STRING" },
        company: { type: "STRING" },
        email: { type: "STRING" },
        phone: { type: "STRING" },
        website: { type: "STRING" },
        linkedin: { type: "STRING" },
        address: { type: "STRING" },
        language: { type: "STRING" },
      },
    };

    return callGemini(
      [
        { text: prompt },
        { inlineData: { mimeType: "image/jpeg", data: base64Jpeg } },
      ],
      responseSchema,
      apiKey
    );
  }

  function updateFollowupCounter() {
    const text = followupMessage.value;
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;

    if (selectedChannel === "LinkedIn") {
      followupCounter.textContent = `${words} words · ${chars} / 300 chars`;
      followupCounter.classList.toggle("counter-over", chars > 300);
    } else {
      followupCounter.textContent = `${words} words · ${chars} chars`;
      followupCounter.classList.remove("counter-over");
    }
  }

  function setFollowupChannel(channel) {
    selectedChannel = channel;
    channelButtons.forEach((btn) => {
      const isSelected = btn.dataset.channel === channel;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    followupSubjectGroup.classList.toggle("hidden", channel !== "Email");
    updateFollowupCounter();
  }

  function setFollowupTone(tone) {
    selectedTone = tone;
    toneButtons.forEach((btn) => {
      const isSelected = btn.dataset.tone === tone;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  async function generateFollowupDraft() {
    const apiKey = getSavedApiKey();

    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    if (!lead) return;

    const aboutMe = loadAboutMe();
    let channelRule = "";
    if (selectedChannel === "WhatsApp") {
      channelRule = "Channel is WhatsApp: write a short, conversational message under 60 words. Return an empty string \"\" for subject.";
    } else if (selectedChannel === "Email") {
      channelRule = "Channel is Email: include a specific, relevant subject line and a concise body referencing where we met at GITEX.";
    } else {
      channelRule = "Channel is LinkedIn connection note: strictly under 300 characters total (including spaces). Return an empty string \"\" for subject.";
    }

    const prompt = [
      `Write a ${selectedTone} follow-up message after meeting this contact at GITEX.`,
      channelRule,
      "Only reference details that exist in the lead profile, meeting notes, or sender profile—never invent facts.",
      `Lead details: ${JSON.stringify({
        name: lead.name,
        nameArabic: lead.nameArabic,
        jobTitle: lead.jobTitle,
        company: lead.company,
        priority: lead.tag,
        meetingNotes: lead.notes,
      })}`,
      `Sender (About Me): ${JSON.stringify(aboutMe)}`,
    ].join("\n\n");

    const responseSchema = {
      type: "OBJECT",
      required: ["subject", "message"],
      properties: {
        subject: { type: "STRING" },
        message: { type: "STRING" },
      },
    };

    followupLoading.classList.remove("hidden");
    followupRegenerateBtn.disabled = true;

    try {
      // Your own key first; otherwise (or if it fails) Catchy's shared server key.
      let result;
      try {
        if (!apiKey) throw new Error("no personal key");
        result = await callGemini([{ text: prompt }], responseSchema, apiKey);
      } catch {
        const response = await fetch("/api/followup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt }),
        });
        result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || `Follow-up failed (${response.status}).`);
      }
      followupSubject.value = selectedChannel === "Email" ? result.subject || "" : "";
      followupMessage.value = result.message || "";
      updateFollowupCounter();
    } catch (error) {
      showToast(error.message || "Could not generate follow-up.", "error");
    } finally {
      followupLoading.classList.add("hidden");
      followupRegenerateBtn.disabled = false;
    }
  }

  function openFollowupWriter() {
    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    if (!lead) return;

    const displayName = lead.name || lead.nameArabic || lead.company || "Lead";
    const metaParts = [lead.jobTitle, lead.company].filter(Boolean);
    followupLeadName.textContent = displayName;
    followupLeadMeta.textContent = metaParts.join(" · ") || (lead.notes ? `📍 ${lead.notes}` : "GITEX contact");

    followupSubject.value = "";
    followupMessage.value = "";
    setFollowupChannel("WhatsApp");
    setFollowupTone("Friendly");
    switchScreen("followup");
    generateFollowupDraft();
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return;
    }
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    document.body.removeChild(temp);
  }

  function setPriority(priority) {
    selectedPriority = priority;
    priorityButtons.forEach((btn) => {
      const isSelected = btn.dataset.priority === priority;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function openReviewScreen(leadData, thumbnailDataUrl, existingId = null) {
    editingLeadId = existingId;
    currentThumbnailDataUrl = thumbnailDataUrl || "";

    if (currentThumbnailDataUrl) {
      reviewThumbnail.src = currentThumbnailDataUrl;
      reviewThumbnail.classList.remove("hidden");
    } else {
      reviewThumbnail.removeAttribute("src");
      reviewThumbnail.classList.add("hidden");
    }

    reviewLanguageBadge.textContent = leadData.language || "Card";

    EXTRACTED_FIELDS.forEach((field) => {
      const input = document.getElementById(`field-${field}`);
      if (input) {
        input.value = typeof leadData[field] === "string" ? leadData[field] : "";
      }
    });

    reviewNotes.value = typeof leadData.notes === "string" ? leadData.notes : "";
    setPriority(leadData.tag || "Warm");
    switchScreen("review");
  }

  function clearPreview() {
    previewImage.removeAttribute("src");
    previewFilename.textContent = "";
    scanLoadingOverlay.classList.add("hidden");
    previewCard.classList.add("hidden");
    cameraInput.value = "";
    uploadInput.value = "";
  }

  async function extractCardOnServer(base64Jpeg) {
    let response;
    try {
      response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64Jpeg }),
      });
    } catch {
      throw new Error("You're offline. Card reading needs a connection.");
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 503 || response.status === 429) switchScreen("settings");
      throw new Error(payload.error || `Card reading failed (${response.status}).`);
    }
    return payload;
  }

  async function handleImageSelected(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    // Your own key (Settings) is used directly; otherwise Catchy's shared key via /api/extract.
    const apiKey = getSavedApiKey();

    try {
      const img = await loadImageFromFile(file);
      const mainImage = renderResizedJpeg(img, 1024, 0.85);
      const thumbnail = renderResizedJpeg(img, 180, 0.8);

      previewImage.src = mainImage.dataUrl;
      previewFilename.textContent = `${file.name} (${mainImage.width}×${mainImage.height} JPEG)`;
      previewCard.classList.remove("hidden");
      scanLoadingOverlay.classList.remove("hidden");

      // Your own key (Settings or the Scan screen field) first; if it fails, Catchy's shared server.
      let extracted;
      try {
        if (!apiKey) throw new Error("no personal key");
        extracted = await extractCardWithGemini(mainImage.base64, apiKey);
      } catch (personalError) {
        if (apiKey) showToast(`Your Gemini key failed (${String(personalError.message).slice(0, 60)}). Using Catchy's shared AI.`);
        extracted = await extractCardOnServer(mainImage.base64);
      }
      scanLoadingOverlay.classList.add("hidden");
      openReviewScreen(extracted, thumbnail.dataUrl, null);
    } catch (error) {
      scanLoadingOverlay.classList.add("hidden");
      showToast(error.message || "Failed to read business card.", "error");
    }
  }

  // Navigation listeners
  navTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchScreen(tab.dataset.screen);
    });
  });

  headerSettingsBtn.addEventListener("click", () => switchScreen("settings"));
  bannerSettingsBtn.addEventListener("click", () => switchScreen("settings"));
  emptyScanBtn.addEventListener("click", () => switchScreen("scan"));

  // Card image selection listeners
  cameraInput.addEventListener("change", handleImageSelected);
  uploadInput.addEventListener("change", handleImageSelected);
  clearPreviewBtn.addEventListener("click", clearPreview);

  // My Leads search & filter listeners
  leadsSearchInput.addEventListener("input", renderLeadsList);
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeFilter = pill.dataset.filter;
      filterPills.forEach((btn) => {
        btn.classList.toggle("active", btn === pill);
      });
      renderLeadsList();
    });
  });

  // Review Lead listeners
  priorityButtons.forEach((btn) => {
    btn.addEventListener("click", () => setPriority(btn.dataset.priority));
  });

  reviewBackBtn.addEventListener("click", () => {
    if (editingLeadId) {
      openLeadDetail(editingLeadId);
    } else {
      switchScreen("scan");
    }
  });

  reviewDiscardBtn.addEventListener("click", () => {
    if (editingLeadId) {
      openLeadDetail(editingLeadId);
    } else {
      clearPreview();
      switchScreen("scan");
    }
  });

  reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const now = new Date().toISOString();
    const leads = loadLeads();

    const contactFields = {};
    EXTRACTED_FIELDS.forEach((field) => {
      const input = document.getElementById(`field-${field}`);
      contactFields[field] = input ? input.value.trim() : "";
    });

    if (editingLeadId) {
      const index = leads.findIndex((item) => item.id === editingLeadId);
      if (index !== -1) {
        leads[index] = {
          ...leads[index],
          ...contactFields,
          notes: reviewNotes.value.trim(),
          tag: selectedPriority,
          thumbnail: currentThumbnailDataUrl || leads[index].thumbnail || "",
          updatedAt: now,
        };
        saveLeads(leads);
        updateCounters();
        showToast("Lead updated!", "success");
        const updatedId = editingLeadId;
        editingLeadId = null;
        openLeadDetail(updatedId);
        return;
      }
    }

    const newLead = {
      id: generateLeadId(),
      createdAt: now,
      updatedAt: now,
      ...contactFields,
      notes: reviewNotes.value.trim(),
      tag: selectedPriority,
      thumbnail: currentThumbnailDataUrl,
    };

    leads.unshift(newLead);
    saveLeads(leads);
    updateCounters();
    clearPreview();
    editingLeadId = null;
    showToast("Lead saved to My Leads!", "success");
    switchScreen("leads");
  });

  // Lead Detail listeners
  detailBackBtn.addEventListener("click", () => switchScreen("leads"));
  detailFollowupBtn.addEventListener("click", openFollowupWriter);

  detailEditBtn.addEventListener("click", () => {
    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    if (!lead) return;
    openReviewScreen(lead, lead.thumbnail, lead.id);
  });

  detailDeleteBtn.addEventListener("click", () => {
    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    if (!lead) return;

    const label = lead.name || lead.nameArabic || lead.company || "this lead";
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) {
      return;
    }

    const remaining = loadLeads().filter((item) => item.id !== activeDetailLeadId);
    saveLeads(remaining);
    activeDetailLeadId = null;
    updateCounters();
    showToast("Lead deleted.");
    switchScreen("leads");
  });

  // Follow-up Writer listeners
  followupBackBtn.addEventListener("click", () => {
    if (activeDetailLeadId) {
      openLeadDetail(activeDetailLeadId);
    } else {
      switchScreen("leads");
    }
  });

  channelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.channel === selectedChannel) return;
      setFollowupChannel(btn.dataset.channel);
      generateFollowupDraft();
    });
  });

  toneButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.tone === selectedTone) return;
      setFollowupTone(btn.dataset.tone);
      generateFollowupDraft();
    });
  });

  followupMessage.addEventListener("input", updateFollowupCounter);
  followupRegenerateBtn.addEventListener("click", generateFollowupDraft);

  followupCopyBtn.addEventListener("click", async () => {
    const msg = followupMessage.value.trim();
    if (!msg) {
      showToast("Nothing to copy yet.", "error");
      return;
    }
    const subj = followupSubject.value.trim();
    const fullText = selectedChannel === "Email" && subj ? `Subject: ${subj}\n\n${msg}` : msg;
    try {
      await copyToClipboard(fullText);
      showToast("Copied to clipboard!", "success");
    } catch {
      showToast("Could not copy to clipboard.", "error");
    }
  });

  followupWhatsappBtn.addEventListener("click", () => {
    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    const digits = (lead?.phone || "").replace(/\D/g, "");
    if (!digits) {
      showToast("No phone number saved for this lead.", "error");
      return;
    }
    const encoded = encodeURIComponent(followupMessage.value.trim());
    window.open(`https://wa.me/${digits}?text=${encoded}`, "_blank", "noopener,noreferrer");
  });

  followupEmailBtn.addEventListener("click", () => {
    const lead = loadLeads().find((item) => item.id === activeDetailLeadId);
    if (!(lead?.email || "").trim()) {
      showToast("No email address saved for this lead.", "error");
      return;
    }
    const email = encodeURIComponent((lead?.email || "").trim());
    const subject = encodeURIComponent(followupSubject.value.trim());
    const body = encodeURIComponent(followupMessage.value.trim());
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
  });

  // Settings: show/hide toggle
  toggleKeyBtn.addEventListener("click", () => {
    const isPassword = apiKeyInput.type === "password";
    apiKeyInput.type = isPassword ? "text" : "password";
    toggleKeyBtn.textContent = isPassword ? "Hide" : "Show";
    toggleKeyBtn.setAttribute("aria-pressed", String(isPassword));
    toggleKeyBtn.setAttribute(
      "aria-label",
      isPassword ? "Hide API key" : "Show API key"
    );
  });

  // Settings: save key
  settingsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const key = apiKeyInput.value.trim();

    if (!key) {
      settingsFeedback.textContent = "Paste a Gemini key, or leave it empty to use Catchy's shared key.";
      settingsFeedback.className = "settings-feedback error";
      return;
    }

    localStorage.setItem(API_KEY_STORAGE, key);
    updateApiKeyUI();
    settingsFeedback.textContent = "API key saved locally.";
    settingsFeedback.className = "settings-feedback success";
  });

  // Settings: remove key
  clearKeyBtn.addEventListener("click", () => {
    localStorage.removeItem(API_KEY_STORAGE);
    apiKeyInput.value = "";
    updateApiKeyUI();
    settingsFeedback.textContent = "API key removed.";
    settingsFeedback.className = "settings-feedback";
  });

  // Settings: About Me
  aboutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const profile = {
      name: aboutNameInput.value.trim(),
      companyRole: aboutCompanyRoleInput.value.trim(),
      pitch: aboutPitchInput.value.trim(),
    };
    localStorage.setItem(ABOUT_ME_STORAGE, JSON.stringify(profile));
    aboutFeedback.textContent = "About Me saved locally.";
    aboutFeedback.className = "settings-feedback success";
  });

  // Initialize state on load
  const existingKey = getSavedApiKey();
  if (existingKey) {
    apiKeyInput.value = existingKey;
  }

  const savedAbout = loadAboutMe();
  aboutNameInput.value = savedAbout.name;
  aboutCompanyRoleInput.value = savedAbout.companyRole;
  aboutPitchInput.value = savedAbout.pitch;

  updateApiKeyUI();
  switchScreen("scan");

  // Load leads from IndexedDB (moving any older localStorage leads over), then draw.
  window.LeadDB.allLeads()
    .then((rows) => {
      leadsCache = rows;
      updateCounters();
      renderLeadsList();
    })
    .catch((error) => showToast(error.message || "Couldn't open saved leads.", "error"));

  // Is the shared Gemini key on? Then nobody needs to paste a key to start scanning.
  fetch("/api/me", { cache: "no-store" })
    .then((r) => r.json())
    .then((me) => {
      window.CATCHY_SHARED_GEMINI = Boolean(me.sharedGemini);
      updateApiKeyUI();
    })
    .catch(() => {});

  // Shared with features.js (onboarding, My Card, NFC, swipe triage, people here, exports).
  window.LeadCatcher = {
    switchScreen,
    showToast,
    renderLeads: () => {
      updateCounters();
      renderLeadsList();
    },
    loadLeads,
    saveLeads,
    openReviewScreen,
    newLeadId: generateLeadId,
    followupContext: () => ({
      lead: loadLeads().find((item) => item.id === activeDetailLeadId) || null,
      channel: selectedChannel,
      tone: selectedTone,
      aboutMe: loadAboutMe(),
    }),
  };
})();
