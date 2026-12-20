# CenaLog com Firebase

Esta versão mantém o catálogo, as listas, avaliações e estatísticas e acrescenta login com Google e sincronização por conta no Cloud Firestore. A interface foi renovada para computador e celular.

## Ativar a nuvem

1. Abra https://console.firebase.google.com/ e selecione o projeto **CenaLog** (ID `cenalog-e8ea9`).
2. Em **Authentication > Sign-in method**, confira se Google está ativado.
3. Em **Authentication > Settings > Authorized domains**, adicione o domínio onde o app será servido, por exemplo `jayv1c.github.io`. Para teste local, adicione `localhost` se necessário. Remova-o depois do teste se não precisar mais dele.
4. Abra **Firestore Database > Rules / Regras**.
5. Abra o arquivo `firestore.rules` desta pasta no Bloco de Notas. Copie todo o conteúdo.
6. No editor de regras do Firebase, substitua o conteúdo pelo texto copiado e clique em **Publicar**. As regras limitam cada diário ao usuário autenticado que o criou. Nunca use regras abertas para dados pessoais.

O arquivo de configuração web em `src/store/firebase.js` identifica o projeto. Não inclua senhas ou arquivos de conta de serviço no código.

## Testar no computador

Instale Node.js compatível com a versão do Vite (Node 20.19+ ou 22.12+). Na pasta do projeto execute:

```sh
npm ci
npm run dev
```

Abra o endereço local exibido. Clique em **Entrar com Google**. Se o navegador bloquear a janela de login, permita a janela para este site. Para conferir a sincronização, entre com a mesma conta em outro navegador ou aparelho usando uma versão publicada do app.

Ao entrar pela primeira vez em um navegador com diário local, o app pergunta se deseja importar os dados locais. Faça um backup em **API & Backup** antes de importar. Dados locais pertencem ao endereço e ao navegador em que foram criados. Para transferir do site antigo para outro endereço, exporte o backup no site antigo e importe no novo, depois de entrar na conta. A importação substitui o diário atual, com confirmação.

## Publicação

`npm run build` gera o site em `dist`. Publique o conteúdo de `dist` no serviço de hospedagem escolhido. Para GitHub Pages, configure uma ação de implantação que execute `npm ci` e `npm run build` e publique o artefato `dist`. O Vite usa caminhos relativos para funcionar no subdiretório do GitHub Pages.

## Observações

A sincronização exige conexão e regras publicadas. Cada título é salvo em um documento do Firestore. Se houver edição simultânea do mesmo título, a última gravação prevalece. Em caso de falha ao salvar, mantenha a página aberta e use **Tentar novamente**. O login com Google depende de um domínio autorizado e de uma janela de login permitida.

A compilação e a navegação local foram verificadas. O login real e a sincronização entre aparelhos precisam ser testados com uma conta após a publicação das regras.
