var crypto = require('crypto');
var storage = require('./storage');

var sessions = new Map();
var sessionLifetime = 8 * 60 * 60 * 1000;

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

async function createAdmin(username, password, principal) {
  var normalizedUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';

  if (!/^[a-z0-9._-]{3,40}$/.test(normalizedUsername)) {
    throw new Error('O usuário deve ter de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new Error('A senha deve ter entre 8 e 128 caracteres.');
  }
  if (await storage.getAdminByUsername(normalizedUsername)) {
    throw new Error('Já existe um administrador com esse usuário.');
  }

  var salt = crypto.randomBytes(16).toString('hex');
  var admin = {
    id: crypto.randomUUID(),
    username: normalizedUsername,
    salt: salt,
    passwordHash: hashPassword(password, salt),
    principal: Boolean(principal)
  };

  try {
    await storage.createAdmin(admin);
  } catch (error) {
    if (error.code === 11000) {
      throw new Error('Já existe um administrador com esse usuário.');
    }
    throw error;
  }
  return admin;
}

function verifyPassword(password, admin) {
  var attemptedHash = Buffer.from(hashPassword(password, admin.salt), 'hex');
  var storedHash = Buffer.from(admin.passwordHash, 'hex');

  return attemptedHash.length === storedHash.length &&
    crypto.timingSafeEqual(attemptedHash, storedHash);
}

async function login(username, password) {
  var normalizedUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
  var admin = await storage.getAdminByUsername(normalizedUsername);

  if (!admin || typeof password !== 'string' || !verifyPassword(password, admin)) {
    return null;
  }

  var token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    adminId: admin.id,
    expiresAt: Date.now() + sessionLifetime
  });

  return { token: token, admin: admin };
}

async function getAdmin(token) {
  var session = sessions.get(token);
  if (!session) {
    return null;
  }
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }

  return storage.getAdminById(session.adminId);
}

function destroySession(token) {
  sessions.delete(token);
}

function requireAdmin(req, res, next) {
  if (!req.admin) {
    return res.status(401).json({ error: 'Entre com uma conta de administrador para continuar.' });
  }
  next();
}

function requirePrincipal(req, res, next) {
  if (!req.admin || !req.admin.principal) {
    return res.status(403).json({ error: 'Somente o administrador principal pode criar outros administradores.' });
  }
  next();
}

module.exports = {
  createAdmin: createAdmin,
  login: login,
  getAdmin: getAdmin,
  destroySession: destroySession,
  requireAdmin: requireAdmin,
  requirePrincipal: requirePrincipal,
  sessionLifetime: sessionLifetime
};
