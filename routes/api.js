var crypto = require('crypto');
var express = require('express');
var auth = require('../lib/auth');
var multer = require('multer');
var spreadsheet = require('../lib/spreadsheet');
var storage = require('../lib/storage');

var router = express.Router();
var itemFields = ['quantity', 'item', 'brand', 'model', 'category', 'notes', 'location'];
var maximumFieldLength = 200;
var maximumImageSize = 5 * 1024 * 1024;
var supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
var imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumImageSize, files: 1 },
  fileFilter: function(req, file, callback) {
    if (!supportedImageTypes.includes(file.mimetype)) {
      return callback(new Error('Use uma imagem JPEG, PNG ou WEBP.'));
    }
    callback(null, true);
  }
});

function asyncHandler(handler) {
  return function(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function uploadSingleImage(req, res, next) {
  imageUpload.single('image')(req, res, function(error) {
    if (!error) {
      return next();
    }

    var message = error.code === 'LIMIT_FILE_SIZE'
      ? 'A imagem deve ter no máximo 5 MB.'
      : error.message;
    res.status(400).json({ error: message });
  });
}

function hasValidImageSignature(file) {
  var buffer = file.buffer;
  if (file.mimetype === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }
  return file.mimetype === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';
}

function validateImage(req, res, next) {
  if (!req.file || hasValidImageSignature(req.file)) {
    return next();
  }
  res.status(400).json({ error: 'O arquivo enviado não corresponde a uma imagem JPEG, PNG ou WEBP válida.' });
}

function normalizeItem(input, availableCategories) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return null;
  }

  var item = {};
  for (var i = 0; i < itemFields.length; i += 1) {
    var field = itemFields[i];
    if (typeof input[field] !== 'string' || input[field].length > maximumFieldLength) {
      return null;
    }
    item[field] = input[field].trim();
  }

  if (item.category === 'Geral' || !availableCategories.includes(item.category)) {
    return null;
  }

  return item;
}

router.get('/items', asyncHandler(async function(req, res) {
  var selectedCategory = req.query.category;
  var availableCategories = await storage.getCategories();
  if (selectedCategory && !availableCategories.includes(selectedCategory)) {
    return res.status(400).json({ error: 'Categoria inválida.' });
  }

  var items = await storage.getItems(selectedCategory);
  res.json(items);
}));

router.get('/items/:id/image', asyncHandler(async function(req, res) {
  var image = await storage.getItemImage(req.params.id);
  if (!image) {
    return res.status(404).json({ error: 'Foto não encontrada.' });
  }

  res.set('X-Content-Type-Options', 'nosniff');
  res.type(image.contentType).send(image.data);
}));

router.get('/export', asyncHandler(async function(req, res) {
  var selectedCategory = req.query.category;
  var availableCategories = await storage.getCategories();
  if (selectedCategory && !availableCategories.includes(selectedCategory)) {
    return res.status(400).json({ error: 'Categoria inválida.' });
  }

  var category = selectedCategory && selectedCategory !== 'Geral' ? selectedCategory : 'Geral';
  var items = await storage.getItems(category);
  var buffer = await spreadsheet.createSpreadsheetBuffer(category, items);

  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="inventario-' + spreadsheet.fileSlug(category) + '.xlsx"'
  });
  res.send(buffer);
}));

router.post('/items', auth.requireAdmin, uploadSingleImage, validateImage, asyncHandler(async function(req, res) {
  var item = normalizeItem(req.body, await storage.getCategories());
  if (!item) {
    return res.status(400).json({ error: 'Preencha os campos corretamente e selecione uma categoria válida.' });
  }

  item.id = crypto.randomUUID();
  await storage.createItem(item, req.file);
  res.status(201).json(item);
}));

router.put('/items/:id', auth.requireAdmin, uploadSingleImage, validateImage, asyncHandler(async function(req, res) {
  var item = normalizeItem(req.body, await storage.getCategories());
  if (!item) {
    return res.status(400).json({ error: 'Preencha os campos corretamente e selecione uma categoria válida.' });
  }

  item.id = req.params.id;
  if (!await storage.updateItem(req.params.id, item, req.file, req.body.removeImage === 'true')) {
    return res.status(404).json({ error: 'Item não encontrado.' });
  }
  res.json(item);
}));

router.patch('/items/:id/quantity', auth.requireAdmin, asyncHandler(async function(req, res) {
  var action = req.body && req.body.action;
  if (!['increase', 'decrease', 'damage'].includes(action)) {
    return res.status(400).json({ error: 'Ação de quantidade inválida.' });
  }

  var result = await storage.applyItemAction(req.params.id, action);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }
  res.json(result);
}));

router.delete('/items/:id', auth.requireAdmin, asyncHandler(async function(req, res) {
  if (!await storage.deleteItem(req.params.id)) {
    return res.status(404).json({ error: 'Item não encontrado.' });
  }
  res.status(204).end();
}));

router.get('/admins', auth.requireAdmin, asyncHandler(async function(req, res) {
  res.json(await storage.getAdmins());
}));

router.post('/admins', auth.requireAdmin, asyncHandler(async function(req, res, next) {
  try {
    var admin = await auth.createAdmin(req.body.username, req.body.password, false);
    res.status(201).json({ username: admin.username });
  } catch (error) {
    if (error.message.indexOf('deve ter') !== -1 ||
        error.message.indexOf('Já existe') !== -1 ||
        error.message.indexOf('O usuário') !== -1) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
}));

router.delete('/admins/:id', auth.requireAdmin, asyncHandler(async function(req, res) {
  var id = req.params.id;
  if (id === req.admin.id) {
    return res.status(400).json({ error: 'Você não pode remover a própria conta.' });
  }

  var target = await storage.getAdminById(id);
  if (!target) {
    return res.status(404).json({ error: 'Administrador não encontrado.' });
  }
  if (target.principal) {
    return res.status(403).json({ error: 'O administrador principal não pode ser removido.' });
  }
  if (!await storage.deleteAdmin(id)) {
    return res.status(404).json({ error: 'Administrador não encontrado.' });
  }

  auth.destroyAdminSessions(id);
  res.status(204).end();
}));

router.post('/categories', auth.requireAdmin, asyncHandler(async function(req, res) {
  var name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 40) {
    return res.status(400).json({ error: 'O nome da categoria deve ter entre 2 e 40 caracteres.' });
  }

  var availableCategories = await storage.getCategories();
  var normalizedName = name.toLocaleLowerCase('pt-BR');
  if (availableCategories.some(function(category) {
    return category.toLocaleLowerCase('pt-BR') === normalizedName;
  })) {
    return res.status(400).json({ error: 'Essa categoria já existe.' });
  }

  try {
    await storage.createCategory(name);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Essa categoria já existe.' });
    }
    throw error;
  }

  res.status(201).json({ name: name });
}));

module.exports = router;
