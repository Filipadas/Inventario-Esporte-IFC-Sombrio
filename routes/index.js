var express = require('express');
var storage = require('../lib/storage');
var router = express.Router();

router.get('/', function(req, res, next) {
  storage.getCategories()
    .then(function(categories) {
      res.render('index', {
        title: 'Inventário esportivo',
        categories: categories,
        isAdmin: Boolean(req.admin),
        isPrincipal: Boolean(req.admin && req.admin.principal),
        username: req.admin ? req.admin.username : ''
      });
    })
    .catch(next);
});

module.exports = router;
