const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

(() => {
  const API_KEY_STORAGE = "apiKey";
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

  const screens = {
    scan: document.getElementById("screen-scan"),
    leads: document.getElementById("screen-leads"),
    settings: document.getElementById("screen-settings"),
    review: document.getElementById("screen-review"),
  };

  const navTabs = document.querySelectorAll(".nav-tab");
  const headerSettingsBtn = document.getElementById("header-settings-btn");
  const apiStatusDot = document.getElementById("api-status-dot");
  const apiWarningBanner = document.getElementById("api-warning-banner");
  const bannerSettingsBtn = document.getElementById("banner-settings-btn");
  const emptyScanBtn = document.getElementById("empty-scan-btn");

  const cameraInput = document.getElementById("camera-input");
  const uploadInput = document.getElementById("upload-input");
  const previewCard = document.getElementById("preview-card");
  const previewImage = document.getElementById("preview-image");
  const previewFilename = document.getElementById("preview-filename");
  const clearPreviewBtn = document.getElementById("clear-preview-btn");
  const scanLoadingOverlay = document.getElementById("scan-loading-overlay");

  const reviewForm = document.getElementById("review-form");
  const reviewBackBtn = document.getElementById("review-back-btn");
  const reviewDiscardBtn = document.getElementById("review-discard-btn");
  const reviewThumbnail = document.getElementById("review-thumbnail");
  const reviewLanguageBadge = document.getElementById("review-language-badge");
  const reviewNotes = document.getElementById("review-notes");
  const priorityButtons = document.querySelectorAll(".priority-btn");

  const settingsForm = document.getElementById("settings-form");
  const apiKeyInput = document.getElementById("api-key-input");
  const toggleKeyBtn = document.getElementById("toggle-key-btn");
  const clearKeyBtn = document.getElementById("clear-key-btn");
  const settingsFeedback = document.getElementById("settings-feedback");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  let selectedPriority = "Warm";
  let currentThumbnailDataUrl = "";

  function getSavedApiKey() {
    return (localStorage.getItem(API_KEY_STORAGE) || "").trim();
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

    apiWarningBanner.classList.toggle("hidden", hasKey);
  }

  function switchScreen(targetName) {
    Object.entries(screens).forEach(([name, el]) => {
      const isActive = name === targetName;
      el.classList.toggle("active", isActive);
      el.hidden = !isActive;
    });

    const activeTabName = targetName === "review" ? "scan" : targetName;
    navTabs.forEach((tab) => {
      const isActive = tab.dataset.screen === activeTabName;
      tab.classList.toggle("active", isActive);
      if (isActive) {
        tab.setAttribute("aria-current", "page");
      } else {
        tab.removeAttribute("aria-current");
      }
    });

    if (targetName === "settings") {
      settingsFeedback.textContent = "";
      settingsFeedback.className = "settings-feedback";
    }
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

    const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Jpeg,
                },
              },
            ],
          },
        ],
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
      throw new Error("Gemini did not return any extracted card data.");
    }

    return JSON.parse(rawText);
  }

  function setPriority(priority) {
    selectedPriority = priority;
    priorityButtons.forEach((btn) => {
      const isSelected = btn.dataset.priority === priority;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function openReviewScreen(extractedData, thumbnailDataUrl) {
    currentThumbnailDataUrl = thumbnailDataUrl;
    reviewThumbnail.src = thumbnailDataUrl;
    reviewLanguageBadge.textContent = extractedData.language || "Card";

    EXTRACTED_FIELDS.forEach((field) => {
      const input = document.getElementById(`field-${field}`);
      if (input) {
        input.value = typeof extractedData[field] === "string" ? extractedData[field] : "";
      }
    });

    reviewNotes.value = "";
    setPriority("Warm");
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

  async function handleImageSelected(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const apiKey = getSavedApiKey();
    if (!apiKey) {
      cameraInput.value = "";
      uploadInput.value = "";
      switchScreen("settings");
      showToast("Please add your Gemini API key first to scan cards.");
      apiKeyInput.focus();
      return;
    }

    try {
      const img = await loadImageFromFile(file);
      const mainImage = renderResizedJpeg(img, 1024, 0.85);
      const thumbnail = renderResizedJpeg(img, 180, 0.8);

      previewImage.src = mainImage.dataUrl;
      previewFilename.textContent = `${file.name} (${mainImage.width}×${mainImage.height} JPEG)`;
      previewCard.classList.remove("hidden");
      scanLoadingOverlay.classList.remove("hidden");

      const extracted = await extractCardWithGemini(mainImage.base64, apiKey);
      scanLoadingOverlay.classList.add("hidden");
      openReviewScreen(extracted, thumbnail.dataUrl);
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

  // Review Lead listeners
  priorityButtons.forEach((btn) => {
    btn.addEventListener("click", () => setPriority(btn.dataset.priority));
  });

  reviewBackBtn.addEventListener("click", () => switchScreen("scan"));
  reviewDiscardBtn.addEventListener("click", () => {
    clearPreview();
    switchScreen("scan");
  });

  reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const leadData = {
      priority: selectedPriority,
      notes: reviewNotes.value.trim(),
      thumbnail: currentThumbnailDataUrl,
    };
    EXTRACTED_FIELDS.forEach((field) => {
      const input = document.getElementById(`field-${field}`);
      leadData[field] = input ? input.value.trim() : "";
    });
    console.info("Reviewed lead:", leadData);
    showToast("Lead reviewed and ready!", "success");
    clearPreview();
    switchScreen("scan");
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
      settingsFeedback.textContent = "Please paste a valid Gemini API key.";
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

  // Initialize state on load
  const existingKey = getSavedApiKey();
  if (existingKey) {
    apiKeyInput.value = existingKey;
  }
  updateApiKeyUI();
  switchScreen("scan");
})();
