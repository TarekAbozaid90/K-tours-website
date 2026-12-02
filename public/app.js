(() => {
  const cfg = window.KTOURS_CONFIG || {};
  const waNumber = cfg.WHATSAPP_NUMBER || "201009494068";
  const translations = {
    en: {
      announcement:"Private guided experiences across Egypt · English & Chinese",navAbout:"About",navExperiences:"Experiences",navPlaces:"Destinations",navGallery:"Gallery",navReviews:"Reviews",navContact:"Contact",navCta:"Plan your trip",
      heroEyebrow:"PRIVATE GUIDED EXPERIENCES · EGYPT",heroTitle:"Egypt is more than a destination.<br><em>It's a story waiting to be told.</em>",heroText:"Discover the places, people and stories behind Egypt's extraordinary heritage with Mohamed Kataif — your local guide to a more meaningful journey.",heroPrimary:"Plan your private tour",heroSecondary:"Explore experiences",trustYears:"Years of experience",trustLanguages:"Languages: English & Chinese",trustPrivate:"Personal attention",heroSide:"HISTORY · CULTURE · CONNECTION",scroll:"SCROLL TO DISCOVER",stripLabel:"THE K-TOURS APPROACH",stripText:"Go beyond the guidebook. Explore Egypt through its layers of history, living traditions and the stories that connect them.",
      aboutEyebrow:"MEET YOUR GUIDE",aboutTitle:"The story matters<br>as much as the <em>place.</em>",aboutLead:"I'm Mohamed Saeed Kataif, known as Mohamed Kataif. I help visitors from around the world experience Egypt with context, care and genuine local insight.",aboutBody:"With a degree in Tour Guiding from Helwan University and more than a decade in tourism, I bring Egypt's Pharaonic, Islamic, Coptic and cultural heritage to life — at a pace that feels right for you.",aboutCaption:"A PERSONAL CONNECTION TO EGYPT",credentialEducation:"Tour Guiding Graduate",credentialEducationSub:"Faculty of Tourism & Hotels Management · Helwan University",credentialExperience:"Experienced Tour Guide & Interpreter",credentialExperienceSub:"Private tours, international guests and VIP / diplomatic clients",credentialLanguages:"English & Chinese",credentialLanguagesSub:"Professional communication for international visitors",aboutLink:"Let's plan your Egypt story",
      experienceEyebrow:"SEE EGYPT YOUR WAY",experienceTitle:"Choose the journey.<br><em>I'll bring the stories.</em>",experienceIntro:"From world-famous monuments to quiet corners full of character, shape a day around what fascinates you.",expAncient:"Ancient Egypt",expAncientText:"Pyramids, temples, tombs and the world of the pharaohs.",expIslamic:"Islamic Cairo",expIslamicText:"Mosques, medieval streets and the art of old Cairo.",expCoptic:"Coptic Cairo",expCopticText:"Churches, sacred landmarks and centuries of faith.",expMuseums:"Museums & collections",expMuseumsText:"Discover the objects and details that make history tangible.",expCulture:"Culture & the Nile",expCultureText:"Local life, traditional crafts, river scenes and regional stories.",expNature:"Red Sea & nature",expNatureText:"Coastal escapes, desert landscapes, mountains and oasis life.",
      placesEyebrow:"PLACES THAT STAY WITH YOU",placesTitle:"A country of many<br><em>worlds to discover.</em>",placesIntro:"Explore a few of the journeys we can build together. Every itinerary is flexible and can be tailored to your interests, time and travel style.",tagAncient:"ANCIENT WONDERS",tagPharaohs:"LAND OF THE PHARAOHS",tagIslamic:"ISLAMIC HERITAGE",tagCoptic:"COPTIC HERITAGE",tagMuseums:"MUSEUMS & ART",tagCulture:"CULTURE & NATURE",tagNature:"NATURE & ADVENTURE",tagOasis:"WESTERN DESERT",placeOasis:"Siwa & Western Desert",placeOasisText:"Salt lakes, palm groves, desert landscapes and oasis traditions.",placeGiza:"Giza & Saqqara",placeGizaText:"The pyramids, the Sphinx and the origins of monumental Egypt.",placeLuxor:"Luxor & Aswan",placeLuxorText:"Monumental temples, royal tombs and the timeless Nile.",placeIslamic:"Historic Cairo",placeIslamicText:"Al-Muizz Street, great mosques, markets and old-city lanes.",placeCoptic:"Coptic Cairo",placeCopticText:"A remarkable district of churches, history and heritage.",placeMuseums:"Museums of Egypt",placeMuseumsText:"From the Grand Egyptian Museum to regional collections.",placeCulture:"Alexandria & beyond",placeCultureText:"Mediterranean stories, Nubian traditions and more.",placeNature:"Red Sea & Sinai",placeNatureText:"Coral coastlines, sea life, desert scenery and mountain landscapes.",officialLabel:"OFFICIAL EGYPT TRAVEL & HERITAGE RESOURCES",placesFootnote:"These are starting points, not fixed packages. Tell me what interests you and we'll shape the route together.",quote:"The best way to understand a place is to listen to the stories it has been carrying for centuries.",
      galleryEyebrow:"A VISUAL JOURNEY",galleryTitle:"Moments from<br><em>the journey.</em>",galleryIntro:"A real glimpse of Egypt and the people who explored it with K-tours. More guest photographs can be added from the private dashboard.",galleryNote:"REAL PLACES · REAL GUEST MOMENTS",galleryCaption1:"Historic Cairo",galleryCaption2:"Coptic Heritage",galleryCaption3:"Philae Temple · Aswan",galleryCaption4:"Saqqara · Ancient Egypt",galleryCaption5:"Guests & Memories · Giza",galleryAdminHint:"Once the site is connected to its gallery dashboard, you can add, organize and remove photos without editing the website code.",
      reviewsEyebrow:"GUEST EXPERIENCES",reviewsTitle:"Your story is part<br>of <em>my journey.</em>",reviewsIntro:"Have you explored Egypt with me? Share a few words about your experience. You can also add photographs from your trip.",reviewTrustText:"Every review is checked before it appears publicly.",reviewsEmptyTitle:"Be the first to share your experience.",reviewsEmptyText:"Guest reviews will appear here after approval.",reviewFormEyebrow:"LEAVE A REVIEW",requiredFields:"* Required fields",labelName:"Your name *",labelCountry:"Country",labelRating:"Your rating *",labelReview:"Your experience *",labelPhotos:"Add photos (optional)",photosHint:"Up to 2 images · JPG, PNG or WebP · 3 MB each",submitReview:"Submit your review",reviewPrivacy:"Your review is submitted for moderation. It will only be visible on the website after approval.",reviewConsent:"I agree that my review and selected photos may be published on this website.",
      contactEyebrow:"LET'S MAKE IT PERSONAL",contactTitle:"Your Egypt story<br><em>starts with a conversation.</em>",contactIntro:"Tell me when you're visiting, what you'd love to discover and how you like to travel. We'll take it from there.",contactName:"Your name *",contactEmail:"Email address",contactPhone:"WhatsApp / phone *",contactTravelers:"Number of travellers",contactDate:"Travel date / period",contactInterests:"What would you like to explore?",contactLanguage:"Preferred language",contactMessage:"A little more about your plans",contactSubmit:"Save request & continue to WhatsApp",contactLocation:"Cairo, Egypt",footerText:"Discover Egypt with curiosity. Leave with stories.",footerMade:"Made for meaningful journeys through Egypt.",backTop:"Back to top ↑",
      localSaved:"Could not connect to the K-tours server. Please try again later.",sentForApproval:"Thank you! Your review has been sent for approval.",ratingRequired:"Please choose a star rating.",reviewError:"Something went wrong. Please try again or contact me on WhatsApp.",photosLimit:"Please choose no more than 2 photos, up to 3 MB each.",photoType:"Please upload JPG, PNG or WebP images only.",
    },
    ar: {
      announcement:"رحلات خاصة في أنحاء مصر · الإنجليزية والصينية",navAbout:"عنّي",navExperiences:"التجارب",navPlaces:"الوجهات",navGallery:"معرض الصور",navReviews:"آراء العملاء",navContact:"تواصل معي",navCta:"خطط رحلتك",
      heroEyebrow:"جولات سياحية خاصة · مصر",heroTitle:"مصر مش مجرد وجهة سياحية.<br><em>دي حكاية تستاهل تتعاش.</em>",heroText:"اكتشف الأماكن والناس والحكايات اللي ورا تراث مصر الاستثنائي مع محمد قطايف — مرشدك المحلي لتجربة أعمق وأقرب لروح البلد.",heroPrimary:"خطط لجولتك الخاصة",heroSecondary:"اكتشف التجارب",trustYears:"سنوات من الخبرة",trustLanguages:"اللغات: الإنجليزية والصينية",trustPrivate:"اهتمام شخصي",heroSide:"تاريخ · ثقافة · تواصل",scroll:"انزل واكتشف",stripLabel:"أسلوب K-TOURS",stripText:"خلّي تجربتك أبعد من الكتب والأدلة السياحية. اكتشف طبقات التاريخ والتقاليد الحية والحكايات اللي بتربطهم ببعض.",
      aboutEyebrow:"تعرّف على مرشدك",aboutTitle:"الحكاية مهمة<br>زي <em>المكان بالظبط.</em>",aboutLead:"أنا محمد سعيد قطايف، المعروف باسم محمد قطايف. بساعد الزوار من كل أنحاء العالم يكتشفوا مصر بفهم واهتمام ومعرفة حقيقية من قلب البلد.",aboutBody:"معايا بكالوريوس إرشاد سياحي من جامعة حلوان وخبرة أكتر من عشر سنين في مجال السياحة، وبقدّم التراث الفرعوني والإسلامي والقبطي والثقافي بطريقة تناسب اهتماماتك وإيقاع رحلتك.",aboutCaption:"علاقة شخصية بتاريخ مصر",credentialEducation:"خريج إرشاد سياحي",credentialEducationSub:"كلية السياحة وإدارة الفنادق · جامعة حلوان",credentialExperience:"مرشد سياحي ومترجم بخبرة",credentialExperienceSub:"جولات خاصة، زوار من جنسيات مختلفة وعملاء VIP ودبلوماسيون",credentialLanguages:"الإنجليزية والصينية",credentialLanguagesSub:"تواصل مهني مع الزوار من مختلف أنحاء العالم",aboutLink:"يلا نخطط حكايتك في مصر",
      experienceEyebrow:"اكتشف مصر بطريقتك",experienceTitle:"اختار الرحلة.<br><em>وأنا أحكيلك الحكاية.</em>",experienceIntro:"من أشهر المعالم الأثرية لحد الأماكن الهادية المليانة تفاصيل، نقدر نصمم يوم على حسب الحاجات اللي تهمك.",expAncient:"مصر القديمة",expAncientText:"الأهرامات والمعابد والمقابر وعالم الفراعنة.",expIslamic:"القاهرة الإسلامية",expIslamicText:"المساجد والشوارع التاريخية وفنون القاهرة القديمة.",expCoptic:"القاهرة القبطية",expCopticText:"الكنائس والمعالم الروحية وحكايات قرون من التاريخ.",expMuseums:"المتاحف والمقتنيات",expMuseumsText:"اكتشف القطع والتفاصيل اللي بتخلّي التاريخ ملموس.",expCulture:"الثقافة والنيل",expCultureText:"الحياة المحلية والحرف التقليدية ومشاهد النيل وحكايات الأقاليم.",expNature:"البحر الأحمر والطبيعة",expNatureText:"شواطئ مميزة وصحاري وجبال وواحات مصر.",
      placesEyebrow:"أماكن بتفضل في الذاكرة",placesTitle:"بلد مليانة عوالم<br><em>مختلفة تستكشفها.</em>",placesIntro:"دي مجموعة من الرحلات اللي نقدر نبنيها سوا. كل برنامج مرن وممكن يتظبط حسب اهتماماتك ووقتك وطريقة سفرك.",tagAncient:"عجائب العالم القديم",tagPharaohs:"أرض الفراعنة",tagIslamic:"التراث الإسلامي",tagCoptic:"التراث القبطي",tagMuseums:"متاحف وفنون",tagCulture:"ثقافة وطبيعة",tagNature:"طبيعة ومغامرات",tagOasis:"الصحراء الغربية",placeOasis:"واحة سيوة والصحراء الغربية",placeOasisText:"بحيرات الملح وبساتين النخيل والمناظر الصحراوية وتقاليد الواحات.",placeGiza:"الجيزة وسقارة",placeGizaText:"الأهرامات وأبو الهول وبدايات العمارة المصرية الضخمة.",placeLuxor:"الأقصر وأسوان",placeLuxorText:"معابد عظيمة ومقابر ملوك والنيل الخالد.",placeIslamic:"القاهرة التاريخية",placeIslamicText:"شارع المعز والمساجد الكبيرة والأسواق والحارات القديمة.",placeCoptic:"القاهرة القبطية",placeCopticText:"منطقة مميزة من الكنائس والتاريخ والتراث.",placeMuseums:"متاحف مصر",placeMuseumsText:"من المتحف المصري الكبير لمجموعات المتاحف في المحافظات.",placeCulture:"الإسكندرية وما حولها",placeCultureText:"حكايات البحر المتوسط والتقاليد النوبية وتجارب تانية كتير.",placeNature:"البحر الأحمر وسيناء والواحات",placeNatureText:"شواطئ وشعاب مرجانية وصحاري وجبال وثقافة الواحات.",officialLabel:"مصادر رسمية للسياحة والتراث في مصر",placesFootnote:"دي مجرد نقاط بداية مش برامج ثابتة. احكيلي إيه اللي يهمك ونصمم خط السير سوا.",quote:"أحسن طريقة تفهم بيها المكان إنك تسمع الحكايات اللي شايلها من مئات السنين.",
      galleryEyebrow:"رحلة بالصور",galleryTitle:"لحظات من<br><em>رحلتك في مصر.</em>",galleryIntro:"دي لمحات حقيقية من مصر ومن الضيوف اللي عاشوا التجربة مع K-tours. وتقدر تضيف صور جديدة من لوحة الإدارة.",galleryNote:"أماكن حقيقية · ذكريات حقيقية",galleryCaption1:"القاهرة التاريخية",galleryCaption2:"التراث القبطي",galleryCaption3:"معبد فيلة · أسوان",galleryCaption4:"سقارة · مصر القديمة",galleryCaption5:"ضيوف وذكريات · الجيزة",galleryAdminHint:"بعد ربط الموقع بلوحة إدارة المعرض، هتقدر تضيف الصور وترتبها وتحذفها من غير ما تعدّل كود الموقع.",
      reviewsEyebrow:"تجارب الزوار",reviewsTitle:"حكايتك جزء<br>من <em>رحلتي.</em>",reviewsIntro:"هل زرت مصر معايا؟ شاركنا رأيك في التجربة. وتقدر كمان تضيف صور من رحلتك.",reviewTrustText:"كل التقييمات بتتراجع قبل ظهورها للعامة.",reviewsEmptyTitle:"كن أول من يشارك تجربته.",reviewsEmptyText:"آراء العملاء هتظهر هنا بعد الموافقة عليها.",reviewFormEyebrow:"اكتب تقييمك",requiredFields:"* خانات مطلوبة",labelName:"اسمك *",labelCountry:"البلد",labelRating:"تقييمك *",labelReview:"احكيلنا عن تجربتك *",labelPhotos:"أضف صور (اختياري)",photosHint:"حتى صورتين · JPG أو PNG أو WebP · بحد أقصى 3 ميجا للصورة",submitReview:"إرسال التقييم",reviewPrivacy:"تقييمك هيتبعت للمراجعة، ومش هيظهر على الموقع إلا بعد الموافقة عليه.",reviewConsent:"أوافق على نشر تقييمي والصور اللي اخترت إضافتها على الموقع.",
      contactEyebrow:"خلّي الرحلة على مزاجك",contactTitle:"حكايتك في مصر<br><em>بتبدأ بمحادثة.</em>",contactIntro:"قولّي هتزور مصر إمتى، وإيه الأماكن اللي نفسك تكتشفها، وبتحب تسافر إزاي. ومن هنا نبدأ نرتب التفاصيل.",contactName:"اسمك *",contactEmail:"البريد الإلكتروني",contactPhone:"رقم واتساب / الهاتف *",contactTravelers:"عدد المسافرين",contactDate:"ميعاد أو فترة الزيارة",contactInterests:"تحب تستكشف إيه؟",contactLanguage:"اللغة المفضلة",contactMessage:"تفاصيل أكتر عن خططك",contactSubmit:"احفظ الطلب وكمل على واتساب",contactLocation:"القاهرة، مصر",footerText:"اكتشف مصر بفضول، وارجع منها بحكايات.",footerMade:"رحلات بمعنى وتجارب حقيقية في مصر.",backTop:"العودة للأعلى ↑",
      localSaved:"تعذر الاتصال بسيرفر K-tours. حاول مرة تانية بعد شوية.",sentForApproval:"شكرًا ليك! تم إرسال تقييمك للمراجعة.",ratingRequired:"من فضلك اختار عدد النجوم.",reviewError:"حصلت مشكلة. حاول تاني أو تواصل معايا على واتساب.",photosLimit:"من فضلك اختار صورتين بحد أقصى، وكل صورة 3 ميجا أو أقل.",photoType:"ارفع صور JPG أو PNG أو WebP فقط."
    }
  };

  let lang = localStorage.getItem("ktours-lang") || "en";
  let currentGalleryItems = null;
  const applyLanguage = (next) => {
    lang = next;
    localStorage.setItem("ktours-lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.body.classList.toggle("lang-ar", lang === "ar");
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.dataset.i18n;
      if (translations[lang][key]) el.innerHTML = translations[lang][key];
    });
    document.querySelectorAll(".lang-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.lang === lang));
  };
  document.querySelectorAll(".lang-btn").forEach(btn => btn.addEventListener("click", () => { applyLanguage(btn.dataset.lang); renderVisitorConsent(); if (Array.isArray(currentGalleryItems)) renderGallery(currentGalleryItems); }));
  applyLanguage(lang);
  document.getElementById("year").textContent = new Date().getFullYear();

  const navToggle = document.getElementById("navToggle");
  const mainNav = document.getElementById("mainNav");
  navToggle?.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });
  mainNav?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    mainNav.classList.remove("open"); navToggle?.setAttribute("aria-expanded", "false");
  }));

  const galleryGrid = document.getElementById("galleryGrid");

  const safeText = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const renderGallery = (items) => {
    // Once the admin-managed gallery is available, it becomes the single source
    // of truth for both the original starter photographs and later uploads.
    if (!Array.isArray(items)) return;
    currentGalleryItems = items;
    if (!items.length) {
      galleryGrid.innerHTML = `<p class="empty-reviews">${lang === "ar" ? "سيتم إضافة صور جديدة قريبًا." : "New photographs will be added soon."}</p>`;
      return;
    }
    galleryGrid.innerHTML = items.map((item, i) => {
      const displayTitle = lang === "ar" ? (item.title_ar || item.title) : item.title;
      return `
      <figure class="gallery-tile ${i === 0 ? "gallery-tile-tall" : ""}" data-managed-gallery>
        <img src="${safeText(item.image_url)}" alt="${safeText(displayTitle || "K-tours gallery photograph")}" data-lightbox-title="${safeText(displayTitle || "K-tours journey")}" data-photo-description="${safeText(item.category || "K-tours guest and destination photograph")}" loading="lazy" decoding="async">
        <figcaption><span>${safeText(displayTitle || "K-tours journey")}</span><small>${String(i+1).padStart(2,"0")}</small></figcaption>
      </figure>`;
    }).join("");
  };
  const loadPublicContent = async () => {
    try {
      const response = await fetch("/api/public/gallery", { headers:{"Accept":"application/json"} });
      if (!response.ok) throw new Error("Could not load gallery");
      const result = await response.json();
      renderGallery(result.gallery || []);
    } catch (error) { console.warn("Public gallery could not be loaded.", error); }
  };
    loadPublicContent();

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    const tourSlug = new URLSearchParams(location.search).get("tour");
    const choices = {"giza-pyramids":"Ancient Egypt","luxor-aswan":"Luxor & Aswan","historic-cairo":"Islamic Cairo","coptic-cairo":"Coptic Cairo","egypt-museums":"Museums & culture","alexandria":"Alexandria","red-sea-sinai":"Red Sea & Sinai","siwa-western-desert":"Siwa & Western Desert"};
    if (tourSlug && choices[tourSlug]) {
      const select = contactForm.querySelector('[name="interests"]');
      if (select) select.value = choices[tourSlug];
      const message = contactForm.querySelector('[name="message"]');
      if (message && !message.value) message.value = `I'm interested in the ${tourSlug.replace(/-/g,' ')} tour.`;
    }
  }
  contactForm?.addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    const feedback = document.getElementById("contactFeedback");
    const submit = form.querySelector('button[type="submit"]');
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    if (!phone && !email) { if (feedback) feedback.textContent = lang === "ar" ? "أدخل رقم هاتف أو بريد إلكتروني للتواصل." : "Please provide a phone number or email address."; return; }
    const request = {
      name, email, phone,
      travel_period: String(data.get("date") || "").trim(),
      travelers: Number(data.get("travelers") || 1),
      interests: String(data.get("interests") || "").trim(),
      preferred_language: String(data.get("language") || "English").trim(),
      message: String(data.get("message") || "").trim()
    };
    submit.disabled = true;
    if (feedback) feedback.textContent = lang === "ar" ? "جارٍ حفظ طلبك..." : "Saving your request...";
    const whatsappTab = window.open("about:blank", "_blank");
    try {
      const response = await fetch("/api/public/bookings", {method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(request)});
      const result = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || "Could not save your enquiry.");
      const message = [
        "Hello Mohamed, I have submitted a tour enquiry on K-tours.",
        `Request reference: KT-${result.booking_id}`,
        `Name: ${request.name}`,
        `Email: ${request.email || "Not provided"}`,
        `Phone / WhatsApp: ${request.phone || "Not provided"}`,
        `Travel date / period: ${request.travel_period || "Flexible"}`,
        `Travellers: ${request.travelers}`,
        `Interests: ${request.interests}`,
        `Preferred language: ${request.preferred_language}`,
        `Details: ${request.message || "Not specified"}`
      ].join("\n");
      const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      if (whatsappTab && !whatsappTab.closed) whatsappTab.location.href = waUrl;
      if (feedback) feedback.innerHTML = lang === "ar"
        ? `تم حفظ طلبك بنجاح. رقم الطلب KT-${result.booking_id}. <a href="${safeText(waUrl)}" target="_blank" rel="noopener noreferrer">استكمل على واتساب ↗</a>`
        : `Your request was saved successfully (KT-${result.booking_id}). <a href="${safeText(waUrl)}" target="_blank" rel="noopener noreferrer">Continue on WhatsApp ↗</a>`;
      form.reset();
    } catch (error) {
      if (whatsappTab && !whatsappTab.closed) whatsappTab.close();
      if (feedback) feedback.textContent = error.message || (lang === "ar" ? "تعذر حفظ الطلب. حاول مرة أخرى." : "Could not save your request. Please try again.");
    } finally { submit.disabled = false; }
  });


  // Visitor analytics are strictly opt-in. A declined visitor is not entered in the admin visitor book.
  const visitorConsent = document.getElementById("visitorConsent");
  const consentChoiceKey = "ktours-visitor-consent-v5";
  const visitLoggedKey = "ktours-visit-logged-at";
  const visitorIdKey = "ktours-visitor-id";
  const visitorConsentVersion = "2026-11-23-v5";
  function getVisitorId() {
    let id = localStorage.getItem(visitorIdKey);
    if (!id) { id = window.crypto?.randomUUID ? window.crypto.randomUUID() : (() => { const h = Array.from({length:32}, () => Math.floor(Math.random()*16).toString(16)).join(""); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20)}`; })(); localStorage.setItem(visitorIdKey, id); }
    return id;
  }
  const consentCopy = {
    en: {
      title: "Privacy choices",
      text: "With your permission, K-tours records your IP address and sends it to api.country.is, ipwho.is or ipapi.co to estimate your city/country. We also record device/browser type, page visited and referring site for basic visit statistics. Location is approximate, not GPS. Logs are kept for 30 days. Your choice does not affect website access.",
      link: "Read the privacy notice", accept: "Allow visitor log", decline: "No thanks"
    },
    ar: {
      title: "اختيارات الخصوصية",
      text: "بموافقتك، يسجل K-tours عنوان IP ويرسله إلى api.country.is أو ipwho.is أو ipapi.co لتقدير المدينة والدولة. كمان نسجل نوع الجهاز والمتصفح والصفحة التي زرتها والموقع المُحيل لإحصاءات الزيارات. الموقع تقريبي وليس GPS، وتُحفظ السجلات لمدة 30 يومًا. رفضك لا يؤثر على استخدام الموقع.",
      link: "اقرأ إشعار الخصوصية", accept: "موافق على التسجيل", decline: "لا، شكرًا"
    }
  };
  function renderVisitorConsent() {
    const copy = consentCopy[lang] || consentCopy.en;
    const title = document.getElementById("visitorConsentTitle");
    const text = document.getElementById("visitorConsentText");
    const link = document.getElementById("visitorPrivacyLink");
    const accept = document.getElementById("acceptVisitorTracking");
    const decline = document.getElementById("declineVisitorTracking");
    if (title) title.textContent = copy.title;
    if (text) text.textContent = copy.text;
    if (link) link.textContent = copy.link;
    if (accept) accept.textContent = copy.accept;
    if (decline) decline.textContent = copy.decline;
    visitorConsent?.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  }
  function showVisitorConsent() {
    if (!visitorConsent) return;
    renderVisitorConsent();
    visitorConsent.hidden = false;
  }
  async function submitVisitorLog() {
    try {
      const lastLogged = Number(localStorage.getItem(visitLoggedKey) || 0);
      if (Date.now() - lastLogged < 24 * 60 * 60 * 1000) return;
      const response = await fetch("/api/public/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ consent: true, consentVersion: visitorConsentVersion, visitorId: getVisitorId(), page: location.pathname, referrer: document.referrer })
      });
      if (response.ok) {
        localStorage.setItem(visitLoggedKey, String(Date.now()));
      } else {
        const result = await response.json().catch(() => ({}));
        console.warn('K-tours visitor log was not accepted:', response.status, result.error || 'Unknown API response');
      }
    } catch (error) {
      // A failed visitor-log request must never interfere with the public website.
      console.info("K-tours visitor log skipped:", error.message);
    }
  }
  document.getElementById("acceptVisitorTracking")?.addEventListener("click", () => {
    localStorage.setItem(consentChoiceKey, "accepted");
    visitorConsent.hidden = true;
    submitVisitorLog();
  });
  document.getElementById("declineVisitorTracking")?.addEventListener("click", async () => {
    localStorage.setItem(consentChoiceKey, "declined");
    visitorConsent.hidden = true;
    localStorage.removeItem(visitLoggedKey);
    // Do not create a persistent browser identifier for a visitor who declines.
    const existingVisitorId = localStorage.getItem(visitorIdKey);
    if (existingVisitorId) {
      try {
        await fetch("/api/public/visit", { method: "DELETE", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ visitorId: existingVisitorId }) });
      } catch (error) { console.info("K-tours consent withdrawal could not sync:", error.message); }
      localStorage.removeItem(visitorIdKey);
    }
  });
  document.getElementById("privacySettings")?.addEventListener("click", event => {
    event.preventDefault();
    localStorage.removeItem(consentChoiceKey);
    showVisitorConsent();
  });
  renderVisitorConsent();
  const savedConsent = localStorage.getItem(consentChoiceKey);
  if (savedConsent === "accepted") submitVisitorLog();
  else if (!savedConsent) window.setTimeout(showVisitorConsent, 1300);

  // Click any content photograph to view it larger and read its title/description.
  const lightbox = document.getElementById("imageLightbox");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxDescription = document.getElementById("lightboxDescription");
  const lightboxOriginal = document.getElementById("lightboxOriginal");
  // Include every meaningful photograph inside the public page, including photos
  // inserted later from the public gallery and approved customer reviews. Brand marks
  // are excluded because they are identity graphics rather than destination photos.
  const imageSelector = "main img";
  let lightboxImages = [];
  let lightboxIndex = 0;
  function imageDetails(img) {
    const figure = img.closest("figure");
    const card = img.closest(".destination-card, .experience-card, .review-item");
    const reviewName = card?.querySelector(".review-item-head strong")?.textContent?.trim();
    const reviewText = card?.querySelector(".review-item-head + p, p")?.textContent?.trim();
    const title = img.dataset.lightboxTitle
      || figure?.querySelector("figcaption span")?.textContent?.trim()
      || card?.querySelector("h3")?.textContent?.trim()
      || (reviewName ? `Guest photograph · ${reviewName}` : "")
      || img.alt || "K-tours photograph";
    const description = img.dataset.lightboxDescription
      || img.dataset.photoDescription
      || card?.querySelector(".destination-info p, .exp-content p")?.textContent?.trim()
      || reviewText || img.alt || "A photograph from an Egyptian destination or K-tours journey.";
    return { title, description };
  }
  function showLightboxImage(index) {
    if (!lightboxImages.length) return;
    lightboxIndex = (index + lightboxImages.length) % lightboxImages.length;
    const img = lightboxImages[lightboxIndex];
    const details = imageDetails(img);
    lightboxImage.src = img.currentSrc || img.src;
    lightboxImage.alt = img.alt || details.title;
    lightboxTitle.textContent = details.title;
    lightboxDescription.textContent = details.description;
    lightboxOriginal.href = img.currentSrc || img.src;
    lightboxOriginal.textContent = lang === "ar" ? "فتح الصورة الأصلية ↗" : "Open original image ↗";
  }
  document.addEventListener("click", event => {
    const heroArt = event.target.closest(".hero-art");
    const img = event.target.closest(imageSelector);
    if ((!img || img.closest(".about-seal")) && !heroArt) return;
    if (!lightbox) return;
    event.preventDefault();
    lightboxImages = [...document.querySelectorAll(imageSelector)].filter(item => !item.closest(".about-seal") && item.getAttribute("src"));
    if (heroArt) {
      const background = getComputedStyle(heroArt).backgroundImage;
      const match = background.match(/^url\(["']?(.*?)["']?\)$/);
      if (match?.[1]) {
        const heroImage = new Image();
        heroImage.src = match[1];
        heroImage.alt = "The Great Pyramid of Giza, Egypt";
        heroImage.dataset.lightboxTitle = lang === "ar" ? "هرم خوفو الأكبر" : "The Great Pyramid of Giza";
        heroImage.dataset.lightboxDescription = lang === "ar" ? "مشهد أهرامات الجيزة الأيقوني، أحد أشهر مواقع مصر الأثرية." : "The iconic pyramid landscape at Giza, one of Egypt's most celebrated ancient monuments.";
        lightboxImages.unshift(heroImage);
        showLightboxImage(0);
      }
    } else {
      if (!lightboxImages.includes(img)) lightboxImages.unshift(img);
      const index = lightboxImages.indexOf(img);
      showLightboxImage(index >= 0 ? index : 0);
    }
    if (!lightbox.open) lightbox.showModal();
  });
  document.getElementById("lightboxClose")?.addEventListener("click", () => lightbox.close());
  document.getElementById("lightboxPrev")?.addEventListener("click", () => showLightboxImage(lightboxIndex - 1));
  document.getElementById("lightboxNext")?.addEventListener("click", () => showLightboxImage(lightboxIndex + 1));
  lightbox?.addEventListener("click", event => { if (event.target === lightbox) lightbox.close(); });
  document.addEventListener("keydown", event => {
    if (!lightbox?.open) return;
    if (event.key === "ArrowLeft") showLightboxImage(lightboxIndex - 1);
    if (event.key === "ArrowRight") showLightboxImage(lightboxIndex + 1);
  });

})();
