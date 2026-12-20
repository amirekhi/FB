/**
 * Gradian PopupPicker Embed - Modal CDN for third-party hosts
 *
 * Usage:
 * <script src="https://your-app.com/cdn/gradian-popup-picker-embed.min.js"></script>
 * <script>
 *   const result = await GradianPopupPickerEmbed.pick('users', {
 *     baseUrl: 'https://your-gradian-app.com',
 *     embedToken: '...', // from POST /api/picker/embed-token
 *     allowMultiselect: false,
 *     queryParams: { companyId: '...' },
 *     references: { parentId: '...' },
 *   });
 *   // result.selections, result.ids, result.rawItems
 * </script>
 */

(function (global) {
  'use strict';

  var OVERLAY_ID = 'gradian-popup-picker-embed-overlay';
  var MODAL_ID = 'gradian-popup-picker-embed-modal';
  var BODY_ID = 'gradian-popup-picker-embed-body';
  var TITLE_ID = 'gradian-popup-picker-embed-title';
  var LOADING_ID = 'gradian-popup-picker-embed-loading';
  var LOGIN_OVERLAY_ID = 'gradian-popup-picker-embed-login-overlay';

  var SIZE_PRESETS = {
    sm: { width: '480px', height: '70vh' },
    md: { width: '720px', height: '80vh' },
    lg: { width: '960px', height: '85vh' },
    fullscreen: { width: '100vw', height: '100vh', radius: '0' },
  };

  function applySize(modal, size) {
    var preset = SIZE_PRESETS[size] || SIZE_PRESETS.lg;
    var isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    if (isMobile || size === 'fullscreen') {
      modal.style.width = '100vw';
      modal.style.height = '100vh';
      modal.style.maxWidth = '100vw';
      modal.style.maxHeight = '100vh';
      modal.style.borderRadius = '0';
      modal.style.top = '0';
      modal.style.left = '0';
      modal.style.transform = 'none';
      return;
    }
    modal.style.width = preset.width;
    modal.style.height = preset.height;
    modal.style.maxWidth = '95vw';
    modal.style.maxHeight = '95vh';
    modal.style.borderRadius = preset.radius || '12px';
    modal.style.top = '50%';
    modal.style.left = '50%';
    modal.style.transform = 'translate(-50%, -50%)';
  }

  function createModal() {
    var modal = document.getElementById(MODAL_ID);
    if (modal) return modal;

    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(4px);z-index:9998;display:none;opacity:0;transition:opacity 0.2s ease-in-out;';

    modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.style.cssText =
      'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,0.3);z-index:9999;max-width:95vw;max-height:95vh;width:960px;height:85vh;display:none;flex-direction:column;overflow:hidden;opacity:0;transition:opacity 0.2s ease-in-out;';

    var header = document.createElement('div');
    header.style.cssText =
      'padding:16px 20px;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;';

    var title = document.createElement('h2');
    title.id = TITLE_ID;
    title.style.cssText = 'margin:0;font-size:1.1rem;font-weight:600;color:#111827;';
    title.textContent = 'Select';

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.cssText =
      'background:none;border:none;font-size:28px;color:#6b7280;cursor:pointer;width:32px;height:32px;border-radius:4px;line-height:1;';

    header.appendChild(title);
    header.appendChild(closeBtn);

    var body = document.createElement('div');
    body.id = BODY_ID;
    body.style.cssText = 'flex:1;overflow:hidden;padding:0;position:relative;';

    var loading = document.createElement('div');
    loading.id = LOADING_ID;
    loading.style.cssText =
      'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px 20px;color:#6b7280;position:absolute;inset:0;background:#fff;z-index:2;';
    loading.innerHTML =
      '<div style="width:40px;height:40px;border:4px solid #e5e7eb;border-top-color:#7c3aed;border-radius:50%;animation:gradian-picker-spin 1s linear infinite;margin-bottom:16px;"></div><div>Loading picker…</div><style>@keyframes gradian-picker-spin{to{transform:rotate(360deg)}}</style>';

    body.appendChild(loading);
    modal.appendChild(header);
    modal.appendChild(body);
    document.body.appendChild(overlay);
    document.body.appendChild(modal);

    function closeModal(reason) {
      var resolveFn = modal.resolvePromise;
      modal.resolvePromise = null;
      modal.rejectPromise = null;

      var iframe = body.querySelector('iframe');
      if (iframe && iframe.contentWindow) {
        try {
          var targetOrigin = iframe.src ? new URL(iframe.src).origin : '*';
          iframe.contentWindow.postMessage(
            { type: 'picker-close', timestamp: Date.now() },
            targetOrigin,
          );
        } catch (e) {
          /* ignore */
        }
      }

      if (resolveFn && reason !== 'resolved') {
        try {
          resolveFn({
            success: false,
            error: 'Picker was closed',
            closed: true,
          });
        } catch (e) {
          /* ignore */
        }
      }

      overlay.style.opacity = '0';
      modal.style.opacity = '0';
      setTimeout(function () {
        overlay.style.display = 'none';
        modal.style.display = 'none';
        body.innerHTML = '';
        body.appendChild(loading);
        loading.style.display = 'flex';
        if (typeof modal.cleanup === 'function') {
          modal.cleanup();
          modal.cleanup = null;
        }
      }, 200);
    }

    overlay.onclick = function (e) {
      if (e.target === overlay) closeModal('user');
    };
    closeBtn.onclick = function () {
      closeModal('user');
    };
    modal.closeModal = closeModal;
    return modal;
  }

  function showModal(title, size) {
    var modal = createModal();
    var overlay = document.getElementById(OVERLAY_ID);
    var titleEl = document.getElementById(TITLE_ID);
    if (titleEl) titleEl.textContent = title || 'Select';
    applySize(modal, size || 'lg');
    overlay.style.display = 'block';
    modal.style.display = 'flex';
    setTimeout(function () {
      overlay.style.opacity = '1';
      modal.style.opacity = '1';
    }, 10);
    return modal;
  }

  function waitForLogin(baseUrl) {
    return new Promise(function (resolve, reject) {
      var overlay = document.getElementById(LOGIN_OVERLAY_ID);
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = LOGIN_OVERLAY_ID;
        overlay.style.cssText =
          'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:10050;align-items:center;justify-content:center;padding:16px;';
        var box = document.createElement('div');
        box.style.cssText =
          'position:relative;background:#fff;border-radius:12px;overflow:hidden;width:100%;max-width:420px;height:540px;max-height:85vh;box-shadow:0 20px 60px rgba(0,0,0,0.25);';
        var close = document.createElement('button');
        close.type = 'button';
        close.innerHTML = '&times;';
        close.setAttribute('aria-label', 'Close login');
        close.style.cssText =
          'position:absolute;top:10px;right:10px;z-index:2;width:36px;height:36px;border:none;border-radius:8px;background:rgba(255,255,255,0.95);cursor:pointer;font-size:1.4rem;';
        var frame = document.createElement('iframe');
        frame.id = LOGIN_OVERLAY_ID + '-frame';
        frame.title = 'Login';
        frame.style.cssText = 'width:100%;height:100%;border:none;';
        box.appendChild(close);
        box.appendChild(frame);
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        close.onclick = function () {
          cleanup(false);
        };
        overlay.onclick = function (e) {
          if (e.target === overlay) cleanup(false);
        };
      }

      var frameEl = document.getElementById(LOGIN_OVERLAY_ID + '-frame');
      var settled = false;

      function cleanup(ok) {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        overlay.style.display = 'none';
        if (frameEl) frameEl.src = 'about:blank';
        if (ok) resolve(true);
        else reject(new Error('Login cancelled'));
      }

      function onMessage(event) {
        var d = event.data;
        if (d && d.type === 'login-success' && typeof d.timestamp === 'number') {
          cleanup(true);
        }
      }

      window.addEventListener('message', onMessage);
      var loginUrl =
        String(baseUrl || '').replace(/\/$/, '') + '/authentication/login-modal?modalMode=true';
      if (frameEl) frameEl.src = loginUrl;
      overlay.style.display = 'flex';
    });
  }

  function openPickerInModal(schemaId, options, resolve, reject, isRetry) {
    options = options || {};
    var baseUrl = String(options.baseUrl || '').replace(/\/$/, '');
    var embedToken = options.embedToken;
    if (!baseUrl) {
      reject(new Error('baseUrl is required'));
      return;
    }
    if (!embedToken) {
      reject(new Error('embedToken is required'));
      return;
    }

    var size = options.size || 'lg';
    var title = options.title || schemaId || 'Select';
    var allowMultiselect = !!options.allowMultiselect;

    var modal = showModal(title, size);
    var body = document.getElementById(BODY_ID);
    var loading = document.getElementById(LOADING_ID);

    var url = new URL(baseUrl + '/picker/embed');
    if (schemaId) url.searchParams.set('schemaId', schemaId);
    url.searchParams.set('embedToken', embedToken);
    url.searchParams.set('returnOrigin', window.location.origin);
    url.searchParams.set('modalMode', 'true');
    url.searchParams.set('size', size);
    url.searchParams.set('allowMultiselect', allowMultiselect ? 'true' : 'false');
    if (options.requireConfirm != null) {
      url.searchParams.set('requireConfirm', options.requireConfirm ? 'true' : 'false');
    }
    if (options.showAddButton != null) {
      url.searchParams.set('showAddButton', options.showAddButton ? 'true' : 'false');
    }
    if (options.language) url.searchParams.set('language', options.language);
    if (options.dir) url.searchParams.set('dir', options.dir);
    if (options.sourceUrl) url.searchParams.set('sourceUrl', options.sourceUrl);

    var iframe = document.createElement('iframe');
    iframe.src = url.toString();
    iframe.title = 'Picker';
    iframe.style.cssText = 'width:100%;height:100%;border:none;';
    iframe.onload = function () {
      if (loading) loading.style.display = 'none';
    };

    body.innerHTML = '';
    if (loading) {
      loading.style.display = 'flex';
      body.appendChild(loading);
    }
    body.appendChild(iframe);

    modal.resolvePromise = resolve;
    modal.rejectPromise = reject;

    var contextSent = false;

    function sendContext() {
      if (contextSent) return;
      contextSent = true;
      try {
        var targetOrigin = new URL(baseUrl).origin;
        iframe.contentWindow.postMessage(
          {
            type: 'picker-context',
            timestamp: Date.now(),
            payload: {
              schemaId: schemaId || options.schemaId,
              sourceUrl: options.sourceUrl,
              title: options.title,
              description: options.description,
              language: options.language,
              dir: options.dir,
              size: size,
              allowMultiselect: allowMultiselect,
              minItems: options.minItems,
              maxItems: options.maxItems,
              requireConfirm: options.requireConfirm,
              confirmButtonText: options.confirmButtonText,
              selectedIds: options.selectedIds,
              excludeIds: options.excludeIds,
              includeIds: options.includeIds,
              selectedItems: options.selectedItems,
              staticItems: options.staticItems,
              queryParams: options.queryParams,
              requestBody: options.requestBody,
              references: options.references,
              columnMap: options.columnMap,
              sourceColumnRoles: options.sourceColumnRoles,
              pageSize: options.pageSize,
              sortType: options.sortType,
              showAddButton: options.showAddButton,
              callerName: options.callerName,
              enableGrouping: options.enableGrouping,
              groupingDefaultState: options.groupingDefaultState,
              showCategoryAsHierarchy: options.showCategoryAsHierarchy,
              mustSelectLeaves: options.mustSelectLeaves,
              canViewList: options.canViewList,
              viewListUrl: options.viewListUrl,
              viewListReferenceSchema: options.viewListReferenceSchema,
              viewListReferenceEntityId: options.viewListReferenceEntityId,
              pickerDefaultValues: options.pickerDefaultValues,
            },
          },
          targetOrigin,
        );
      } catch (e) {
        console.error('[PopupPickerEmbed CDN] Failed to send context', e);
      }
    }

    function finish(result) {
      window.removeEventListener('message', handleMessage);
      modal.resolvePromise = null;
      modal.rejectPromise = null;
      if (typeof modal.closeModal === 'function') {
        modal.closeModal('resolved');
      }
      resolve(result);
    }

    function handleMessage(event) {
      try {
        if (event.origin !== new URL(baseUrl).origin) return;
      } catch (e) {
        return;
      }
      var message = event.data;
      if (!message || typeof message !== 'object' || !message.type) return;
      if (String(message.type).indexOf('picker-') !== 0) return;

      if (typeof options.onEvent === 'function') {
        try {
          options.onEvent(message);
        } catch (e) {
          /* ignore host listener errors */
        }
      }

      if (message.type === 'picker-ready') {
        sendContext();
        return;
      }

      if (message.type === 'picker-auth-required') {
        if (isRetry) {
          finish({
            success: false,
            error: 'Authentication required',
            code: 'auth_required',
          });
          return;
        }
        window.removeEventListener('message', handleMessage);
        modal.resolvePromise = null;
        modal.rejectPromise = null;
        if (typeof modal.closeModal === 'function') modal.closeModal('resolved');
        waitForLogin(baseUrl)
          .then(function () {
            openPickerInModal(schemaId, options, resolve, reject, true);
          })
          .catch(function (err) {
            reject(err);
          });
        return;
      }

      if (message.type === 'picker-selected') {
        var payload = message.payload || {};
        finish({
          success: true,
          schemaId: payload.schemaId || schemaId,
          selections: payload.selections || [],
          rawItems: payload.rawItems || [],
          ids: payload.ids || [],
        });
        return;
      }

      if (message.type === 'picker-error') {
        var errPayload = message.payload || {};
        if (errPayload.code === 'invalid_embed_token' || errPayload.statusCode === 401) {
          if (!isRetry) {
            window.removeEventListener('message', handleMessage);
            modal.resolvePromise = null;
            modal.rejectPromise = null;
            if (typeof modal.closeModal === 'function') modal.closeModal('resolved');
            waitForLogin(baseUrl)
              .then(function () {
                openPickerInModal(schemaId, options, resolve, reject, true);
              })
              .catch(function (err) {
                reject(err);
              });
            return;
          }
        }
        finish({
          success: false,
          error: errPayload.error || 'Picker error',
          code: errPayload.code,
          statusCode: errPayload.statusCode,
        });
        return;
      }

      if (message.type === 'picker-closed') {
        var reason = message.payload && message.payload.reason;
        if (reason === 'success') return;
        finish({
          success: false,
          error: 'Picker was closed',
          closed: true,
          reason: reason,
        });
      }
    }

    window.addEventListener('message', handleMessage);
    modal.cleanup = function () {
      window.removeEventListener('message', handleMessage);
    };
  }

  function pick(schemaId, options) {
    return new Promise(function (resolve, reject) {
      openPickerInModal(schemaId || (options && options.schemaId) || '', options || {}, resolve, reject, false);
    });
  }

  var GradianPopupPickerEmbed = {
    pick: pick,
    version: '1.0.0',
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GradianPopupPickerEmbed;
  } else if (typeof define === 'function' && define.amd) {
    define(function () {
      return GradianPopupPickerEmbed;
    });
  } else {
    global.GradianPopupPickerEmbed = GradianPopupPickerEmbed;
  }
  if (typeof window !== 'undefined') {
    window.GradianPopupPickerEmbed = GradianPopupPickerEmbed;
  }
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : this);
