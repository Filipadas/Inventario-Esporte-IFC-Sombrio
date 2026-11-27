var readline = require('readline');
var storage = require('../lib/storage');
var auth = require('../lib/auth');

function ask(question) {
  return new Promise(function(resolve) {
    var prompt = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    prompt.question(question, function(answer) {
      prompt.close();
      resolve(answer.trim());
    });
  });
}

function askSecret(question) {
  return new Promise(function(resolve, reject) {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      return reject(new Error('Execute este comando em um terminal interativo para digitar a senha com segurança.'));
    }

    process.stdout.write(question);
    process.stdin.setEncoding('utf8');
    process.stdin.setRawMode(true);
    process.stdin.resume();

    var value = '';
    function finish(error) {
      process.stdin.removeListener('data', onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      if (error) {
        reject(error);
      } else {
        resolve(value);
      }
    }

    function onData(character) {
      if (character === '\u0003') {
        finish(new Error('Operação cancelada.'));
      } else if (character === '\r' || character === '\n') {
        finish();
      } else if (character === '\u0008' || character === '\u007f') {
        value = value.slice(0, -1);
      } else {
        value += character;
      }
    }

    process.stdin.on('data', onData);
  });
}

async function main() {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Este comando precisa de um terminal interativo. No VS Code, abra Terminal > Novo Terminal e execute npm run admin:create.');
  }

  await storage.connect();
  try {
    if (await storage.countPrincipalAdmins()) {
      throw new Error('O administrador principal já foi criado. Novos administradores devem ser cadastrados pelo painel.');
    }
    if (await storage.countAdmins()) {
      throw new Error('Já existem administradores. O comando inicial só pode criar o primeiro administrador.');
    }

    var username = await ask('Usuário do administrador principal: ');
    var password = await askSecret('Senha (mínimo de 8 caracteres): ');
    var confirmation = await askSecret('Confirme a senha: ');
    if (password !== confirmation) {
      throw new Error('As senhas não conferem.');
    }

    var admin = await auth.createAdmin(username, password, true);
    console.log('Administrador principal "' + admin.username + '" criado com sucesso.');
  } finally {
    await storage.close();
  }
}

main().catch(function(error) {
  console.error(error.message);
  process.exitCode = 1;
});
