# Independência

App pessoal de finanças: gastos por categoria, compras de Tesouro IPCA+ 2060 e a renda projetada para parar de trabalhar.

- Abre no navegador e pode ser instalado no Android (Chrome › Instalar app) e no Mac (Chrome › Instalar Independência).
- Os dados ficam no próprio aparelho e, ao entrar com o Google, num arquivo escondido do Google Drive (`independencia.json`, pasta do app), que só este app lê. Nenhum dado pessoal fica neste repositório.
- Usa o mesmo ID de cliente do Google Cloud dos apps Diário e Agenda de Pesquisa (origem `https://thiagosilva0189.github.io`).

## Arquivos
- `index.html` — página e barra de abas
- `style.css` — aparência (temas claro e escuro)
- `js/drive.js` — dados no aparelho e sincronização com o Google Drive
- `js/app.js` — telas, cálculos e ações
- `sw.js` — funciona sem internet (aumente o número do CACHE a cada atualização)
