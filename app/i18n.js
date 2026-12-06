// Lead Catcher UI languages: English, Arabic (right to left), Hindi, Russian.
window.I18N = (() => {
  const STRINGS = {
    en: {
      "nav.scan": "Scan", "nav.leads": "My Leads", "nav.me": "My Card", "nav.settings": "Settings",
      "scan.title": "Capture a Business Card", "scan.subtitle": "Snap a photo of a GITEX contact card or upload one from your device.",
      "scan.camera": "Scan a Card", "scan.upload": "Upload Photo", "scan.nfc": "Tap an NFC Card",
      "leads.title": "My Leads", "leads.triage": "Swipe to Triage", "leads.people": "Swipe People Here",
      "leads.emptyTitle": "No leads captured yet", "leads.emptyText": "Scan your first business card at GITEX to save contacts here.",
      "leads.emptyBtn": "📷 Scan Your First Card", "leads.search": "Search name, company, email, notes…",
      "leads.export": "Export", "leads.csv": "Download CSV", "leads.vcf": "Download vCards",
      "review.title": "Review Lead", "review.save": "Save Lead", "review.discard": "Discard", "review.delete": "Delete Lead",
      "review.notes": "📍 Where we met / Notes", "review.priority": "Priority",
      "field.name": "Name", "field.jobTitle": "Job Title", "field.company": "Company", "field.email": "Email", "field.phone": "Phone",
      "triage.title": "Triage", "triage.back": "← Leads", "triage.doneTitle": "All caught up", "triage.doneText": "Your Hot leads are at the top of My Leads.",
      "triage.doneBtn": "View My Leads", "triage.legend": "← Cold · ↑ Warm · Hot →", "people.legend": "← Pass · Save as lead →",
      "me.title": "My Card", "me.nfc": "Write My Card to an NFC Tag", "me.share": "Share My Card", "me.edit": "Edit Profile",
      "settings.title": "Settings", "settings.save": "Save Settings", "settings.remove": "Remove Key", "settings.language": "Language",
      "onb.skip": "Skip", "onb.next": "Next", "onb.finish": "Let's go!",
      "onb.0.title": "Hey! I'm Saqr 🦅", "onb.0.text": "I catch every lead at GITEX. Pick your language and let's fly.",
      "onb.1.title": "Snap any card", "onb.1.text": "English or Arabic. Gemini AI reads it and fills in the contact for you.",
      "onb.2.title": "Tap an NFC card", "onb.2.text": "Hold a smart card to your phone. The lead lands in one tap.",
      "onb.3.title": "Swipe to rank", "onb.3.text": "Right is Hot 🔥, left is Cold ❄️, up is Warm ☀️. Swipe through the people here too.",
      "onb.4.title": "Your card, in seconds", "onb.4.text": "Continue with Google, or type it in. People can then tap and save you.",
    },
    ar: {
      "nav.scan": "مسح", "nav.leads": "عملائي", "nav.me": "بطاقتي", "nav.settings": "الإعدادات",
      "scan.title": "التقط بطاقة عمل", "scan.subtitle": "صوّر بطاقة جهة اتصال في جيتكس أو ارفعها من جهازك.",
      "scan.camera": "امسح بطاقة", "scan.upload": "رفع صورة", "scan.nfc": "المس بطاقة NFC",
      "leads.title": "عملائي المحتملون", "leads.triage": "اسحب للتصنيف", "leads.people": "تصفّح الحاضرين",
      "leads.emptyTitle": "لا يوجد عملاء بعد", "leads.emptyText": "امسح أول بطاقة عمل في جيتكس لحفظ جهات الاتصال هنا.",
      "leads.emptyBtn": "📷 امسح أول بطاقة", "leads.search": "ابحث بالاسم أو الشركة أو البريد…",
      "leads.export": "تصدير", "leads.csv": "تنزيل CSV", "leads.vcf": "تنزيل vCard",
      "review.title": "مراجعة العميل", "review.save": "حفظ العميل", "review.discard": "تجاهل", "review.delete": "حذف العميل",
      "review.notes": "📍 أين التقينا / ملاحظات", "review.priority": "الأولوية",
      "field.name": "الاسم", "field.jobTitle": "المسمى الوظيفي", "field.company": "الشركة", "field.email": "البريد الإلكتروني", "field.phone": "الهاتف",
      "triage.title": "التصنيف", "triage.back": "→ العملاء", "triage.doneTitle": "انتهيت من الكل", "triage.doneText": "العملاء الأهم في أعلى القائمة.",
      "triage.doneBtn": "عرض عملائي", "triage.legend": "بارد ← · ↑ دافئ · → ساخن", "people.legend": "تخطٍّ ← · → حفظ كعميل",
      "me.title": "بطاقتي", "me.nfc": "اكتب بطاقتي على شريحة NFC", "me.share": "شارك بطاقتي", "me.edit": "تعديل الملف",
      "settings.title": "الإعدادات", "settings.save": "حفظ الإعدادات", "settings.remove": "إزالة المفتاح", "settings.language": "اللغة",
      "onb.skip": "تخطي", "onb.next": "التالي", "onb.finish": "هيا بنا!",
      "onb.0.title": "مرحباً! أنا صقر 🦅", "onb.0.text": "ألتقط كل عميل في جيتكس. اختر لغتك ولننطلق.",
      "onb.1.title": "صوّر أي بطاقة", "onb.1.text": "بالعربية أو الإنجليزية. يقرأها Gemini ويملأ البيانات لك.",
      "onb.2.title": "المس بطاقة NFC", "onb.2.text": "قرّب البطاقة الذكية من هاتفك ويُحفظ العميل بلمسة.",
      "onb.3.title": "اسحب للتصنيف", "onb.3.text": "يمين ساخن 🔥، يسار بارد ❄️، أعلى دافئ ☀️. وتصفّح الحاضرين أيضاً.",
      "onb.4.title": "بطاقتك في ثوانٍ", "onb.4.text": "تابع مع Google أو اكتبها بنفسك، ليحفظك الآخرون بلمسة.",
    },
    hi: {
      "nav.scan": "स्कैन", "nav.leads": "मेरी लीड्स", "nav.me": "मेरा कार्ड", "nav.settings": "सेटिंग्स",
      "scan.title": "बिज़नेस कार्ड कैप्चर करें", "scan.subtitle": "GITEX कॉन्टैक्ट कार्ड की फोटो लें या डिवाइस से अपलोड करें।",
      "scan.camera": "कार्ड स्कैन करें", "scan.upload": "फोटो अपलोड करें", "scan.nfc": "NFC कार्ड टैप करें",
      "leads.title": "मेरी लीड्स", "leads.triage": "स्वाइप करके छाँटें", "leads.people": "यहाँ मौजूद लोग",
      "leads.emptyTitle": "अभी कोई लीड नहीं", "leads.emptyText": "GITEX में पहला बिज़नेस कार्ड स्कैन करें, संपर्क यहाँ सेव होंगे।",
      "leads.emptyBtn": "📷 पहला कार्ड स्कैन करें", "leads.search": "नाम, कंपनी, ईमेल खोजें…",
      "leads.export": "एक्सपोर्ट", "leads.csv": "CSV डाउनलोड", "leads.vcf": "vCard डाउनलोड",
      "review.title": "लीड जाँचें", "review.save": "लीड सेव करें", "review.discard": "हटाएँ", "review.delete": "लीड डिलीट करें",
      "review.notes": "📍 कहाँ मिले / नोट्स", "review.priority": "प्राथमिकता",
      "field.name": "नाम", "field.jobTitle": "पद", "field.company": "कंपनी", "field.email": "ईमेल", "field.phone": "फ़ोन",
      "triage.title": "छँटाई", "triage.back": "← लीड्स", "triage.doneTitle": "सब हो गया", "triage.doneText": "आपकी Hot लीड्स सबसे ऊपर हैं।",
      "triage.doneBtn": "मेरी लीड्स देखें", "triage.legend": "← Cold · ↑ Warm · Hot →", "people.legend": "← छोड़ें · लीड सेव करें →",
      "me.title": "मेरा कार्ड", "me.nfc": "मेरा कार्ड NFC टैग पर लिखें", "me.share": "मेरा कार्ड शेयर करें", "me.edit": "प्रोफ़ाइल बदलें",
      "settings.title": "सेटिंग्स", "settings.save": "सेटिंग्स सेव करें", "settings.remove": "की हटाएँ", "settings.language": "भाषा",
      "onb.skip": "छोड़ें", "onb.next": "आगे", "onb.finish": "चलो शुरू करें!",
      "onb.0.title": "हाय! मैं सक़्र हूँ 🦅", "onb.0.text": "मैं GITEX की हर लीड पकड़ता हूँ। भाषा चुनें और उड़ चलें।",
      "onb.1.title": "कोई भी कार्ड खींचें", "onb.1.text": "अंग्रेज़ी या अरबी। Gemini AI पढ़कर संपर्क भर देता है।",
      "onb.2.title": "NFC कार्ड टैप करें", "onb.2.text": "स्मार्ट कार्ड फ़ोन से लगाएँ, लीड एक टैप में सेव।",
      "onb.3.title": "स्वाइप करके रैंक करें", "onb.3.text": "दाएँ Hot 🔥, बाएँ Cold ❄️, ऊपर Warm ☀️। यहाँ मौजूद लोगों को भी स्वाइप करें।",
      "onb.4.title": "आपका कार्ड, सेकंडों में", "onb.4.text": "Google से जारी रखें या खुद भरें, ताकि लोग टैप करके आपको सेव करें।",
    },
    ru: {
      "nav.scan": "Скан", "nav.leads": "Мои лиды", "nav.me": "Моя визитка", "nav.settings": "Настройки",
      "scan.title": "Сканируйте визитку", "scan.subtitle": "Сфотографируйте визитку на GITEX или загрузите фото с устройства.",
      "scan.camera": "Сканировать визитку", "scan.upload": "Загрузить фото", "scan.nfc": "Приложить NFC-карту",
      "leads.title": "Мои лиды", "leads.triage": "Сортировать свайпом", "leads.people": "Люди рядом",
      "leads.emptyTitle": "Лидов пока нет", "leads.emptyText": "Отсканируйте первую визитку на GITEX, и контакт появится здесь.",
      "leads.emptyBtn": "📷 Сканировать первую визитку", "leads.search": "Имя, компания, почта, заметки…",
      "leads.export": "Экспорт", "leads.csv": "Скачать CSV", "leads.vcf": "Скачать vCard",
      "review.title": "Проверка лида", "review.save": "Сохранить лид", "review.discard": "Отменить", "review.delete": "Удалить лид",
      "review.notes": "📍 Где познакомились / Заметки", "review.priority": "Приоритет",
      "field.name": "Имя", "field.jobTitle": "Должность", "field.company": "Компания", "field.email": "Почта", "field.phone": "Телефон",
      "triage.title": "Сортировка", "triage.back": "← Лиды", "triage.doneTitle": "Всё разобрано", "triage.doneText": "Горячие лиды теперь вверху списка.",
      "triage.doneBtn": "Мои лиды", "triage.legend": "← Холодный · ↑ Тёплый · Горячий →", "people.legend": "← Пропустить · Сохранить →",
      "me.title": "Моя визитка", "me.nfc": "Записать визитку на NFC-метку", "me.share": "Поделиться визиткой", "me.edit": "Изменить профиль",
      "settings.title": "Настройки", "settings.save": "Сохранить", "settings.remove": "Удалить ключ", "settings.language": "Язык",
      "onb.skip": "Пропустить", "onb.next": "Далее", "onb.finish": "Поехали!",
      "onb.0.title": "Привет! Я Сакр 🦅", "onb.0.text": "Ловлю каждый лид на GITEX. Выберите язык — и вперёд.",
      "onb.1.title": "Снимите любую визитку", "onb.1.text": "Английский или арабский. Gemini прочитает и заполнит контакт.",
      "onb.2.title": "Приложите NFC-карту", "onb.2.text": "Поднесите смарт-карту к телефону — лид сохранится в одно касание.",
      "onb.3.title": "Свайп для оценки", "onb.3.text": "Вправо — горячий 🔥, влево — холодный ❄️, вверх — тёплый ☀️. Листайте и людей рядом.",
      "onb.4.title": "Ваша визитка за секунды", "onb.4.text": "Войдите через Google или заполните сами, чтобы вас сохраняли одним касанием.",
    },
  };

  const LANGS = ["en", "ar", "hi", "ru"];
  let lang = LANGS.includes(localStorage.getItem("lang")) ? localStorage.getItem("lang") : "en";

  function t(key) {
    return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
  }

  function apply(root = document) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    root.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
    root.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
    root.querySelectorAll(".lang-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.lang === lang));
  }

  function set(next) {
    if (!LANGS.includes(next)) return;
    lang = next;
    localStorage.setItem("lang", lang);
    apply();
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest(".lang-btn");
    if (btn) set(btn.dataset.lang);
  });

  return { t, apply, set, get: () => lang };
})();
