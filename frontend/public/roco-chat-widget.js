(function () {
  var script = document.currentScript;
  var portal = (script && script.getAttribute('data-portal')) || (script ? new URL(script.src).origin : '');
  if (!portal || document.getElementById('roco-live-chat-button')) return;

  var button = document.createElement('button');
  button.id = 'roco-live-chat-button';
  button.type = 'button';
  button.setAttribute('aria-label', 'باز کردن پشتیبانی آنلاین');
  button.setAttribute('aria-expanded', 'false');
  var icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.style.cssText = 'display:grid;place-items:center;width:24px;height:24px';
  icon.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>';
  var label = document.createElement('span');
  label.textContent = 'پشتیبانی آنلاین';
  label.style.cssText = 'position:absolute;left:70px;top:50%;transform:translateY(-50%);white-space:nowrap;padding:8px 12px;border-radius:8px;background:#070f34;color:#fff;font:500 12px Tahoma,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .18s ease';
  var badge = document.createElement('span');
  badge.setAttribute('aria-label', 'پیام خوانده‌نشده');
  badge.style.cssText = 'display:none;position:absolute;right:-5px;top:-7px;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#f20202;color:#fff;font:700 12px Arial,sans-serif;line-height:22px;text-align:center;border:2px solid #fff';
  button.appendChild(icon);
  button.appendChild(label);
  button.appendChild(badge);
  button.style.cssText = 'position:fixed;z-index:2147483646;left:20px;bottom:20px;width:60px;height:60px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:#ccff00;color:#070f34;cursor:pointer;box-shadow:0 12px 36px rgba(0,0,0,.32),0 0 0 5px rgba(204,255,0,.12);transition:transform .18s ease,box-shadow .18s ease';
  button.addEventListener('mouseenter', function () { label.style.opacity = '1'; });
  button.addEventListener('mouseleave', function () { label.style.opacity = '0'; });

  var frame = document.createElement('iframe');
  frame.src = portal + '/embed/chat';
  frame.title = 'پشتیبانی آنلاین روکو';
  frame.setAttribute('allow', 'clipboard-write');
  frame.style.cssText = 'display:none;position:fixed;z-index:2147483647;left:20px;bottom:84px;width:min(410px,calc(100vw - 24px));height:min(680px,calc(100vh - 108px));border:0;border-radius:16px;background:#0a0f1a;box-shadow:0 24px 70px rgba(0,0,0,.42)';

  var unread = 0;
  function setOpen(open) {
    frame.style.display = open ? 'block' : 'none';
    label.textContent = open ? 'بستن گفتگو' : 'پشتیبانی آنلاین';
    icon.innerHTML = open
      ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
      : '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>';
    button.setAttribute('aria-expanded', String(open));
    frame.contentWindow && frame.contentWindow.postMessage({ type: 'roco-chat:visibility', visible: open }, portal);
    if (open) {
      unread = 0;
      badge.style.display = 'none';
    }
  }

  button.addEventListener('click', function () {
    var open = frame.style.display !== 'none';
    setOpen(!open);
  });

  frame.addEventListener('load', function () { setOpen(false); });
  window.addEventListener('message', function (event) {
    if (event.origin !== portal || event.source !== frame.contentWindow) return;
    if (event.data && event.data.type === 'roco-chat:close') setOpen(false);
    if (event.data && event.data.type === 'roco-chat:ready') {
      frame.contentWindow.postMessage({ type: 'roco-chat:visibility', visible: frame.style.display !== 'none' }, portal);
    }
    if (event.data && event.data.type === 'roco-chat:unread' && frame.style.display === 'none') {
      unread += Number(event.data.count) || 1;
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.style.display = 'block';
      label.textContent = 'پیام جدید پشتیبانی';
    }
  });

  document.body.appendChild(frame);
  document.body.appendChild(button);
})();
