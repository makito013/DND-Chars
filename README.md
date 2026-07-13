# D&D Compacto — Gerenciador de Fichas (Biorn & Mato Verde)

Mini "D&D Beyond" pessoal para gerenciar 2 personagens de D&D 5e durante as sessões,
com estado persistente e acessível de vários dispositivos na rede local (PC + tablet).

- **Backend:** Node.js + Express + SQLite (via módulo nativo `node:sqlite`, sem dependência nativa para compilar).
- **Frontend:** React + Vite + React Router (SPA responsiva, pensada para toque/tablet).
- Um único processo Express serve a API **e** o build do frontend.

Os 4 arquivos HTML na raiz (`biorn.html`, `biorn_completo.html`, `Kael_Druida.html`,
`Kael_Druida_roll20.html`) são a fonte histórica dos dados e ficam como referência — não são usados em runtime.

## Requisitos
- **Node.js >= 22.5** (usa o módulo `node:sqlite`). Recomendado Node 24+.

## Como rodar (primeira vez)

```bash
# na raiz do projeto
npm run setup      # instala deps (server+client), popula o banco e gera o build do frontend
npm start          # sobe o servidor em http://localhost:3000
```

`npm run setup` faz: `install-all` + `seed` + `build`.
Depois disso, no dia a dia basta `npm start`.

Se preferir passo a passo:
```bash
npm run install-all   # npm install em server/ e client/
npm run seed          # cria server/dnd.db com os dados reais dos 2 personagens
npm run build         # gera client/dist
npm start             # inicia o Express (serve API + frontend)
```

## Acessar do tablet (mesma rede Wi-Fi)
Ao iniciar, o servidor imprime o IP da máquina na LAN, por exemplo:
```
Acesse de outro dispositivo na mesma rede (tablet):
  http://10.0.0.14:3000
```
Abra esse endereço no navegador do tablet. Para descobrir o IP manualmente: `ipconfig getifaddr en0` (macOS).

Porta configurável: `PORT=8080 npm start`. O servidor escuta em `0.0.0.0` (todas as interfaces).

## Desenvolvimento (hot reload)
Em dois terminais:
```bash
npm run dev:server   # Express na 3000 (com --watch)
npm run dev:client   # Vite na 5173, com proxy de /api para a 3000
```
Abra `http://localhost:5173`.

## Resetar os dados
`npm run seed` recria o banco do zero com os valores originais das fichas.
