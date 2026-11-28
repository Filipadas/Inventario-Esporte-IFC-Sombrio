var path = require('path');
var crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
var dns = require('dns');
var fs = require('fs');
var MongoClient = require('mongodb').MongoClient;
var defaultCategories = require('./categories');

if (process.env.MONGODB_DNS_SERVERS) {
  dns.setServers(process.env.MONGODB_DNS_SERVERS.split(',').map(function(server) {
    return server.trim();
  }));
}

var client;
var database;
var legacyDataDirectory = process.env.INVENTORY_DATA_DIR || path.join(__dirname, '..', 'data');

async function importLegacyData(collectionName, fileName) {
  var collection = database.collection(collectionName);
  if (await collection.countDocuments()) {
    return;
  }

  var file = path.join(legacyDataDirectory, fileName);
  if (!fs.existsSync(file)) {
    return;
  }

  var records = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(records)) {
    throw new Error('O arquivo local ' + fileName + ' contém dados inválidos.');
  }
  if (records.length) {
    await collection.insertMany(records);
  }
}

async function connect() {
  if (database) {
    return database;
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI não está configurada no arquivo .env.');
  }

  client = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
  });

  try {
    await client.connect();
    database = client.db(process.env.MONGODB_DB || undefined);
    await Promise.all([
      database.collection('admins').createIndex({ username: 1 }, { unique: true }),
      database.collection('items').createIndex({ id: 1 }, { unique: true }),
      database.collection('categories').createIndex({ normalizedName: 1 }, { unique: true })
    ]);
    await importLegacyData('admins', 'admins.json');
    await importLegacyData('items', 'items.json');
    return database;
  } catch (error) {
    await client.close();
    client = null;
    database = null;
    throw error;
  }
}

function getDatabase() {
  if (!database) {
    throw new Error('A conexão com o MongoDB ainda não foi inicializada.');
  }
  return database;
}

async function close() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

function adminCollection() {
  return getDatabase().collection('admins');
}

function itemCollection() {
  return getDatabase().collection('items');
}

async function countAdmins() {
  return adminCollection().countDocuments();
}

async function countPrincipalAdmins() {
  return adminCollection().countDocuments({ principal: true });
}

async function getAdminByUsername(username) {
  return adminCollection().findOne({ username: username }, { projection: { _id: 0 } });
}

async function getAdminById(id) {
  return adminCollection().findOne({ id: id }, { projection: { _id: 0 } });
}

async function getAdmins() {
  return adminCollection()
    .find({}, { projection: { _id: 0, salt: 0, passwordHash: 0 } })
    .sort({ username: 1 })
    .toArray();
}

async function createAdmin(admin) {
  await adminCollection().insertOne(admin);
}

async function deleteAdmin(id) {
  var result = await adminCollection().deleteOne({ id: id });
  return result.deletedCount > 0;
}

async function getItems(category) {
  var filter = {};
  if (category && category !== 'Geral') {
    filter = category === 'Danificados'
      ? { category: 'Danificados' }
      : {
        $or: [
          { category: category },
          { category: 'Danificados', sourceCategory: category }
        ]
      };
  }
  return itemCollection().find(filter, { projection: { _id: 0, image: 0 } }).toArray();
}

async function getCategories() {
  var customCategories = await getDatabase().collection('categories')
    .find({}, { projection: { _id: 0, name: 1 } })
    .sort({ name: 1 })
    .toArray();
  return defaultCategories.concat(customCategories.map(function(category) {
    return category.name;
  }));
}

async function createCategory(name) {
  var normalizedName = name.trim().toLocaleLowerCase('pt-BR');
  await getDatabase().collection('categories').insertOne({
    name: name.trim(),
    normalizedName: normalizedName
  });
}

async function getItemById(id) {
  return itemCollection().findOne({ id: id }, { projection: { _id: 0, image: 0 } });
}

async function getItemImage(id) {
  var record = await itemCollection().findOne(
    { id: id },
    { projection: { _id: 0, image: 1, imageContentType: 1 } }
  );
  if (!record || !record.image || !record.imageContentType) {
    return null;
  }

  var image = typeof record.image.value === 'function'
    ? record.image.value(true)
    : record.image;
  return {
    data: Buffer.from(image),
    contentType: record.imageContentType
  };
}

async function createItem(item, imageFile) {
  var record = Object.assign({}, item);
  if (imageFile) {
    record.image = imageFile.buffer;
    record.imageContentType = imageFile.mimetype;
  }
  await itemCollection().insertOne(record);
}

async function updateItem(id, item, imageFile, removeImage) {
  var update = { $set: item };
  if (imageFile) {
    update.$set.image = imageFile.buffer;
    update.$set.imageContentType = imageFile.mimetype;
  } else if (removeImage) {
    update.$unset = { image: '', imageContentType: '' };
  }

  var result = await itemCollection().updateOne({ id: id }, update);
  return result.matchedCount > 0;
}

function parseQuantity(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) {
    return null;
  }
  var quantity = Number(value.trim());
  return Number.isSafeInteger(quantity) ? quantity : null;
}

async function applyItemAction(id, action) {
  if (!['increase', 'decrease', 'damage'].includes(action)) {
    return { status: 400, error: 'Ação de quantidade inválida.' };
  }

  var session = client.startSession();
  var outcome;

  try {
    await session.withTransaction(async function() {
      var item = await itemCollection().findOne({ id: id }, { session: session });
      if (!item) {
        outcome = { status: 404, error: 'Item não encontrado.' };
        return;
      }

      var quantity = parseQuantity(item.quantity);
      if (action === 'increase' && typeof item.quantity === 'string' && item.quantity.trim() === '') {
        quantity = 0;
      }
      if (quantity === null) {
        outcome = { status: 400, error: 'A quantidade precisa ser um número inteiro válido para usar estes controles.' };
        return;
      }
      if (action === 'damage' && item.category === 'Danificados') {
        outcome = { status: 400, error: 'Este item já está na lista de danificados.' };
        return;
      }
      if (action !== 'increase' && quantity < 1) {
        outcome = { status: 400, error: 'A quantidade não pode ficar abaixo de zero.' };
        return;
      }
      if (action === 'increase' && quantity === Number.MAX_SAFE_INTEGER) {
        outcome = { status: 400, error: 'A quantidade máxima foi atingida.' };
        return;
      }

      var nextQuantity = action === 'increase' ? quantity + 1 : quantity - 1;
      var updateResult = await itemCollection().updateOne(
        { _id: item._id, quantity: item.quantity },
        { $set: { quantity: String(nextQuantity) } },
        { session: session }
      );
      if (!updateResult.matchedCount) {
        outcome = { status: 409, error: 'A quantidade foi alterada por outro administrador. Atualize a lista e tente novamente.' };
        return;
      }

      var updatedItem = Object.assign({}, item, { quantity: String(nextQuantity) });
      delete updatedItem._id;
      delete updatedItem.image;
      if (action === 'damage') {
        var damagedItem = Object.assign({}, item, {
          id: crypto.randomUUID(),
          quantity: '1',
          category: 'Danificados',
          sourceCategory: item.category
        });
        delete damagedItem._id;
        await itemCollection().insertOne(damagedItem, { session: session });
        delete damagedItem.image;
        outcome = { item: updatedItem, damagedItem: damagedItem };
      } else {
        outcome = { item: updatedItem };
      }
    });
  } finally {
    await session.endSession();
  }

  return outcome;
}

async function deleteItem(id) {
  var result = await itemCollection().deleteOne({ id: id });
  return result.deletedCount > 0;
}

module.exports = {
  connect: connect,
  close: close,
  countAdmins: countAdmins,
  countPrincipalAdmins: countPrincipalAdmins,
  getAdminByUsername: getAdminByUsername,
  getAdminById: getAdminById,
  getAdmins: getAdmins,
  createAdmin: createAdmin,
  deleteAdmin: deleteAdmin,
  getCategories: getCategories,
  createCategory: createCategory,
  getItems: getItems,
  getItemById: getItemById,
  getItemImage: getItemImage,
  createItem: createItem,
  updateItem: updateItem,
  applyItemAction: applyItemAction,
  deleteItem: deleteItem
};
