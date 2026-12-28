// Types the pending new-tab prompt into Claude or Gemini and sends it.
chrome.storage.local.get('pending', ({pending: p}) => {
  if (!p || p.host !== location.host || Date.now() - p.at > 30000) return;
  chrome.storage.local.remove('pending');
  let typed = false, tries = 0;
  const timer = setInterval(() => {
    if (++tries > 40) return clearInterval(timer);
    const box = document.querySelector('div[contenteditable="true"]');
    if (!box) return;
    if (!typed) { box.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, p.text); typed = true; return; }
    const send = document.querySelector('button[aria-label*="Send" i]');
    if (send && !send.disabled) { send.click(); clearInterval(timer); }
  }, 300);
});
