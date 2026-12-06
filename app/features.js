// Lead Catcher features on top of app.js: first-run onboarding with Google sign-in, "My Card",
// Web NFC (read a contact's card, write your own), and Tinder-style swipe triage.
(() => {
  // "People here" feed: the site's own API (api/people.js on Vercel, backed by MongoDB).
  const PEOPLE_API = "/api/people";

  const LC = window.LeadCatcher;
  const DB = window.LeadDB;
  const $ = (id) => document.getElementById(id);
  const PROFILE_FIELDS = ["name", "jobTitle", "company", "email", "phone", "linkedin"];
  const CARD_FIELDS = ["name", "nameArabic", "jobTitle", "company", "email", "phone", "website", "linkedin", "address", "language"];

  const leadTitle = (lead) => lead.name || lead.nameArabic || lead.company || lead.email || lead.phone || "Unnamed lead";
  const fileSafe = (text) => String(text).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "lead";
  function downloadFile(filename, content, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const vEsc = (v) => String(v || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
  function leadToVcard(lead) {
    const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${vEsc(leadTitle(lead))}`];
    const parts = (lead.name || leadTitle(lead)).split(/\s+/);
    const family = parts.length > 1 ? parts.pop() : "";
    lines.push(`N:${vEsc(family)};${vEsc(parts.join(" "))};;;`);
    if (lead.nameArabic) lines.push(`NICKNAME:${vEsc(lead.nameArabic)}`);
    if (lead.company) lines.push(`ORG:${vEsc(lead.company)}`);
    if (lead.jobTitle) lines.push(`TITLE:${vEsc(lead.jobTitle)}`);
    if (lead.phone) lines.push(`TEL;TYPE=WORK,VOICE:${vEsc(lead.phone)}`);
    if (lead.email) lines.push(`EMAIL;TYPE=WORK:${vEsc(lead.email)}`);
    if (lead.website) lines.push(`URL:${vEsc(lead.website)}`);
    if (lead.linkedin) lines.push(`X-SOCIALPROFILE;TYPE=linkedin:${vEsc(lead.linkedin)}`);
    if (lead.address) lines.push(`ADR;TYPE=WORK:;;${vEsc(lead.address)};;;;`);
    const note = [lead.tag && `Priority: ${lead.tag}`, lead.notes].filter(Boolean).join(" — ");
    if (note) lines.push(`NOTE:${vEsc(note)}`);
    lines.push("END:VCARD");
    return lines.join("\r\n");
  }
  function csvCell(value) {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text) && !/^\+\d[\d\s()-]*$/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }
  function leadsToCsv(leads) {
    const header = ["Name", "Name (Arabic)", "Job Title", "Company", "Priority Tag", "Phone", "Email", "Website", "LinkedIn", "Address", "Language", "Where We Met / Notes", "Captured At"];
    const keys = ["name", "nameArabic", "jobTitle", "company", "tag", "phone", "email", "website", "linkedin", "address", "language", "notes", "createdAt"];
    return "\uFEFF" + [header.join(","), ...leads.map((l) => keys.map((k) => csvCell(l[k])).join(","))].join("\r\n");
  }
  const today = () => new Date().toISOString().slice(0, 10);

  // ---------------------------------------------------------------- Onboarding + Google

  const onboarding = $("onboarding");
  const steps = onboarding.querySelectorAll(".onb-step");
  const dots = onboarding.querySelectorAll(".onb-dots span");
  let googlePicture = "";

  function showStep(index) {
    steps.forEach((step) => step.classList.toggle("hidden", Number(step.dataset.step) !== index));
    dots.forEach((dot, i) => dot.classList.toggle("active", i === index));
    if (index === steps.length - 1) mountGoogleButton();
  }

  async function openOnboarding(step = 0) {
    const profile = (await DB.getMeta("profile").catch(() => null)) || {};
    PROFILE_FIELDS.forEach((field) => ($(`profile-${field}`).value = profile[field] || ""));
    googlePicture = profile.picture || "";
    onboarding.classList.remove("hidden");
    showStep(step);
  }

  function closeOnboarding() {
    onboarding.classList.add("hidden");
  }

  // Until the generated mascot art is in assets/mascot/, a missing image falls back to the falcon emoji.
  onboarding.querySelectorAll("img.onb-mascot").forEach((img) => {
    const useEmoji = () => {
      const fallback = document.createElement("div");
      fallback.className = `${img.className} onb-mascot-emoji`;
      fallback.setAttribute("aria-hidden", "true");
      fallback.textContent = "🦅";
      img.replaceWith(fallback);
    };
    // The image may already have failed before this script ran.
    if (img.complete && img.naturalWidth === 0) useEmoji();
    else img.addEventListener("error", useEmoji);
  });

  onboarding.querySelector("[data-onb-skip]").addEventListener("click", async () => {
    await DB.setMeta("onboarded", true).catch(() => {});
    closeOnboarding();
  });

  onboarding.querySelectorAll("[data-onb-next]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const current = [...steps].findIndex((step) => !step.classList.contains("hidden"));
      showStep(Math.min(current + 1, steps.length - 1));
    })
  );

  let me = { signedIn: false, googleConfigured: false };

  async function loadMe() {
    try {
      me = await (await fetch("/api/me", { cache: "no-store" })).json();
    } catch {
      me = { signedIn: false, googleConfigured: false };
    }
    return me;
  }

  // "Continue with Google" runs the server OAuth flow (api/auth/google.js) and comes back signed in.
  async function mountGoogleButton() {
    const slot = $("google-btn-slot");
    const status = $("google-status");
    slot.innerHTML = "";
    if (me.signedIn) {
      status.textContent = `Signed in as ${me.user.email}`;
      return;
    }
    if (!me.googleConfigured) {
      status.textContent = "Google sign-in isn't set up on this site yet. Type your card below.";
      return;
    }
    status.textContent = "";
    const link = document.createElement("a");
    link.href = "/api/auth/google";
    link.className = "btn google-btn";
    link.innerHTML = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg><span>Continue with Google</span>';
    slot.append(link);
  }

  $("profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const profile = { picture: googlePicture };
    PROFILE_FIELDS.forEach((field) => (profile[field] = $(`profile-${field}`).value.trim()));
    if (!profile.name) {
      LC.showToast("Add your name to make your card.", "error");
      $("profile-name").focus();
      return;
    }
    try {
      await DB.setMeta("profile", profile);
      await DB.setMeta("onboarded", true);
    } catch {
      LC.showToast("Couldn't save your card on this device.", "error");
      return;
    }
    closeOnboarding();
    renderMe();
    publishProfile(profile);
    LC.showToast("Your card is ready. Write it to an NFC tag or share it.", "success");
    LC.switchScreen("me");
  });

  // ---------------------------------------------------------------- My Card

  let qrMode = "card";
  function drawQr(profile) {
    const box = $("me-qr");
    if (!box) return;
    if (!window.qrcode) {
      box.textContent = "QR needs a connection to load.";
      return;
    }
    const text = qrMode === "app" ? location.origin : profile ? leadToVcard({ ...profile, picture: "" }) : location.origin;
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    const qr = qrcode(0, "M");
    qr.addData(text, "Byte");
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    $("me-qr-caption").textContent = qrMode === "app"
      ? "Scan to open Catchy and catch your own leads."
      : profile ? "Point any phone camera here to save my contact." : "Make your card to get your QR.";
  }
  document.querySelectorAll(".me-qr-tab").forEach((tab) =>
    tab.addEventListener("click", async () => {
      qrMode = tab.dataset.qr;
      document.querySelectorAll(".me-qr-tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
      drawQr(await DB.getMeta("profile").catch(() => null));
    })
  );

  async function renderMe() {
    const profile = await DB.getMeta("profile").catch(() => null);
    const leads = LC.loadLeads();
    $("me-stat-leads") && ($("me-stat-leads").textContent = leads.length);
    $("me-stat-hot") && ($("me-stat-hot").textContent = leads.filter((l) => l.tag === "Hot").length);
    fetch("/api/leads?limit=500", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      if ($("me-stat-people")) $("me-stat-people").textContent = d.count ?? 0;
    }).catch(() => {});
    drawQr(profile);
    const photo = $("me-photo");
    $("me-avatar-saqr")?.classList.toggle("hidden", Boolean(profile?.picture));
    if (!profile) {
      $("me-name").textContent = "No card yet";
      $("me-role").textContent = "Create your card in a few seconds.";
      $("me-contact").textContent = "";
      photo.classList.add("hidden");
      $("nfc-write-btn").classList.add("hidden");
      $("me-share-btn").classList.add("hidden");
      $("me-edit-btn").textContent = "Create My Card";
      return null;
    }
    $("me-name").textContent = profile.name;
    $("me-role").textContent = [profile.jobTitle, profile.company].filter(Boolean).join(" · ");
    $("me-contact").textContent = [profile.email, profile.phone].filter(Boolean).join(" · ");
    photo.classList.toggle("hidden", !profile.picture);
    if (profile.picture) {
      photo.referrerPolicy = "no-referrer";
      photo.src = profile.picture;
    }
    $("nfc-write-btn").classList.remove("hidden");
    $("me-share-btn").classList.remove("hidden");
    $("me-edit-btn").textContent = "Edit Profile";
    return profile;
  }

  $("me-edit-btn").addEventListener("click", async () => {
    const profile = await DB.getMeta("profile").catch(() => null);
    openOnboarding(4);
  });

  $("me-share-btn").addEventListener("click", async () => {
    const profile = await DB.getMeta("profile");
    if (!profile) return;
    const vcard = leadToVcard(profile);
    const filename = `${fileSafe(profile.name)}.vcf`;
    const file = new File([vcard], filename, { type: "text/vcard" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: profile.name });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    downloadFile(filename, vcard, "text/vcard;charset=utf-8");
  });

  document.querySelector('.nav-tab[data-screen="me"]').addEventListener("click", renderMe);

  // ---------------------------------------------------------------- Web NFC

  const nfcSupported = "NDEFReader" in window;
  const NFC_UNSUPPORTED = "NFC needs Chrome on Android over HTTPS. On this device, scan the card's photo instead.";

  function parseVcard(text) {
    const lead = {};
    const unfolded = text.replace(/\r?\n[ \t]/g, "");
    const unescape = (value) => value.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
    unfolded.split(/\r?\n/).forEach((line) => {
      const colon = line.indexOf(":");
      if (colon < 0) return;
      const key = line.slice(0, colon).split(";")[0].toUpperCase();
      const value = line.slice(colon + 1);
      if (key === "FN" && !lead.name) lead.name = unescape(value);
      else if (key === "N" && !lead.name) {
        const [family, given] = value.split(";");
        lead.name = unescape([given, family].filter(Boolean).join(" "));
      } else if (key === "ORG") lead.company = unescape(value.split(";")[0]);
      else if (key === "TITLE") lead.jobTitle = unescape(value);
      else if (key === "TEL" && !lead.phone) lead.phone = unescape(value);
      else if (key === "EMAIL" && !lead.email) lead.email = unescape(value);
      else if (key === "URL" && !lead.website) lead.website = unescape(value);
      else if (key === "X-SOCIALPROFILE" || (key === "URL" && /linkedin\.com/i.test(value))) lead.linkedin = unescape(value);
      else if (key === "ADR") lead.address = unescape(value.split(";").filter(Boolean).join(", "));
      else if (key === "NICKNAME" && /[؀-ۿ]/.test(value)) lead.nameArabic = unescape(value);
      else if (key === "NOTE") lead.note = unescape(value);
    });
    return lead;
  }

  function leadFromNdef(message) {
    const decoder = (encoding) => new TextDecoder(encoding || "utf-8");
    const lead = {};
    const texts = [];
    for (const record of message.records) {
      if (record.recordType === "mime" && /vcard/i.test(record.mediaType || "")) {
        Object.assign(lead, parseVcard(decoder().decode(record.data)));
      } else if (record.recordType === "text") {
        const text = decoder(record.encoding).decode(record.data);
        if (/BEGIN:VCARD/i.test(text)) Object.assign(lead, parseVcard(text));
        else texts.push(text);
      } else if (record.recordType === "url" || record.recordType === "absolute-url") {
        const url = decoder().decode(record.data);
        if (/linkedin\.com/i.test(url)) lead.linkedin = url;
        else if (/^mailto:/i.test(url)) lead.email = url.slice(7);
        else if (/^tel:/i.test(url)) lead.phone = url.slice(4);
        else lead.website = lead.website || url;
      }
    }
    return { lead, texts };
  }

  let nfcAbort = null;

  $("nfc-read-btn").addEventListener("click", async () => {
    const status = $("nfc-read-status");
    if (!nfcSupported) {
      status.textContent = NFC_UNSUPPORTED;
      return;
    }
    if (nfcAbort) {
      nfcAbort.abort();
      nfcAbort = null;
      status.textContent = "";
      return;
    }
    try {
      const reader = new NDEFReader();
      nfcAbort = new AbortController();
      await reader.scan({ signal: nfcAbort.signal });
      status.textContent = "Hold the NFC card against the back of your phone… (tap again to cancel)";
      reader.onreadingerror = () => {
        status.textContent = "Couldn't read that tag. Hold it still against the phone and try again.";
      };
      reader.onreading = ({ message, serialNumber }) => {
        const { lead, texts } = leadFromNdef(message);
        nfcAbort?.abort();
        nfcAbort = null;
        if (!Object.keys(lead).length && !texts.length) {
          status.textContent = "That tag has no contact details on it.";
          return;
        }
        status.textContent = "";
        LC.openReviewScreen({ ...lead, language: "NFC" }, "", null);
        const notes = [lead.note, ...texts, serialNumber ? `NFC tag ${serialNumber}` : ""].filter(Boolean).join("\n");
        $("review-notes").value = notes;
      };
    } catch (error) {
      nfcAbort = null;
      status.textContent =
        error.name === "NotAllowedError" ? "NFC permission was denied. Allow NFC for this site and try again." : error.message;
    }
  });

  $("nfc-write-btn").addEventListener("click", async () => {
    const status = $("nfc-write-status");
    if (!nfcSupported) {
      status.textContent = NFC_UNSUPPORTED.replace("scan the card's photo instead", "use Share My Card");
      return;
    }
    const profile = await DB.getMeta("profile");
    if (!profile) return;
    // No photo: an NFC sticker (NTAG215) holds about 500 bytes.
    const vcard = leadToVcard({ ...profile, picture: "" });
    const data = new TextEncoder().encode(vcard);
    try {
      status.textContent = "Hold a blank NFC tag against the back of your phone…";
      await new NDEFReader().write({ records: [{ recordType: "mime", mediaType: "text/vcard", data }] });
      status.textContent = `Written (${data.length} bytes). Anyone with an NFC phone can now tap it to save you.`;
      LC.showToast("Your card is on the NFC tag.", "success");
    } catch (error) {
      status.textContent =
        error.name === "NotAllowedError"
          ? "NFC permission was denied."
          : `Couldn't write the tag (${error.message}). Your card is ${data.length} bytes; small tags hold about 500.`;
    }
  });

  if (!nfcSupported) {
    $("nfc-read-btn").setAttribute("aria-describedby", "nfc-read-status");
  }

  // ---------------------------------------------------------------- People here (shared sign-ups)

  async function myPersonId() {
    if (me.signedIn) return me.user.id;
    let id = await DB.getMeta("personId").catch(() => null);
    if (!id) {
      id = LC.newLeadId().replace(/[^A-Za-z0-9_-]/g, "");
      await DB.setMeta("personId", id);
    }
    return id;
  }

  // Your card is listed for other attendees only when the event's people database is configured.
  async function publishProfile(profile) {
    try {
      const id = await myPersonId();
      const { name, jobTitle, company, email, phone, linkedin, picture } = profile;
      const response = await fetch(PEOPLE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name, jobTitle, company, email, phone, linkedin, picture }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `HTTP ${response.status}`);
      LC.showToast("You're listed for people here.", "success");
    } catch (error) {
      LC.showToast(`Couldn't list your card (${error.message}).`, "error");
    }
  }

  async function loadPeople() {
    let response;
    try {
      response = await fetch(PEOPLE_API, { cache: "no-store" });
    } catch {
      throw new Error("You're offline, so the people list can't load.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `The people list answered HTTP ${response.status}.`);
    const me = await myPersonId();
    const seen = new Set((await DB.getMeta("seenPeople").catch(() => null)) || []);
    const list = (data.people || []).filter((person) => person.id !== me && !seen.has(person.id) && person.name);
    if (!list.length) throw new Error("No new people yet. Ask the people next to you to sign up!");
    return list.map((person) => ({ ...person, personId: person.id, thumbnail: person.picture || "", createdAt: person.joinedAt || "" }));
  }

  async function markSeen(personId) {
    const seen = (await DB.getMeta("seenPeople").catch(() => null)) || [];
    if (!seen.includes(personId)) await DB.setMeta("seenPeople", [...seen, personId]);
  }

  // ---------------------------------------------------------------- Swipe triage

  const deck = $("swipe-deck");
  let queue = [];
  let mode = "leads";

  async function openTriage() {
    mode = "leads";
    const leads = LC.loadLeads();
    const pending = leads.filter((lead) => !lead.triagedAt);
    queue = (pending.length ? pending : leads).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    LC.switchScreen("triage");
    renderDeck();
  }

  async function openPeople() {
    mode = "people";
    queue = [];
    LC.switchScreen("triage");
    $("triage-heading").textContent = window.I18N.t("leads.people");
    deck.replaceChildren();
    try {
      queue = await loadPeople();
      renderDeck();
    } catch (error) {
      renderDeck();
      $("triage-done").classList.add("hidden");
      const note = document.createElement("div");
      note.className = "card empty-state";
      note.innerHTML = '<div class="empty-icon" aria-hidden="true">🛰️</div><p class="empty-subtitle"></p>';
      note.querySelector("p").textContent = error.message;
      deck.append(note);
    }
  }

  function renderDeck() {
    deck.replaceChildren();
    $("triage-count").textContent = queue.length ? `${queue.length} left` : "";
    $("triage-done").classList.toggle("hidden", queue.length > 0);
    $("swipe-actions").classList.toggle("hidden", queue.length === 0);
    $("swipe-actions").classList.toggle("people-mode", mode === "people");
    const legend = document.querySelector(".swipe-legend");
    legend.classList.toggle("hidden", queue.length === 0);
    legend.dataset.i18n = mode === "people" ? "people.legend" : "triage.legend";
    legend.textContent = window.I18N.t(legend.dataset.i18n);
    if (mode === "leads") $("triage-heading").textContent = window.I18N.t("triage.title");
    queue.slice(0, 2).reverse().forEach((lead, i, shown) => {
      const top = i === shown.length - 1;
      const card = document.createElement("article");
      card.className = `swipe-card${top ? " top" : ""}`;
      card.innerHTML = `
        <div class="swipe-stamp stamp-hot">HOT</div>
        <div class="swipe-stamp stamp-cold">COLD</div>
        <div class="swipe-stamp stamp-warm">WARM</div>
        <div class="swipe-photo"></div>
        <div class="swipe-body">
          <h3 class="swipe-name" dir="auto"></h3>
          <p class="swipe-role"></p>
          <p class="swipe-contact"></p>
          <p class="swipe-notes"></p>
        </div>`;
      if (lead.thumbnail) {
        const img = document.createElement("img");
        img.referrerPolicy = "no-referrer";
        img.src = lead.thumbnail;
        img.alt = "";
        card.querySelector(".swipe-photo").append(img);
      } else {
        card.querySelector(".swipe-photo").textContent = "📇";
      }
      card.querySelector(".swipe-name").textContent = leadTitle(lead);
      card.querySelector(".swipe-role").textContent = [lead.jobTitle, lead.company].filter(Boolean).join(" · ");
      card.querySelector(".swipe-contact").textContent = [lead.email, lead.phone].filter(Boolean).join(" · ");
      card.querySelector(".swipe-notes").textContent = lead.notes ? `📍 ${lead.notes}` : "";
      if (top) attachDrag(card);
      deck.append(card);
    });
  }

  function attachDrag(card) {
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let dragging = false;

    card.addEventListener("pointerdown", (event) => {
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      card.setPointerCapture(event.pointerId);
      card.style.transition = "none";
    });
    card.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      dx = event.clientX - startX;
      dy = event.clientY - startY;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
      card.querySelector(".stamp-hot").style.opacity = Math.max(0, Math.min(1, dx / 100));
      card.querySelector(".stamp-cold").style.opacity = Math.max(0, Math.min(1, -dx / 100));
      card.querySelector(".stamp-warm").style.opacity = Math.abs(dx) < 60 ? Math.max(0, Math.min(1, -dy / 100)) : 0;
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      card.style.transition = "";
      if (dx > 100) decide("Hot");
      else if (dx < -100) decide("Cold");
      else if (dy < -100 && Math.abs(dx) < 60) decide("Warm");
      else {
        card.style.transform = "";
        card.querySelectorAll(".swipe-stamp").forEach((stamp) => (stamp.style.opacity = 0));
      }
      dx = 0;
      dy = 0;
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }

  async function decide(priority) {
    const lead = queue[0];
    if (!lead) return;
    const card = deck.querySelector(".swipe-card.top");
    if (card) {
      const out = { Hot: "translate(140%, 0) rotate(24deg)", Cold: "translate(-140%, 0) rotate(-24deg)", Warm: "translate(0, -140%)" };
      card.style.transform = out[priority];
      card.style.opacity = "0";
    }
    try {
      if (mode === "people") {
        // Right (Hot) or up (Warm) saves the person as a lead; left passes.
        if (priority !== "Cold") {
          const { personId, joinedAt, updatedAt, picture, id, ...fields } = lead;
          const now = new Date().toISOString();
          const lead = { id: LC.newLeadId(), source: "people", personId, notes: "Met at GITEX (people here)", tag: priority, createdAt: now, updatedAt: now, triagedAt: now };
          CARD_FIELDS.forEach((field) => (lead[field] = typeof fields[field] === "string" ? fields[field] : ""));
          LC.saveLeads([lead, ...LC.loadLeads()]);
          LC.showToast(`${leadTitle(lead)} saved as ${priority}.`, "success");
        }
        await markSeen(lead.personId);
      } else {
        const now = new Date().toISOString();
        LC.saveLeads(LC.loadLeads().map((row) => (row.id === lead.id ? { ...row, tag: priority, triagedAt: now, updatedAt: now } : row)));
      }
    } catch {
      LC.showToast("Couldn't save that choice on this device.", "error");
      return;
    }
    queue.shift();
    setTimeout(renderDeck, 220);
  }

  document.querySelectorAll(".swipe-btn").forEach((btn) => btn.addEventListener("click", () => decide(btn.dataset.swipe)));
  document.addEventListener("keydown", (event) => {
    if (document.getElementById("screen-triage").hidden) return;
    if (event.key === "ArrowRight") decide("Hot");
    else if (event.key === "ArrowLeft") decide("Cold");
    else if (event.key === "ArrowUp") decide("Warm");
  });
  $("triage-open-btn").addEventListener("click", openTriage);
  $("export-csv-btn")?.addEventListener("click", () => {
    const leads = LC.loadLeads();
    if (!leads.length) return LC.showToast("No leads to export yet.");
    downloadFile(`catchy-leads-${today()}.csv`, leadsToCsv(leads), "text/csv;charset=utf-8");
  });
  $("export-vcf-btn")?.addEventListener("click", () => {
    const leads = LC.loadLeads();
    if (!leads.length) return LC.showToast("No leads to export yet.");
    downloadFile(`catchy-leads-${today()}.vcf`, leads.map(leadToVcard).join("\r\n"), "text/vcard;charset=utf-8");
  });
  $("people-open-btn").addEventListener("click", openPeople);
  $("triage-back-btn").addEventListener("click", () => LC.switchScreen("leads"));
  $("triage-finish-btn").addEventListener("click", () => LC.switchScreen("leads"));

  // ---------------------------------------------------------------- GITEX All Access Pass contest (workshop Live Wall)

  const CONTEST_SUBMISSION_URL = "https://gitex-lead-catcher-2026-default-rtdb.firebaseio.com/submissions.json";
  $("followup-contest-btn")?.addEventListener("click", async () => {
    const { lead, channel, tone, aboutMe } = LC.followupContext();
    if (!lead) return LC.showToast("Scan the All Access card and save it as a lead first.", "error");
    // No follow-up yet? Write one first, then submit.
    if (!($("followup-message")?.value || "").trim()) {
      LC.showToast("Writing the AI follow-up first…");
      $("followup-regenerate-btn")?.click();
      for (let i = 0; i < 60 && !($("followup-message")?.value || "").trim(); i++) await new Promise((r) => setTimeout(r, 250));
    }
    const message = ($("followup-message")?.value || "").trim();
    if (!message) return LC.showToast("Couldn't write the follow-up. Tap Regenerate, then submit again.", "error");
    const profile = (await DB.getMeta("profile").catch(() => null)) || {};
    let builderName = aboutMe.name || profile.name || localStorage.getItem("contestName") || "";
    if (!builderName) builderName = (window.prompt("Your name for the All Access GITEX Pass leaderboard:") || "").trim();
    if (!builderName) return LC.showToast("Add your name (My Card or Settings → About Me), then submit.", "error");
    localStorage.setItem("contestName", builderName);
    const customFeature =
      "Catchy: clay mascot onboarding with sprite animations, Web NFC card read/write, Tinder swipe triage, people-here swipe, QR My Card, Ask Saqr AI agent (Vercel AI SDK), Google sign-in, EN/AR/HI/RU, agent API /api/leads";
    const btn = $("followup-contest-btn");
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Submitting to Live Wall…";
    try {
      const response = await fetch(CONTEST_SUBMISSION_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderName,
          builderCompany: aboutMe.companyRole || profile.company || "",
          builderGoal: aboutMe.pitch || "",
          liveAppUrl: location.origin + location.pathname,
          hostname: location.hostname,
          customFeature,
          scannedLeadName: lead.name || "",
          scannedLeadArabic: lead.nameArabic || "",
          scannedLeadCompany: lead.company || "",
          scannedLeadRole: lead.jobTitle || "",
          scannedLeadNotes: lead.notes || "",
          followupChannel: channel,
          followupTone: tone,
          aiFollowup: message,
          submittedAt: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      LC.showToast("🏆 Submitted! Look at the Live Projector Wall!", "success");
      btn.textContent = "✓ Submitted to Contest Wall!";
    } catch (error) {
      LC.showToast(`Couldn't reach the Live Wall (${error.message}). Check your connection.`, "error");
    } finally {
      setTimeout(() => {
        btn.disabled = false;
        btn.textContent = label;
      }, 3500);
    }
  });

  // ---------------------------------------------------------------- PWA (Stage 6)

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  // ---------------------------------------------------------------- Quick Gemini key field on the Scan screen

  const quickKey = $("quick-key-input");
  if (quickKey) {
    quickKey.value = localStorage.getItem("apiKey") || "";
    const settingsKey = $("api-key-input");
    $("quick-key-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const key = quickKey.value.trim();
      if (key && !/^AIza[0-9A-Za-z_-]{20,}$/.test(key)) {
        $("quick-key-status").textContent = "That doesn't look like a Gemini key (it starts with AIza).";
        return;
      }
      if (key) localStorage.setItem("apiKey", key);
      else localStorage.removeItem("apiKey");
      if (settingsKey) settingsKey.value = key;
      $("quick-key-status").textContent = key ? "Saved on this phone. Scans use your key first." : "Removed. Scans use Catchy's shared AI.";
      LC.showToast(key ? "Gemini key saved." : "Gemini key removed.", "success");
    });
  }

  // ---------------------------------------------------------------- Ask Saqr (AI agent, /api/agent)

  const agentLog = $("agent-log");
  const agentHistory = [];
  const TOOL_LABEL = { my_leads: ["🔍", "Searched your leads"], search_people: ["🦅", "Searched people here"], lead_stats: ["📊", "Counted your leads"] };
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text != null ? { textContent: text } : {});
  function scrollDown() { agentLog.scrollTo({ top: agentLog.scrollHeight, behavior: "smooth" }); }
  function richText(node, text) {
    const clean = String(text || "").replace(/(^|\s)\*(?!\*)([^*\n]+)\*(?!\*)/g, "$1$2").replace(/^\s*[*-]\s+/gm, "• ");
    clean.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) node.append(el("strong", "", part.slice(2, -2)));
      else node.append(document.createTextNode(part));
    });
  }
  function row(who) {
    $("agent-empty")?.remove();
    const r = el("div", `agent-row ${who}`);
    if (who === "bot") r.append(Object.assign(el("span", "agent-mini saqr-anim"), { ariaHidden: "true" }));
    agentLog.append(r);
    return r;
  }
  function toolCard(step) {
    const [icon, label] = TOOL_LABEL[step.tool] || ["🔧", step.tool];
    const out = step.output || {};
    const card = el("div", "agent-tool");
    const head = el("div", "agent-tool-head");
    head.append(el("span", "agent-tool-icon", icon), el("span", "agent-tool-label", label));
    if ("count" in out) head.append(el("span", "agent-tool-count", `${out.count} found`));
    if ("total" in out) head.append(el("span", "agent-tool-count", `${out.total} total`));
    card.append(head);
    const people = out.leads || out.people || [];
    people.slice(0, 3).forEach((p) => {
      const mini = el("div", "agent-lead");
      mini.append(el("span", "agent-lead-dot", (p.name || p.company || "?").trim().charAt(0).toUpperCase()));
      const txt = el("div", "agent-lead-txt");
      txt.append(el("strong", "", p.name || p.company || "Unnamed"), el("span", "", [p.jobTitle || p.title, p.company].filter(Boolean).join(" · ")));
      mini.append(txt);
      if (p.tag) mini.append(el("span", `agent-tag tag-${String(p.tag).toLowerCase()}`, p.tag));
      else if (p.verified) mini.append(el("span", "agent-tag tag-ok", "✓ Google"));
      card.append(mini);
    });
    if (out.byTag) {
      const tags = el("div", "agent-stats");
      Object.entries(out.byTag).forEach(([k, v]) => tags.append(el("span", `agent-tag tag-${k.toLowerCase()}`, `${k} ${v}`)));
      card.append(tags);
    }
    return card;
  }
  async function agentAsk(question) {
    if (!question.trim()) return;
    const me = row("me");
    me.append(el("div", "agent-bubble", question));
    agentHistory.push({ role: "user", content: question });
    const bot = row("bot");
    const typing = el("div", "agent-bubble agent-typing");
    typing.append(el("i"), el("i"), el("i"));
    bot.append(typing);
    scrollDown();
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: agentHistory, leads: LC.loadLeads() }),
      });
      const data = await response.json().catch(() => ({}));
      typing.remove();
      if (!response.ok) throw new Error(data.error || `Saqr hit an error (${response.status})`);
      const col = el("div", "agent-col");
      (data.steps || []).forEach((step) => col.append(toolCard(step)));
      const bubble = el("div", "agent-bubble");
      richText(bubble, data.text || "(no answer)");
      col.append(bubble);
      bot.append(col);
      agentHistory.push({ role: "assistant", content: data.text || "" });
    } catch (error) {
      typing.remove();
      bot.append(el("div", "agent-bubble agent-error", error.message));
    }
    scrollDown();
  }
  // Opens on tap (pointerup) and click, whichever arrives first.
  let agentOpenedAt = 0;
  const openAgent = (event) => {
    event?.preventDefault?.();
    if (Date.now() - agentOpenedAt < 400) return;
    agentOpenedAt = Date.now();
    $("agent-sheet").classList.remove("hidden");
  };
  $("agent-fab").addEventListener("pointerup", openAgent);
  $("agent-fab").addEventListener("click", openAgent);
  $("agent-close").addEventListener("click", () => $("agent-sheet").classList.add("hidden"));
  $("agent-sheet").addEventListener("click", (event) => {
    if (event.target === $("agent-sheet")) $("agent-sheet").classList.add("hidden");
  });
  $("agent-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("agent-input");
    const q = input.value;
    input.value = "";
    agentAsk(q);
  });
  document.querySelectorAll(".agent-chip").forEach((chip) =>
    chip.addEventListener("click", () => agentAsk(chip.querySelector("span")?.textContent || chip.textContent))
  );

  // ---------------------------------------------------------------- First run

  window.I18N.apply();
  document.addEventListener("click", (event) => {
    if (event.target.closest(".lang-btn")) {
      renderMe();
      LC.renderLeads();
    }
  });

  (async () => {
    await loadMe();
    const params = new URLSearchParams(location.search);
    const signin = params.get("signin");
    if (signin) history.replaceState(null, "", location.pathname);
    if (signin === "ok" && me.signedIn) {
      // Back from Google: your card is pre-filled; add company and title, then save.
      await openOnboarding(4);
      if (!$("profile-name").value) $("profile-name").value = me.user.name || "";
      if (!$("profile-email").value) $("profile-email").value = me.user.email || "";
      googlePicture = me.user.picture || googlePicture;
      LC.showToast(`Signed in as ${me.user.email}`, "success");
      $("profile-company").focus();
      return;
    }
    if (signin === "failed") LC.showToast("Google sign-in didn't complete. Try again or type your card.", "error");
    const done = await DB.getMeta("onboarded").catch(() => true);
    if (!done) openOnboarding(signin === "cancelled" ? 4 : 0);
  })();
  renderMe();
})();
