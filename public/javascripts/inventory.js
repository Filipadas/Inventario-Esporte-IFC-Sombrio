(function() {
  var app = document.getElementById('app');
  if (!app) {
    return;
  }

  var isAdmin = app.dataset.admin === 'true';
  var state = {
    category: 'Geral',
    items: [],
    query: ''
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

  function visibleItems() {
    var items = state.category === 'Geral'
      ? state.items
      : state.items.filter(function(item) { return item.category === state.category; });
    var query = state.query.trim().toLocaleLowerCase('pt-BR');
    if (!query) {
      return items;
    }

    return items.filter(function(item) {
      return columns.some(function(column) {
        return String(item[column.key] || '').toLocaleLowerCase('pt-BR').includes(query);
      });
    });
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

  function updateCounts() {
    document.getElementById('total-items').textContent = state.items.length;
    document.getElementById('damaged-items').textContent = state.items.filter(function(item) {
      return item.category === 'Danificados';
    }).length;

    Array.prototype.forEach.call(document.querySelectorAll('.category-link'), function(link) {
      var category = link.dataset.category;
      var count = category === 'Geral'
        ? state.items.length
        : state.items.filter(function(item) { return item.category === category; }).length;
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
        actionCell.className = 'row-actions';
        var editButton = document.createElement('a');
        editButton.href = '/admin/items/' + encodeURIComponent(item.id) + '/edit';
        editButton.className = 'text-button';
        editButton.textContent = 'Editar';
        editButton.setAttribute('aria-label', 'Editar ' + displayValue(item.item));
        actionCell.appendChild(editButton);
        var deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'text-button text-button-danger';
        deleteButton.dataset.delete = item.id;
        deleteButton.textContent = 'Excluir';
        deleteButton.setAttribute('aria-label', 'Excluir ' + displayValue(item.item));
        actionCell.appendChild(deleteButton);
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

  function downloadSpreadsheet() {
    var exportColumns = state.category === 'Geral'
      ? columns
      : columns.filter(function(column) { return column.key !== 'category'; });
    var rows = [exportColumns.map(function(column) { return column.label; })];
    var exportedItems = state.category === 'Geral'
      ? state.items
      : state.items.filter(function(item) { return item.category === state.category; });

    exportedItems.forEach(function(item) {
      rows.push(exportColumns.map(function(column) {
        var value = displayValue(item[column.key]);
        if (/^[=+\-@]/.test(value)) {
          value = "'" + value;
        }
        return '"' + value.replace(/"/g, '""') + '"';
      }));
    });

    var csv = '\uFEFF' + rows.map(function(row) { return row.join(';'); }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var link = document.createElement('a');
    var url = URL.createObjectURL(blob);
    var fileName = state.category.toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = 'inventario-' + fileName + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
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
      document.getElementById('search').value = '';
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

  document.getElementById('search').addEventListener('input', function(event) {
    state.query = event.target.value;
    renderTable();
  });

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
    document.getElementById('logout').addEventListener('click', async function() {
      try {
        await request('/auth/logout', { method: 'POST' });
        window.location.reload();
      } catch (error) {
        showToast(error.message);
      }
    });

    document.getElementById('table-body').addEventListener('click', async function(event) {
      var deleteId = event.target.dataset.delete;
      if (deleteId && window.confirm('Tem certeza de que deseja excluir este item?')) {
        try {
          await request('/api/items/' + encodeURIComponent(deleteId), { method: 'DELETE' });
          await loadItems();
          showToast('Item excluído.');
        } catch (error) {
          showToast(error.message);
        }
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
      document.getElementById('search').focus();
    }
  });

  loadItems().catch(function(error) {
    showToast(error.message);
  });
})();
