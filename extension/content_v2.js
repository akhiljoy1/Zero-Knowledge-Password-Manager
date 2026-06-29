/**
 * VaultZero - Bulletproof Content Script
 */
if (window.vz_content_loaded) {
  console.log("[VaultZero] Script already active. Skipping duplicate.");
} else {
  window.vz_content_loaded = true;
  const isTopFrame = window.self === window.top;

  // Global state
  let currentMatches = [];
  let lastFocusedField = null;

  /**
   * Global Event Delegation for Field Detection
   */
  document.addEventListener('focusin', (e) => handleInteraction(e.target));
  document.addEventListener('mousedown', (e) => handleInteraction(e.target));

  // --- Communication Safety ---
  function safeSendMessage(msg, cb) {
    try {
      if (chrome.runtime && chrome.runtime.id) {
        chrome.runtime.sendMessage(msg, (response) => {
          if (chrome.runtime.lastError) return;
          if (cb) cb(response);
        });
      }
    } catch (e) {}
  }

  async function handleInteraction(target) {
    if (!target || target.tagName !== 'INPUT') return;
    
    // Explicitly allow text, email, tel, and password fields
    const allowedTypes = ['text', 'email', 'password', 'tel', 'url'];
    if (!allowedTypes.includes(target.type) && target.type !== '') return;
    
    if (target.readOnly || target.disabled) return;

    lastFocusedField = target;

    // Request matches
    const domain = window.location.hostname;
    chrome.storage.local.get(['rate_limited'], (data) => {
      if (data.rate_limited) {
        console.warn('[VaultZero] Features blocked due to rate limiting.');
        return;
      }
      safeSendMessage({ action: 'GET_MATCHING_CREDENTIALS', payload: { domain } }, (matches) => {
        if (matches && matches.length > 0) {
          currentMatches = matches;
          showAutofillMenu(target, matches);
        }
      });
    });
  }

  /**
   * Floating Menu (Premium Look)
   */
  function showAutofillMenu(field, matches) {
    let menu = document.getElementById('vz-autofill-dropdown');
    if (menu) menu.remove();

    const rect = field.getBoundingClientRect();
    menu = document.createElement('div');
    menu.id = 'vz-autofill-dropdown';
    
    // Position menu below the field
    const topPos = window.scrollY + rect.bottom + 8;
    const leftPos = window.scrollX + rect.left;
    
    menu.style.cssText = `
      position: absolute;
      top: ${topPos}px;
      left: ${leftPos}px;
      width: ${Math.max(rect.width, 240)}px;
      background: #0f172a;
      border: 1px solid rgba(99, 102, 241, 0.5);
      border-radius: 12px;
      padding: 6px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3);
      z-index: 2147483647;
      color: white;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      animation: vzFadeIn 0.2s ease-out;
    `;

    const style = document.createElement('style');
    style.innerHTML = `
      @keyframes vzFadeIn { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }
      .vz-menu-item { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 8px; cursor: pointer; transition: background 0.15s; }
      .vz-menu-item:hover { background: rgba(99, 102, 241, 0.15); }
      .vz-item-icon { background: linear-gradient(135deg, #6366f1, #4f46e5); width: 28px; height: 28px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 14px; }
      .vz-item-user { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #f8fafc; }
      .vz-item-sub { font-size: 10px; color: #94a3b8; font-weight: 500; text-transform: uppercase; letter-spacing: 0.05em; }
      .vz-menu-sep { height: 1px; background: rgba(255,255,255,0.05); margin: 4px 0; }
      .vz-menu-action { font-size: 11px; color: #818cf8; text-align: center; padding: 6px; cursor: pointer; font-weight: 600; }
      .vz-menu-action:hover { text-decoration: underline; }
    `;
    document.head.appendChild(style);

    let itemsHtml = matches.map((m, i) => `
      <div class="vz-menu-item" data-idx="${i}">
        <div class="vz-item-icon">🔑</div>
        <div style="flex: 1; min-width: 0;">
          <div class="vz-item-user">${m.username}</div>
          <div class="vz-item-sub">Autofill account</div>
        </div>
      </div>
    `).join('');

    menu.innerHTML = `
      <div style="font-size: 9px; color: #6366f1; margin: 4px 0 6px 8px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.15em;">VaultZero</div>
      ${itemsHtml}
      <div class="vz-menu-sep"></div>
      <div class="vz-menu-action" id="vz-dismiss-btn">Dismiss</div>
    `;

    document.body.appendChild(menu);

    menu.querySelectorAll('.vz-menu-item').forEach(item => {
      item.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const match = matches[item.dataset.idx];
        performAutofill(match.username, match.password);
        menu.remove();
      };
    });

    document.getElementById('vz-dismiss-btn').onclick = () => menu.remove();

    // Close menu when clicking outside
    const closeMenu = (e) => {
      if (!menu.contains(e.target) && e.target !== field) {
        menu.remove();
        document.removeEventListener('mousedown', closeMenu);
      }
    };
    document.addEventListener('mousedown', closeMenu);
  }

  function performAutofill(user, pass) {
    const passFields = document.querySelectorAll('input[type="password"]');
    const userFields = document.querySelectorAll('input:not([type="password"]):not([type="hidden"]):not([type="submit"]):not([type="button"])');
    
    passFields.forEach(p => setValue(p, pass));
    
    // Try to find the most likely username field
    let bestUserField = null;
    userFields.forEach(u => {
      const name = (u.name || u.id || '').toLowerCase();
      if (name.includes('user') || name.includes('email') || name.includes('login') || u.type === 'email') {
        bestUserField = u;
      }
    });

    if (bestUserField) {
      setValue(bestUserField, user);
    } else if (userFields.length > 0) {
      setValue(userFields[0], user);
    }
  }

  function setValue(el, val) {
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  // --- Login Detection ---
  document.addEventListener('submit', (e) => captureFields(e.target));
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button, input[type="submit"], input[type="button"]');
    if (!btn) return;
    const text = (btn.innerText || btn.value || '').toLowerCase();
    const isLogin = text.includes('log') || text.includes('sign') || text.includes('enter') || text.includes('submit') || text.includes('continue');
    if (isLogin) {
      // Small delay to ensure fields are populated if they use JS to clear on submit
      setTimeout(() => captureFields(btn.form || document), 10);
    }
  });

  function captureFields(container) {
    const passField = container.querySelector('input[type="password"]');
    if (!passField || !passField.value) return;

    const userFields = container.querySelectorAll('input:not([type="password"]):not([type="hidden"])');
    let username = '';
    userFields.forEach(u => {
      if (u.value && u.value.length > 2) {
        const name = (u.name || u.id || '').toLowerCase();
        if (name.includes('user') || name.includes('email') || name.includes('login') || u.type === 'email') {
          username = u.value;
        }
      }
    });

    // Fallback to first text field with content
    if (!username && userFields.length > 0) {
      for (let u of userFields) {
        if (u.value) { username = u.value; break; }
      }
    }

    const password = passField.value;
    const domain = window.location.hostname;

    if (username && password && password.length > 3) {
      safeSendMessage({ action: 'CAPTURE_LOGIN', payload: { username, password, domain, title: document.title } });
    }
  }

  // Check for pending saves
  const checkPending = () => {
    safeSendMessage({ action: 'CHECK_PENDING_SAVE', payload: { domain: window.location.hostname } }, (pending) => {
      if (pending) showSaveBanner(pending);
    });
  };

  setTimeout(checkPending, 1000);

  function showSaveBanner(creds) {
    if (!isTopFrame) return; 
    if (document.getElementById('vz-save-banner')) return;

    chrome.storage.local.get(['rate_limited'], (data) => {
      if (data.rate_limited) return;

      const isUpdate = creds.type === 'UPDATE';

      const banner = document.createElement('div');
      banner.id = 'vz-save-banner';
      banner.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; height: 64px; background: #0f172a;
        border-bottom: 2px solid #6366f1; display: flex; align-items: center; justify-content: center;
        gap: 30px; z-index: 2147483647; color: white; font-family: 'Inter', system-ui, sans-serif;
        box-shadow: 0 10px 30px rgba(0,0,0,0.4);
        animation: vzSlideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      `;

      const bannerStyle = document.createElement('style');
      bannerStyle.innerHTML = `
        @keyframes vzSlideDown { from { transform: translateY(-100%); } to { transform: translateY(0); } }
        .vz-btn-primary { background: #6366f1; color: white; border: none; padding: 8px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; transition: all 0.2s; font-size: 13px; }
        .vz-btn-primary:hover { background: #4f46e5; transform: translateY(-1px); }
        .vz-btn-ghost { background: transparent; color: #94a3b8; border: 1px solid #334155; padding: 8px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; transition: all 0.2s; font-size: 13px; }
        .vz-btn-ghost:hover { background: rgba(255,255,255,0.05); color: #f8fafc; }
      `;
      document.head.appendChild(bannerStyle);

      banner.innerHTML = `
        <div style="display: flex; align-items: center; gap: 14px;">
          <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); color: white; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 900;">V</div>
          <div style="line-height: 1.2;">
            <div style="font-size: 14px; font-weight: 700;">${isUpdate ? 'Update Password?' : 'Save this Login?'}</div>
            <div style="font-size: 12px; color: #94a3b8;">${creds.username} for ${creds.domain}</div>
          </div>
        </div>
        <div style="display: flex; gap: 10px;">
          <button id="vz-save-confirm" class="vz-btn-primary">${isUpdate ? 'Update' : 'Save'}</button>
          <button id="vz-save-ignore" class="vz-btn-ghost">Not now</button>
          ${!isUpdate ? '<button id="vz-save-never" class="vz-btn-ghost">Never for this site</button>' : ''}
        </div>
      `;
      document.body.prepend(banner);

      document.getElementById('vz-save-confirm').onclick = () => {
        safeSendMessage({ action: 'SAVE_CREDENTIAL', payload: creds });
        banner.remove();
      };
      document.getElementById('vz-save-ignore').onclick = () => {
        safeSendMessage({ action: 'CLEAR_PENDING_SAVE' });
        banner.remove();
      };
      if (!isUpdate) {
        document.getElementById('vz-save-never').onclick = () => {
          safeSendMessage({ action: 'NEVER_FOR_SITE', payload: { domain: creds.domain } });
          banner.remove();
        };
      }
    });
  }

  // Listen for vault updates from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'VAULT_UPDATED') {
      console.log('[VaultZero] Vault updated in this tab.');
      // We could refresh matches here if the menu is open
    }
    if (message.action === 'FILL_CREDENTIALS') {
      const { username, password } = message.payload;
      performAutofill(username, password);
      sendResponse({ success: true });
    }
    if (message.action === 'RATE_LIMIT_EXCEEDED') {
      const menu = document.getElementById('vz-autofill-dropdown');
      if (menu) menu.remove();
      const banner = document.getElementById('vz-save-banner');
      if (banner) banner.remove();
    }
  });
}
