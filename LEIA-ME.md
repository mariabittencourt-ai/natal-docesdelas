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

## Versão gratuita no GitHub Pages (sem painel)
Cada `git push` na branch `main` publica a pasta `public/` (sem o `/admin`) via `.github/workflows/pages.yml`.
O cardápio, as datas, os horários e a data limite ficam em `public/menu.json`; as fotos, em `public/seed/`.
Para atualizar: edite `public/menu.json`, adicione fotos em `public/seed/` e faça commit + push.
No GitHub: Settings → Pages → Source: **GitHub Actions**. Repositório privado exige plano pago do GitHub; no gratuito o repositório precisa ser público.

## Vercel (versão estática)
`vercel.json` publica a pasta `public/` sem build (sem o painel `/admin`). Importe o repositório na Vercel e clique em Deploy, sem mudar nada. Se o projeto já existir com configurações antigas, em Settings → Build and Deployment deixe Framework Preset = Other e Output Directory = public.
