const clockSearchKey = (value) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[_/.-]/g, ' ');

function clockCountries() {
  const countries = Object.entries(CLOCK_ZONES).map(([code, zones]) => {
    const country = regions.of(code.toUpperCase());
    const aliases = { gb: 'uk britain', us: 'usa', in: 'calcutta' };
    const key = clockSearchKey([country, code, aliases[code]].join(' '));
    const options = zones
      .filter((zone) => zone !== 'America/Coyhaique' || Intl.supportedValuesOf('timeZone').includes(zone))
      .map((zone) => {
        const city = zone.split('/').pop().replaceAll('_', ' ');
        const defaultTitle = zones.length > 1 ? city : country;
        const label = zones.length > 1 ? country + ' · ' + city : country;
        return { code, country, city, zone, label, defaultTitle, key: key + ' ' + clockSearchKey(zone) };
      })
      .sort((a, b) => a.city.localeCompare(b.city));
    return { code, country, options };
  });
  countries.sort((a, b) => a.country.localeCompare(b.country));
  countries.push({ country: 'UTC', code: '', options: [
    { code: '', zone: 'UTC', label: 'UTC', key: 'utc coordinated universal time' },
  ] });
  return countries;
}

function createClockPicker(current, title) {
  const countries = clockCountries();
  const options = countries.flatMap((group) => group.options);
  let selection;
  if (current) {
    const [, zone, code] = current;
    selection = options.find((o) => o.zone === zone);
    // Older Chrome versions save aliases such as Asia/Calcutta.
    if (!selection) {
      const canonical = (timeZone) => new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone;
      const target = canonical(zone);
      selection = options.find((o) => canonical(o.zone) === target)
        || { zone, code, label: zone.replaceAll('_', ' ') };
    }
  }

  const search = createElement('input', {
    id: 'clock-search', type: 'text', role: 'combobox', autocomplete: 'off',
    placeholder: 'Search country or city', required: true,
  });
  search.setAttribute('aria-controls', 'clock-options');
  search.setAttribute('aria-autocomplete', 'list');
  const list = createElement('div', { id: 'clock-options', role: 'listbox', hidden: true });
  const icon = createElement('img', { className: 'flag', alt: '' });
  const control = createElement('div', { className: 'clock-control' }, icon, search);
  const element = createElement('div', { className: 'clock-picker' },
    createElement('label', { htmlFor: search.id }, 'Country or city'), control, list);
  let rows = [], active = -1;

  function close() {
    list.hidden = true;
    search.setAttribute('aria-expanded', 'false');
    search.removeAttribute('aria-activedescendant');
    search.value = selection?.label || '';
    search.setCustomValidity('');
    icon.hidden = !FLAGS[selection?.code];
    if (!icon.hidden) icon.src = 'data:image/png;base64,' + FLAGS[selection.code];
  }

  function choose(option) {
    const defaultTitle = (location) => location?.defaultTitle ?? location?.label;
    if (!title.value.trim() || title.value === defaultTitle(selection)) {
      title.value = defaultTitle(option);
    }
    selection = option;
    close();
    title.focus();
    title.select();
  }

  function highlight(index) {
    rows[active]?.node.classList.remove('active');
    active = index;
    const node = rows[index]?.node;
    if (!node) return search.removeAttribute('aria-activedescendant');
    node.classList.add('active');
    search.setAttribute('aria-activedescendant', node.id);
    node.scrollIntoView({ block: 'nearest' });
  }

  function filter() {
    const terms = clockSearchKey(search.value).trim().split(/\s+/);
    rows = [];
    list.replaceChildren();
    for (const { code, country, options } of countries) {
      const matches = options.filter((o) => terms.every((term) => o.key.includes(term)));
      if (!matches.length) continue;
      const heading = createElement('div', { className: 'clock-country' }, country);
      if (FLAGS[code]) heading.prepend(createElement('img', {
        className: 'flag', alt: '', src: 'data:image/png;base64,' + FLAGS[code],
      }));
      list.append(heading);
      for (const option of matches) {
        const node = options.length === 1 ? heading :
          createElement('div', { className: 'clock-city', textContent: option.city });
        if (node !== heading) list.append(node);
        Object.assign(node, {
          role: 'option', id: 'zone-' + rows.length, ariaLabel: option.label,
          ariaSelected: String(option === selection), onclick: () => choose(option),
        });
        rows.push({ option, node });
      }
    }
    if (!rows.length) list.append(createElement('div', { role: 'status' }, 'No matching locations'));
    highlight(search.value ? 0 : Math.max(0, rows.findIndex((r) => r.option === selection)));
  }

  function open() {
    if (!list.hidden) return;
    icon.hidden = true;
    search.value = '';
    list.hidden = false;
    search.setAttribute('aria-expanded', 'true');
    filter();
  }

  search.onfocus = () => search.select();
  search.onclick = open;
  search.oninput = () => {
    if (list.hidden) {
      list.hidden = false;
      icon.hidden = true;
      search.setAttribute('aria-expanded', 'true');
    }
    search.setCustomValidity('Choose a location from the list.');
    filter();
  };
  list.onmousedown = (event) => event.preventDefault();
  search.onblur = (event) => {
    // Keep the form stationary until a pointer click on Save or Cancel completes.
    if (event.relatedTarget?.tagName === 'BUTTON') setTimeout(close, 0);
    else close();
  };
  search.onkeydown = (event) => {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (list.hidden) open();
      else if (rows.length) highlight((active + (key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
    } else if (!list.hidden && (key === 'Enter' || key === 'Escape')) {
      event.preventDefault();
      if (key === 'Escape') close();
      else if (rows[active]) choose(rows[active].option);
    }
  };
  close();
  return { element, open, get selection() { return selection; } };
}
