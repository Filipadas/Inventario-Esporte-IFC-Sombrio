(function() {
  var adminsList = document.getElementById('admin-accounts-list');
  var errorMessage = document.getElementById('admin-list-error');
  if (!adminsList || !errorMessage) {
    return;
  }

  adminsList.addEventListener('click', async function(event) {
    var button = event.target.closest('[data-delete-admin]');
    if (!button) {
      return;
    }

    var username = button.dataset.adminUsername;
    if (!window.confirm('Deseja remover o administrador "' + username + '"?')) {
      return;
    }

    button.disabled = true;
    errorMessage.textContent = '';
    try {
      var response = await fetch('/api/admins/' + encodeURIComponent(button.dataset.deleteAdmin), {
        method: 'DELETE'
      });
      if (!response.ok) {
        var result = await response.json().catch(function() { return {}; });
        throw new Error(result.error || 'Não foi possível remover o administrador.');
      }

      window.location.reload();
    } catch (error) {
      errorMessage.textContent = error.message;
      button.disabled = false;
    }
  });
})();
