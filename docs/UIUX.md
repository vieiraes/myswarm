# Memória Web: especificação de redesenho (UI/UX)

Feita em 30/12/2026. Direção definida pelo dono: aparência próxima à do GitHub (Primer), com marca própria, e transições de deslizar com ease. Nenhum código foi alterado por este documento.

Telas vistas em 390 px e 1440 px, claro e escuro: conexão e `/ajuda` no app em `localhost:5371`; telas conectadas no build de `apps/mobile` contra o servidor Git de teste. O código mudou durante a análise (às 17:15 a barra lateral e a inferior ganharam nomes visíveis). Confira o estado atual antes de aplicar.

**Ordem de leitura para quem vai programar: seção 2, seção 4 e a etapa 1 da seção 7.**

---

## 1. Diagnóstico, por gravidade

| # | Problema | Evidência |
|---|----------|-----------|
| 1 | **A tela pede o que a pessoa ainda não tem.** O formulário vem primeiro e o "como conseguir" vem depois, numa lista longa. | `Connect.tsx`: dois campos, botão e só então `TokenGuide`. A página rola 1.491 px num celular de 844 px e 1.372 px num monitor de 900 px. |
| 2 | **Não diz o que é o produto, onde ficam as notas, nem que o repositório é só para elas.** O guia manda o contrário. | Único texto: "Conecte o repositório do GitHub que guarda seu cérebro." O passo 1 diz "Pule se já tiver um". |
| 3 | **Nada impede usar um repositório público.** As notas ficariam abertas a qualquer pessoa. | `connect` em `packages/services/src/index.ts` não verifica a visibilidade. |
| 4 | **Erros não dizem como resolver.** | "O GitHub recusou o token. Informe um token válido." Não cita validade, repositório escolhido nem permissão. |
| 5 | **Depois de conectar não há próximo passo.** | A tela inicial é o "Histórico de alterações" com commits "Prepara o cérebro" e "IA". Três links soltos. Nada sobre como ligar a IA, que é a razão do produto. |
| 6 | Dois tutoriais concorrentes, com textos diferentes. | `TokenGuide.tsx` (aberto na tela) e `/ajuda`. |
| 7 | Hierarquia fraca na área conectada: tudo cinza, mesmo peso, muito espaço vazio. | Capturas em 1440 px. Na captura das 17:11 os botões da barra eram só ícones (já em correção). |
| 8 | Contraste abaixo de AA no texto auxiliar (`--faint`). | `#7a7a7a` sobre `#1e1e1e` = 3,9:1; `#858585` sobre branco = 3,7:1. |
| 9 | Marca roxa sobre cinza, a cara de outro app de notas. | `styles.css`, `icon.svg`. |

---

## 2. Direção visual: GitHub (Primer) com marca própria

### 2.1 Qual tema é o do print de referência

Cores medidas no print (painel escuro):

| Parte | Medido | Token Primer mais próximo |
|---|---|---|
| Fundo da página e barra superior | `#151923` | `bgColor-inset` do tema escuro suave, `#151b23` |
| Lateral e caixas | `#212730` | `bgColor-default` do escuro suave, `#212830` |
| Texto | `#d1d5e0` | `fgColor-default` do escuro suave, `#d1d7e0` |
| Texto secundário | `#9196a1` | `fgColor-muted`, `#9198a1` |
| Borda | `#353b44` a `#3d424d` | `borderColor-default`, `#3d444d` |
| Barra do item ativo | `#4244c9` | sem equivalente exato; usar `bgColor-accent-emphasis` |
| Link | `#516be5` | sem equivalente exato; usar o azul do escuro, `#4493f8` |

**Conclusão: é o `dark_dimmed`** (escuro suave), com o fundo da página no tom `inset`. As diferenças de 2 pontos são compatíveis com o perfil de cor da captura.

### 2.2 Paleta

O app segue o sistema (`prefers-color-scheme`). Claro = tema `light` do Primer. Escuro = o do print.

| Variável atual | Uso | Claro | Escuro |
|---|---|---|---|
| `--bg` | fundo da página | `#ffffff` | `#151b23` |
| `--side` | lateral, caixas, menus | `#f6f8fa` | `#212830` |
| `--bar` | trilho das abas, cabeçalho de caixa | `#f6f8fa` | `#262c36` |
| `--line` | bordas de caixas | `#d1d9e0` | `#3d444d` |
| (nova) `--control-line` | borda de campo | `#818b98` | `#656c76` |
| `--hover` | item sob o cursor e ativo | `#818b981f` | `#656c7633` |
| `--text` | texto | `#1f2328` | `#d1d7e0` |
| `--muted` e `--faint` | texto secundário | `#59636e` | `#9198a1` |
| `--accent` | link, foco, barra ativa | `#0969da` | `#4493f8` |
| `--button` | botão primário (verde) | `#1f883d` | `#347d39` |
| (nova) `--danger` | erro | `#d1242f` | `#fa5e55` |
| (nova) `--attention` | alerta | `#9a6700` | `#c69026` |
| (nova) `--attention-bg` | fundo de alerta | `#fff8c5` | `#ae7c1426` |
| (nova) `--danger-bg` | fundo de erro | `#ffebe9` | `#f851491a` |
| (nova) `--tab-mark` | sublinhado da aba ativa | `#fd8c73` | `#ec775c` |
| `--code` | código | `#f6f8fa` | `#262c36` |

Fontes dos valores: `@primer/primitives` 11.10.1, arquivos `dist/css/functional/themes/{light,dark,dark-dimmed}.css` ([documentação](https://primer.style/product/primitives/)).

Dois desvios de propósito no escuro: link `#4493f8` (o `#478be6` do suave dá 4,33:1 sobre `#212830`) e erro `#fa5e55`.

**Contraste calculado** (fundo da página / caixa):

| Par | Claro | Escuro |
|---|---|---|
| Texto | 15,8 / 14,8 | 12,0 / 10,3 |
| Secundário | 6,1 / 5,7 | 5,9 / 5,1 |
| Link | 5,2 / 4,9 | 5,6 / 4,8 |
| Erro | 5,2 / 4,9 | 5,6 / 4,8 |
| Branco no botão verde | 4,5 | 5,1 |
| Borda de campo (mínimo 3:1) | 3,5 no branco | 3,3 sobre `#151b23`; 2,8 sobre `#212830` |

Por causa da última linha, **no escuro o campo usa fundo `--bg`** mesmo dentro de caixa, e a borda precisa aparecer contra ele.

### 2.3 Tipografia, espaço e forma (do mesmo pacote)

- Texto: `"Mona Sans VF", -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`. **Não embutir fonte na etapa 1.** O print aparenta usar Noto Sans (avaliação visual), que a pilha já cobre. Se depois quiser a Mona Sans: `@fontsource-variable/mona-sans` 6.0.2 (OFL), 40 KB, servida pelo próprio domínio, o que a CSP aceita.
- Código, endereço e token: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`.
- Tamanhos: 12 (legenda), 14 (interface), 16 (texto da nota e campos no celular), 20 (título de seção), 32 (título da tela). Pesos 400 e 600. Entrelinha 1,5.
- Espaço: 4, 8, 12, 16, 24, 32.
- Raio: 6 px (botão, campo, caixa), 12 px (diálogo), pílula nos selos. Borda de 1 px. **Caixa tem borda, não tem sombra** (sombra só em menu e diálogo).
- Botões: altura 32 px (40 px no botão principal da conexão; 44 px no toque). Primário verde, um por área. Padrão: fundo `#f6f8fa` / `#2a313c` e borda `--line`. Perigo: texto `--danger`.
- Ícones: **Octicons** 16 px. Onde: arquivo, pasta, commit, aba, aviso, botão principal, barra de navegação. Nunca em cada rótulo.

### 2.4 Marca: parecer, sem se passar pelo GitHub

O app pede um token. Precisa ficar claro de quem é a página.

- Regras do GitHub ([logos e uso](https://brand.github.com/foundations/logo)): não usar o nome ou logotipo de modo que sugira que o produto é do GitHub ou apoiado por ele; não usar logotipo do GitHub como ícone de um projeto; não usar marcas e artes sem permissão. Ver também a [política de logotipo](https://docs.github.com/en/site-policy/other-site-policies/github-logo-policy).
- Proibido: Invertocat, Octocat, Copilot e a palavra GitHub no nome, domínio ou ícone. O pacote Octicons contém `MarkGithubIcon`, `LogoGithubIcon` e ícones do Copilot: **não importar** (a licença MIT do código não libera a marca).
- Permitido: citar o GitHub em texto ("Criar token no GitHub").
- Obrigatório: nome "Memória Web" com marca própria no topo e, na tela de conexão: **"Memória Web é um projeto independente, sem vínculo com o GitHub."**
- Não copiar do print: logotipo, Copilot, caixa de chat, banner promocional.

---

## 3. Biblioteca: tokens próprios + Octicons

| Opção | Versão e licença | Custo medido (gzip) | Upstream | Veredito |
|---|---|---|---|---|
| `@primer/react` | 38.50.0, MIT; React 18 e 19 (o projeto usa 19.3.1) | +155 KB de JS e +36 KB de CSS com 10 componentes, mais ~19 KB por tema | Reescreve quase todo o TSX; conflito em cada atualização | Não |
| `@primer/css` | 22.3.5, MIT | não medido (6,8 MB descompactado) | Troca classes em todo o TSX | Não: o [projeto](https://github.com/primer/css) está só em manutenção |
| `@primer/primitives` (CSS) | 11.10.1, MIT | ~19 KB por tema | Baixo | Desnecessário: usamos cerca de 30 valores |
| **CSS próprio com os valores do Primer** | - | menos de 1 KB | **Mínimo** | **Sim** |
| **`@primer/octicons-react`** | 19.44.0, MIT; React ≥16.3 | +9 KB com 19 ícones | Só os `import` e o JSX dos ícones | **Sim**, no lugar do `lucide-react` (ISC) |

Como referência, o JS principal do app hoje tem 339 KB (gzip).

- **CSP:** CSS próprio e SVG no código passam na regra atual. O `@primer/react` também passaria (há `'unsafe-inline'` em estilo); o motivo para recusar é peso e manutenção.
- **Electron e Capacitor:** nada muda; tudo vai no pacote.
- **Upstream:** criar `apps/pages/src/tokens.css` e **manter os nomes de variáveis atuais** (`--bg`, `--side`, `--accent`...). Assim o `styles.css` do original continua funcionando. Pôr o que for novo em arquivos novos.
- Citar no topo do `tokens.css`: valores de `@primer/primitives` 11.10.1 (MIT).

---

## 4. Tela inicial e primeira conexão

### 4.1 Estrutura

Três passos numa linha do tempo (padrão de configuração do GitHub). **Só um aberto por vez.** Os títulos dos três ficam sempre visíveis.

- Primeira visita: passo 1 aberto. O passo atual fica guardado em `localStorage`, para a volta da aba do GitHub.
- "Já tenho o endereço e o token" abre o passo 3.
- Troca de token ou endereço já conhecido (`url` preenchida): abre direto o passo 3, sem os outros.

**Computador (1440)**

```
┌──────────────────────────────────────────────────────────────────────────┐
│ (•⁀•) Memória Web                                    Ajuda  Código aberto │
├──────────────────────────────────────────────────────────────────────────┤
│   Um caderno para você             ┌───────────────────────────────────┐ │
│   e as suas IAs.                   │ (1) Crie um repositório só para   │ │
│                                    │     as notas                      │ │
│   O que uma IA anota,              │     Novo e privado. Não use o de  │ │
│   a outra lê.                      │     um projeto que já existe.     │ │
│                                    │     [Criar repositório no GitHub↗]│ │
│   As notas são suas                │     [Já criei, próximo]           │ │
│   Ficam num repositório privado    │  │                                │ │
│   da sua conta do GitHub. Elas     │ (2) Crie um token só para ele     │ │
│   não vêm para nós.                │  │                                │ │
│                                    │ (3) Cole os dois aqui             │ │
│   Sem cadastro e sem senha.        │                                   │ │
│                                    │ Já tenho o endereço e o token     │ │
│                                    └───────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────┤
│ Memória Web é um projeto independente, sem vínculo com o GitHub.         │
│ Código aberto (Apache 2.0), baseado no Shared Mind.                      │
└──────────────────────────────────────────────────────────────────────────┘
```

Largura máxima 1012 px: texto à esquerda (5/12), passos à direita (7/12).

**Celular (390)**

```
┌──────────────────────────────┐
│ (•⁀•) Memória Web      Ajuda │
├──────────────────────────────┤
│ Um caderno para você e       │
│ as suas IAs.                 │
│ As notas ficam na sua conta  │
│ do GitHub, não com a gente.  │
│ ┌──────────────────────────┐ │
│ │ (1) Crie um repositório  │ │
│ │     só para as notas     │ │
│ │ Novo e privado.          │ │
│ │ [ Criar repositório ↗  ] │ │
│ │ [ Já criei, próximo    ] │ │
│ │ (2) Crie um token        │ │
│ │ (3) Cole os dois aqui    │ │
│ └──────────────────────────┘ │
│ Já tenho o endereço e token  │
│ Projeto independente, sem    │
│ vínculo com o GitHub.        │
└──────────────────────────────┘
```

Critério: em 390×844, sem rolar, aparecem o título, a frase sobre onde ficam as notas, o botão do passo 1 e os três títulos.

### 4.2 Textos finais

**Topo e apresentação**
- Título: "Um caderno para você e as suas IAs."
- "O que uma IA anota, a outra lê. Você não precisa explicar tudo de novo."
- Destaque "As notas são suas": "Ficam num repositório privado da sua conta do GitHub. Elas não vêm para quem fez este site. Sem cadastro e sem senha."
- **Só na web**, em legenda abaixo: "Na versão web, a sincronização passa pelo servidor deste site, que apenas repassa ao GitHub e não guarda nada."

Esse último texto é necessário: `next.config.ts` faz o Git passar por `/git/...`, com notas e token em trânsito. Dizer "nada passa por nós" seria falso. No computador e no Android a conexão é direta: não mostrar a frase.

**Passo 1. Crie um repositório só para as notas**
- "É onde as notas ficam guardadas. Crie um novo, **privado**. Não use o de um projeto que já existe."
- Botão: "Criar repositório no GitHub" (abre em outra aba; `name=minha-memoria&visibility=private`).
- "No GitHub, não marque mais nada e clique em **Create repository**. Depois copie o endereço da página."
- Botão: "Já criei, próximo"

**Passo 2. Crie um token só para esse repositório**
- "O token é uma chave que deixa o app ler e gravar **apenas** nesse repositório."
- Botão: "Criar token no GitHub" (link atual de `TokenGuide.tsx`).
- "1. Em **Repository access**, marque **Only select repositories** e escolha o repositório das notas."
- "2. Em **Permissions**, confira **Contents: Read and write**."
- "3. Clique em **Generate token** e copie o código que começa com `github_pat_`. Ele aparece uma vez só."
- Recolhido: "Ver como fica a tela do GitHub" (as ilustrações atuais).
- Botão: "Já copiei, próximo"

O link preenche nome, descrição, validade (até 366 dias) e permissões. A [documentação dos parâmetros](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) não traz como escolher o repositório: por isso a instrução 1.

**Passo 3. Cole os dois aqui** (o título não pode conter "Conectar", para não confundir os testes com o botão)
- Campo "Repositório", ajuda: "Ex.: https://github.com/seu-usuario/minha-memoria"
- Campo "Token de acesso", ajuda: "Começa com github_pat_. Fica guardado só neste aparelho." (na web, "neste navegador"). Botão de olho "Mostrar token".
- Botão verde, largura total: "Conectar"
- Legenda: "O token vale como uma senha. Não envie a ninguém."
- Link: "Voltar"

### 4.3 Estados

Erros aparecem num aviso (banner do Primer: borda e fundo da cor, ícone `AlertIcon`) acima dos campos, com `role="alert"`, que recebe o foco. Os campos mantêm o que foi digitado. Não desabilitar "Conectar" por campo vazio ([orientação de formulários do Primer](https://primer.style/product/ui-patterns/forms/)).

| Estado | Texto | Forma |
|---|---|---|
| Vazio | ajudas dos campos acima | - |
| Carregando | botão "Conectando…", ícone girando, campos só leitura. Após 5 s: "A primeira vez pode demorar um pouco." | - |
| `auth` | "**O GitHub recusou o token.** Confira se ele não venceu, se o repositório das notas foi selecionado e se Contents está em Read and write." Link: "Criar outro token" | erro |
| `not-found` | "**Repositório não encontrado.** Confira o endereço. Se ele estiver certo, o token não tem acesso a esse repositório: crie outro token escolhendo ele." | erro |
| `public` (novo) | "**Esse repositório é público.** Qualquer pessoa leria as suas notas. No GitHub, abra Settings, depois Change visibility, e marque como privado. Ou crie um repositório novo." | atenção, bloqueia |
| `offline` | "**Sem conexão.** Confira a internet e tente de novo." | atenção |
| `other-repo` | mensagem atual + "Para trocar de repositório, apague os dados do app neste aparelho." (confirmar o caminho em cada plataforma antes de publicar) | erro |
| `failed` | "Não foi possível conectar." + detalhe recolhido com a mensagem técnica | erro |
| Sucesso | ver abaixo | - |

Endereço sem `https://` hoje cai em `not-found` com "Use o endereço HTTPS do repositório": mostrar essa mensagem no próprio campo.

**Sucesso:** a tela desliza para o app e mostra, no topo do Início, uma caixa dispensável:

```
┌ ✓ Conectado a usuario/minha-memoria · Privado ──────────── × ┐
│ Próximo passo: ligue a sua IA. Mande esta mensagem para ela. │
│ ┌──────────────────────────────────────────────┐ [Copiar]    │
│ │ Use o repositório … como memória. Clone numa │             │
│ │ pasta própria, leia o AGENTS.md e siga…      │             │
│ └──────────────────────────────────────────────┘             │
│ [ Criar a primeira nota ]                                    │
└──────────────────────────────────────────────────────────────┘
```

A mensagem é a mesma do passo 5 de `/ajuda`; manter num lugar só.

### 4.4 Mudanças técnicas

1. **Repositório público (obrigatório).** Antes de guardar o token, pedir `<url>/info/refs?service=git-upload-pack` **sem** `Authorization`. Resposta 200 = público; 401 = privado ou inexistente (conferido hoje em `github.com`). Vantagens: usa o caminho que já existe, sem mudar a CSP, nas três plataformas. Na web, usar `fetch` com `credentials: 'omit'`, para o navegador não abrir a janela de senha no 401 (testar em Chrome e Firefox). Falha de rede nesse pedido não bloqueia: segue o fluxo normal.
   - Arquivos: `packages/model/src/index.ts` (`SyncError` ganha `'public'`), `packages/services/src/index.ts`, `git-server.ts` (opção de repositório público para o teste).
   - Alternativa descartada: `GET api.github.com/repos/{dono}/{repo}` ([permissão Metadata: read](https://docs.github.com/en/rest/repos/repos#get-a-repository)); exigiria liberar `api.github.com` na CSP.
   - A checagem vale na conexão. Um repositório tornado público depois só seria visto se repetida na abertura (etapa posterior).
2. **Selo "Privado":** decorre do item 1; não precisa de outra chamada.
3. **Nome do repositório na interface:** `window.brain.repository()` já fornece.

### 4.5 Referências

| Referência | O que aproveitar | Como foi verificado |
|---|---|---|
| [Parâmetros do token no GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) | formulário pré-preenchido | página lida |
| [Obsidian Git](https://publish.obsidian.md/git-doc/Getting+Started) | app de notas que usa token como senha; avisa dos limites no celular | resumo de busca; endereço responde |
| [Formulários](https://primer.style/product/ui-patterns/forms/), [estados vazios](https://primer.style/product/ui-patterns/empty-states/) e [avisos](https://primer.style/product/components/banner/guidelines/) do Primer | validação, caixa vazia com ação, avisos | resumo de busca; endereços respondem |
| [GitJournal](https://gitjournal.io/docs/) | notas em repositório Git próprio | conhecimento meu; só conferi que o endereço responde |
| Repositório vazio no GitHub ("Quick setup") e Working Copy | passos com comando copiável; conectar conta antes de tudo | conhecimento meu, sem conferência |

---

## 5. Telas internas

### 5.1 Início conectado (alvo: o print)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [☰] (•⁀•) Início            [ Buscar notas  / ]        [+] [⟳] [⌘]       │
├──────────────┬──────────────────────────────────────┬────────────────────┤
│▌⌂ Início     │ usuario/minha-memoria  (Privado)     │ Histórico de       │
│ ▤ Arquivos   │ Sincronizado às 17:11                │ alterações         │
│ ⌕ Buscar     │ ┌ Notas recentes ──────────────────┐ │ ● há 2 min         │
│ ⑂ Grafo      │ │ ▤ Site novo     projects   2 min │ │ │ IA editou 3      │
│ ──────────── │ │ ▤ Fontes        notes      1 dia │ │ ● ontem            │
│ Pastas       │ └──────────────────────────────────┘ │ │ Você criou 1     │
│ ▸ inbox      │ [Nova nota]                          │ Mostrar mais       │
│ ▸ notes      │                                      │                    │
└──────────────┴──────────────────────────────────────┴────────────────────┘
```

- Barra superior de 56 px sobre `--bg`, com borda embaixo. Botões de ícone com borda. Busca com a dica `/` (o atalho não pode disparar enquanto se digita).
- Lateral de 296 px em `--side`; item ativo com fundo `--hover` e barra de 4 px `--accent` à esquerda. Substitui a faixa de ícones **mantendo os papéis e nomes** `toolbar "Ações"` e `navigation "Navegação"`, usados nos testes.
- Manter o título "Histórico de alterações": o preparo dos testes espera por ele.
- Vazio: caixa com "Nenhuma nota ainda. Crie a primeira ou peça para a sua IA anotar algo." e os dois botões.
- Abaixo de 1100 px o histórico vai para baixo do centro. No celular: uma coluna e barra inferior.

### 5.2 Demais

| Tela | Muda | Fica |
|---|---|---|
| Editor | abas no padrão do GitHub (sublinhado `--tab-mark`, ícone de arquivo, contador); caminho em trilha `pasta / nota`; texto com no máximo 760 px; "Apagar" num menu de três pontos | prévia enquanto escreve. **Não** adotar Write/Preview: seria um passo atrás e conflitaria com o upstream |
| Arquivos | ícones de pasta e arquivo, linhas de 32 px (44 no toque), guia de recuo; `inbox`, `notes` etc. mantêm o nome | árvore e criação por pasta |
| Histórico | linha do tempo com `GitCommitIcon`, autor, hora, selos "criado", "editado", "apagado"; diff nas cores do Primer | dados e comportamento de `Home.tsx` |
| Grafo | cores dos tokens, pontos menores (hoje ficam enormes com poucas notas: limitar o zoom do ajuste) | biblioteca e interação |
| Paleta e avisos | diálogo de 12 px de raio; avisos como banner com ícone e cor por tipo | comandos e atalhos |
| Ajuda | mesma barra superior; índice dos 5 passos à esquerda no computador; blocos de código com "Copiar"; incluir "Por que um repositório só para as notas?" e "Onde ficam os meus dados?" | texto em português simples, que está bom |

Trocar "cérebro" por "notas" ou "memória" nos textos da interface.

---

## 6. Acessibilidade e celular

- Contraste AA pelos valores da seção 2.2. Nunca passar informação só por cor (erro tem ícone e título).
- Foco: `outline: 2px solid var(--accent)` em tudo, inclusive campos e passos.
- Passos: lista ordenada; título é um botão com `aria-expanded`; ao abrir, o foco vai para o título do passo; o concluído mostra `CheckIcon` e o texto oculto "concluído". Não usar `aria-labelledby` nos painéis (duplicaria "Repositório" nas buscas dos testes).
- Alvos de toque de 44 px; campos com 16 px no celular (evita zoom no iOS).
- Campo Repositório: `type="url"`, `autocapitalize="off"`, `spellcheck="false"`. Token: permitir colar.
- Teclado aberto: a tela rola e o botão "Conectar" continua alcançável. Respeitar `safe-area-inset-*`.
- Sem rolagem lateral em 320 px (há projeto de teste com 320×568).
- Links que saem do app: ícone e texto oculto "abre em outra aba".

---

## Movimento (deslizar com ease)

Valores de `@primer/primitives` (`motion.css`):

```css
--ease-enter: cubic-bezier(0.3, 0.8, 0.6, 1);   /* easeOut */
--ease-exit:  cubic-bezier(0.7, 0.1, 0.75, 0.9); /* easeIn */
--ease-move:  cubic-bezier(0.6, 0, 0.2, 1);     /* easeInOut */
--dur-hover: 100ms;  --dur-exit: 150ms;  --dur-enter: 200ms;  --dur-panel: 250ms;
```

(O Primer usa 100, 200, 300 e 500 ms; 150 e 250 são ajustes para ficar na faixa rápida pedida.)

| Onde | Movimento |
|---|---|
| Passos da conexão | conteúdo que abre: 16 px para cima e opacidade, 200 ms. A altura muda de uma vez |
| Conexão para o app | o app entra 16 px de baixo, 200 ms |
| Painéis laterais | gaveta: `translateX(-100%)` ou `100%` para 0, 250 ms; véu por opacidade |
| Paleta de comandos | 8 px de cima e opacidade, 150 ms |
| Avisos | 16 px da direita (celular: de cima), 200 ms |
| Menus | 4 px de cima, 150 ms |
| Troca de aba ou tela | conteúdo: 12 px da direita e opacidade, 150 ms |
| Páginas da ajuda | entrada igual à troca de tela |

Regras:
- Só `transform` e `opacity`. CSS puro (`@starting-style` e `@keyframes`), sem biblioteca. Onde o navegador não suportar, a tela aparece sem animação.
- Painéis que o React desmonta animam **só a entrada**. Animar a saída exigiria mudar a lógica e divergir do upstream.
- Nunca esperar animação para aceitar digitação, salvar ou sincronizar.
- **Não animar:** texto do editor, cursor, árvore de arquivos e listas longas, resultados da busca a cada tecla, grafo, e a atualização depois de sincronizar (a troca de aba anima; a recarga da mesma nota não).
- `@media (prefers-reduced-motion: reduce)`: desligar transições e animações (o giro do sincronizar já respeita).
- Testes: em `playwright.config.ts`, `use.contextOptions.reducedMotion: 'reduce'` em todos os projetos, para evitar medições no meio do movimento (`fits()` acusaria elementos fora da tela). Um teste separado, sem redução, abre a gaveta e um passo.

---

## 7. Plano em etapas

### Etapa 1: tela de conexão (maior efeito)

Inclui: tokens de cor e tipografia, topo com marca, três passos, textos da seção 4, avisos, bloqueio de repositório público, frase de independência, movimento dos passos.

| Arquivo | Mudança |
|---|---|
| `apps/pages/src/tokens.css` (novo) | valores das seções 2.2 e 2.3 |
| `apps/pages/src/styles.css` | importar tokens; botões, campos, avisos, `.connect`, `.guide` |
| `apps/pages/src/Connect.tsx` | topo, apresentação, passo 3, estados |
| `apps/pages/src/TokenGuide.tsx` | passos 1 e 2 |
| `apps/web/src/Start.tsx` | avisar que é web (frase sobre o repasse) |
| `apps/web/app/ajuda/page.tsx` | mesmo nome de repositório e textos |
| `packages/model`, `packages/services` | `'public'` |
| `package.json` de `pages` | `@primer/octicons-react` |

Testes que mudam:
- `tests/app.spec.ts`: no preparo e no teste de token recusado, clicar em "Já tenho o endereço e o token" antes de preencher.
- `tests/electron.spec.ts`: o mesmo na primeira conexão; a reconexão já abre no passo 3.
- `tests/web.spec.ts`: as verificações de "Repositório" visível e o nome do link de ajuda.
- Novos: repositório público é recusado e o token não fica guardado; os três passos avançam e voltam; 390×844 mostra o botão do passo 1 sem rolar.
- Se as buscas por "Repositório" acharem mais de um elemento, usar `exact: true`.

Pronto quando: typecheck, testes unitários e E2E passam; a tela confere em 320, 390 e 1440 px, claro e escuro; nenhum logotipo do GitHub; o critério da seção 4.1 vale.

### Etapa 2: casca do app e Início
Barra superior, lateral com barra ativa, Início em caixas, linha do tempo, caixa de sucesso com o prompt da IA. Arquivos: `App.tsx`, `Home.tsx`, `styles.css`. Testes: `toolbar` e `navigation` sem mudança; atualizar o teste de nomes visíveis e tamanhos. Pronto quando: a tela se parece com o desenho 5.1 e os testes atuais passam.

### Etapa 3: ícones e telas internas
Trocar `lucide-react` por Octicons (`App.tsx`, `Explorer.tsx`, `Editor.tsx`, `Attachment.tsx`, `TokenGuide.tsx`); abas, árvore, paleta, avisos, grafo. Pronto quando: nenhum import do lucide e E2E sem mudança de seletor.

### Etapa 4: movimento no restante do app
`styles.css` e `playwright.config.ts`. Pronto quando: a tabela de movimento está aplicada e some com a redução ligada.

### Etapa 5: ajuda e marca
`ajuda/page.tsx`, `icon.svg`, `apple-icon.png`, ícones de desktop e Android.

---

## 8. Decisões do dono

1. **Repositório público: bloquear ou só avisar?** Recomendo **bloquear**. Um engano expõe notas pessoais e o histórico do Git guarda tudo.
2. **Marca própria.** Recomendo manter o desenho de pontos ligados (já é o ícone) em âmbar `#d29922` sobre fundo escuro, sem roxo e sem lembrar o Invertocat.
3. **Tema.** Recomendo **seguir o sistema**, com o escuro igual ao do print. A alternativa é escuro sempre.

## Não verificado

- Resposta exata do GitHub quando o token não tem acesso ao repositório (404) ou só tem leitura (403): conhecimento meu, sem teste com token real.
- Janela de senha do navegador no pedido sem autorização pela versão web.
- Suporte do Android WebView a `@starting-style` nos aparelhos alvo.
- Aparência no Electron e em aparelho Android real.
