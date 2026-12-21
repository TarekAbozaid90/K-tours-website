(() => {
  const loginPanel = document.getElementById('loginPanel');
  const dashboardPanel = document.getElementById('dashboardPanel');
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const feedback = (id, message) => {
    const element = document.getElementById(id);
    if (element) element.textContent = message;
  };
  const siteTextGroups = [{"id":"header","label":"القائمة والرسالة العلوية / Header","fields":[["announcement","الشريط العلوي / Announcement"],["navAbout","About link"],["navExperiences","Experiences link"],["navPlaces","Destinations link"],["navGallery","Moments & Memories link"],["navReviews","Reviews link"],["navContact","Contact link"],["navCta","Main navigation button"]]},{"id":"hero","label":"المقدمة الرئيسية / Hero","fields":[["heroEyebrow","Eyebrow"],["heroTitle","العنوان الرئيسي / Main heading"],["heroText","النص التعريفي / Intro paragraph"],["heroPrimary","زر الحجز / Main button"],["heroSecondary","زر استكشاف التجارب"],["trustYears","Years of experience"],["trustLanguages","Languages line"],["trustPrivate","Personal attention"],["heroSide","Hero side label"],["scroll","Scroll label"],["stripLabel","K-tours approach label"],["stripText","K-tours approach paragraph"]]},{"id":"about","label":"عن المرشد / About","fields":[["aboutEyebrow","Section label"],["aboutTitle","Section heading"],["aboutLead","Intro paragraph"],["aboutBody","Biography paragraph"],["aboutCaption","Photo caption"],["credentialEducation","Education credential"],["credentialEducationSub","Education detail"],["credentialExperience","Experience credential"],["credentialExperienceSub","Experience detail"],["credentialLanguages","Languages credential"],["credentialLanguagesSub","Languages detail"],["aboutLink","Call-to-action link"]]},{"id":"experiences","label":"التجارب / Experiences","fields":[["experienceEyebrow","Section label"],["experienceTitle","Section heading"],["experienceIntro","Section introduction"],["expAncient","Ancient Egypt title"],["expAncientText","Ancient Egypt description"],["expIslamic","Islamic Cairo title"],["expIslamicText","Islamic Cairo description"],["expCoptic","Coptic Cairo title"],["expCopticText","Coptic Cairo description"],["expMuseums","Museums title"],["expMuseumsText","Museums description"],["expCulture","Culture & Nile title"],["expCultureText","Culture & Nile description"],["expNature","Red Sea & nature title"],["expNatureText","Red Sea & nature description"]]},{"id":"destinations","label":"الوجهات / Destinations","fields":[["placesEyebrow","Section label"],["placesTitle","Section heading"],["placesIntro","Section introduction"],["tagAncient","Ancient Egypt tag"],["tagPharaohs","Luxor & Aswan tag"],["tagIslamic","Islamic heritage tag"],["tagCoptic","Coptic heritage tag"],["tagMuseums","Museums tag"],["tagCulture","Culture tag"],["tagNature","Nature tag"],["tagOasis","Oasis tag"],["placeGiza","Giza & Saqqara title"],["placeGizaText","Giza & Saqqara description"],["placeLuxor","Luxor & Aswan title"],["placeLuxorText","Luxor & Aswan description"],["placeIslamic","Historic Cairo title"],["placeIslamicText","Historic Cairo description"],["placeCoptic","Coptic Cairo title"],["placeCopticText","Coptic Cairo description"],["placeMuseums","Museums title"],["placeMuseumsText","Museums description"],["placeCulture","Alexandria & beyond title"],["placeCultureText","Alexandria description"],["placeNature","Red Sea & Sinai title"],["placeNatureText","Red Sea description"],["placeOasis","Siwa & Western Desert title"],["placeOasisText","Siwa description"],["officialLabel","Official resources label"],["placesFootnote","Destinations closing text"],["quote","Featured quote"]]},{"id":"moments","label":"Moments & Memories","fields":[["galleryEyebrow","Gallery section label"],["galleryTitle","Gallery heading"],["galleryIntro","Gallery introduction"]]},{"id":"contact","label":"التواصل والفوتر / Contact & Footer","fields":[["contactEyebrow","Section label"],["contactTitle","Contact heading"],["contactIntro","Contact introduction"],["contactName","Name field label"],["contactEmail","Email field label"],["contactPhone","Phone field label"],["contactTravelers","Travellers field label"],["contactDate","Travel date field label"],["contactInterests","Interests field label"],["contactLanguage","Language field label"],["contactMessage","Message field label"],["contactSubmit","Submit button"],["contactLocation","Location label"],["footerText","Footer introduction"],["footerMade","Footer closing line"],["backTop","Back to top link"]]}];
  let siteContentState = null;
  function renderSiteContentFields() {
    const wrap = document.getElementById('siteContentFields');
    if (!wrap || !siteContentState) return;
    const sectionId = document.getElementById('siteContentSection')?.value || siteTextGroups[0].id;
    const group = siteTextGroups.find(item => item.id === sectionId) || siteTextGroups[0];
    wrap.innerHTML = group.fields.map(field => {
      const key = field[0], label = field[1];
      const en = siteContentState.content.en?.[key] ?? siteContentState.defaults.en?.[key] ?? '';
      const ar = siteContentState.content.ar?.[key] ?? siteContentState.defaults.ar?.[key] ?? '';
      return '<article class="site-text-field"><h3>' + safe(label) + '</h3><div class="site-text-languages">' +
        '<label>English<textarea data-site-copy data-language="en" data-key="' + safe(key) + '" maxlength="1500" rows="3">' + safe(en) + '</textarea></label>' +
        '<label>العربية<textarea data-site-copy data-language="ar" data-key="' + safe(key) + '" maxlength="1500" rows="3" dir="auto">' + safe(ar) + '</textarea></label>' +
        '</div><small>Text key: ' + safe(key) + '</small></article>';
    }).join('');
  }
  async function loadSiteContent() {
    const wrap = document.getElementById('siteContentFields');
    if (wrap) wrap.innerHTML = '<p class="admin-empty">Loading homepage text…</p>';
    try {
      const result = await api('/api/admin/site-content');
      siteContentState = {
        content: result.content || { en: {}, ar: {} },
        defaults: result.defaults || { en: {}, ar: {} },
        updatedAt: result.updatedAt || null
      };
      renderSiteContentFields();
      if (siteContentState.updatedAt) feedback('siteContentFeedback', 'Last saved: ' + new Date(siteContentState.updatedAt).toLocaleString());
      else feedback('siteContentFeedback', 'Showing the original website text. Edit any field, then save all changes.');
    } catch (error) {
      if (wrap) wrap.innerHTML = '<p class="admin-empty">' + safe(error.message) + '</p>';
    }
  }
  async function saveSiteContent() {
    if (!siteContentState) return;
    const button = document.getElementById('saveSiteContent');
    button.disabled = true;
    const overrides = { en: {}, ar: {} };
    for (const group of siteTextGroups) {
      for (const field of group.fields) {
        const key = field[0];
        for (const language of ['en', 'ar']) {
          const value = String(siteContentState.content[language]?.[key] ?? '');
          const original = String(siteContentState.defaults[language]?.[key] ?? '');
          if (value !== original) overrides[language][key] = value;
        }
      }
    }
    try {
      const result = await api('/api/admin/site-content', { method: 'PUT', body: JSON.stringify({ content: overrides }) });
      siteContentState.content = result.content || siteContentState.content;
      siteContentState.defaults = result.defaults || siteContentState.defaults;
      siteContentState.updatedAt = result.updatedAt || null;
      renderSiteContentFields();
      feedback('siteContentFeedback', 'Saved successfully. Refresh the public website to view the changes.');
    } catch (error) {
      feedback('siteContentFeedback', error.message || 'Could not save website text.');
    } finally {
      button.disabled = false;
    }
  }
  function countryLabel(row) {
    if (row.country) return row.country;
    const code = String(row.country_code || '').trim().toUpperCase();
    if (!code) return 'Unavailable';
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; }
    catch { return code; }
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      headers: options.body instanceof FormData ? (options.headers || {}) : { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && url !== '/api/admin/login') showLogin('Your admin session has ended. Please sign in again.');
      throw new Error(result.error || `Request failed (${response.status}).`);
    }
    return result;
  }

  function showLogin(message = '') {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    if (message) feedback('loginFeedback', message);
  }

  async function showDashboard() {
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
    await Promise.all([loadStats(), loadReviews(), loadGallery(), loadVisitors(), loadBookings(), loadCustomers(), loadTours(), loadSiteContent()]);
  }

  async function loadReviews() {
    const wrap = document.getElementById('pendingReviews');
    wrap.innerHTML = '<p class="admin-empty">Loading…</p>';
    try {
      const result = await api('/api/admin/reviews');
      const rows = result.reviews || [];
      document.getElementById('pendingCount').textContent = rows.length;
      if (!rows.length) {
        wrap.innerHTML = '<p class="admin-empty">No reviews are waiting for approval.</p>';
        return;
      }
      wrap.innerHTML = rows.map(row => `
        <article class="admin-review-card" data-id="${safe(row.id)}">
          <div>
            <div class="admin-review-title"><strong>${safe(row.name)}</strong><span>${'★'.repeat(Number(row.rating) || 0)}${'☆'.repeat(5-(Number(row.rating)||0))}</span></div>
            <div class="admin-review-meta">${safe(row.country || 'Country not supplied')} · ${new Date(row.created_at).toLocaleString()}</div>
            <p class="admin-review-text">${safe(row.message)}</p>
            ${(row.photo_urls || []).length ? `<div class="admin-review-photos">${row.photo_urls.map(url => `<a href="${safe(url)}" target="_blank" rel="noopener"><img src="${safe(url)}" alt="Review photo"></a>`).join('')}</div>` : ''}
          </div>
          <div class="admin-review-actions"><button class="approve" data-action="approve" data-id="${safe(row.id)}">Approve</button><button class="delete" data-action="delete-review" data-id="${safe(row.id)}">Delete</button></div>
        </article>`).join('');
    } catch (error) {
      wrap.innerHTML = `<p class="admin-empty">${safe(error.message)}</p>`;
    }
  }

  async function loadGallery() {
    const wrap = document.getElementById('galleryItems');
    wrap.innerHTML = '<p class="admin-empty">Loading…</p>';
    try {
      const result = await api('/api/admin/gallery');
      const rows = result.gallery || [];
      if (!rows.length) {
        wrap.innerHTML = '<p class="admin-empty">Your gallery is empty. Upload your first tour photograph above.</p>';
        return;
      }
      const categories = ['Ancient Egypt','Islamic Cairo','Coptic Cairo','Museums','Culture & the Nile','Guest moments','Red Sea & Sinai','Oases & Desert','Other'];
      wrap.innerHTML = rows.map((row, index) => `
        <article class="admin-gallery-card" data-id="${safe(row.id)}" data-order="${Number(row.sort_order)||0}">
          <img src="${safe(row.image_url)}" alt="${safe(row.title)}">
          <form class="gallery-edit-form" data-id="${safe(row.id)}">
            <label>Photo title · English<input name="title" maxlength="100" required value="${safe(row.title)}"></label>
            <label>Photo title · Arabic<input name="title_ar" maxlength="100" value="${safe(row.title_ar || row.title)}"></label>
            <label>Category<select name="category">${categories.map(category => `<option value="${safe(category)}" ${category === row.category ? 'selected' : ''}>${safe(category)}</option>`).join('')}</select></label>
            <label class="gallery-visible"><input name="visible" type="checkbox" ${row.visible ? 'checked' : ''}> Show on website</label>
            <label class="gallery-replace">Replace image (optional)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
            <div class="gallery-card-actions">
              <button type="submit" class="gallery-save">Save changes</button>
              <button type="button" data-action="move-gallery-up" data-id="${safe(row.id)}" ${index === 0 ? 'disabled' : ''} aria-label="Move photo up">↑</button>
              <button type="button" data-action="move-gallery-down" data-id="${safe(row.id)}" ${index === rows.length - 1 ? 'disabled' : ''} aria-label="Move photo down">↓</button>
              <button type="button" class="gallery-remove" data-action="delete-gallery" data-id="${safe(row.id)}">Delete</button>
            </div>
          </form>
        </article>`).join('');
    } catch (error) {
      wrap.innerHTML = `<p class="admin-empty">${safe(error.message)}</p>`;
    }
  }

  async function loadBookings() {
    const wrap=document.getElementById('bookingsTableWrap'); if(!wrap)return;
    wrap.innerHTML='<p class="admin-empty">Loading enquiries…</p>';
    try { const result=await api('/api/admin/bookings'); const rows=result.bookings||[]; const fresh=rows.filter(r=>r.status==='new').length; const counter=document.getElementById('newBookingsCount'); if(counter)counter.textContent=fresh;
      if(!rows.length){wrap.innerHTML='<p class="admin-empty">No tour enquiries received yet.</p>';return;}
      wrap.innerHTML=`<table class="visitor-table"><thead><tr><th>Received</th><th>Customer</th><th>Contact</th><th>Trip details</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${safe(new Date(r.created_at).toLocaleString())}<br><small>KT-${safe(r.id)}</small></td><td><strong>${safe(r.name)}</strong><br>${safe(r.preferred_language||'')}</td><td>${r.email?`<a href="mailto:${safe(r.email)}">${safe(r.email)}</a><br>`:''}${r.phone?`<a href="https://wa.me/${safe(String(r.phone).replace(/\D/g,''))}" target="_blank" rel="noopener">${safe(r.phone)} · WhatsApp</a>`:'No phone'}</td><td>${safe(r.travel_period||'Flexible')} · ${safe(r.travelers)} traveller(s)<br>${safe(r.interests||'Not specified')}<br><small>${safe(r.message||'')}</small></td><td><select data-booking-status data-id="${safe(r.id)}"><option value="new" ${r.status==='new'?'selected':''}>New</option><option value="contacted" ${r.status==='contacted'?'selected':''}>Contacted</option><option value="quotation_sent" ${r.status==='quotation_sent'?'selected':''}>Quotation sent</option><option value="confirmed" ${r.status==='confirmed'?'selected':''}>Confirmed</option><option value="cancelled" ${r.status==='cancelled'?'selected':''}>Cancelled</option></select></td></tr>`).join('')}</tbody></table>`;
    }catch(error){wrap.innerHTML=`<p class="admin-empty">${safe(error.message)}</p>`;}
  }
  async function loadCustomers() {
    const wrap=document.getElementById('customersTableWrap'); if(!wrap)return;
    wrap.innerHTML='<p class="admin-empty">Loading customers…</p>';
    try { const result=await api('/api/admin/customers'); const rows=result.customers||[]; if(!rows.length){wrap.innerHTML='<p class="admin-empty">Customer profiles will appear after the first tour enquiry.</p>';return;}
      wrap.innerHTML=`<table class="visitor-table"><thead><tr><th>Customer profile</th><th>Enquiry history</th><th>Last enquiry</th><th>Update customer</th></tr></thead><tbody>${rows.map(r=>`<tr><td><strong>${safe(r.name)}</strong><br><small>Customer #${safe(r.id)}</small><br>${r.email?`<a href="mailto:${safe(r.email)}">${safe(r.email)}</a>`:'No email'}<br>${r.phone?`<a href="https://wa.me/${safe(String(r.phone).replace(/\D/g,''))}" target="_blank" rel="noopener">${safe(r.phone)} · WhatsApp</a>`:'No phone'}<br>${safe(r.preferred_language||'Language not set')}</td><td>${safe(r.enquiry_count)} request(s)<br>${safe(r.interests||'No interests recorded')}</td><td>${r.last_enquiry?safe(new Date(r.last_enquiry).toLocaleDateString()):'—'}</td><td><form class="customer-edit-form" data-id="${safe(r.id)}"><input name="name" value="${safe(r.name)}" maxlength="100" required placeholder="Name"><input name="email" type="email" value="${safe(r.email||'')}" maxlength="180" placeholder="Email"><input name="phone" value="${safe(r.phone||'')}" maxlength="40" placeholder="Phone"><input name="preferred_language" value="${safe(r.preferred_language||'')}" maxlength="40" placeholder="Language"><textarea name="notes" maxlength="2000" rows="2" placeholder="Private follow-up notes">${safe(r.notes||'')}</textarea><button class="admin-quiet" type="submit">Save customer</button></form></td></tr>`).join('')}</tbody></table>`;
    }catch(error){wrap.innerHTML=`<p class="admin-empty">${safe(error.message)}</p>`;}
  }
  function tourPayload(form){const d=new FormData(form);return {slug:String(d.get('slug')||'').trim(),title:String(d.get('title')||'').trim(),title_ar:String(d.get('title_ar')||'').trim(),region:String(d.get('region')||'').trim(),duration:String(d.get('duration')||'').trim(),sort_order:Number(d.get('sort_order')||0),short_description:String(d.get('short_description')||'').trim(),description:String(d.get('description')||'').trim(),meta_title:String(d.get('meta_title')||'').trim(),meta_description:String(d.get('meta_description')||'').trim(),published:form.querySelector('[name=published]').checked};}
  async function loadTours(){const wrap=document.getElementById('toursList');if(!wrap)return;wrap.innerHTML='<p class="admin-empty">Loading tours…</p>';try{const result=await api('/api/admin/tours');const rows=result.tours||[];if(!rows.length){wrap.innerHTML='<p class="admin-empty">No tour programmes yet.</p>';return;}wrap.innerHTML=rows.map(t=>`<form class="tour-edit-form" data-id="${safe(t.id)}"><div class="admin-panel-heading"><div><strong>${safe(t.title)}</strong><p><a href="/tours/${safe(t.slug)}" target="_blank" rel="noopener">/tours/${safe(t.slug)} ↗</a></p></div><label class="gallery-visible"><input name="published" type="checkbox" ${t.published?'checked':''}> Published</label></div><div class="tour-form-grid"><label>URL slug<input name="slug" value="${safe(t.slug)}" maxlength="100" required></label><label>Title · English<input name="title" value="${safe(t.title)}" maxlength="140" required></label><label>Title · Arabic<input name="title_ar" value="${safe(t.title_ar||'')}" maxlength="140"></label><label>Region<input name="region" value="${safe(t.region||'')}" maxlength="100"></label><label>Duration<input name="duration" value="${safe(t.duration||'')}" maxlength="100"></label><label>Sort order<input name="sort_order" type="number" min="0" max="10000" value="${Number(t.sort_order)||0}"></label></div><label>Short description<textarea name="short_description" maxlength="300" rows="2" required>${safe(t.short_description)}</textarea></label><label>Full description<textarea name="description" maxlength="6000" rows="3" required>${safe(t.description)}</textarea></label><div class="tour-form-grid"><label>SEO title<input name="meta_title" value="${safe(t.meta_title||'')}" maxlength="180"></label><label>SEO description<textarea name="meta_description" maxlength="300" rows="2">${safe(t.meta_description||'')}</textarea></label></div><button class="admin-quiet" type="submit">Save tour changes</button></form>`).join('');}catch(error){wrap.innerHTML=`<p class="admin-empty">${safe(error.message)}</p>`;}}

  async function loadStats() {
    const cards = document.getElementById('statsCards');
    if (!cards) return;
    cards.innerHTML = '<p class="admin-empty">Loading statistics…</p>';
    try {
      const result = await api('/api/admin/stats');
      const r = result.reviews || {}, g = result.gallery || {}, v = result.visitors || {};
      cards.innerHTML = [
        ['Visits · 30 days', v.total ?? 0, `${v.today ?? 0} today · ${v.last7 ?? 0} in 7 days`],
        ['Unique browsers', v.unique_browsers ?? 0, 'Based on consented browser IDs'],
        ['Guest reviews', r.total ?? 0, `${r.pending ?? 0} awaiting approval`],
        ['Approved reviews', r.approved ?? 0, `Average ${Number(r.average_rating || 0).toFixed(1)} / 5`],
        ['Gallery photographs', g.total ?? 0, `${g.visible ?? 0} visible on website`],
        ['Tour enquiries', result.enquiries?.total ?? 0, `${result.enquiries?.new ?? 0} new requests`],
        ['Customers', result.customers?.total ?? 0, `${result.tours?.published ?? 0} published tour pages`],
        ['Visits with country', v.located ?? 0, `${Math.max(0, Number(v.total || 0) - Number(v.located || 0))} country unavailable`]
      ].map(([label,value,note]) => `<article class="stat-card"><span>${safe(label)}</span><strong>${safe(value)}</strong><small>${safe(note)}</small></article>`).join('');
      renderStatBars('statsCountries', result.topCountries || []);
      renderStatBars('statsDevices', result.devices || []);
      renderStatBars('statsPages', result.popularPages || []);
      renderStatBars('statsReferrers', result.referrers || []);
      renderStatBars('statsBrowsers', result.browsers || []);
      renderDailyVisits('statsDaily', result.dailyVisits || []);
    } catch (error) {
      cards.innerHTML = `<p class="admin-empty">${safe(error.message)}</p>`;
    }
  }

  function renderStatBars(id, items) {
    const element = document.getElementById(id);
    if (!element) return;
    if (!items.length) { element.innerHTML = '<p class="admin-empty">No data recorded yet.</p>'; return; }
    const max = Math.max(1, ...items.map(item => Number(item.total) || 0));
    element.innerHTML = items.map(item => {
      let label = item.label;
      if (id === 'statsCountries' && /^[A-Z]{2}$/.test(String(label || ''))) {
        try { label = new Intl.DisplayNames(['en'], { type: 'region' }).of(label) || label; } catch { /* keep ISO country code */ }
      }
      return `<div class="stat-bar-row"><div><span>${safe(label)}</span><strong>${Number(item.total)||0}</strong></div><div class="stat-bar"><i style="width:${Math.max(3,((Number(item.total)||0)/max)*100)}%"></i></div></div>`;
    }).join('');
  }

  function renderDailyVisits(id, items) {
    const element = document.getElementById(id);
    if (!element) return;
    if (!items.length) { element.innerHTML = '<p class="admin-empty">No daily traffic data yet.</p>'; return; }
    const max = Math.max(1, ...items.map(item => Number(item.total) || 0));
    element.innerHTML = items.map(item => `<div class="daily-visit"><div class="daily-visit-bar" title="${safe(item.label)}: ${Number(item.total)||0} visits"><i style="height:${Math.max(3,((Number(item.total)||0)/max)*100)}%"></i></div><strong>${Number(item.total)||0}</strong><span>${safe(item.label)}</span></div>`).join('');
  }

  async function loadVisitors() {
    const wrap = document.getElementById('visitorTableWrap');
    if (!wrap) return;
    wrap.innerHTML = '<p class="admin-empty">Loading visitor book…</p>';
    try {
      const result = await api('/api/admin/visitors');
      document.getElementById('visitorTotal').textContent = result.total ?? 0;
      document.getElementById('visitorToday').textContent = result.today ?? 0;
      if (!result.enabled) {
        wrap.innerHTML = '<p class="admin-empty">Visitor book is disabled in Render Environment.</p>';
        return;
      }
      const rows = result.visitors || [];
      if (!rows.length) {
        wrap.innerHTML = '<p class="admin-empty">No consented visits have been recorded yet.</p>';
        return;
      }
      wrap.innerHTML = `<table class="visitor-table"><thead><tr><th>Date & time</th><th>IP address</th><th>City / region</th><th>Country</th><th>Device</th><th>Browser / OS</th><th>Page</th></tr></thead><tbody>${rows.map(row => `
        <tr><td>${safe(new Date(row.created_at).toLocaleString())}</td><td><code>${safe(row.ip)}</code></td><td>${safe([row.city, row.region].filter(Boolean).join(', ') || 'Unavailable')}</td><td>${safe(countryLabel(row))} ${safe(row.country && row.country_code ? row.country_code : '')}</td><td>${safe(row.device_type || 'Unknown')}</td><td>${safe([row.browser, row.device_os].filter(Boolean).join(' · '))}</td><td><span title="Referrer: ${safe(row.referrer_host || 'Direct')}">${safe(row.page_path || '/')}</span></td></tr>`).join('')}</tbody></table>`;
    } catch (error) {
      wrap.innerHTML = `<p class="admin-empty">${safe(error.message)}</p>`;
    }
  }

  document.getElementById('loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const username = document.getElementById('adminUsername').value.trim();
    const password = document.getElementById('adminPassword').value;
    if (!username || !password) {
      feedback('loginFeedback', 'Enter both username and password.');
      return;
    }
    const button = document.getElementById('loginButton');
    button.disabled = true;
    feedback('loginFeedback', 'Checking your credentials…');
    try {
      await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      document.getElementById('loginForm').reset();
      await showDashboard();
    } catch (error) {
      feedback('loginFeedback', error.message || 'Login failed. Check your username and password.');
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('togglePassword').addEventListener('click', event => {
    const input = document.getElementById('adminPassword');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    event.currentTarget.textContent = visible ? 'Hide' : 'Show';
    event.currentTarget.setAttribute('aria-pressed', String(visible));
  });

  document.getElementById('signOut').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST', body: '{}' }); }
    finally { location.reload(); }
  });
  document.getElementById('refreshReviews').addEventListener('click', loadReviews);
  document.getElementById('refreshStats')?.addEventListener('click', loadStats);
  document.getElementById('refreshVisitors')?.addEventListener('click', loadVisitors);
  document.getElementById('retryVisitorLocations')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await api('/api/admin/visitors/retry-location', { method: 'POST', body: '{}' });
      feedback('visitorRetryFeedback', `${result.queued || 0} missing country records queued. Refreshing the latest six…`);
      await loadVisitors();
    } catch (error) { alert(error.message || 'Could not queue location retries.'); }
    finally { button.disabled = false; }
  });
  document.getElementById('clearVisitors')?.addEventListener('click', async () => {
    if (!confirm('Permanently delete all visitor log entries?')) return;
    try { await api('/api/admin/visitors', { method: 'DELETE', body: '{}' }); await loadVisitors(); }
    catch (error) { alert(error.message || 'Could not clear visitor log.'); }
  });

  document.querySelectorAll('.admin-tab').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-tab').forEach(item => item.classList.toggle('active', item === tab));
    document.getElementById('statsPanel').hidden = tab.dataset.tab !== 'stats';
    ['reviews','bookings','customers','tours','gallery','visitors','content'].forEach(name => { const panel=document.getElementById(`${name}Panel`); if(panel) panel.hidden=tab.dataset.tab!==name; });
    if (tab.dataset.tab === 'stats') loadStats();
    if (tab.dataset.tab === 'visitors') loadVisitors();
    if (tab.dataset.tab === 'gallery') loadGallery();
    if (tab.dataset.tab === 'bookings') loadBookings();
    if (tab.dataset.tab === 'customers') loadCustomers();
    if (tab.dataset.tab === 'tours') loadTours();
    if (tab.dataset.tab === 'content') loadSiteContent();
  }));

  document.getElementById('siteContentFields')?.addEventListener('input', event => {
    const field = event.target.closest('[data-site-copy]');
    if (!field || !siteContentState) return;
    const language = field.dataset.language, key = field.dataset.key;
    if (!siteContentState.content[language]) siteContentState.content[language] = {};
    siteContentState.content[language][key] = field.value;
  });
  document.getElementById('siteContentSection')?.addEventListener('change', renderSiteContentFields);
  document.getElementById('refreshSiteContent')?.addEventListener('click', loadSiteContent);
  document.getElementById('saveSiteContent')?.addEventListener('click', saveSiteContent);
  document.getElementById('resetSiteContentSection')?.addEventListener('click', () => {
    if (!siteContentState || !confirm('Restore the selected section to its original wording? Save to publish the reset.')) return;
    const group = siteTextGroups.find(item => item.id === document.getElementById('siteContentSection')?.value);
    if (!group) return;
    for (const field of group.fields) {
      const key = field[0];
      for (const language of ['en', 'ar']) {
        if (!siteContentState.content[language]) siteContentState.content[language] = {};
        siteContentState.content[language][key] = siteContentState.defaults[language]?.[key] ?? '';
      }
    }
    renderSiteContentFields();
    feedback('siteContentFeedback', 'Original wording restored in the editor. Click Save all text changes to publish it.');
  });
  document.getElementById('refreshBookings')?.addEventListener('click',loadBookings);
  document.getElementById('refreshCustomers')?.addEventListener('click',loadCustomers);
  document.getElementById('refreshTours')?.addEventListener('click',loadTours);
  document.getElementById('bookingsTableWrap')?.addEventListener('change',async event=>{const select=event.target.closest('[data-booking-status]');if(!select)return;select.disabled=true;try{await api(`/api/admin/bookings/${encodeURIComponent(select.dataset.id)}`,{method:'PATCH',body:JSON.stringify({status:select.value})});await loadBookings();await loadStats();}catch(error){alert(error.message||'Could not update booking status.');}finally{select.disabled=false;}});
  document.getElementById('tourCreateForm')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type=submit]');button.disabled=true;try{await api('/api/admin/tours',{method:'POST',body:JSON.stringify(tourPayload(form))});form.reset();form.querySelector('[name=published]').checked=true;feedback('tourFeedback','Tour created and ready to publish.');await loadTours();await loadStats();}catch(error){feedback('tourFeedback',error.message||'Could not create tour.');}finally{button.disabled=false;}});
  document.getElementById('customersTableWrap')?.addEventListener('submit',async event=>{const form=event.target.closest('.customer-edit-form');if(!form)return;event.preventDefault();const button=form.querySelector('button[type=submit]');const d=new FormData(form);const payload=Object.fromEntries(['name','email','phone','preferred_language','notes'].map(key=>[key,String(d.get(key)||'').trim()]));button.disabled=true;try{await api(`/api/admin/customers/${encodeURIComponent(form.dataset.id)}`,{method:'PATCH',body:JSON.stringify(payload)});feedback('customerFeedback','Customer profile updated.');await loadCustomers();}catch(error){alert(error.message||'Could not update customer.');}finally{button.disabled=false;}});
  document.getElementById('toursList')?.addEventListener('submit',async event=>{const form=event.target.closest('.tour-edit-form');if(!form)return;event.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;try{await api(`/api/admin/tours/${encodeURIComponent(form.dataset.id)}`,{method:'PATCH',body:JSON.stringify(tourPayload(form))});feedback('tourFeedback','Tour updated.');await loadTours();await loadStats();}catch(error){alert(error.message||'Could not update tour.');}finally{button.disabled=false;}});
  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = button.dataset.id;
    button.disabled = true;
    try {
      if (button.dataset.action === 'approve') {
        await api(`/api/admin/reviews/${encodeURIComponent(id)}/approve`, { method: 'POST', body: '{}' });
        await loadReviews();
      } else if (button.dataset.action === 'delete-review') {
        if (!confirm('Delete this guest review permanently?')) { button.disabled = false; return; }
        await api(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
        await loadReviews();
      } else if (button.dataset.action === 'move-gallery-up' || button.dataset.action === 'move-gallery-down') {
        const direction = button.dataset.action.endsWith('up') ? 'up' : 'down';
        await api(`/api/admin/gallery/${encodeURIComponent(id)}/move`, { method: 'POST', body: JSON.stringify({ direction }) });
        await loadGallery();
      } else if (button.dataset.action === 'delete-gallery') {
        if (!confirm('Remove this photo from the website gallery?')) { button.disabled = false; return; }
        await api(`/api/admin/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' });
        await loadGallery();
      }
    } catch (error) {
      alert(error.message || 'Could not complete that action.');
      button.disabled = false;
    }
  });

  // Admin thumbnails open a larger preview; gallery item names remain available below.
  document.addEventListener('click', event => {
    const img = event.target.closest('.admin-gallery-card img, .admin-review-photos img');
    if (!img) return;
    event.preventDefault();
    let dialog = document.getElementById('adminImagePreview');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'adminImagePreview';
      dialog.className = 'admin-image-preview';
      dialog.innerHTML = '<button type="button" class="admin-image-preview-close" aria-label="Close preview">×</button><img alt=""><p></p><a target="_blank" rel="noopener">Open original image ↗</a>';
      document.body.appendChild(dialog);
      dialog.querySelector('button').addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    }
    const preview = dialog.querySelector('img');
    preview.src = img.currentSrc || img.src;
    preview.alt = img.alt || 'K-tours photo';
    dialog.querySelector('p').textContent = img.alt || 'K-tours photograph';
    dialog.querySelector('a').href = img.currentSrc || img.src;
    if (!dialog.open) dialog.showModal();
  });

  document.getElementById('galleryItems').addEventListener('submit', async event => {
    const form = event.target.closest('.gallery-edit-form');
    if (!form) return;
    event.preventDefault();
    const id = form.dataset.id;
    const submit = form.querySelector('button[type=submit]');
    const data = new FormData(form);
    const photo = form.querySelector('input[name=photo]').files[0];
    if (photo && (!/^image\/(jpeg|png|webp)$/.test(photo.type) || photo.size > 3 * 1024 * 1024)) {
      alert('Choose JPG, PNG or WebP up to 3 MB.'); return;
    }
    data.set('visible', form.querySelector('input[name=visible]').checked ? 'true' : 'false');
    data.set('sort_order', form.closest('.admin-gallery-card').dataset.order || '0');
    submit.disabled = true;
    try {
      await api(`/api/admin/gallery/${encodeURIComponent(id)}`, { method: 'PATCH', body: data });
      await loadGallery();
      feedback('galleryFeedback', 'Gallery item updated.');
    } catch (error) { alert(error.message || 'Could not update gallery item.'); }
    finally { submit.disabled = false; }
  });

  document.getElementById('galleryForm').addEventListener('submit', async event => {
    event.preventDefault();
    const title = document.getElementById('galleryTitle').value.trim();
    const category = document.getElementById('galleryCategory').value;
    const file = document.getElementById('galleryFile').files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 3 * 1024 * 1024) {
      feedback('galleryFeedback', 'Please choose JPG, PNG or WebP up to 3 MB.');
      return;
    }
    const submit = event.currentTarget.querySelector('button[type=submit]');
    submit.disabled = true;
    feedback('galleryFeedback', 'Uploading photograph…');
    try {
      const formData = new FormData();
      formData.set('title', title);
      formData.set('title_ar', document.getElementById('galleryTitleAr').value.trim() || title);
      formData.set('category', category);
      formData.set('photo', file, file.name);
      await api('/api/admin/gallery', { method: 'POST', body: formData });
      event.currentTarget.reset();
      feedback('galleryFeedback', 'Photo added to the website gallery.');
      await loadGallery();
    } catch (error) {
      feedback('galleryFeedback', error.message || 'Upload failed.');
    } finally {
      submit.disabled = false;
    }
  });

  (async () => {
    try {
      await api('/api/admin/session');
      await showDashboard();
    } catch {
      showLogin();
    }
  })();
})();
