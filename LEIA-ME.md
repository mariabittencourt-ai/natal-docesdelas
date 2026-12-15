# Natal Doces Delas 🎄

Apenas retirada (14h às 22h). Faixas de horário e datas se editam em /admin.

Site de encomendas + painel `/admin`. Sem dependências: só precisa do **Node.js 18+**.

## Rodar no computador
```powershell
$env:ADMIN_PASSWORD = "escolha-uma-senha-forte"
node server.js
```
- Site: http://localhost:3000
- Painel: http://localhost:3000/admin

Se não definir `ADMIN_PASSWORD`, a senha é `natal2026` (troque antes de publicar!).

## Onde ficam os dados
Pasta `data/` (cardápio em `db.json`, fotos em `uploads/`). Faça backup dela de vez em quando.

## Publicar
Qualquer hospedagem Node com disco persistente serve (Render, Railway, Fly.io, VPS).
Comando de start: `node server.js`. Variáveis: `ADMIN_PASSWORD`, `PORT` (automática), `DATA_DIR` (aponte para o disco persistente).

## Editar
- Logo: troque `public/logo.png` (mantenha o fundo creme ou ajuste `--logo-bg` no `style.css`).
- Textos do FAQ: `public/index.html`.
