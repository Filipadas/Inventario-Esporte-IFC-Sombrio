(function() {
  var themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.setAttribute(
      'aria-checked',
      String(document.documentElement.dataset.theme === 'dark')
    );
    themeToggle.addEventListener('click', function() {
      var isDark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
      themeToggle.setAttribute('aria-checked', String(isDark));
      localStorage.setItem('ifc-inventory-theme', isDark ? 'dark' : 'light');

      var themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) {
        themeColor.setAttribute('content', isDark ? '#141a16' : '#f7f8f6');
      }
    });
  }

  var app = document.getElementById('app');
  if (!app) {
    return;
  }

  var isAdmin = app.dataset.admin === 'true';
  var state = {
    category: 'Geral',
    items: [],
    query: '',
    selectedId: null,
    sortKey: null,
    sortDirection: 'asc'
  };
  var requestedCategory = new URLSearchParams(window.location.search).get('categoria');
  if (requestedCategory && Array.prototype.some.call(
    document.querySelectorAll('.category-link'),
    function(link) { return link.dataset.category === requestedCategory; }
  )) {
    state.category = requestedCategory;
  }
  var categoryIcons = {
    Geral: ['M3 3h8v8H3z', 'M13 3h8v5h-8z', 'M13 10h8v11h-8z', 'M3 13h8v8H3z'],
    Basquete: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'M12 2c-5 3-5 17 0 20', 'M12 2c5 3 5 17 0 20', 'M2 12h20'],
    Futsal: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'm12 7 4 3-1.5 5h-5L8 10z', 'm12 7 0-5', 'm8 10-4-1', 'm9.5 15-2 4', 'm14.5 15 2 4', 'm16 10 4-1'],
    Futebol: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'm12 7 4 3-1.5 5h-5L8 10z', 'm12 7 0-5', 'm8 10-4-1', 'm9.5 15-2 4', 'm14.5 15 2 4', 'm16 10 4-1'],
    Voleibol: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'M4 5c4 3 6 7 6 11', 'M20 5c-4 3-6 7-6 11', 'M4 16c4-3 8-4 14-3'],
    'Vôlei de praia': ['M12 3a8 8 0 1 0 0 16a8 8 0 1 0 0-16', 'M5 7c4 1 8 4 10 9', 'M19 7c-4 1-8 4-10 9', 'M3 22c3-2 5-2 8 0s5 2 8 0'],
    Handebol: ['M15 5a4 4 0 1 0 0-8a4 4 0 0 0 0 8', 'm2 12 3-3 4 1 3-3 5 1 4 4-2 2-4-2-3 4-4 2-4-2', 'm8 11 2 4', 'm12 12 2 3', 'm5 9 1-4'],
    Badminton: ['M14 3a5 5 0 1 0 7 7a5 5 0 0 0-7-7z', 'M14 5l5 5', 'M12 10l-8 9', 'm4 19-2 3', 'M15 7l-4 4', 'M18 10l-5 4'],
    'Tênis de mesa': ['M5 5a5 5 0 1 0 8 6l4 4 3-3-4-4a5 5 0 0 0-11-3z', 'm9 9 3 3', 'M3 21h18', 'M12 17v4'],
    Xadrez: ['M8 21h8', 'M9 21v-3h6v3', 'M8 18c0-2 1-3 2-4l-1-3h6l-1 3c1 1 2 2 2 4z', 'M9 8V5l3-3 3 3v3', 'M8 8h8'],
    Queimada: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20', 'M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12', 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6'],
    Diversos: ['M12 5v14', 'M5 12h14', 'M5 5h.01', 'M19 5h.01', 'M5 19h.01', 'M19 19h.01'],
    Danificados: ['M12 3 22 20H2z', 'M12 9v5', 'M12 17h.01']
  };
  var columns = [
    { key: 'quantity', label: 'Quantidade' },
    { key: 'item', label: 'Item' },
    { key: 'brand', label: 'Marca' },
    { key: 'model', label: 'Modelo' },
    { key: 'category', label: 'Categoria' },
    { key: 'notes', label: 'Observações' },
    { key: 'location', label: 'Armário / prateleira' }
  ];

  function showToast(message) {
    var toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(function() {
      toast.classList.remove('visible');
    }, 3500);
  }

  async function request(url, options) {
    var response = await fetch(url, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, options || {}));
    if (!response.ok) {
      var result = await response.json().catch(function() { return {}; });
      throw new Error(result.error || 'Não foi possível concluir a solicitação.');
    }
    if (response.status === 204) {
      return null;
    }
    return response.json();
  }

  var searchFieldWeights = {
    item: 1,
    brand: 0.95,
    model: 0.95,
    category: 0.8,
    notes: 0.7,
    location: 0.7
  };
  var minimumMatchScore = 0.55;

  function normalizeText(value) {
    return String(value == null ? '' : value)
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function searchTerms(query) {
    return normalizeText(query).split(' ').filter(function(term) {
      return term.length > 1;
    });
  }

  function editDistance(left, right) {
    if (left === right) {
      return 0;
    }
    if (!left.length) {
      return right.length;
    }
    if (!right.length) {
      return left.length;
    }

    var previous = Array.from({ length: right.length + 1 }, function(_, index) {
      return index;
    });
    for (var i = 1; i <= left.length; i += 1) {
      var current = [i];
      for (var j = 1; j <= right.length; j += 1) {
        current[j] = Math.min(
          previous[j] + 1,
          current[j - 1] + 1,
          previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return previous[right.length];
  }

  function textSimilarity(term, candidate) {
    if (!candidate) {
      return 0;
    }
    if (candidate === term) {
      return 1;
    }
    if (candidate.indexOf(term) === 0) {
      return 0.95;
    }
    if (candidate.indexOf(term) !== -1) {
      return 0.85;
    }
    if (term.indexOf(candidate) !== -1) {
      return 0.7;
    }
    if (Math.abs(term.length - candidate.length) > 2) {
      return 0;
    }
    return 1 - editDistance(term, candidate) / Math.max(term.length, candidate.length);
  }

  function scoreItem(item, terms) {
    var fields = Object.keys(searchFieldWeights);
    var total = 0;

    for (var t = 0; t < terms.length; t += 1) {
      var term = terms[t];
      var termScore = 0;
      for (var f = 0; f < fields.length; f += 1) {
        var field = fields[f];
        var value = normalizeText(item[field]);
        var candidates = [value].concat(value.split(' ').filter(Boolean));
        for (var c = 0; c < candidates.length; c += 1) {
          var score = textSimilarity(term, candidates[c]) * searchFieldWeights[field];
          if (score > termScore) {
            termScore = score;
          }
        }
      }
      total += Math.min(termScore, 1);
    }
    return total / terms.length;
  }

  function searchPool() {
    if (state.category === 'Geral') {
      return state.items;
    }
    if (state.category === 'Danificados') {
      return state.items.filter(function(item) { return item.category === 'Danificados'; });
    }
    return state.items.filter(function(item) {
      return item.category === state.category ||
        (item.category === 'Danificados' && item.sourceCategory === state.category);
    });
  }

  function rankedMatches(terms) {
    if (!terms.length) {
      return [];
    }

    return searchPool()
      .map(function(item) {
        return { item: item, score: scoreItem(item, terms) };
      })
      .filter(function(match) { return match.score >= minimumMatchScore; })
      .sort(function(left, right) { return right.score - left.score; });
  }

  function sortItems(items) {
    var sorted = items.slice();
    if (state.sortKey) {
      var direction = state.sortDirection === 'desc' ? -1 : 1;
      var key = state.sortKey;
      sorted.sort(function(left, right) {
        if (key === 'quantity') {
          var leftNumber = Number(left[key]);
          var rightNumber = Number(right[key]);
          if (!Number.isNaN(leftNumber) && !Number.isNaN(rightNumber)) {
            return (leftNumber - rightNumber) * direction;
          }
        }
        var leftText = String(left[key] || '').toLocaleLowerCase('pt-BR');
        var rightText = String(right[key] || '').toLocaleLowerCase('pt-BR');
        return leftText.localeCompare(rightText, 'pt-BR', { numeric: true, sensitivity: 'base' }) * direction;
      });
    }
    return sorted.sort(function(left, right) {
      return Number(left.category === 'Danificados') - Number(right.category === 'Danificados');
    });
  }

  function visibleItems() {
    var terms = searchTerms(state.query);
    var items = terms.length
      ? rankedMatches(terms).map(function(match) { return match.item; })
      : searchPool();
    return sortItems(items);
  }

  function displayValue(value) {
    return value && String(value).trim() ? String(value) : '—';
  }

  function createCell(value, className) {
    var cell = document.createElement('td');
    if (className) {
      cell.className = className;
    }
    cell.textContent = displayValue(value);
    return cell;
  }

  function createActionButton(item, action, label, iconPath) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'row-action-button row-action-' + action;
    button.dataset.itemAction = action;
    button.dataset.itemId = item.id;
    button.title = label;
    button.setAttribute('aria-label', label + ' ' + displayValue(item.item));

    button.appendChild(createActionIcon(iconPath));
    return button;
  }

  function createActionIcon(iconPath) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', iconPath);
    svg.appendChild(path);
    return svg;
  }

  function hideSearchPreview() {
    var preview = document.getElementById('search-preview');
    preview.hidden = true;
    preview.disabled = false;
    preview.dataset.itemId = '';
    preview.replaceChildren();
  }

  function renderSearchPreview() {
    var preview = document.getElementById('search-preview');
    var terms = searchTerms(state.query);
    if (!terms.length) {
      hideSearchPreview();
      return;
    }

    var bestMatch = rankedMatches(terms)[0];
    if (!bestMatch) {
      preview.hidden = false;
      preview.disabled = true;
      preview.dataset.itemId = '';
      preview.classList.add('search-preview-empty');
      preview.replaceChildren();
      var emptyMessage = document.createElement('span');
      emptyMessage.textContent = 'Nenhum item semelhante encontrado.';
      preview.appendChild(emptyMessage);
      return;
    }

    var item = bestMatch.item;
    preview.hidden = false;
    preview.disabled = false;
    preview.dataset.itemId = item.id;
    preview.classList.remove('search-preview-empty');
    preview.setAttribute('aria-label', 'Localizar ' + displayValue(item.item));
    preview.replaceChildren();

    var image;
    if (item.imageContentType) {
      image = document.createElement('img');
      image.className = 'search-preview-image';
      image.src = '/api/items/' + encodeURIComponent(item.id) + '/image';
      image.alt = '';
    } else {
      image = document.createElement('span');
      image.className = 'search-preview-placeholder';
      image.setAttribute('aria-hidden', 'true');
      image.textContent = '◫';
    }

    var copy = document.createElement('span');
    copy.className = 'search-preview-copy';
    var label = document.createElement('span');
    label.className = 'search-preview-label';
    label.textContent = 'Item mais semelhante';
    var name = document.createElement('span');
    name.className = 'search-preview-name';
    name.textContent = displayValue(item.item);
    var metaParts = [displayValue(item.brand), displayValue(item.model), displayValue(item.category)]
      .filter(function(part) { return part !== '—'; });
    var meta = document.createElement('span');
    meta.className = 'search-preview-meta';
    meta.textContent = metaParts.join(' · ') || 'Sem detalhes cadastrados';
    copy.appendChild(label);
    copy.appendChild(name);
    copy.appendChild(meta);

    var hint = document.createElement('span');
    hint.className = 'search-preview-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = '↵ Ver';

    preview.appendChild(image);
    preview.appendChild(copy);
    preview.appendChild(hint);
  }

  function selectSearchMatch() {
    var preview = document.getElementById('search-preview');
    var id = preview.dataset.itemId;
    if (!id) {
      return;
    }
    var item = state.items.find(function(candidate) { return candidate.id === id; });
    if (!item) {
      return;
    }
    state.query = item.item;
    state.selectedId = item.id;
    document.getElementById('search').value = item.item;
    render();
    hideSearchPreview();
    var row = document.querySelector('#table-body tr.item-selected');
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function updateCounts() {
    document.getElementById('total-items').textContent = state.items.length;
    var damagedItems = state.items.filter(function(item) {
      return item.category === 'Danificados';
    });
    document.getElementById('damaged-items').textContent = damagedItems.reduce(function(total, item) {
      var quantity = Number(item.quantity);
      return total + (Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0);
    }, 0);

    Array.prototype.forEach.call(document.querySelectorAll('.category-link'), function(link) {
      var category = link.dataset.category;
      var count = category === 'Geral'
        ? state.items.length
        : state.items.filter(function(item) {
          return item.category === category ||
            (category !== 'Danificados' &&
              item.category === 'Danificados' &&
              item.sourceCategory === category);
        }).length;
      link.querySelector('.category-count').textContent = count;
    });
  }

  function renderTable() {
    var filteredItems = visibleItems();
    var tableHead = document.getElementById('table-head');
    var tableBody = document.getElementById('table-body');
    var tableFrame = document.querySelector('.table-frame');
    var emptyState = document.getElementById('empty-state');
    var shownColumns = state.category === 'Geral'
      ? columns
      : columns.filter(function(column) { return column.key !== 'category'; });

    tableHead.replaceChildren();
    tableBody.replaceChildren();

    shownColumns.forEach(function(column) {
      var heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = column.label;
      if (column.key === state.sortKey) {
        var indicator = document.createElement('span');
        indicator.className = 'sort-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        indicator.textContent = state.sortDirection === 'asc' ? ' ↑' : ' ↓';
        heading.appendChild(indicator);
      }
      tableHead.appendChild(heading);
    });
    if (isAdmin) {
      var actionsHeading = document.createElement('th');
      actionsHeading.scope = 'col';
      actionsHeading.textContent = 'Ações';
      tableHead.appendChild(actionsHeading);
    }

    filteredItems.forEach(function(item) {
      var row = document.createElement('tr');
      if (item.category === 'Danificados') {
        row.classList.add('damaged-item-row');
      }
      if (state.selectedId === item.id) {
        row.classList.add('item-selected');
      }
      shownColumns.forEach(function(column) {
        var cell = createCell(item[column.key]);
        if (column.key === 'item') {
          cell.classList.add('item-name');
          if (item.imageContentType) {
            cell.textContent = '';
            var itemContent = document.createElement('div');
            itemContent.className = 'item-cell';
            var thumbnail = document.createElement('img');
            thumbnail.className = 'item-thumbnail';
            thumbnail.src = '/api/items/' + encodeURIComponent(item.id) + '/image';
            thumbnail.alt = 'Foto de ' + displayValue(item.item);
            thumbnail.loading = 'lazy';
            var itemLabel = document.createElement('span');
            itemLabel.textContent = displayValue(item.item);
            itemContent.appendChild(thumbnail);
            itemContent.appendChild(itemLabel);
            cell.appendChild(itemContent);
          }
        }
        if (column.key === 'category') {
          cell.classList.add('category-cell');
        }
        row.appendChild(cell);
      });

      if (isAdmin) {
        var actionCell = document.createElement('td');
        actionCell.className = 'row-actions-cell';
        var actions = document.createElement('div');
        actions.className = 'row-actions';
        var quantity = Number(item.quantity);
        var hasValidQuantity = Number.isSafeInteger(quantity) && quantity >= 0;
        var decreaseButton = createActionButton(item, 'decrease', 'Diminuir quantidade', 'M5 12h14');
        decreaseButton.disabled = hasValidQuantity && quantity === 0;
        var damageButton = createActionButton(item, 'damage', 'Marcar unidade como danificada', 'M12 3 22 20H2z M12 9v5 M12 17h.01');
        damageButton.disabled = item.category === 'Danificados' || (hasValidQuantity && quantity === 0);
        var increaseButton = createActionButton(item, 'increase', 'Aumentar quantidade', 'M12 5v14 M5 12h14');
        var deleteButton = createActionButton(item, 'delete', 'Excluir item', 'M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v5 M14 11v5');
        var editButton = document.createElement('a');
        editButton.href = '/admin/items/' + encodeURIComponent(item.id) + '/edit';
        editButton.className = 'row-action-button row-action-edit';
        editButton.title = 'Editar item';
        editButton.setAttribute('aria-label', 'Editar ' + displayValue(item.item));
        editButton.appendChild(createActionIcon('M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z'));
        actions.appendChild(increaseButton);
        actions.appendChild(decreaseButton);
        actions.appendChild(damageButton);
        actions.appendChild(editButton);
        actions.appendChild(deleteButton);
        actionCell.appendChild(actions);
        row.appendChild(actionCell);
      }

      tableBody.appendChild(row);
    });

    var hasItems = filteredItems.length > 0;
    tableFrame.hidden = !hasItems;
    emptyState.hidden = hasItems;
    var emptyTitle = emptyState.querySelector('h3');
    var emptyDescription = emptyState.querySelector('p');
    if (!state.items.length) {
      emptyTitle.textContent = 'Nenhum item por aqui';
      emptyDescription.textContent = 'Os materiais desta categoria aparecerão aqui quando forem cadastrados.';
    } else {
      emptyTitle.textContent = 'Nenhum resultado encontrado';
      emptyDescription.textContent = 'Tente outra busca ou selecione uma categoria diferente.';
    }
    document.getElementById('result-count').textContent =
      filteredItems.length + (filteredItems.length === 1 ? ' item' : ' itens');
  }

  function render() {
    var activeCategory = state.category;
    document.querySelectorAll('.category-link').forEach(function(link) {
      var active = link.dataset.category === activeCategory;
      link.classList.toggle('active', active);
      link.setAttribute('aria-current', active ? 'page' : 'false');
    });

    document.getElementById('page-title').textContent = activeCategory;
    document.getElementById('page-description').textContent = activeCategory === 'Geral'
      ? 'Consulte os materiais esportivos disponíveis no campus.'
      : 'Consulte os materiais cadastrados em ' + activeCategory + '.';
    document.getElementById('table-context').textContent = activeCategory === 'Geral'
      ? 'Todos os materiais'
      : activeCategory;
    updateCounts();
    renderTable();
  }

  async function loadItems() {
    state.items = await request('/api/items');
    render();
    renderSearchPreview();
  }

  function openDialog(id) {
    var dialog = document.getElementById(id);
    if (dialog && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  }

  function closeDialog(id) {
    var dialog = document.getElementById(id);
    if (dialog) {
      dialog.close();
    }
  }

  function setFormError(id, message) {
    document.getElementById(id).textContent = message || '';
  }

  function formValues(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  var sortToggle = document.getElementById('sort-toggle');
  var sortMenu = document.getElementById('sort-menu');

  function sortLabel(key) {
    if (!key) {
      return 'Ordenar por';
    }
    var column = columns.find(function(entry) { return entry.key === key; });
    return 'Ordenar: ' + (column ? column.label : key);
  }

  function syncSortMenu() {
    document.getElementById('sort-label').textContent = sortLabel(state.sortKey);
    document.querySelectorAll('.sort-option').forEach(function(button) {
      var active = (button.dataset.sort || null) === state.sortKey;
      button.classList.toggle('active', active);
      button.setAttribute('aria-checked', String(active));
      button.setAttribute('role', 'menuitemradio');
    });
    document.querySelectorAll('.sort-direction').forEach(function(button) {
      var active = button.dataset.direction === state.sortDirection;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function setSortMenu(open) {
    sortMenu.hidden = !open;
    sortToggle.setAttribute('aria-expanded', String(open));
  }

  function setupSortControl() {
    var options = document.getElementById('sort-options');
    var choices = [{ key: '', label: 'Padrão' }].concat(columns);
    choices.forEach(function(choice) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'sort-option';
      button.dataset.sort = choice.key;
      button.textContent = choice.label;
      options.appendChild(button);
    });

    sortToggle.addEventListener('click', function() {
      setSortMenu(sortMenu.hidden);
    });

    options.addEventListener('click', function(event) {
      var button = event.target.closest('[data-sort]');
      if (!button) {
        return;
      }
      state.sortKey = button.dataset.sort || null;
      if (!state.sortKey) {
        state.sortDirection = 'asc';
      }
      syncSortMenu();
      renderTable();
      setSortMenu(false);
      sortToggle.focus();
    });

    sortMenu.querySelectorAll('.sort-direction').forEach(function(button) {
      button.addEventListener('click', function() {
        state.sortDirection = button.dataset.direction;
        if (!state.sortKey) {
          state.sortKey = 'item';
        }
        syncSortMenu();
        renderTable();
        setSortMenu(false);
        sortToggle.focus();
      });
    });

    document.addEventListener('click', function(event) {
      if (!sortMenu.hidden && !event.target.closest('.sort-control')) {
        setSortMenu(false);
      }
    });

    document.addEventListener('keydown', function(event) {
      if (event.key === 'Escape' && !sortMenu.hidden) {
        event.preventDefault();
        setSortMenu(false);
        sortToggle.focus();
      }
    });

    syncSortMenu();
  }

  async function downloadSpreadsheet() {
    try {
      var response = await fetch('/api/export?category=' + encodeURIComponent(state.category));
      if (!response.ok) {
        var result = await response.json().catch(function() { return {}; });
        throw new Error(result.error || 'Não foi possível exportar a planilha.');
      }

      var blob = await response.blob();
      var fileName = state.category.toLocaleLowerCase('pt-BR')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'inventario-' + fileName + '.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    } catch (error) {
      showToast(error.message);
    }
  }

  document.querySelectorAll('.category-link').forEach(function(link) {
    var icon = link.querySelector('.category-icon');
    var category = link.dataset.category;
    link.setAttribute('aria-label', category);
    link.title = category;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    (categoryIcons[link.dataset.category] || categoryIcons.Diversos).forEach(function(pathData) {
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathData);
      svg.appendChild(path);
    });
    icon.appendChild(svg);
    link.addEventListener('click', function() {
      state.category = link.dataset.category;
      state.query = '';
      state.selectedId = null;
      document.getElementById('search').value = '';
      hideSearchPreview();
      render();
    });

  });

  var sidebarToggle = document.getElementById('sidebar-toggle');
  sidebarToggle.addEventListener('click', function() {
    var collapsed = app.classList.toggle('sidebar-collapsed');
    var label = collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral';
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    sidebarToggle.setAttribute('aria-label', label);
    sidebarToggle.title = label;
  });

  var searchInput = document.getElementById('search');
  var searchPreview = document.getElementById('search-preview');

  searchInput.addEventListener('input', function(event) {
    state.query = event.target.value;
    state.selectedId = null;
    renderTable();
    renderSearchPreview();
  });

  searchInput.addEventListener('keydown', function(event) {
    if (event.key === 'Enter' && !searchPreview.hidden && !searchPreview.disabled) {
      event.preventDefault();
      selectSearchMatch();
    } else if (event.key === 'Escape' && !sortMenu.hidden) {
      event.preventDefault();
    } else if (event.key === 'Escape' && searchInput.value) {
      event.preventDefault();
      searchInput.value = '';
      state.query = '';
      state.selectedId = null;
      renderTable();
      hideSearchPreview();
    }
  });

  searchPreview.addEventListener('click', selectSearchMatch);

  document.getElementById('export').addEventListener('click', downloadSpreadsheet);
  var loginOpen = document.getElementById('login-open');
  if (loginOpen) {
    loginOpen.addEventListener('click', function() {
      setFormError('login-error', '');
      openDialog('login-dialog');
    });
  }
  if (!isAdmin && new URLSearchParams(window.location.search).get('login') === 'required') {
    setFormError('login-error', '');
    openDialog('login-dialog');
  }

  document.getElementById('login-form').addEventListener('submit', async function(event) {
    event.preventDefault();
    setFormError('login-error', '');
    try {
      await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(formValues(event.currentTarget))
      });
      window.location.reload();
    } catch (error) {
      setFormError('login-error', error.message);
    }
  });

  if (isAdmin) {
    document.getElementById('logout').addEventListener('click', function() {
      setFormError('logout-error', '');
      openDialog('logout-dialog');
    });

    document.getElementById('logout-confirm').addEventListener('click', async function(event) {
      var button = event.currentTarget;
      button.disabled = true;
      try {
        await request('/auth/logout', { method: 'POST' });
        window.location.reload();
      } catch (error) {
        setFormError('logout-error', error.message);
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('table-body').addEventListener('click', async function(event) {
      var button = event.target.closest('[data-item-action]');
      if (!button || button.disabled) {
        return;
      }

      var item = state.items.find(function(candidate) {
        return candidate.id === button.dataset.itemId;
      });
      if (!item) {
        return;
      }

      var action = button.dataset.itemAction;
      if (action === 'delete' && !window.confirm('Tem certeza de que deseja excluir este item?')) {
        return;
      }
      if (action === 'damage' &&
          !window.confirm('Mover uma unidade de "' + displayValue(item.item) + '" para a lista de danificados?')) {
        return;
      }

      button.disabled = true;
      try {
        if (action === 'delete') {
          await request('/api/items/' + encodeURIComponent(item.id), { method: 'DELETE' });
          showToast('Item excluído.');
        } else {
          await request('/api/items/' + encodeURIComponent(item.id) + '/quantity', {
            method: 'PATCH',
            body: JSON.stringify({ action: action })
          });
          showToast(action === 'damage'
            ? 'Uma unidade foi movida para Danificados.'
            : action === 'increase'
              ? 'Quantidade aumentada.'
              : 'Quantidade diminuída.');
        }
        await loadItems();
      } catch (error) {
        showToast(error.message);
        button.disabled = false;
      }
    });
  }

  document.querySelectorAll('[data-close]').forEach(function(button) {
    button.addEventListener('click', function() {
      closeDialog(button.dataset.close);
    });
  });

  document.querySelectorAll('dialog').forEach(function(dialog) {
    dialog.addEventListener('click', function(event) {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  });

  document.addEventListener('keydown', function(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      setSortMenu(false);
      document.getElementById('search').focus();
    }
  });

  setupSortControl();
  loadItems().catch(function(error) {
    showToast(error.message);
  });
})();
