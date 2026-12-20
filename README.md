# CenaLog — Diário de Séries e Filmes

App web para acompanhar séries e filmes (inspirado no **Letterboxd** e **TV Time**), com:

- **Catálogo online atualizado + capas oficiais**:
  - Funciona **na hora sem chave** usando a API aberta do **TVmaze** (séries com fotos de capa, temporadas e episódios reais).
  - Suporta a API gratuita do **TMDB (The Movie Database)** para liberar também **filmes**, tendências e sinopses em português (`pt-BR`). Basta clicar em **API & Backup** no app e colar sua chave gratuita do [themoviedb.org](https://www.themoviedb.org/settings/api) (ou criar um `.env` com `VITE_TMDB_API_KEY=...`).
- **Avaliação estilo IMDb (0 a 10 com meia estrela)**:
  - Clique em qualquer botão de nota para abrir o modal dedicado com 10 estrelas.
  - Metade esquerda = nota fracionada (ex: `7.5`). Metade direita = nota inteira (ex: `8.0`).
- **Ranking em 3 níveis**:
  - Por série/filme (total), por temporada e por episódio (todos na escala 0 a 10).
- **Contadores e estatísticas**:
  - Tempo total assistido (dias, horas e minutos), episódios vistos, filmes assistidos, séries em andamento/concluídas e tempo por gênero.
- **Backup local (.json)**:
  - Exporte e importe todo o seu histórico quando quiser para nunca perder seus dados.

## Como rodar no seu computador

```bash
npm install
npm run dev
```

Depois abra o endereço mostrado no terminal (ex.: `http://localhost:5173`).
