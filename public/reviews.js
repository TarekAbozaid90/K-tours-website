(() => {
  const list = document.getElementById('reviewsList');
  const form = document.getElementById('reviewForm');
  const feedback = document.getElementById('reviewFeedback');
  const filesInput = document.getElementById('reviewPhotos');
  const more = document.getElementById('loadMoreReviews');
  const count = document.getElementById('reviewsCount');
  let rating = 0, files = [], offset = 0, total = 0, busy = false;
  const limit = 24;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items, append) {
    if (!append) list.innerHTML = '';
    if (!items.length && !append) list.innerHTML = '<div class="empty-reviews"><span>✳</span><strong>No published reviews yet.</strong><small>Be the first to share your experience.</small></div>';
    else list.insertAdjacentHTML('beforeend', items.map(item => `<article class="review-item"><div class="review-item-head"><strong>${esc(item.name)}</strong><span class="stars">${'★'.repeat(Number(item.rating)||0)}${'☆'.repeat(5-(Number(item.rating)||0))}</span></div><p>${esc(item.message)}</p><small>${esc(item.country || '')}${item.created_at ? ' · ' + new Date(item.created_at).toLocaleDateString(undefined,{year:'numeric',month:'short'}) : ''}</small>${(item.photo_urls||[]).length ? `<div class="review-item-photos">${item.photo_urls.map(url=>`<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Guest trip photograph" loading="lazy"></a>`).join('')}</div>` : ''}</article>`).join(''));
  }
  async function loadMore() {
    if (busy) return; busy = true; more.disabled = true; more.textContent = 'Loading…';
    try {
      const response = await fetch(`/api/public/reviews?limit=${limit}&offset=${offset}`, {headers:{Accept:'application/json'}});
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Reviews could not be loaded.');
      render(data.reviews || [], offset > 0); total = Number(data.total || 0); offset += (data.reviews || []).length;
      count.textContent = `${Math.min(offset,total)} of ${total} published reviews`;
      more.hidden = offset >= total; more.textContent = 'Load more reviews';
    } catch (error) { if (!offset) list.innerHTML = `<p class="empty-reviews">${esc(error.message)}</p>`; }
    finally { busy = false; more.disabled = false; }
  }
  more.addEventListener('click', loadMore); loadMore();
  document.querySelectorAll('.rating-picker button').forEach(button => button.addEventListener('click', () => {
    rating = Number(button.dataset.rating); document.getElementById('reviewRating').value = rating;
    document.querySelectorAll('.rating-picker button').forEach(star => { const active = Number(star.dataset.rating) <= rating; star.classList.toggle('selected',active); star.textContent = active ? '★' : '☆'; star.setAttribute('aria-checked',String(Number(star.dataset.rating)===rating)); });
  }));
  filesInput.addEventListener('change', () => {
    files = [...filesInput.files];
    if (files.length > 2 || files.some(file => file.size > 3*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type))) { feedback.textContent = 'Choose up to 2 JPG, PNG or WebP photos, 3 MB each.'; filesInput.value=''; files=[]; return; }
    const previews = document.getElementById('photoPreviews'); previews.innerHTML='';
    files.forEach(file => { const img=document.createElement('img'); img.alt='Selected guest photo preview'; const reader=new FileReader(); reader.onload=e=>img.src=e.target.result; reader.readAsDataURL(file); previews.appendChild(img); }); feedback.textContent='';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (!rating) { feedback.textContent='Please choose a star rating.'; return; }
    if (!document.getElementById('reviewConsent').checked) { feedback.textContent='Please confirm the review publication consent.'; return; }
    const data=new FormData(form), payload=new FormData(); payload.set('name',String(data.get('name')||'').trim()); payload.set('country',String(data.get('country')||'').trim()); payload.set('rating',String(rating)); payload.set('message',String(data.get('message')||'').trim()); files.forEach(file=>payload.append('photos',file,file.name));
    const submit=form.querySelector('button[type=submit]'); submit.disabled=true; feedback.textContent='Submitting your review…';
    try { const response=await fetch('/api/public/reviews',{method:'POST',body:payload,headers:{Accept:'application/json'}}); const result=await response.json().catch(()=>({})); if(!response.ok) throw new Error(result.error||'Review submission failed.'); feedback.textContent='Thank you! Your review has been submitted for approval.'; form.reset(); files=[]; rating=0; document.querySelectorAll('.rating-picker button').forEach(b=>{b.textContent='☆';b.classList.remove('selected');}); document.getElementById('photoPreviews').innerHTML=''; }
    catch(error){feedback.textContent=error.message||'Something went wrong. Please try again.';} finally{submit.disabled=false;}
  });
  document.getElementById('year').textContent=new Date().getFullYear();
})();