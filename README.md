# Inventário esportivo — IFC Sombrio

Aplicação web para consultar e administrar os materiais esportivos do campus. O inventário começa vazio; nenhum item é criado automaticamente.

## Executar

Requer Node.js e npm. Instale as dependências e inicie o servidor:

```sh
npm install
npm start
```

Configure o arquivo `.env` com a URI de conexão do MongoDB antes de iniciar. As variáveis necessárias são `MONGODB_URI` e, opcionalmente, `MONGODB_DB`. Se o resolvedor DNS local não encontrar o registro SRV do Atlas, configure `MONGODB_DNS_SERVERS` com um resolvedor acessível (por exemplo, `1.1.1.1`). O exemplo `.env.example` mostra o formato sem credenciais.

O site estará disponível em `http://localhost:3000`. Os itens e administradores são armazenados nas coleções `items` e `admins` do banco configurado.

A chave **Modo escuro** na barra superior alterna o tema e mantém a preferência neste navegador.

Administradores podem ajustar a quantidade diretamente na lista. Ao marcar uma unidade como danificada, ela é retirada da quantidade disponível e registrada na categoria **Danificados**; a linha danificada também aparece no fim da lista geral e da categoria de origem, destacada em vermelho. As planilhas Excel seguem a mesma ordem e destaque.

A barra de busca encontra itens mesmo com erros de digitação ou sem acentos. Enquanto você digita, um cartão mostra o item mais semelhante; clique nele (ou pressione Enter) para localizar o item na tabela, e use Esc para limpar a busca. O botão **Ordenar por** permite escolher o campo e a direção da ordenação da tabela, com a opção **Padrão** para voltar à ordem original.

## Criar o administrador principal

Em um terminal interativo, como o terminal integrado do VS Code, execute:

```sh
npm run admin:create
```

O comando solicita um nome de usuário e uma senha duas vezes. A senha não aparece no terminal e deve ter pelo menos 8 caracteres. O usuário aceita letras, números, ponto, hífen e sublinhado. Esse comando só pode criar o primeiro administrador principal; ele não substitui nem altera contas existentes.

Depois de entrar pelo botão **Acesso administrativo**, administradores usam telas próprias para cadastrar e editar itens e podem adicionar categorias pelo menu lateral. O botão **Administradores** abre a lista de contas, onde qualquer administrador pode cadastrar novos acessos e remover outros administradores. A própria conta e o administrador principal ficam protegidos contra remoção. Não há cadastro público.

No cadastro ou na edição de um item, administradores podem anexar uma foto por arquivo ou usar a câmera do celular. São aceitos JPEG, PNG e WEBP de até 5 MB; a foto pode ser substituída ou removida durante a edição.

## Dados

As credenciais ficam apenas no `.env`, que é ignorado pelo Git; não compartilhe esse arquivo. Se as coleções do MongoDB estiverem vazias e os arquivos antigos `data/admins.json` ou `data/items.json` existirem, o servidor os importa uma única vez e preserva os arquivos locais. Senhas de administradores são armazenadas com hash e salt. As sessões administrativas expiram após oito horas e são invalidadas ao reiniciar o servidor.

As planilhas são exportadas por categoria em XLSX. A primeira linha traz o título do inventário da categoria com texto branco sobre fundo azul escuro; a segunda linha contém os nomes dos campos em azul, branco e negrito. As colunas são dimensionadas automaticamente e todo o texto é centralizado.
