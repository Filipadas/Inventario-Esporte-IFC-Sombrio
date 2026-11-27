(function() {
  var itemForm = document.getElementById('admin-item-form');
  var accountForm = document.getElementById('admin-account-form');
  var categoryForm = document.getElementById('admin-category-form');

  function formValues(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function setMessage(id, message) {
    document.getElementById(id).textContent = message || '';
  }

  async function submitJson(url, method, data) {
    var response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      var result = await response.json().catch(function() { return {}; });
      throw new Error(result.error || 'Não foi possível salvar. Tente novamente.');
    }

    return response.status === 204 ? null : response.json();
  }

  async function submitMultipart(url, method, data) {
    var response = await fetch(url, { method: method, body: data });
    if (!response.ok) {
      var result = await response.json().catch(function() { return {}; });
      throw new Error(result.error || 'Não foi possível salvar. Tente novamente.');
    }

    return response.status === 204 ? null : response.json();
  }

  if (itemForm) {
    var selectedImage = null;
    var imagePreviewUrl = null;
    var previewContainer = document.getElementById('image-preview-container');
    var imagePreview = document.getElementById('image-preview');
    var listPreviewImage = document.getElementById('preview-item-image');
    var previewFields = [
      ['item-quantity', 'preview-item-quantity'],
      ['item-name', 'preview-item-name'],
      ['item-brand', 'preview-item-brand'],
      ['item-model', 'preview-item-model'],
      ['item-category', 'preview-item-category'],
      ['item-notes', 'preview-item-notes'],
      ['item-location', 'preview-item-location']
    ];

    function updateListPreview() {
      previewFields.forEach(function(field) {
        var value = document.getElementById(field[0]).value.trim();
        document.getElementById(field[1]).textContent = value || '—';
      });

      var removeCheckbox = document.getElementById('remove-item-image');
      var imageSource = selectedImage && imagePreviewUrl
        ? imagePreviewUrl
        : (!removeCheckbox || !removeCheckbox.checked) && itemForm.dataset.currentImage
          ? itemForm.dataset.currentImage
          : '';
      if (imageSource) {
        listPreviewImage.src = imageSource;
        listPreviewImage.alt = 'Foto de ' + document.getElementById('item-name').value.trim();
        listPreviewImage.hidden = false;
      } else {
        listPreviewImage.removeAttribute('src');
        listPreviewImage.alt = '';
        listPreviewImage.hidden = true;
      }
    }

    previewFields.forEach(function(field) {
      var input = document.getElementById(field[0]);
      input.addEventListener('input', updateListPreview);
      input.addEventListener('change', updateListPreview);
    });

    function restoreImagePreview() {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
        imagePreviewUrl = null;
      }

      if (itemForm.dataset.currentImage) {
        imagePreview.src = itemForm.dataset.currentImage;
        previewContainer.hidden = false;
      } else {
        imagePreview.removeAttribute('src');
        previewContainer.hidden = true;
      }
    }

    function selectImage(event) {
      var file = event.target.files[0];
      event.target.value = '';
      if (!file) {
        return;
      }

      selectedImage = null;
      setMessage('admin-form-error', '');
      restoreImagePreview();
      if (file.size > 5 * 1024 * 1024) {
        setMessage('admin-form-error', 'A imagem deve ter no máximo 5 MB.');
        updateListPreview();
        return;
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setMessage('admin-form-error', 'Escolha uma imagem JPEG, PNG ou WEBP.');
        updateListPreview();
        return;
      }

      selectedImage = file;
      var removeCheckbox = document.getElementById('remove-item-image');
      if (removeCheckbox) {
        removeCheckbox.checked = false;
      }
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
      imagePreviewUrl = URL.createObjectURL(file);
      imagePreview.src = imagePreviewUrl;
      previewContainer.hidden = false;
      updateListPreview();
    }

    document.getElementById('item-image').addEventListener('change', selectImage);
    document.getElementById('item-camera').addEventListener('change', selectImage);
    var removeImageCheckbox = document.getElementById('remove-item-image');
    if (removeImageCheckbox) {
      removeImageCheckbox.addEventListener('change', function() {
        if (removeImageCheckbox.checked) {
          selectedImage = null;
        }
        restoreImagePreview();
        updateListPreview();
      });
    }
    updateListPreview();

    itemForm.addEventListener('submit', async function(event) {
      event.preventDefault();
      setMessage('admin-form-error', '');
      setMessage('admin-form-success', '');

      var itemId = itemForm.dataset.itemId;
      var method = itemId ? 'PUT' : 'POST';
      var endpoint = itemId
        ? '/api/items/' + encodeURIComponent(itemId)
        : '/api/items';
      var formData = new FormData(itemForm);
      if (selectedImage) {
        formData.append('image', selectedImage);
      }

      try {
        await submitMultipart(endpoint, method, formData);
        setMessage('admin-form-success', itemId ? 'Alterações salvas.' : 'Item cadastrado.');
      } catch (error) {
        setMessage('admin-form-error', error.message);
      }
    });
  }

  if (accountForm) {
    accountForm.addEventListener('submit', async function(event) {
      event.preventDefault();
      setMessage('admin-form-error', '');
      setMessage('admin-form-success', '');

      var values = formValues(accountForm);
      if (values.password !== values.confirmPassword) {
        setMessage('admin-form-error', 'As senhas não conferem.');
        return;
      }

      try {
        await submitJson('/api/admins', 'POST', {
          username: values.username,
          password: values.password
        });
        accountForm.reset();
        setMessage('admin-form-success', 'Administrador criado com sucesso.');
      } catch (error) {
        setMessage('admin-form-error', error.message);
      }
    });
  }

  if (categoryForm) {
    categoryForm.addEventListener('submit', async function(event) {
      event.preventDefault();
      setMessage('admin-form-error', '');
      setMessage('admin-form-success', '');

      try {
        var result = await submitJson('/api/categories', 'POST', formValues(categoryForm));
        setMessage('admin-form-success', 'Categoria cadastrada com sucesso.');
        window.setTimeout(function() {
          window.location.assign('/?categoria=' + encodeURIComponent(result.name));
        }, 700);
      } catch (error) {
        setMessage('admin-form-error', error.message);
      }
    });
  }
})();
