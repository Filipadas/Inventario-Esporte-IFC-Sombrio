var express = require('express');
var auth = require('../lib/auth');

var router = express.Router();
var cookieName = 'inventory_admin';

router.post('/login', function(req, res, next) {
  auth.login(req.body.username, req.body.password)
    .then(function(result) {
      if (!result) {
        return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
      }

      res.cookie(cookieName, result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: req.secure,
        maxAge: auth.sessionLifetime
      });
      res.json({
        username: result.admin.username,
        principal: result.admin.principal
      });
    })
    .catch(next);
});

router.post('/logout', function(req, res) {
  var token = req.cookies[cookieName];
  if (token) {
    auth.destroySession(token);
  }
  res.clearCookie(cookieName, { httpOnly: true, sameSite: 'lax', secure: req.secure });
  res.status(204).end();
});

module.exports = router;
