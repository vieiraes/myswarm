# Memória Web

> A memória dos seus agentes de IA, num lugar só.

Baseado no [Shared Mind](https://github.com/josedinizdev/shared-mind), de josedinizdev, sob a licença Apache 2.0 (veja [LICENSE](LICENSE)). Mudanças em relação ao original: nome, visual, tela de conexão em passos, página de ajuda, recusa de repositório público, limpeza de notas vazias, instruções para o Gemini e publicação no Fly.io.

Um cérebro em Markdown compartilhado entre você e suas IAs. O app, para web, desktop e Android, edita as notas e as sincroniza com um repositório do GitHub. A IA trabalha direto nesse repositório, guiada pelo `AGENTS.md` que o app cria.

## Começar

1. Crie no GitHub um repositório vazio e privado para as notas, separado deste.
2. Crie o token por [este link](https://github.com/settings/personal-access-tokens/new?name=Memoria+Web&description=Notas+do+Memoria+Web&expires_in=365&contents=write), que já preenche nome, validade de 365 dias e permissão:
   - Em **Repository access**, marque **Only select repositories** e escolha só o repositório das notas.
   - Em **Permissions**, confira **Contents: Read and write**.
   - Clique em **Generate token** e copie o código `github_pat_…`. Ele só aparece uma vez.
3. Abra o app e informe o endereço e o token.

## Rodar

Precisa do Node 24.

```bash
npm install
npm run desktop     # abre o app no computador
npm run web         # abre em http://localhost:3000
npm run android     # instala no aparelho conectado; precisa do Android SDK e do Java 21
```

Sem o Android SDK, o workflow **CI** do GitHub Actions gera o APK `shared-mind-apk`.

## Testar

```bash
npm run typecheck
npm test                               # regras, sincronização e conversão, com um servidor Git real
npx playwright install chromium        # só na primeira vez
npm run test:e2e                       # telas em celular, tablet, monitor, web e Electron
```

Em Linux sem tela, use `xvfb-run -a npm run test:e2e`.

## Estrutura

| Pasta | O que tem |
|---|---|
| `packages/model` | Tipos e o contrato `window.brain` |
| `packages/utils` | Links, mapa e validação de nomes, sem dependência de plataforma |
| `packages/services` | Git, conflitos, arquivos padrão e conversão de documentos |
| `apps/pages` | Interface em React, a mesma em todos |
| `apps/web` | Next.js |
| `apps/desktop` | Electron |
| `apps/mobile` | Capacitor |

O design está em [docs/superpowers/specs](docs/superpowers/specs/2026-12-30-shared-mind-design.md).

## Publicar a versão web na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório.
2. Deixe o **Root Directory** na raiz. O `vercel.json` publica só o `apps/web`, sem variáveis de ambiente nem banco.
3. Clique em **Deploy**.

As notas e o token ficam só no navegador de quem usa. O GitHub não aceita Git vindo direto de uma página, então as chamadas passam pelo seu site, que as repassa sem guardar nada. Limpar os dados do navegador apaga o que ainda não foi sincronizado. Não use em computador compartilhado: o token fica legível no perfil do navegador.

## Gerar o instalador do desktop

```bash
npm run dist -w @shared-mind/desktop   # sai em apps/desktop/release
```

Gera AppImage, instalador do Windows ou DMG, conforme o sistema em que roda. Ainda sem assinatura digital, então Windows e macOS avisam ao abrir.
