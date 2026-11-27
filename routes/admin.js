var createError = require('http-errors');
var express = require('express');
var auth = require('../lib/auth');
var storage = require('../lib/storage');

var router = express.Router();

function requireAdminPage(req, res, next) {
  if (!req.admin) {
    return res.redirect('/?login=required');
  }
  next();
}

function asyncHandler(handler) {
  return function(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

router.use(requireAdminPage);

router.get('/items/new', auth.requireAdmin, asyncHandler(async function(req, res) {
  res.render('admin-item', {
    title: 'Cadastrar item',
    categories: await storage.getCategories(),
    item: null
  });
}));

router.get('/items/:id/edit', auth.requireAdmin, asyncHandler(async function(req, res, next) {
  var item = await storage.getItemById(req.params.id);
  if (!item) {
    return next(createError(404, 'Item não encontrado.'));
  }

  res.render('admin-item', {
    title: 'Editar item',
    categories: await storage.getCategories(),
    item: item
  });
}));

router.get('/categories/new', auth.requireAdmin, function(req, res) {
  res.render('admin-category', { title: 'Cadastrar categoria' });
});

router.get('/admins/new', function(req, res) {
  if (!req.admin.principal) {
    return res.redirect('/');
  }

  res.render('admin-account', {
    title: 'Criar administrador',
    username: req.admin.username
  });
});

module.exports = router;
