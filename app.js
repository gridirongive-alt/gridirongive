// Simple frontend prototype for Gridiron Give
// Stores data in localStorage for players, tags, donations

const qs = s => document.querySelector(s);
const qsa = s => document.querySelectorAll(s);

// Helpers
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const storage = {
  get(key){ return JSON.parse(localStorage.getItem(key) || '[]'); },
  set(key, val){ localStorage.setItem(key, JSON.stringify(val)); }
};

// Data shapes in localStorage:
// players: [{id, firstName,lastName,email,hometown,team,password,description,photoDataUrl,tags: [{id,x,y,name,price,raised}] ,donations: []}]

let currentUserId = null; // logged-in player id

// UI refs
const searchInput = qs('#searchInput');
const searchDropdown = qs('#searchDropdown');
const playerList = qs('#playerList');
const btnRegister = qs('#btnRegister');
const btnLogin = qs('#btnLogin');
const btnDashboard = qs('#btnDashboard');
const main = qs('#main');
const home = qs('#home');
const dashboard = qs('#dashboard');
const playerPage = qs('#playerPage');
const modal = qs('#modal');

// Dashboard refs
const imgUpload = qs('#imgUpload');
const imgCanvas = qs('#imgCanvas');
const addTagBtn = qs('#addTagBtn');
const saveProfileBtn = qs('#saveProfile');
const saveChangesBtn = qs('#saveChangesBtn');
const clearTagsBtn = qs('#clearTagsBtn');
const firstNameInput = qs('#firstName');
const lastNameInput = qs('#lastName');
const emailInput = qs('#email');
const hometownInput = qs('#hometown');
const teamInput = qs('#team');
const descriptionInput = qs('#description');
const tabs = qsa('.tabs button');
const tabProfile = qs('#tabProfile'); // equipment pane (was profile & tags)
const tabDonations = qs('#tabDonations');
const tabProfileInfo = qs('#tabProfileInfo'); // new Profile pane
const donationSummary = qs('#donationSummary');
const withdrawBtn = qs('#withdrawBtn');

function init(){
  // Seed a test player for quick testing if none exist
  const players = storage.get('players');
  if(players.length === 0){
    const test = { id: 'player_test_1', firstName: 'Aplayer', lastName: 'Test', email: 'aplayer@example.com', hometown: 'Hometown, ST', team: 'Testers', password: 'test', description: 'Test player for image upload and tags.', photoDataUrl: '', tags: [], donations: [] };
    players.push(test); storage.set('players', players); currentUserId = test.id; btnDashboard.classList.remove('hidden');
    showToast('Test player created and logged in (Aplayer).');
  } else {
    // if there is at least one player, do not auto-login; keep currentUserId null
  }
  renderPlayerList();
  attachEvents();
  // ensure bank items have tooltips (covers static and future dynamic items)
  ensureBankTooltips();
  // initialize texture toggle state
  restoreTexturePref();
}

function attachEvents(){
  btnRegister.addEventListener('click', showRegisterModal);
  btnLogin.addEventListener('click', showLoginModal);
  btnDashboard.addEventListener('click', openDashboard);
  const homeLink = qs('#homeLink');
  if(homeLink) homeLink.addEventListener('click', (e)=>{ e.preventDefault(); home.classList.remove('hidden'); dashboard.classList.add('hidden'); playerPage.classList.add('hidden'); });

  searchInput.addEventListener('input', onSearchInput);
  searchInput.addEventListener('keydown', e => { if(e.key==='Enter') doSearch(searchInput.value); });
  // mirror home search (centered on hero) to the main search behavior
  const homeSearch = qs('#homeSearch');
  if(homeSearch){
    homeSearch.addEventListener('input', e=>{
      searchInput.value = e.target.value;
      onSearchInput();
    });
    homeSearch.addEventListener('keydown', e=>{ if(e.key==='Enter') doSearch(homeSearch.value); });
  }

  imgUpload.addEventListener('change', onImageSelected);
  // Tagging via floating tags is disabled; equipment is managed via the side bank only.
  // Keep the Add Tag button visible but show an informational modal if clicked.
  if(addTagBtn) addTagBtn.addEventListener('click', ()=> showModal(`<div class="card"><h3>Tags Disabled</h3><p class="hint">Floating tags on the image have been removed. Manage equipment and prices using the Equipment Bank on the left, then click "Save Changes" to publish.</p><div class="actions"><button id="closeModal" class="btn primary">Close</button></div></div>`));
  saveProfileBtn.addEventListener('click', saveProfile);
  if(saveChangesBtn) saveChangesBtn.addEventListener('click', saveAllChanges);
  // left-side save button (on Equipment left column) if present
  const saveChangesLeft = qs('#saveChangesLeft');
  if(saveChangesLeft) saveChangesLeft.addEventListener('click', saveAllChanges);
  if(clearTagsBtn) clearTagsBtn.addEventListener('click', clearAllTags);
  withdrawBtn.addEventListener('click', ()=> alert('Withdraw simulated. In production, connect payouts API.'));

  tabs.forEach(b=> b.addEventListener('click', e=> switchTab(e.target.dataset.tab)));

  // texture toggle wiring (topbar button)
  const btnTexture = qs('#btnTextureToggle');
  if(btnTexture){
    btnTexture.addEventListener('click', ()=>{
      const pressed = btnTexture.getAttribute('aria-pressed') === 'true';
      const next = !pressed;
      btnTexture.setAttribute('aria-pressed', next ? 'true' : 'false');
      document.body.classList.toggle('texture-off', !next);
      // Persist preference (true means texture ON)
      localStorage.setItem('textureOn', JSON.stringify(next));
    });
  }

  document.addEventListener('click', e => {
    if(!searchDropdown.contains(e.target) && e.target !== searchInput) searchDropdown.style.display='none';
  });

  // Close modal when clicking outside the card (overlay) or pressing Escape
  modal.addEventListener('click', e => {
    if(e.target === modal) closeModal();
  });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape') closeModal();
  });
}

// --- Registration/Login Modals (simple)
function showRegisterModal(){
  showModal(`<div class="card"><h3>Register Player</h3>
    <div><label for="rFirst">First name</label><input id="rFirst" /></div>
    <div><label for="rLast">Last name</label><input id="rLast" /></div>
    <div><label for="rEmail">Email</label><input id="rEmail" type="email" /></div>
    <div><label for="rTown">Home town</label><input id="rTown" /></div>
    <div><label for="rTeam">Team</label><input id="rTeam" /></div>
    <div><label for="rPass">Password</label><input id="rPass" type="password" /></div>
    <div class="actions"><button id="closeModal" class="btn ghost">Cancel</button><button id="doRegister" class="btn primary">Create account</button></div>
  </div>`);

  qs('#doRegister').addEventListener('click', ()=>{
    const p = {id:uid(), firstName:qs('#rFirst').value.trim(), lastName:qs('#rLast').value.trim(), email:qs('#rEmail').value.trim(), hometown:qs('#rTown').value.trim(), team:qs('#rTeam').value.trim(), password:qs('#rPass').value, description:'', photoDataUrl:'', tags:[], donations:[] };
    const players = storage.get('players');
    players.push(p); storage.set('players', players);
    closeModal();
    currentUserId = p.id; btnDashboard.classList.remove('hidden'); showToast('Account created and logged in.'); openDashboard();
    populateProfileForm(p);
  });

  qs('#closeModal').addEventListener('click', closeModal);
}

function showLoginModal(){
  showModal(`<div class="card"><h3>Login</h3>
    <div><label for="lEmail">Email</label><input id="lEmail" type="email" /></div>
    <div><label for="lPass">Password</label><input id="lPass" type="password" /></div>
    <div class="actions"><button id="closeModal" class="btn ghost">Cancel</button><button id="doLogin" class="btn primary">Login</button></div>
  </div>`);
  qs('#doLogin').addEventListener('click', ()=>{
    const players = storage.get('players');
    const user = players.find(p=> p.email===qs('#lEmail').value.trim() && p.password===qs('#lPass').value);
    if(!user){ alert('Invalid credentials'); return; }
    currentUserId = user.id; btnDashboard.classList.remove('hidden'); closeModal(); openDashboard(); populateProfileForm(user);
  });
  qs('#closeModal').addEventListener('click', closeModal);
}

function doSearch(q){
  const players = storage.get('players');
  const results = players.filter(p=> (p.firstName + ' ' + p.lastName).toLowerCase().includes(q.toLowerCase()));
  renderPlayerList(results);
}

function onSearchInput(){
  const q = searchInput.value.trim();
  if(!q){ searchDropdown.style.display='none'; return; }
  const players = storage.get('players');
  const matches = players.filter(p=> (p.firstName + ' ' + p.lastName).toLowerCase().includes(q.toLowerCase())).slice(0,6);
  searchDropdown.innerHTML = '';
  matches.forEach(p=>{
    const el = document.createElement('div'); el.className='search-suggestion'; el.textContent = `${p.firstName} ${p.lastName} — ${p.team || ''}`;
    el.addEventListener('click', ()=>{ searchDropdown.style.display='none'; openPlayerPage(p.id); });
    searchDropdown.appendChild(el);
  });
  if(matches.length){
    searchDropdown.style.display='block';
    const r = searchInput.getBoundingClientRect();
    searchDropdown.style.left = (r.right - 260) + 'px';
    searchDropdown.style.top = (r.bottom + 6) + 'px';
  } else searchDropdown.style.display='none';
}

function renderPlayerList(list){
  const players = list || storage.get('players');
  playerList.innerHTML='';
  if(players.length===0) playerList.innerHTML='<p>No players yet. Register to be the first!</p>';
  const tpl = qs('#playerCardTpl');
  players.forEach(p=>{
    const node = tpl.content.cloneNode(true);
    const img = node.querySelector('.thumb');
    img.src = p.photoDataUrl || 'gridirongivelogo.png';
    node.querySelector('.name').textContent = p.firstName + ' ' + p.lastName;
    node.querySelector('.team').textContent = p.team || '';
    node.querySelector('.viewLink').addEventListener('click', (e)=>{ e.preventDefault(); openPlayerPage(p.id); });
    // compute percent raised: sum of all tag.raised over sum of all tag.price
    const totalNeeded = (p.tags || []).reduce((s,t)=> s + (t.price||0), 0);
    const totalRaised = (p.tags || []).reduce((s,t)=> s + (t.raised||0), 0);
    const pct = totalNeeded > 0 ? Math.min(100, Math.round((totalRaised / totalNeeded) * 100)) : 0;
    // update the template nodes for progress
    const cpFill = node.querySelector('.cp-fill');
    const cpPct = node.querySelector('.cp-pct');
    if(cpPct) cpPct.textContent = pct + '%';
    // animate width after insertion
    setTimeout(()=>{ try{ if(cpFill) cpFill.style.width = pct + '%'; }catch(e){} }, 60);
    playerList.appendChild(node);
  });
}

function openPlayerPage(playerId){
  const players = storage.get('players');
  const p = players.find(x=>x.id===playerId); if(!p) return;
  home.classList.add('hidden'); dashboard.classList.add('hidden'); playerPage.classList.remove('hidden'); playerPage.innerHTML='';
  const container = document.createElement('div');
  container.className = 'player-view';
  container.innerHTML = `
    <div class="pv-image" id="publicImageWrap"></div>
    <div class="pv-details">
      <h2 style="margin-top:0">${p.firstName} ${p.lastName} <span class="player-email" style="font-size:14px;color:var(--muted);font-weight:400;margin-left:10px"></span></h2>
      <p style="margin:8px 0 16px 0;font-size:15px;color:#444;">${p.description||''}</p>
      <!-- overall player progress: $raised / $goal and percent -->
      <div class="player-overall-progress">
        <div class="opp-top"><div class="opp-values"><span class="opp-raised">$0</span> / <span class="opp-goal">$0</span></div><div class="opp-pct">0%</div></div>
        <div class="opp-bar"><div class="opp-fill" style="width:0%"></div></div>
      </div>
      <h3>Equipment Needs</h3>
      <div id="items" class="equipment-list"></div>
    </div>
  `;
  playerPage.appendChild(container);
  // Smoothly scroll to top so the donor sees the image immediately
  try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(err){ window.scrollTo(0,0); }
  const publicImageWrap = qs('#publicImageWrap');
  if(p.photoDataUrl) publicImageWrap.innerHTML = `<img src="${p.photoDataUrl}" alt="${p.firstName} photo" />`;

  // render email as mailto link plus copy button (if email exists)
  const emailWrap = playerPage.querySelector('.player-email');
  if(emailWrap){
    emailWrap.innerHTML = '';
    if(p.email){
      const a = document.createElement('a'); a.href = `mailto:${p.email}`; a.textContent = p.email; a.style.color = 'var(--muted)'; a.style.textDecoration = 'underline'; a.style.fontWeight = '400';
      emailWrap.appendChild(a);
      const btn = document.createElement('button'); btn.className = 'btn ghost copy-email-btn'; btn.title = 'Copy email'; btn.style.marginLeft = '8px'; btn.style.fontSize = '12px'; btn.textContent = 'Copy';
      btn.addEventListener('click', (e)=>{ e.preventDefault(); copyToClipboard(p.email); });
      emailWrap.appendChild(btn);
    } else {
      emailWrap.textContent = '';
    }
  }

  // equipment list: show name and price, each row clickable (right column)
  const items = qs('#items');
  p.tags = p.tags || [];
  // compute totals for overall player progress
  const totalNeeded = (p.tags || []).reduce((s,t)=> s + (t.price||0), 0);
  const totalRaised = (p.tags || []).reduce((s,t)=> s + (t.raised||0), 0);
  const overallPct = totalNeeded > 0 ? Math.min(100, Math.round((totalRaised / totalNeeded) * 100)) : 0;
  // update overall progress UI
  const oppRaised = qs('.opp-raised'); const oppGoal = qs('.opp-goal'); const oppPct = qs('.opp-pct'); const oppFill = qs('.opp-fill');
  if(oppRaised) oppRaised.textContent = '$' + totalRaised;
  if(oppGoal) oppGoal.textContent = '$' + totalNeeded;
  if(oppPct) oppPct.textContent = overallPct + '%';
  if(oppFill) setTimeout(()=>{ oppFill.style.width = overallPct + '%'; }, 40);
  if(p.tags.length === 0){
    items.innerHTML = '<div style="color:#888;padding:12px;">No equipment listed yet.</div>';
  } else {
    p.tags.forEach(t=>{
      const raised = t.raised || 0;
      const pct = Math.min(100, Math.round((raised / (t.price || 1)) * 100));
      const row = document.createElement('div');
      row.className = 'equipment-row';
      row.innerHTML = `
        <div style="flex:1">
          <div class="equip-name">${t.name}</div>
          <div class="progress"><div class="progress-fill" data-pct="${pct}" style="width:0%"></div></div>
          <div class="progress-text">$${raised} raised of $${t.price}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="equip-price">$${t.price}</div>
          <button class="btn primary donate-btn" data-tag-id="${t.id}">Donate</button>
        </div>
      `;
      items.appendChild(row);
    });
    // attach donate handlers
    items.querySelectorAll('.donate-btn').forEach(b => b.addEventListener('click', e=>{
      const tagId = e.currentTarget.dataset.tagId; openDonateModal(p.id, tagId);
    }));
    // animate progress fills after rendering
    requestAnimationFrame(()=>{
      items.querySelectorAll('.progress-fill').forEach(el=>{
        const target = Number(el.dataset.pct) || 0;
          // add striped animation class while animating
          el.classList.add('striped');
          // trigger the width transition
          el.style.width = target + '%';
          // remove the striped class after the transition ends
          const cleanup = () => { el.classList.remove('striped'); el.removeEventListener('transitionend', cleanup); };
          el.addEventListener('transitionend', cleanup);
          // fallback in case transitionend doesn't fire
          setTimeout(()=>{ el.classList.remove('striped'); }, 1800);
      });
    });
    
  }
}

// copy helper: copies text to clipboard and shows a toast on success/failure
function copyToClipboard(text){
  if(!text) return showToast('No email to copy');
  // use navigator.clipboard when available
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(()=> showToast('Email copied to clipboard'))
      .catch(()=>{
        // fallback to older execCommand method
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position='fixed'; ta.style.left='-9999px'; document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); showToast('Email copied to clipboard'); }catch(err){ showToast('Unable to copy email'); }
        ta.remove();
      });
    return;
  }
  // ultimate fallback
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position='fixed'; ta.style.left='-9999px'; document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); showToast('Email copied to clipboard'); }catch(err){ showToast('Unable to copy email'); }
  ta.remove();
}

function openDonateModal(playerId, tagId){
  const players = storage.get('players'); const p = players.find(x=>x.id===playerId);
  const t = p.tags.find(x=>x.id===tagId);
  showModal(`
    <div class="card" style="display: flex; flex-direction: column; align-items: center; max-width: 540px; min-width: 440px; padding: 32px 28px;">
      <h3 style="text-align: center;">Donate to ${p.firstName} — ${t.name}</h3>
      <div class="donation-calculator" style="width:100%; max-width:440px; margin:0 auto;">
        <label for="donAmt" style="display:block; text-align:center;">Amount player should receive (USD)</label>
        <input id="donAmt" type="number" value="${t.price - (t.raised||0)}" min="0.01" step="0.01" style="margin:0 auto; display:block; width:180px;" />

        <div style="margin-top:12px;">
          <div style="display: flex; gap: 16px;">
            <div style="flex:1;">
              <label for="donName" style="display:block;">Your Name</label>
              <input id="donName" type="text" placeholder="Donor name" style="width:100%;margin-bottom:8px;" />
            </div>
            <div style="flex:1;">
              <label for="donEmail" style="display:block;">Your Email</label>
              <input id="donEmail" type="email" placeholder="Donor email" style="width:100%;margin-bottom:8px;" />
            </div>
          </div>
          
          <label for="donMsg" style="display:block;margin-top:8px;">Message (optional)</label>
          <textarea id="donMsg" rows="2" style="width:100%;margin-bottom:8px;" placeholder="Message to player"></textarea>
        </div>

        <div class="calc-results" style="margin-top:12px;">
          <div class="calc-row" style="justify-content:center;"><div>Donation to Player:  </div><div class="calc-donation">${(t.price - (t.raised||0)).toFixed(2)}</div></div>
          <div class="calc-row" style="justify-content:center;"><div>Fees:  </div><div class="calc-fees">0.00</div></div>
          <div class="calc-row total" style="justify-content:center;">
            <div>Total charge <span class="calc-total-note" style="font-weight:600;margin-left:8px;color:#2a8f4a">(+ 0.00 fees)</span></div>
            <div class="calc-total">0.00</div>
          </div>
        </div>
      </div>
      <div style="margin:16px 0 8px 0; text-align:center;">
        <label style="font-weight:600;">Total charge:</label>
        <span class="donate-total-inline" style="font-size:18px;font-weight:700;padding:4px 10px;background:#f7f7f7;border-radius:6px;user-select:all;cursor:pointer;" id="copyTotalCharge">0.00</span>
        <div style="font-size:13px;color:#666;margin-top:4px;">
        </div>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:center;">
        <div style="overflow: auto;display: flex;flex-direction: column;justify-content: flex-end;align-items: center;width: 259px;background: #5aa863ff;border: 1px solid rgba(0, 0, 0, 0.1);border-radius: 10px;font-family: SQ Market, SQ Market, Helvetica, Arial, sans-serif;">
          <div style="padding: 20px;display:flex;align-items:center;justify-content:center;gap:8px;">
            <a id="embedded-checkout-modal-checkout-button" data-url="https://square.link/u/hwSgeeJ5" style="display: inline-block;font-size: 18px;line-height: 48px;height: 48px;color: #fff;min-width: 160px;background-color: #5aa863ff;text-align: center;box-shadow: 0 0 0 1px rgba(42, 171, 55, 0.1) inset;border-radius: 6px; cursor:pointer;">Continue with donation</a>
          </div>
          <div id="embedded-iframe-wrap" style="display:none;padding:12px;">
            <div id="embedded-iframe-container" style="width:100%;height:520px;max-width:520px;margin:0 auto;border-radius:10px;overflow:hidden;background:#fff;position:relative;">
              <div id="embedded-iframe-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.6));z-index:5">Loading checkout…</div>
            </div>
            <div style="text-align:center;margin-top:8px;"><button id="embedded-close-inline-btn" class="btn ghost">Close</button></div>
          </div>
        </div>
      </div>
      <button id="confirmDonationBtn" class="btn primary" style="margin-top:24px; font-size:22px; padding:16px 48px; border-radius:8px;">Confirm Payment</button>
    </div>
  `);

  // Copy total charge logic
  const totalEl = qs('#copyTotalCharge');
  if (totalEl) {
    totalEl.addEventListener('click', () => {
      const val = totalEl.textContent.replace(/[^0-9.]/g, '').trim();
      navigator.clipboard.writeText(val).then(() => {
        showToast('Total charge copied');
      });
    });
  }

  // Intercept continue with donation button to show instructions popup
  const embeddedBtn = qs('#embedded-checkout-modal-checkout-button');
    if (embeddedBtn) {
      embeddedBtn.addEventListener('click', function (e) {
        e.preventDefault();
        const url = embeddedBtn.getAttribute('data-url');
        // Instead of replacing the whole modal, show a small inline confirmation overlay
        // appended to the existing modal content so the donate modal remains visible.
        const totalCharge = qs('#copyTotalCharge') ? qs('#copyTotalCharge').textContent.replace(/[^0-9.]/g, '').trim() : '0.00';
        const overlayId = 'checkout-confirm-overlay';
        // remove any existing overlay (safety)
        const existing = qs('#' + overlayId);
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.id = overlayId;
        overlay.style = 'position: absolute; inset: 12px; display:flex;align-items:center;justify-content:center; z-index:9999;';
        overlay.innerHTML = `
          <div class="card" style="max-width:520px; width:100%;">
            <h3 style="color:#b33; margin-top:0;">IMPORTANT</h3>
            <p style="margin-bottom:12px;">
              Click <b>Continue</b> to open the checkout and confirm your donation of <b>$${totalCharge}</b> to <b>${p.firstName} ${p.lastName}</b>.<br>
              After completing payment, return to this page and click <b>Confirm Payment</b> to notify ${p.firstName}.
            </p>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
              <button id="cancelCheckout" class="btn ghost">Cancel</button>
              <button id="confirmCheckout" class="btn primary">Continue</button>
            </div>
          </div>
        `;

        // position overlay within the modal container
        // modal is the root modal element used by showModal(); append the overlay there
        modal.appendChild(overlay);

        const cancelBtn = qs('#cancelCheckout');
        const confirmBtn = qs('#confirmCheckout');
        if (cancelBtn) cancelBtn.addEventListener('click', () => {
          overlay.remove();
        });
        if (confirmBtn) {
          confirmBtn.addEventListener('click', () => {
            // center popup
            const title = 'Square Payment Links';
            const topWindow = window.top ? window.top : window;
            const dualScreenLeft = topWindow.screenLeft !== undefined ? topWindow.screenLeft : topWindow.screenX;
            const dualScreenTop = topWindow.screenTop !== undefined ? topWindow.screenTop : topWindow.screenY;
            const width = topWindow.innerWidth || document.documentElement.clientWidth || screen.width;
            const height = topWindow.innerHeight || document.documentElement.clientHeight || screen.height;
            const h = Math.floor(height * 0.75);
            const w = 500;
            const systemZoom = width / topWindow.screen.availWidth;
            const left = (width - w) / 2 / systemZoom + dualScreenLeft;
            const top = (height - h) / 2 / systemZoom + dualScreenTop;
            const newWindow = window.open(url, title, `scrollbars=yes, width=${Math.floor(w / systemZoom)}, height=${Math.floor(h / systemZoom)}, top=${Math.floor(top)}, left=${Math.floor(left)}`);
            if (window.focus && newWindow) newWindow.focus();
            // do NOT close the main donate modal; only remove the small overlay so the user
            // can return and click "Confirm Payment" after completing the checkout.
            overlay.remove();
            showToast('Checkout opened — return here and click Confirm Payment after paying.');
          });
        }
      });
  }

  // Confirm Payment button logic
  const confirmBtn = qs('#confirmDonationBtn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      // Get the current total charge
      const amtInput = qs('#donAmt');
      const amt = Number(amtInput && amtInput.value) || 0;
      const breakdown = calculateTotalCharge(amt);
      showModal(`
        <div class="card" style="max-width:400px;text-align:center;">
          <h3>Confirm Your Donation</h3>
          <p>This is confirming your donation of <b>$${breakdown.totalCharged.toFixed(2)}</b> (including fees) was made.<br>
          If you did not proceed with the donation, close out of this, and click the green 'Continue Donation' button.<br>
          Confirming will notify the player and update their progress. Click confirm when donation was made.</p>
          <button id="finalConfirmBtn" class="btn" style="margin-top:18px;background:#2a8f4a;color:#fff;">Confirm Donation Was Made</button>
          <button id="cancelConfirmBtn" class="btn ghost" style="margin-top:8px;">Back</button>
        </div>
      `);
      qs('#cancelConfirmBtn').addEventListener('click', () => {
        closeModal();
        openDonateModal(p.id, t.id);
      });
      qs('#cancelConfirmBtn').addEventListener('click', closeModal);
      qs('#finalConfirmBtn').addEventListener('click', () => {
        // Record donation locally
        const donation = {
          id: uid(),
          playerId: p.id,
          tagId: t.id,
          amount: amt,
          name: 'Anonymous',
          email: '',
          message: '',
          createdAt: new Date().toISOString()
        };
        p.donations = p.donations || [];
        p.donations.push(donation);
        t.raised = (t.raised || 0) + amt;
        const playersAll = storage.get('players');
        const idx = playersAll.findIndex(x => x.id === p.id);
        playersAll[idx] = p;
        storage.set('players', playersAll);
        closeModal();
        showToast('Thank you! Donation confirmed.', { pulse: true });
        setTimeout(() => openPlayerPage(p.id), 200);
      });
    });
  }

  // helper to compute grossed-up total and breakup of fees using tiered platform fee
  function calculateTotalCharge(donationAmount){
    // square fees
    const squareFixedFee = 0.30;
    const squarePercentageFee = 0.029;

    // platform fee tiers (capped at $5.50 for $500+)
    let platformFee = 1.00;
    if (donationAmount >= 49 && donationAmount < 100) platformFee = 1.50;
    else if (donationAmount >= 100 && donationAmount < 149) platformFee = 2.00;
    else if (donationAmount >= 149 && donationAmount < 500) {
      const extraTiers = Math.floor((donationAmount - 149) / 50) + 1; // each $50 above 149 adds $0.50
      platformFee = 2.00 + (extraTiers * 0.50);
    } else if (donationAmount >= 500) {
      // compute the capped fee for the 500+ bucket (based on the same progression)
      const cappedExtra = Math.floor((500 - 149) / 50) + 1;
      platformFee = 2.00 + (cappedExtra * 0.50);
      // ensure absolute cap at 5.50
      platformFee = Math.min(platformFee, 5.50);
    }

    // safety: platform fee should never be negative
    platformFee = Math.max(0, Number(platformFee.toFixed(2)));

    // gross-up formula: (donation + platform + fixed) / (1 - percent)
    const totalBeforeFees = donationAmount + platformFee + squareFixedFee;
    const totalCharged = totalBeforeFees / (1 - squarePercentageFee);
    const totalChargedRounded = parseFloat(totalCharged.toFixed(2));
    // estimate processing fee as charged minus donation and platform (this includes the fixed bit)
    const processingFee = parseFloat((totalChargedRounded - donationAmount - platformFee).toFixed(2));
    // total fees shown to donor = platform fee + processing fee
    const feesTotal = parseFloat((platformFee + processingFee).toFixed(2));
    return {
      totalCharged: totalChargedRounded,
      platformFee: parseFloat(platformFee.toFixed(2)),
      donationAmount: parseFloat(donationAmount.toFixed(2)),
      processingFee,
      feesTotal
    };
  }

  // update UI helper + validation
  function updateCalcUI(){
    const input = qs('#donAmt');
    const val = Number(input.value) || 0;
  const res = calculateTotalCharge(val);
  const elDonation = qs('.calc-donation');
  const elFees = qs('.calc-fees');
  const elTotal = qs('.calc-total');
  const elNote = qs('.calc-total-note');
  const donateBtn = qs('#doDonate');
  const displayTotalInline = qs('.donate-total-inline');

    // format currency helper
    const fmt = v => '$' + Number(v).toFixed(2);

  if(elDonation) elDonation.textContent = fmt(val);
  if(elFees) elFees.textContent = fmt(res.feesTotal);
  if(elTotal) elTotal.textContent = fmt(res.totalCharged);
  if(elNote) elNote.textContent = `(+ ${fmt(res.feesTotal)} fees)`;
  if(displayTotalInline) displayTotalInline.textContent = fmt(res.totalCharged);

    // validation: amount must be > 0.00
    const validAmount = val > 0 && Number.isFinite(val);
    // require confirmation checkbox to be checked before enabling Donate
    const confirmed = elConfirm ? elConfirm.checked : true;
    if(donateBtn) donateBtn.disabled = !(validAmount && confirmed);
    // show subtle invalid state on the input
    if(!validAmount) input.classList.add('invalid'); else input.classList.remove('invalid');
  }

  // wire up live update
  const donInput = qs('#donAmt');
  if(donInput){
    donInput.addEventListener('input', updateCalcUI);
    donInput.addEventListener('blur', updateCalcUI);
    // initialize
    updateCalcUI();
  }
  
  // Try to render Square card input when modal opens (graceful no-op if SDK not present)
  let squareCard = null;
  async function tryAttachSquare(){
    try{
      const modalCard = modal.querySelector('.card');
      if(!modalCard){ console.warn('Modal card not found when attaching Square card UI'); squareCard = null; return; }

      // ensure a visible status node for errors
      let statusEl = modalCard.querySelector('.card-payment-status');
      if(!statusEl){ statusEl = document.createElement('div'); statusEl.className = 'card-payment-status'; statusEl.style.marginTop = '8px'; statusEl.style.color = '#b33'; modalCard.insertBefore(statusEl, modalCard.firstChild); }

      // ensure card container exists
      let cardHolder = modalCard.querySelector('#card-container');
      if(!cardHolder){ cardHolder = document.createElement('div'); cardHolder.id = 'card-container'; cardHolder.style.marginTop = '10px'; modalCard.appendChild(cardHolder); }

      // basic checks and helpful logging
      if(!window.Square){
        const msg = 'Square SDK missing (window.Square is undefined). Is the <script> for sandbox.web.squarecdn.com included?';
        console.warn(msg); statusEl.textContent = msg; squareCard = null; return;
      }
      if(!window.SQUARE_APPLICATION_ID || !window.SQUARE_LOCATION_ID){
        const msg = 'Square Application ID or Location ID not set (window.SQUARE_APPLICATION_ID / window.SQUARE_LOCATION_ID).';
        console.warn(msg); statusEl.textContent = msg; squareCard = null; return;
      }

      console.log('Initializing Square payments with app id', window.SQUARE_APPLICATION_ID, 'location', window.SQUARE_LOCATION_ID);
      const payments = window.Square.payments(window.SQUARE_APPLICATION_ID, window.SQUARE_LOCATION_ID);
      squareCard = await payments.card();
      await squareCard.attach('#card-container');
      console.log('Square card attached');
      statusEl.textContent = '';
    }catch(err){
      console.error('Square attach error:', err);
      const modalCard = modal.querySelector('.card');
      const statusEl = modalCard && modalCard.querySelector('.card-payment-status');
      if(statusEl) statusEl.textContent = 'Card payments unavailable: ' + (err && err.message ? err.message : 'initialization failed');
      squareCard = null;
    }
  }
  tryAttachSquare();

  // Attach the Square Payment Link popup behavior (replaces inline script from Square example)
  const embeddedBtn2 = qs('#embedded-checkout-modal-checkout-button');
  if(embeddedBtn2){
    // Prevent direct navigation here; the confirmation modal handler (attached inside the donate flow)
    // will open the popup. This no-op listener simply prevents default anchor behavior.
    embeddedBtn2.addEventListener('click', function (e) {
      e.preventDefault();
    });
  }

  // Inline embed handler: attempts to create an iframe inside the modal. If embedding is blocked by X-Frame-Options
  // or similar headers, the iframe may fail to load — we fallback to opening the popup above.
  const inlineBtn = qs('#embedded-open-inline-btn');
  const iframeWrap = qs('#embedded-iframe-wrap');
  const iframeContainer = qs('#embedded-iframe-container');
  const closeInline = qs('#embedded-close-inline-btn');
  if(inlineBtn && iframeWrap && iframeContainer){
    inlineBtn.addEventListener('click', (e)=>{
      e.preventDefault();
      const url = embeddedBtn ? embeddedBtn.getAttribute('data-url') : null;
      if(!url){ showToast('Checkout URL unavailable'); return; }
      // show wrapper and add iframe
      iframeWrap.style.display = 'block';
      // remove previous iframe if any
      const existing = iframeContainer.querySelector('iframe'); if(existing) existing.remove();
      const ifr = document.createElement('iframe');
      ifr.src = url;
      ifr.width = '100%';
      ifr.height = '100%';
      ifr.style.border = '0';
      ifr.style.width = '100%';
      ifr.style.height = '100%';
      ifr.style.display = 'block';
      ifr.setAttribute('allowpaymentrequest','');
      // loading UI
      const loading = qs('#embedded-iframe-loading'); if(loading) loading.style.display = 'flex';
      let loaded = false;
      const loadTimeout = setTimeout(()=>{
        if(!loaded){
          // likely blocked — fallback to popup
          if(embeddedBtn){ embeddedBtn.click(); }
          showToast('Inline checkout blocked — opening external window');
          // hide iframe wrapper
          iframeWrap.style.display = 'none';
        }
      }, 3000);
      ifr.onload = ()=>{
        loaded = true;
        clearTimeout(loadTimeout);
        const loading = qs('#embedded-iframe-loading'); if(loading) loading.style.display = 'none';
      };
      ifr.onerror = ()=>{
        clearTimeout(loadTimeout);
        if(embeddedBtn) embeddedBtn.click();
        showToast('Unable to embed checkout — opened in new window');
        iframeWrap.style.display = 'none';
      };
      iframeContainer.appendChild(ifr);
    });
  }
  if(closeInline){ closeInline.addEventListener('click', ()=>{ const ifr = iframeContainer.querySelector('iframe'); if(ifr) ifr.remove(); iframeWrap.style.display='none'; }); }

  qs('#doDonate').addEventListener('click', async ()=>{
    const amt = Number(qs('#donAmt').value) || 0; const name = qs('#donName').value.trim(); const email = qs('#donEmail').value.trim(); const anon = qs('#donAnon').checked; const msg = qs('#donMsg').value.trim();
    if(amt<=0){ alert('Enter donation amount'); return; }
    const breakdown = calculateTotalCharge(amt);

    // If squareCard is available, attempt tokenization and call backend /api/process-payment
    if(squareCard){
      try{
        const result = await squareCard.tokenize();
        if(result.status === 'OK'){
          const token = result.token;
          // POST to backend to process payment (server should call Square Payments API securely)
          await fetch('/api/process-payment', {
            method: 'POST', headers: {'Content-Type':'application/json'},
            body: JSON.stringify({ source_id: token, amount: Math.round(breakdown.totalCharged * 100), donationAmount: breakdown.donationAmount, platformFee: breakdown.platformFee, tagId, playerId })
          });
          // On success, record donation locally as well (simulate immediate settlement)
        } else {
          // tokenization failed - fall back to local flow
          console.warn('Square tokenization failed', result);
        }
      }catch(err){
        console.warn('Square flow failed, falling back to local', err);
      }
    }

    // record donation locally (fallback / optimistic update)
    const donation = {id:uid(), playerId, tagId, amount:amt, name: anon ? 'Anonymous' : name, email: anon ? '' : email, message:msg, createdAt: new Date().toISOString() };
    p.donations = p.donations || []; p.donations.push(donation);
    // update tag raised
    t.raised = (t.raised||0) + amt;
    // persist
    const playersAll = storage.get('players');
    const idx = playersAll.findIndex(x=>x.id===p.id); playersAll[idx] = p; storage.set('players', playersAll);
    closeModal();
    // show a pulsing toast confirmation for donations
    showToast('Thank you! Donation recorded.', { pulse: true });
    // re-open the player page to refresh progress UI
    setTimeout(()=> openPlayerPage(p.id), 200);
    // Simulate email sending using mailto (donor confirmation) and mailto to player (notification)
    if(email){
      const subject = encodeURIComponent('Thank you for your donation');
      const body = encodeURIComponent(`Thank you for donating $${amt} to ${p.firstName} ${p.lastName} (${t.name}).`);
      // open mailto in new tab (user will send)
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
    }
    // notify player (if not anonymous send donor info; otherwise name/email hidden)
    const playerNotify = encodeURIComponent(`Donation: $${amt} to ${t.name} by ${anon ? 'Anonymous' : name} ${anon ? '' : '('+email+')'}\nMessage: ${msg}`);
    window.open(`mailto:${p.email}?subject=${encodeURIComponent('New donation received')}&body=${playerNotify}`);
  });
  qs('#closeModal').addEventListener('click', closeModal);
}

// --- Dashboard and tagging ---
function openDashboard(){
  if(!currentUserId){ alert('Please log in or register'); return; }
  home.classList.add('hidden'); playerPage.classList.add('hidden'); dashboard.classList.remove('hidden');
  const players = storage.get('players'); const p = players.find(x=>x.id===currentUserId); if(!p) return;
  populateProfileForm(p);
  renderDashboardImage(p);
  renderDonationSummary(p);
  // attach pointer listeners for bank items (smooth dragging)
  attachBankPointerListeners();
  // ensure any bank items have tooltips (in case tags were added)
  ensureBankTooltips();
}

function populateProfileForm(p){
  firstNameInput.value = p.firstName || ''; lastNameInput.value = p.lastName || ''; emailInput.value = p.email || ''; hometownInput.value = p.hometown||''; teamInput.value = p.team||''; descriptionInput.value = p.description||'';
}

function saveProfile(){
  const players = storage.get('players'); const p = players.find(x=>x.id===currentUserId);
  p.firstName = firstNameInput.value.trim(); p.lastName = lastNameInput.value.trim(); p.email = emailInput.value.trim(); p.hometown = hometownInput.value.trim(); p.team = teamInput.value.trim(); p.description = descriptionInput.value.trim();
  const idx = players.findIndex(x=>x.id===p.id); players[idx] = p; storage.set('players', players); showToast('Profile saved'); renderPlayerList();
}

function onImageSelected(e){
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader(); reader.onload = ev=>{
    const data = ev.target.result; const players = storage.get('players'); const p = players.find(x=>x.id===currentUserId);
    p.photoDataUrl = data; const idx = players.findIndex(x=>x.id===p.id); players[idx] = p; storage.set('players', players);
    renderDashboardImage(p); renderPlayerList();
  }; reader.readAsDataURL(file);
}

function renderDashboardImage(p){
  imgCanvas.innerHTML = '';
  if(p.photoDataUrl) imgCanvas.innerHTML = `<img src="${p.photoDataUrl}" />`;
  // Tags are no longer rendered as floating elements on the image.
  // Equipment and prices are managed exclusively through the side bank and synced via "Save Changes".

  // Image area is now decorative only; clicking does not create floating tags.
  // Keep the image display but disable click-to-add behavior.
  imgCanvas.addEventListener('click', e=>{
    // intentionally empty: bank-driven equipment only
  });
  // re-attach bank listeners (in case of re-render)
  attachBankPointerListeners();
}

// Bank pointer listeners removed in this workflow. Provide a no-op to avoid runtime errors.
function attachBankPointerListeners(){
  // intentionally empty: side bank is static and non-draggable in the current UX
}

// Pointer drag helpers
// Floating tag drag logic removed. Equipment positions are no longer stored via on-image interaction.


// Save all changes (tag positions and profile fields)
function saveAllChanges(){
  if(!currentUserId) return;
  const players = storage.get('players');
  const p = players.find(x=>x.id===currentUserId);
  // profile fields
  p.firstName = firstNameInput.value.trim();
  p.lastName = lastNameInput.value.trim();
  p.email = emailInput.value.trim();
  p.hometown = hometownInput.value.trim();
  p.team = teamInput.value.trim();
  p.description = descriptionInput.value.trim();

  // Sync equipment bank items and prices to tags
  const bankItems = document.querySelectorAll('.side-bank .bank-item');
  p.tags = p.tags || [];
  bankItems.forEach(b => {
    const name = b.dataset.name || b.textContent.trim();
    const priceInput = b.querySelector('.price-input');
    const price = priceInput ? Number(priceInput.value) || 1 : 1;
    let tag = p.tags.find(t => (t.name||'').toLowerCase() === name.toLowerCase());
    if(tag) {
      tag.price = price;
    } else {
      // Add missing equipment as a tag, default position center
      p.tags.push({id:uid(), name, price, x:0.5, y:0.5, raised:0});
    }
  });

  // tags positions are already committed on pointerup; just persist the model
  const idx = players.findIndex(x=>x.id===p.id);
  players[idx] = p;
  storage.set('players', players);
  showToast('Changes saved');
  renderPlayerList();
  // Ensure tooltips remain present after dynamic updates
  ensureBankTooltips();
}

// Ensure each bank-item has a tooltip node with helpful text
function ensureBankTooltips(){
  const bankItems = document.querySelectorAll('.side-bank .bank-item');
  bankItems.forEach(b => {
    if(b.querySelector('.tooltip')) return;
    const name = b.dataset.name || b.textContent.trim();
    const tip = document.createElement('span'); tip.className = 'tooltip';
    tip.textContent = `Price to fully fund this item: $${(b.querySelector('.price-input') ? Number(b.querySelector('.price-input').value) : '')}`;
    b.appendChild(tip);
  });
}

// Restore texture preference from localStorage and apply
function restoreTexturePref(){
  try{
    const raw = localStorage.getItem('textureOn');
    if(raw === null) return; // default keep texture
    const on = JSON.parse(raw);
    document.body.classList.toggle('texture-off', !on);
    const btn = qs('#btnTextureToggle'); if(btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }catch(err){ /* ignore */ }
}

function clearAllTags(){
  if(!currentUserId) return; if(!confirm('Remove all tags for this player? This cannot be undone.')) return;
  const players = storage.get('players'); const p = players.find(x=>x.id===currentUserId); p.tags = []; const idx = players.findIndex(x=>x.id===p.id); players[idx] = p; storage.set('players', players); renderDashboardImage(p); renderPlayerList(); showToast('All tags cleared');
}

function createTagEditing(x=0.5,y=0.5){
  // open small modal to create a tag at position
  showModal(`<div class="card"><h3>Add Tag</h3>
    <div><label for="tName">Name</label><input id="tName" /></div>
    <div><label for="tPrice">Price (USD)</label><input id="tPrice" type="number" value="50" /></div>
    <div class="actions"><button id="closeModal" class="btn ghost">Cancel</button><button id="doAddTag" class="btn primary">Add</button></div>
  </div>`);
  qs('#doAddTag').addEventListener('click', ()=>{
    const name = qs('#tName').value.trim(); const price = Number(qs('#tPrice').value)||0; if(!name || price<=0){ alert('Enter name and price'); return; }
    const players = storage.get('players'); const p = players.find(x=>x.id===currentUserId);
    p.tags = p.tags || [];
    const exists = p.tags.some(t=> (t.name||'').toLowerCase() === (name||'').toLowerCase());
    if(exists){ alert('A tag for this item already exists. Remove it first if you want to add a new one.'); return; }
    const tag = {id:uid(), name, price, x, y, raised:0}; p.tags.push(tag); const idx = players.findIndex(x=>x.id===p.id); players[idx]=p; storage.set('players', players); closeModal(); renderDashboardImage(p); renderPlayerList();
  });
  qs('#closeModal').addEventListener('click', closeModal);
}

function editTag(playerId, tagId){
  const players = storage.get('players'); const p = players.find(x=>x.id===playerId);
  const t = p.tags.find(x=>x.id===tagId);
  showModal(`<div class="card"><h3>Edit Tag</h3>
    <div><label for="tName">Name</label><input id="tName" value="${t.name}" /></div>
    <div><label for="tPrice">Price</label><input id="tPrice" type="number" value="${t.price}" /></div>
    <div class="actions"><button id="doDeleteTag" class="btn ghost">Delete</button><button id="closeModal" class="btn ghost">Cancel</button><button id="doSaveTag" class="btn primary">Save</button></div>
  </div>`);
  qs('#doSaveTag').addEventListener('click', ()=>{
    t.name = qs('#tName').value.trim(); t.price = Number(qs('#tPrice').value)||0; storage.set('players', players); closeModal(); renderDashboardImage(p); renderPlayerList();
  });
  qs('#doDeleteTag').addEventListener('click', ()=>{
    if(!confirm('Delete this tag?')) return; p.tags = p.tags.filter(x=>x.id!==tagId); storage.set('players', players); closeModal(); renderDashboardImage(p); renderPlayerList();
  });
  qs('#closeModal').addEventListener('click', closeModal);
}

function renderDonationSummary(p){
  donationSummary.innerHTML = '';
  const total = (p.donations||[]).reduce((s,d)=> s + d.amount, 0);
  donationSummary.innerHTML = `<div>Total raised: $${total}</div><h4>History</h4>`;
  (p.donations||[]).slice().reverse().forEach(d=>{
    // try to resolve the equipment name from tagId
    const tag = (p.tags||[]).find(t => t.id === d.tagId);
    const itemName = tag ? tag.name : (d.tagName || 'Unknown item');
    const el = document.createElement('div'); el.className='donation-item';
    el.innerHTML = `<div>${d.name} — $${d.amount} <span style="color:#666;margin-left:8px;font-size:13px">(${itemName})</span></div><div>${new Date(d.createdAt).toLocaleString()}</div>`;
    donationSummary.appendChild(el);
  });
}

function switchTab(tab){
  tabs.forEach(b=> b.classList.toggle('active', b.dataset.tab===tab));
  // 'equipment' shows the #tabProfile pane (kept the id for backward compatibility)
  tabProfile.classList.toggle('hidden', tab!=='equipment');
  tabDonations.classList.toggle('hidden', tab!=='donations');
  if(tabProfileInfo) tabProfileInfo.classList.toggle('hidden', tab!=='profile');
}

// Modal helpers
function showModal(html){
  // only open modal when we have HTML content
  if(!html || typeof html !== 'string' || html.trim() === '') return;
  modal.innerHTML = html;
  // make visibility deterministic via inline style
  modal.style.display = 'flex';
  modal.classList.remove('hidden');
  // focus first input inside modal for better UX
  const firstInput = modal.querySelector('input, textarea, button');
  if(firstInput) firstInput.focus();
}

function closeModal(){
  modal.innerHTML = '';
  modal.style.display = 'none';
  modal.classList.add('hidden');
}

// small toast
function showToast(msg, opts = {}){
  // opts: { pulse: boolean }
  const t = document.createElement('div');
  t.className = 'toast';
  if(opts.pulse) t.classList.add('pulse');
  t.setAttribute('role', 'status');
  t.setAttribute('aria-live', 'polite');
  t.textContent = msg;
  document.body.appendChild(t);
  // force a reflow to ensure CSS animations trigger
  // eslint-disable-next-line no-unused-expressions
  t.offsetHeight;
  // remove pulse class after a little while so CSS can rest (if present)
  const removeAfter = 3200;
  setTimeout(()=>{
    t.classList.remove('pulse');
  }, 800);
  setTimeout(()=>{
    t.classList.add('hide');
  }, removeAfter - 300);
  setTimeout(()=>{
    t.remove();
  }, removeAfter);
}

function showDonateModal(playerId, tagId) {
    const player = getPlayerById(playerId); // existing helper assumed
    const tag = (player.tags || []).find(t => t.id === tagId) || { name: 'Item', price: 0 };

    const html = `
      <div class="modal-card">
        <h3>DONATE TO ${escapeHtml(player.firstName || player.name || 'Player')} — ${escapeHtml(tag.name)}</h3>

        <label>Amount player should receive (USD)</label>
        <input id="donationAmount" type="number" min="0" step="0.01" class="price-input" placeholder="e.g. 25.00" />

        <div class="donate-breakdown card">
          <div class="db-row">
            <div>Donation</div>
            <div id="db-donation">$0.00</div>
          </div>
          <!-- processing and platform rows removed per request -->
        </div>

       

        <div class="donate-footer">
          <div class="donate-actions">
            <button id="cancelDonate" class="btn ghost">Cancel</button>
            
          </div>
          <div class="donate-total-wrap">
            <div class="donate-total">Total: <span id="donateTotal">$0.00</span></div>
            <div class="donate-fees">Fees: <span id="donateFees">$0.00</span></div>
          </div>
        </div>
      </div>
    `;

    showModal(html);

    const amountInput = qs('#donationAmount');
    const donationLabel = qs('#db-donation');
    const totalLabel = qs('#donateTotal');
    const feesLabel = qs('#donateFees');
    const donateBtn = qs('#doDonate');
    const cancelBtn = qs('#cancelDonate');

    function updateUI() {
        const val = parseFloat(amountInput.value);
        const valid = !isNaN(val) && val > 0;
        if (!valid) {
            donationLabel.textContent = formatCurrency(0);
            totalLabel.textContent = formatCurrency(0);
            feesLabel.textContent = formatCurrency(0);
            donateBtn.disabled = true;
            return;
        }

        const breakdown = calculateTieredCharge(val); // uses your new function
        // breakdown includes: totalCharged, platformFee, donationAmount, squareFeeEstimate
        const feesTotal = roundToCents(breakdown.platformFee + breakdown.squareFeeEstimate);
        donationLabel.textContent = formatCurrency(breakdown.donationAmount);
        totalLabel.textContent = formatCurrency(breakdown.totalCharged);
        feesLabel.textContent = formatCurrency(feesTotal);
        donateBtn.disabled = false;
    }

    amountInput.addEventListener('input', updateUI);

    cancelBtn.addEventListener('click', () => closeModal());
    donateBtn.addEventListener('click', () => {
        const val = parseFloat(amountInput.value);
        if (isNaN(val) || val <= 0) return;
        const donorName = qs('#donorName').value.trim();
        const donorEmail = qs('#donorEmail').value.trim();
        const donorMessage = qs('#donorMessage').value.trim();

        const breakdown = calculateTieredCharge(val);
        const feesTotal = roundToCents(breakdown.platformFee + breakdown.squareFeeEstimate);

        // existing donation flow: record donation locally and/or open external payment
        recordDonation({
            playerId,
            tagId,
            donorName,
            donorEmail,
            message: donorMessage,
            amountToPlayer: breakdown.donationAmount,
            totalCharged: breakdown.totalCharged,
            fees: feesTotal,
            platformFee: breakdown.platformFee,
            processingEstimate: breakdown.squareFeeEstimate,
            timestamp: Date.now()
        });

        closeModal();
        showToast('Thank you — donation started', { pulse: true });
        // re-open player page or refresh UI as existing flow does
        setTimeout(() => openPlayerPage(playerId), 300);
    });

    // helper small utilities used above (assume equivalents exist in your codebase)
    function formatCurrency(n) { return '$' + Number(n || 0).toFixed(2); }
    function roundToCents(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
}

init();
require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const app = express();
app.use(express.json());

const SQUARE_TOKEN = process.env.SQUARE_ACCESS_TOKEN;
const LOCATION_ID = process.env.SQUARE_LOCATION_ID;

app.post('/api/process-payment', async (req, res) => {
  const { source_id, amount, donationAmount, platformFee } = req.body;
  const idempotencyKey = crypto.randomUUID();
  try {
    const resp = await fetch('https://connect.squareupsandbox.com/v2/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SQUARE_TOKEN}`,
        'Square-Version': '2023-09-19'
      },
      body: JSON.stringify({
        source_id,
        idempotency_key: idempotencyKey,
        amount_money: { amount: parseInt(amount, 10), currency: 'USD' },
        location_id: LOCATION_ID,
        note: `Donation ${donationAmount}`
      })
    });
    const data = await resp.json();
    if (!resp.ok) return res.status(400).json({ error: data });
    // persist donation in your DB here
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  // verify Square webhook signature using your webhook secret (recommended)
  const payload = JSON.parse(req.body.toString());
  // handle checkout.payment or payment.created events: update player/tag totals
  console.log('webhook event', payload.type);
  res.status(200).send();
});

app.listen(process.env.PORT || 4242, () => console.log('server listening'));
