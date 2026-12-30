const byId = (id) => document.getElementById(id);
const isExtension = !!globalThis.chrome?.runtime?.id;
const createElement = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};

// Default data (links are { n: name, u: url })
const makeLink = (name, host) => ({ n: name, u: 'https://' + host });
const DEFAULT_LINKS = [
  makeLink('Google', 'google.com'),
  makeLink('Asana', 'app.asana.com'),
  makeLink('Office', 'office.com'),
  makeLink('Zoom', 'zoom.us'),
  makeLink('Square', 'squareup.com'),
  makeLink('Deputy', 'deputy.com'),
  makeLink('Salesforce', 'salesforce.com'),
  makeLink('Mailchimp', 'mailchimp.com'),
  makeLink('Dropbox', 'dropbox.com'),
  makeLink('Slack', 'slack.com'),
  makeLink('GitHub', 'github.com'),
];
const pickLinks = (...indices) => indices.map((index) => ({ ...DEFAULT_LINKS[index] }));

// Saved state
let state = {
  engine: 0,
  clocks: [
    ['Serbia', 'Europe/Belgrade', 'rs'],
    ['China', 'Asia/Shanghai', 'cn'],
    ['Slovenia', 'Europe/Ljubljana', 'si'],
    ['Norway', 'Europe/Oslo', 'no'],
  ],
  cats: [
    {
      name: 'Recently Used',
      links: DEFAULT_LINKS,
    },
    {
      name: 'Personal',
      links: pickLinks(4, 7, 8, 10),
    },
    {
      name: 'HR',
      links: pickLinks(5, 9),
    },
    {
      name: 'Work',
      links: pickLinks(1, 2, 3, 6),
    },
  ],
};
try {
  state = JSON.parse(localStorage.getItem('newtab-v1')) || state;
} catch {}
let activeTab = 0,
  editing = false,
  confirmingDelete = false,
  onDialogSave;
const save = () => {
  try {
    localStorage.setItem('newtab-v1', JSON.stringify(state));
  } catch {}
};
const commit = () => {
  save();
  render();
};

// Dialog
function openDialog(title, fields, done) {
  byId('dt').textContent = title;
  byId('fields').replaceChildren(
    ...fields.map((field) => {
      if (field instanceof HTMLElement) return field;
      const [label, name, value] = field;
      const input = createElement('input', { name, value, required: true });
      return createElement('label', {}, label, input);
    }),
  );
  onDialogSave = done;
  byId('dlg').showModal();
}
byId('cancel').onclick = () => byId('dlg').close();
byId('f').onsubmit = (e) => {
  e.preventDefault();
  if (onDialogSave(Object.fromEntries(new FormData(e.target))) !== false) {
    byId('dlg').close();
    commit();
  }
};
const removeButton = (label, fn) =>
  createElement('button', {
    className: 'del',
    ariaLabel: 'Remove ' + label,
    onclick: () => {
      fn();
      commit();
    },
  });

// Clocks
const regions = new Intl.DisplayNames(['en'], {
  type: 'region',
});
function editClock(i) {
  const current = state.clocks[i];
  const title = createElement('input', { name: 'n', required: true, value: current?.[0] || '' });
  const picker = createClockPicker(current, title);
  openDialog(
    current ? 'Edit clock' : 'Add clock',
    [picker.element, createElement('label', {}, 'Title', title)],
    ({ n }) => {
      const { zone, code } = picker.selection;
      state.clocks[i] = [n.trim(), zone, code];
    },
  );
  if (!current) picker.open();
}
function updateClocks() {
  const now = new Date();
  document.querySelectorAll('[data-z]').forEach((card) => {
    const timeZone = card.dataset.z;
    card.querySelector('b').textContent = now.toLocaleTimeString('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    card.querySelector('small').textContent = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(now)
      .find((part) => part.type === 'timeZoneName').value;
  });
}

// Links and categories
function linkIcon(link) {
  const element = createElement('i', {
    textContent: (link.n[0] || '?').toUpperCase(),
  });
  element.style.setProperty(
    '--c',
    'var(--' + ['blue', 'pink', 'mauve', 'peach', 'green'][link.n.length % 5] + ')',
  );
  if (isExtension) {
    element.textContent = '';
    element.style.setProperty('--c', 'var(--s0)');
    element.append(
      createElement('img', {
        alt: '',
        src:
          chrome.runtime.getURL('/_favicon/') +
          '?pageUrl=' +
          encodeURIComponent(link.u) +
          '&size=64',
      }),
    );
  }
  return element;
}
function parseWebAddress(address) {
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(address) ? address : 'https://' + address);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function editLink(index) {
  const links = state.cats[activeTab].links;
  const link = links[index] || { n: '', u: '' };
  openDialog(
    index < links.length ? 'Edit link' : 'Add link',
    [
      ['Name', 'n', link.n],
      ['Address', 'u', link.u],
    ],
    ({ n, u }) => {
      const address = parseWebAddress(u);
      if (!address) {
        showAddressError();
        return false;
      }
      links[index] = { n, u: address };
    },
  );
}

const showAddressError = () => {
  byId('dt').textContent = 'Enter a web address, like github.com';
};
function moveLink(from, to) {
  const links = state.cats[activeTab].links;
  links.splice(to, 0, ...links.splice(from, 1));
  commit();
}
function render() {
  byId('background').hidden = !editing;
  updateGreeting();
  byId('greet').disabled = !editing;
  byId('edit').textContent = editing ? 'Done' : 'Edit page';
  renderClocks();
  renderTabs();
  const category = state.cats[activeTab];
  renderCategoryActions(category);
  renderLinks(category);
}

function renderClocks() {
  byId('clocks').replaceChildren(
    ...state.clocks.map(([n, z, f], i) => {
      const card = createElement(
        'button',
        {
          className: 'card clock',
          disabled: !editing,
        },
        createElement(
          'div',
          {},
          createElement('span', {
            textContent: n,
          }),
          ...(FLAGS[f]
            ? [
                createElement('img', {
                  className: 'flag',
                  alt: '',
                  src: 'data:image/png;base64,' + FLAGS[f],
                }),
              ]
            : []),
        ),
        createElement('b'),
        createElement('small'),
      );
      card.dataset.z = z;
      card.style.width = '100%';
      card.onclick = () => editClock(i);
      return createElement(
        'div',
        {
          className: 'it',
        },
        card,
        ...(editing ? [removeButton(n, () => state.clocks.splice(i, 1))] : []),
      );
    }),
    ...(editing
      ? [
          createElement('button', {
            className: 'tile',
            textContent: '＋ Clock',
            onclick: () => editClock(state.clocks.length),
          }),
        ]
      : []),
  );
  updateClocks();
}

function renderTabs() {
  activeTab = Math.min(activeTab, state.cats.length - 1);
  byId('tabs').replaceChildren(
    ...state.cats.map((c, i) =>
      createElement('button', {
        textContent: c.name,
        ariaPressed: String(i === activeTab),
        onclick: () => {
          activeTab = i;
          confirmingDelete = false;
          render();
        },
      }),
    ),
    ...(editing
      ? [
          createElement('button', {
            textContent: '＋ Category',
            onclick: () =>
              openDialog('Add category', [['Name', 'n', '']], (v) => {
                state.cats.push({
                  name: v.n,
                  links: [],
                });
                activeTab = state.cats.length - 1;
              }),
          }),
        ]
      : []),
  );
}

function renderCategoryActions(category) {
  byId('cat').hidden = !editing || !category;
  if (category)
    byId('cat').replaceChildren(
      createElement('button', {
        textContent: 'Rename',
        onclick: () =>
          openDialog('Rename category', [['Name', 'n', category.name]], (v) => {
            category.name = v.n;
          }),
      }),
      createElement('button', {
        textContent: 'Move left',
        disabled: !activeTab,
        onclick: () => {
          state.cats.splice(activeTab - 1, 0, ...state.cats.splice(activeTab, 1));
          activeTab--;
          commit();
        },
      }),
      createElement('button', {
        className: 'danger',
        textContent: confirmingDelete ? 'Click again to delete' : 'Delete category',
        onclick: () => {
          if (!confirmingDelete) {
            confirmingDelete = true;
            return render();
          }
          confirmingDelete = false;
          state.cats.splice(activeTab, 1);
          activeTab = 0;
          commit();
        },
      }),
    );
}

function renderLinks(category) {
  byId('apps').replaceChildren(
    ...(category?.links ?? []).map((link, i) => {
      const anchor = createElement(
        'a',
        {
          href: link.u,
          rel: 'noopener',
          target: isExtension ? '_self' : '_blank',
        },
        linkIcon(link),
        createElement('span', {
          textContent: link.n,
        }),
      );
      if (editing)
        anchor.onclick = (e) => {
          e.preventDefault();
          editLink(i);
        };
      const tile = createElement(
        'div',
        {
          className: 'it',
        },
        anchor,
        ...(editing ? [removeButton(link.n, () => category.links.splice(i, 1))] : []),
      );
      if (editing) {
        anchor.draggable = false;
        anchor.querySelectorAll('img').forEach((x) => (x.draggable = false));
        tile.draggable = true;
        tile.style.cursor = 'grab';
        tile.ondragstart = (e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/x-link', i);
          tile.style.opacity = 0.4;
        };
        tile.ondragend = () => {
          tile.style.opacity = 1;
        };
        tile.ondragover = (e) => {
          if (e.dataTransfer.types.includes('text/x-link')) e.preventDefault();
        };
        tile.ondrop = (e) => {
          const from = e.dataTransfer.getData('text/x-link');
          if (from === '') return;
          e.preventDefault();
          moveLink(+from, i);
        };
        anchor.onkeydown = (e) => {
          const to =
            i +
            ({
              ArrowLeft: -1,
              ArrowRight: 1,
            }[e.key] || 0);
          if (to !== i && to >= 0 && to < category.links.length) {
            e.preventDefault();
            moveLink(i, to);
            byId('apps').children[to].querySelector('a').focus();
          }
        };
      }
      return tile;
    }),
    ...(editing && category
      ? [
          createElement('button', {
            className: 'tile',
            textContent: '＋ Link',
            onclick: () => editLink(category.links.length),
          }),
        ]
      : []),
  );
}
byId('edit').onclick = () => {
  editing = !editing;
  confirmingDelete = false;
  render();
};
byId('addBtn').onclick = () => {
  if (!state.cats.length)
    state.cats.push({
      name: 'Links',
      links: [],
    });
  editing = true;
  render();
  editLink(state.cats[activeTab].links.length);
};

// Search
const ENGINES = [
  ['Google', 'https://www.google.com/search?q='],
  ['ChatGPT', 'https://chatgpt.com/?q='],
  ['Claude', 'https://claude.ai/new'],
  ['Gemini', 'https://gemini.google.com/app'],
  ['DuckDuckGo', 'https://duckduckgo.com/?q='],
];
const ENGINE_COLORS = ['blue', 'green', 'peach', 'mauve', '#f38ba8'];
function engineIcon(i) {
  const [name, url] = ENGINES[i];
  if (isExtension) {
    const img = createElement('img', {
      className: 'eng',
      alt: '',
    });
    img.onerror = () => {
      img.onerror = null;
      img.src =
        chrome.runtime.getURL('/_favicon/') +
        '?pageUrl=' +
        encodeURIComponent(new URL(url).origin + '/') +
        '&size=32';
    };
    img.src = 'icons/' + name.toLowerCase() + '.png';
    return img;
  }
  const b = createElement('span', {
    className: 'eng',
    textContent: name[0],
    ariaHidden: 'true',
  });
  b.style.background = ENGINE_COLORS[i].startsWith('#')
    ? ENGINE_COLORS[i]
    : 'var(--' + ENGINE_COLORS[i] + ')';
  return b;
}
const menu = byId('menu'),
  toggleMenu = (open) => {
    menu.hidden = !open;
    byId('engine').ariaExpanded = String(open);
  };
function renderEngines() {
  const n = ENGINES[state.engine][0];
  byId('engine').replaceChildren(engineIcon(state.engine), ' ▾');
  byId('engine').ariaLabel = 'Search with ' + n;
  byId('engine').title = n;
  byId('q').placeholder =
    (state.engine === 0 || state.engine === 4 ? 'Search ' : 'Ask ') + n;
  menu.replaceChildren(
    ...ENGINES.map(([name], i) => {
      const b = createElement(
        'button',
        {
          type: 'button',
          role: 'option',
          title: name,
          ariaLabel: name,
          onclick: () => {
            state.engine = i;
            save();
            renderEngines();
            toggleMenu(false);
            byId('q').focus();
          },
        },
        engineIcon(i),
      );
      b.setAttribute('aria-selected', i === state.engine);
      return b;
    }),
  );
}
byId('engine').onclick = () => {
  toggleMenu(menu.hidden);
  if (!menu.hidden) menu.children[state.engine].focus();
};
menu.onkeydown = (e) => {
  const i = [...menu.children].indexOf(document.activeElement),
    step = {
      ArrowDown: 1,
      ArrowUp: -1,
    }[e.key];
  if (step) {
    e.preventDefault();
    menu.children[(i + step + ENGINES.length) % ENGINES.length].focus();
  }
  if (e.key === 'Escape') {
    toggleMenu(false);
    byId('engine').focus();
  }
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('.dd')) toggleMenu(false);
});
byId('q').oninput = () => {
  byId('go').disabled = !byId('q').value.trim();
};
byId('search').onsubmit = async (e) => {
  e.preventDefault();
  const text = byId('q').value.trim();
  if (!text) return;
  const [name, url] = ENGINES[state.engine],
    fill = name === 'Claude' || name === 'Gemini';
  let target = fill ? url : url + encodeURIComponent(text);
  if (!isExtension) {
    if (fill) {
      navigator.clipboard?.writeText(text).catch(() => {});
      if (name === 'Claude') target += '?q=' + encodeURIComponent(text);
    }
    window.open(target, '_blank', 'noopener');
    return;
  }
  if (fill) {
    await navigator.clipboard.writeText(text).catch(() => {});
    await chrome.storage.local.set({
      pending: {
        host: new URL(url).host,
        text,
        at: Date.now(),
      },
    });
  }
  location.href = target;
};

// Greeting
byId('greet').onclick = () => {
  openDialog(
    'Your name',
    [['Name (leave empty to hide)', 'n', state.name || '']],
    (v) => {
      state.name = v.n.trim();
    },
  );
  byId('fields').querySelector('input').required = false;
};

function updateGreeting() {
  const hour = new Date().getHours();
  let greeting = 'Burning the midnight oil';
  if (hour >= 5 && hour < 12) greeting = 'Good morning';
  else if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
  else if (hour >= 17 && hour < 22) greeting = 'Good evening';
  const suffix = state.name
    ? ', ' + state.name
    : byId('greet').disabled
      ? ''
      : ' (add your name)';
  byId('greet').textContent = greeting + suffix;
}

renderEngines();
render();
updateGreeting();
setInterval(updateClocks, 1000);
setInterval(updateGreeting, 1000);
