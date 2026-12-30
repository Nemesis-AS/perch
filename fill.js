chrome.storage.local.get('pending', ({ pending }) => {
  if (!pending || pending.host !== location.host || Date.now() - pending.at > 30000) return;
  chrome.storage.local.remove('pending');
  let typed = false;
  let tries = 0;
  const timer = setInterval(() => {
    if (++tries > 40) return clearInterval(timer);
    const box = document.querySelector('div[contenteditable="true"]');
    if (!box) return;
    if (!typed) {
      box.focus();
      document.execCommand('selectAll');
      document.execCommand('insertText', false, pending.text);
      typed = true;
      return;
    }
    const send = document.querySelector('button[aria-label*="Send" i]');
    if (send && !send.disabled) {
      send.click();
      clearInterval(timer);
    }
  }, 300);
});
