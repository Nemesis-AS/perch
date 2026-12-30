(() => {
  const api = globalThis.chrome?.readingList;
  const filters = document.getElementById('reading-filters');
  const [unread, read] = filters.children;
  const list = document.getElementById('reading-items');
  const status = document.getElementById('reading-status');
  const retry = document.getElementById('reading-retry');
  if (!api) {
    status.textContent = 'Reading List access is unavailable. Check Perch permissions in Chrome 120 or later.';
    return;
  }

  let entries = [];
  let showRead = false;
  let request = 0;

  function row(entry) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = entry.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.title = entry.title || entry.url;

    const icon = document.createElement('img');
    icon.alt = '';
    icon.width = icon.height = 16;
    icon.loading = 'lazy';
    icon.src = chrome.runtime.getURL('/_favicon/') + '?size=32&pageUrl=' + encodeURIComponent(entry.url);
    const label = document.createElement('span');
    label.textContent = link.title;
    const domain = document.createElement('small');
    domain.textContent = link.hostname;
    label.append(domain);
    link.append(icon, label);

    const toggle = document.createElement('button');
    toggle.textContent = entry.hasBeenRead ? '↶' : '✓';
    toggle.title = entry.hasBeenRead ? 'Mark as unread' : 'Mark as read';
    toggle.setAttribute('aria-label', toggle.title + ' — ' + link.title);
    toggle.onclick = async () => {
      toggle.disabled = true;
      try {
        await api.updateEntry({ url: entry.url, hasBeenRead: !entry.hasBeenRead });
        await refresh();
      } catch {
        toggle.disabled = false;
        status.textContent = 'Couldn’t update this page. Try again.';
      }
    };
    item.append(link, toggle);
    return item;
  }

  function render() {
    const count = entries.filter(entry => entry.hasBeenRead).length;
    unread.textContent = 'Unread (' + (entries.length - count) + ')';
    read.textContent = 'Read (' + count + ')';
    read.setAttribute('aria-pressed', showRead);
    unread.setAttribute('aria-pressed', !showRead);
    const visible = entries.filter(entry => entry.hasBeenRead === showRead);
    list.replaceChildren(...visible.map(row));
    status.textContent = visible.length ? '' : showRead
      ? 'No pages marked as read.'
      : 'No unread pages. Right-click a Chrome tab and choose “Add tab to reading list”.';
  }

  async function refresh() {
    const id = ++request;
    try {
      const result = await api.query({});
      if (id !== request) return;
      entries = result.filter(entry => /^https?:\/\//i.test(entry.url))
        .sort((a, b) => b.creationTime - a.creationTime);
      filters.hidden = false;
      retry.hidden = true;
      render();
    } catch {
      if (id !== request) return;
      status.textContent = 'Couldn’t load your reading list.';
      retry.hidden = false;
    }
  }

  for (const button of [unread, read]) {
    button.onclick = () => {
      showRead = button === read;
      list.scrollTop = 0;
      render();
    };
  }
  retry.onclick = refresh;
  for (const event of [api.onEntryAdded, api.onEntryRemoved, api.onEntryUpdated]) {
    event.addListener(refresh);
  }
  refresh();
})();
