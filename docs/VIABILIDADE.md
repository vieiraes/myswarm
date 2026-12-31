# Análise de viabilidade: Memória Web

- **Feature avaliada:** o produto Memória Web
- **Documentos-fonte:** `README.md`, `docs/UIUX.md`, `docs/superpowers/specs/2026-12-30-shared-mind-design.md`, `packages/services/src/defaults.ts`, `apps/pages/src/links.ts`
- **Data:** 30/12/2026 17:36
- **Status:** Consultivo (opinião de produto)
- **Premissa:** aberto a várias IAs (Claude, Gemini, Copilot e outras), conforme a decisão mais recente do dono.

Todos os links foram consultados em 30/12/2026. A data de publicação aparece quando a fonte a informa; "doc atual" significa página sem data própria.

---

## Resposta direta

**Não vale a pena como produto** (algo para vender ou para consumir meses de um desenvolvedor solo, em três plataformas). **Vale como ferramenta pessoal, e como algo simples e grátis para a comunidade, com mudanças**: uma plataforma (web) e um "setup pronto" para as IAs, sem promessa de economia de tokens.

Motivos:

1. O lado que a IA usa é pequeno: um repositório, um `AGENTS.md` de cerca de 60 linhas e um prompt de quatro linhas. Qualquer pessoa reproduz isso sem o app.
2. O lado que o app entrega (editar, ligar, ver grafo e histórico) já existe de graça no GitHub e em editores de Markdown como o Obsidian.
3. Memória para agentes é um mercado cheio, com projetos grátis muito maiores.
4. Não há usuário externo testado, economia medida nem modelo de negócio.

**Se fosse só Claude:** o veredito endureceria para não vale nem como projeto de comunidade, porque `CLAUDE.md`, a memória automática e um repositório privado já cobrem quase todo o uso pelo agente.

---

## Resumo do que entendi

Um caderno em Markdown num repositório privado do GitHub da própria pessoa, que ela edita por um app (web, desktop, Android) e que o agente lê e grava por Git. Ataca o problema de reexplicar o contexto a cada sessão, máquina ou ferramenta.

## O que faz sentido aqui

- A pessoa é dona dos dados: texto puro, Git, histórico, sem banco e sem aprisionamento.
- Atravessa fornecedores e máquinas. É a única coisa que a memória nativa de cada IA não faz.
- Ver o que a IA gravou, com diff por commit, é um bom mecanismo de confiança.
- O custo de operação é quase zero.
- A versão atual já recusa repositório público, que era um risco sério apontado em `docs/UIUX.md`.

## O que já existe de graça

### No Claude

| Recurso | O que faz | Fonte |
|---|---|---|
| `CLAUDE.md` e `AGENTS.md` | Instruções por usuário, projeto e organização. Lê `AGENTS.md` quando não há `CLAUDE.md` | [Memória no Claude Code](https://code.claude.com/docs/en/memory), doc atual |
| Memória automática | Ligada por padrão em sessões locais; desliga por usuário ou por projeto; carrega 200 linhas ou 25 KB do índice | mesma página |
| `autoMemoryDirectory` | Muda a pasta da memória automática. Pode apontar para uma pasta que você versiona ou sincroniza | mesma página |
| Entre máquinas | A documentação descreve a memória em `~/.claude/projects/`, na máquina, e não descreve sincronização. O pedido segue aberto | [issue #25739](https://github.com/anthropics/claude-code/issues/25739), 14/02/2026, 55 reações e 47 comentários; [issue #101522](https://github.com/anthropics/claude-code/issues/101522), 12/10/2026 |
| Projects no Claude Code | Sessões em nuvem que compartilham repositórios, instruções e memória. Beta para Pro, Max, Ultra, Team e Enterprise | [Projects](https://code.claude.com/docs/en/claude-projects), doc atual |
| Claude web, desktop e celular | Memória ligada por padrão, inclusive no Free; vale para chat e Cowork. O artigo não cita o Claude Code | [Ajuda do Claude](https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context), doc atual |

### Nas outras IAs

O Copilot tem memória própria, por repositório e por usuário, que só vale dentro do Copilot ([GitHub Docs](https://docs.github.com/en/copilot/concepts/agents/copilot-memory), doc atual). O Codex tem "memories", desligadas por padrão ([referência de configuração](https://developers.openai.com/codex/config-reference), doc atual).

**O que sobra para um produto de fora:** uma memória única, visível e editável, usada por IAs de fornecedores diferentes, em várias máquinas. É um espaço real, mas já disputado.

---

## Quais IAs conseguem usar o caderno

O requisito é: ler a instrução e ler e gravar num repositório **separado** do projeto, com push.

| Ferramenta | `AGENTS.md` ou equivalente | Repositório separado | Situação |
|---|---|---|---|
| Claude Code local | Sim. Pasta extra via `--add-dir` não carrega instruções por padrão | Sim, por clone | Funciona ([doc](https://code.claude.com/docs/en/memory)) |
| Claude Code em nuvem | Sim | Alcança repositórios em que o GitHub App está autorizado | Provável, não testado ([doc](https://code.claude.com/docs/en/claude-code-on-the-web)) |
| Codex CLI | Sim, da raiz do projeto até a pasta atual, e `~/.codex` ([doc](https://developers.openai.com/codex/guides/agents-md)) | Precisa de `--add-dir` ou `writable_roots`; rede desligada por padrão no modo `workspace-write` ([doc](https://learn.chatgpt.com/docs/agent-approvals-security)) | Funciona com configuração e aprovações |
| Antigravity CLI (Google) | `AGENTS.md` e `GEMINI.md` ([doc](https://antigravity.google/docs/rules.md)) | `--add-dir`; escrita fora do workspace pede permissão ([referência](https://antigravity.google/docs/cli/reference/)) | Funciona com configuração |
| Gemini CLI | `GEMINI.md`; `AGENTS.md` via `context.fileName` ([doc](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md)) | `--include-directories`, até 5 ([doc](https://geminicli.com/docs/reference/configuration/)) | Para contas individuais e grátis foi substituído pelo Antigravity em 18/06/2026 ([Google](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/), 2026) |
| Copilot CLI | Sim; pastas extras via `COPILOT_CUSTOM_INSTRUCTIONS_DIRS` ([doc](https://docs.github.com/en/copilot/how-tos/copilot-cli/add-custom-instructions)) | `--add-dir` dá acesso ([doc](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference)) | Funciona com configuração |
| Copilot no VS Code | Sim. Na janela de Agents com várias pastas, só a pasta principal carrega `AGENTS.md` ([doc](https://code.visualstudio.com/docs/agents/run/agents-window)) | Pastas adicionais do workspace são graváveis ([doc](https://code.visualstudio.com/docs/agents/run/agent-sandboxing)) | Funciona; a instrução precisa vir da pasta principal ou do nível do usuário |
| Copilot agente na nuvem (GitHub Actions) | Lê o do repositório da tarefa | **Não:** só altera o repositório em que a tarefa começou ([doc](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent)) | **Fica de fora** (sessões em sandbox na nuvem alcançam vários repositórios de uma mesma organização) |
| Cursor | Sim ([doc](https://cursor.com/docs/rules)) | Workspace com várias pastas tem [defeito relatado](https://forum.cursor.com/t/follow-up-root-agents-md-still-loads-globally-in-multi-root-workspaces/169001) (08/2026): o `AGENTS.md` de cada raiz vale para tudo | Funciona no local; na nuvem só há relato de fórum |
| ChatGPT web | Não se aplica | App do GitHub é [somente leitura](https://help.openai.com/en/articles/11145903-connecting-github-to-chatgpt) | **Fica de fora** |
| Gemini web | Não se aplica | [Não grava no repositório nem sincroniza mudanças](https://support.google.com/gemini/answer/16176929) | **Fica de fora** |
| Claude.ai web | Não se aplica | A integração adiciona arquivos como [contexto, com sincronização manual](https://support.claude.com/en/articles/10167454-use-the-github-integration) | **Fica de fora** pela via nativa. Um [conector MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) poderia gravar (o Free permite um); não testei |

Três consequências para o produto:

- **"Funciona" significa que o agente consegue, não que ele faz sozinho.** O app entrega um prompt para colar (`apps/pages/src/links.ts`). Para valer em toda sessão, a pessoa precisa pôr a instrução no arquivo global de cada ferramenta. Esse é o "setup pronto" que pediram no Reddit, e é o que falta.
- **A credencial do app não é a do agente.** O token colado serve ao app. O agente usa a autenticação Git da máquina, que em geral alcança muito mais que o repositório de notas.
- **A compatibilidade muda rápido.** A troca do Gemini CLI pelo Antigravity é o exemplo. Cada IA suportada é um manual a manter.

---

## Concorrentes

Estrelas obtidas pela API do GitHub em 30/12/2026. Estrela mede interesse, não uso nem receita.

| Solução | O que é | Preço | Tração |
|---|---|---|---|
| [claude-mem](https://github.com/thedotmack/claude-mem) | Memória automática de sessões | código aberto | 124.649 |
| [mem0](https://github.com/mem0ai/mem0) | API e camada de memória | [Grátis, US$ 19, US$ 249 por mês](https://mem0.ai/pricing) | 71.182; [US$ 24 milhões captados](https://pulse2.com/mem0-24-million-raised-for-powering-memory-layer-for-ai-agents/) (10/2025) |
| [MemPalace](https://github.com/MemPalace/mempalace) | Memória local para agentes | código aberto | 61.204 |
| [Supermemory](https://github.com/supermemoryai/supermemory) | Memória como serviço | [Grátis, US$ 19, US$ 100, US$ 399](https://supermemory.ai/) | 32.384 |
| [ai-memory](https://github.com/akitaonrails/ai-memory) | Wiki em Markdown sobre Git, com passagem de bastão entre fornecedores | código aberto | 17.457 (criado em 05/2026) |
| [Claudian](https://github.com/YishenTu/claudian) | Agentes dentro do Obsidian | código aberto | 16.429 |
| [Basic Memory](https://github.com/basicmachines-co/basic-memory) | Notas em Markdown com MCP, o concorrente mais parecido | local grátis; [nuvem a partir de US$ 19 por mês](https://basicmemory.com/pricing) | 5.160 |
| [memsearch](https://github.com/zilliztech/memsearch) | Markdown com índice semântico, várias IAs | código aberto | 3.135 |
| [agent-memory-kit](https://github.com/zxkane/agent-memory-kit) | Repositório privado de notas, várias IAs; quase a mesma ideia | código aberto | 3 |
| [Obsidian](https://obsidian.md/pricing) | Editor de Markdown com links e grafo | grátis; [Sync a partir de US$ 4 por mês](https://obsidian.md/blog/standard-plan/) | não medi |
| [Shared Mind](https://github.com/josedinizdev/shared-mind) | O original | grátis, Apache 2.0 | 0 estrelas, 0 forks (publicado hoje) |

A tabela mostra duas coisas: há muita gente querendo memória para agentes, e a oferta grátis é enorme. A ideia exata, "Markdown num Git privado para várias IAs", já foi feita várias vezes, quase sempre com pouca tração (`agent-memory-kit`, 3 estrelas; [agent-memory](https://github.com/xChuCx/agent-memory), 15; [hypermnesic](https://github.com/leonardsellem/hypermnesic), 10).

---

## Sinais de demanda e de disposição a pagar

**A favor**

- O pedido de sincronizar memória no Claude Code segue aberto desde 14/02/2026 (55 reações, 47 comentários). É um sinal real, mas modesto.
- Lançamentos parecidos às vezes pegam: [Recall](https://news.ycombinator.com/item?id=48622590), 138 pontos (21/06/2026); [Total Recall](https://news.ycombinator.com/item?id=46907183), 67 pontos (05/02/2026).
- Existem planos pagos (mem0, Supermemory, Basic Memory, [Letta a US$ 20](https://docs.letta.com/pricing), Obsidian Sync).

**Contra**

- A maioria passa despercebida. Numa amostra de 60 resultados de "claude code memory git" no [Show HN](https://hn.algolia.com/?q=claude+code+memory+git) em 2026, 50 tinham 5 pontos ou menos.
- Preço publicado não é receita. Não achei número de pagantes de nenhuma dessas soluções.
- Nos comentários do Reddit (relatados pelo dono; não consegui abrir): um pedido de setup pronto, uma desconfiança sobre colar chave em site e várias pessoas dizendo que já resolvem com Trello e MCP, Obsidian, SQLite ou ADR. Ninguém, no relato, falou em pagar.

**Disposição a pagar por este produto: nenhuma evidência.**

---

## Para quem ele é melhor que o grátis do Claude

É melhor quando as quatro condições valem juntas:

1. A pessoa usa **duas ou mais IAs de fornecedores diferentes**, ou alterna de máquina toda semana.
2. Quer **ler e corrigir** o que a IA guardou, inclusive do celular.
3. Já tem GitHub e sabe criar um token fine-grained.
4. Não quer operar servidor MCP, banco nem serviço pago.

Exemplo: um desenvolvedor com vários produtos, que começa uma tarefa no Claude Code, continua no Codex em outra máquina e revisa a decisão no celular.

Não é melhor para quem usa só Claude numa máquina, para quem só usa chats web, para quem já tem um cofre no Obsidian, nem para quem não é técnico. Mesmo dentro do nicho, a vantagem sobre "repositório privado mais uma linha no `CLAUDE.md`" é só a interface.

---

## O que me preocupa

**Proposta de valor**

- O teste feito (um agente, duas notas, um acerto) mostra que o mecanismo funciona, não que é útil. Com 200 notas, o agente precisa escolher o que ler, e não há busca semântica.
- "Economiza tokens" não foi medido, nem aqui nem pelo original. A memória automática do Claude já carrega conteúdo no início da sessão; o caderno **soma** leitura e escrita a isso.
- A memória opcional (desligada, por projeto, global) não aparece na especificação nem no código que consultei. E o app não controla o gasto: quem lê é o agente. Na prática, a opção é **onde escrever a instrução** (em lugar nenhum, no projeto ou no arquivo global). Faça assim, no gerador de setup, sem um botão que sugira um controle que não existe.
- Gravar no fim da sessão depende de o agente obedecer. Se esquecer, o caderno envelhece e a pessoa abandona.

**Riscos principais**

| Risco | Por que importa | Gravidade |
|---|---|---|
| Os fornecedores absorvem o problema | Só no Claude já há memória automática, Projects com memória compartilhada e memória no chat. Sincronizar entre máquinas é o passo óbvio (hipótese) | Alta |
| Várias IAs | Reduz a dependência da Anthropic e melhora a proposta, mas multiplica manuais, testes e suporte, e a concorrência passa a ser `ai-memory`, `claude-mem`, `mem0` e Basic Memory | Alta |
| Token e notas passando pelo seu servidor (web) | Você promete não guardar, mas opera o caminho. Um incidente ou uma desconfiança recai sobre você. Há dado pessoal em `people/`, com implicação de LGPD | Alta |
| Envenenamento de memória | Uma instrução maliciosa gravada numa nota (vinda de um PDF anexado, por exemplo) é lida depois por todas as IAs | Média |
| Relação com o original | Ver abaixo | Média |
| Abandono | Vários produtos ativos e nenhum dado puxando este | Alta |

Sobre a dependência da Anthropic: **ser só Claude** amarraria o produto a mudanças de um único fornecedor, justamente o que mais avança em memória nativa. Abrir para outras IAs é a decisão certa. Ela só não cria barreira contra concorrentes.

**Relação com o Shared Mind**

- A [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) permite copiar, mudar e distribuir. Exige manter a licença e os avisos e marcar de forma visível os arquivos alterados (seção 4). Não dá direito ao nome do original (seção 6).
- O `README.md` diz que as mudanças são nome, instruções e `xlsx`. Com o redesenho em andamento (38 entradas modificadas no `git status`), isso ficou desatualizado. O código ainda usa `@shared-mind/...`.
- Publicar uma cópia renomeada no mesmo dia do lançamento, logo após o anúncio do autor, é legal e tende a pegar mal. A comunidade é a mesma. Fale com o José antes.

---

## Custo de manter três plataformas sozinho

O código é pequeno (cerca de 3,6 mil linhas de TypeScript, CSS e Java, pela minha contagem) e a interface é compartilhada. O custo está em volta dele:

- **Desktop:** o Electron lança versão maior a cada 8 semanas e só mantém as [três últimas](https://www.electronjs.org/docs/latest/tutorial/electron-timelines). O `README.md` diz que o instalador não é assinado, então Windows e macOS avisam ao abrir, o que é péssimo num app que pede token.
- **Android:** conta pessoal nova no Google Play exige [12 testadores por 14 dias](https://support.google.com/googleplay/android-developer/answer/14151465) antes de publicar. Distribuir APK solto limita o alcance.
- **Web:** é a mais barata, e é a que tem o risco do proxy.

Minha estimativa, sem medição: 4 a 8 horas por mês só para manter as três de pé, fora suporte e compatibilidade com as IAs. Para zero receita, é caro. **Mantenha a web** (responsiva, serve o celular) e congele desktop e Android.

---

## Alternativas com melhor relação custo x retorno

**Alternativa A: uso pessoal, só web**

- **O que é:** você usa o caderno nos seus projetos; desktop e Android ficam parados.
- **Esforço:** Baixo.
- **Retorno esperado:** resolve o seu problema entre projetos e máquinas e gera dados reais.
- **Exemplo de mercado:** não se aplica.
- **Trade-off:** sem comunidade.

**Alternativa B: "setup pronto", o app em segundo plano**

- **O que é:** um repositório modelo e um script (ou skill) que escreve a instrução nos arquivos globais de Claude Code, Codex, Antigravity e Copilot, com a escolha desligada, por projeto ou global.
- **Esforço:** Baixo.
- **Retorno esperado:** atende o pedido concreto do Reddit, dispensa colar chave em site e é fácil de divulgar.
- **Exemplo de mercado:** [agent-memory-kit](https://github.com/zxkane/agent-memory-kit) faz algo parecido e tem pouca tração; não espere volume.
- **Trade-off:** perde a sensação de "produto"; o editor vira opcional.

**Alternativa C: contribuir no Shared Mind**

- **O que é:** oferecer o redesenho, o bloqueio de repositório público e o setup como pull requests.
- **Esforço:** Baixo.
- **Retorno esperado:** reputação, crédito e manutenção dividida.
- **Exemplo de mercado:** não se aplica.
- **Trade-off:** você não controla o rumo, e o autor pode recusar. O projeto tem um dia de vida.

**Alternativa D: plugin do Claude Code**

- **O que é:** empacotar o fluxo como plugin, com carga no início e gravação no fim por hooks.
- **Esforço:** Baixo a médio.
- **Retorno esperado:** melhor experiência para quem usa Claude.
- **Exemplo de mercado:** [claude-mem](https://github.com/thedotmack/claude-mem), que já domina o espaço.
- **Trade-off:** contradiz a decisão de abrir para várias IAs. Só depois do teste, como um dos instaladores.

**Alternativa E: não construir e adotar o que existe**

- **O que é:** usar Basic Memory, ai-memory ou Obsidian com o seu repositório.
- **Esforço:** Muito baixo.
- **Retorno esperado:** o problema resolvido hoje, sem manutenção.
- **Exemplo de mercado:** as próprias ferramentas.
- **Trade-off:** menos controle e nada no portfólio.

---

## Modelos de negócio

| Modelo | Honestidade sobre a receita |
|---|---|
| Grátis e aberto | Zero. O retorno é reputação e portfólio |
| Doações | Perto de zero (hipótese) |
| Kit ou consultoria de setup, pagamento único | Poucas vendas pontuais, ligadas a conteúdo seu (hipótese) |
| Sincronização hospedada por assinatura | Exige cadastro, servidor, cobrança e suporte, o contrário do produto atual, e compete com US$ 4 a 19 por mês |
| Times | Exige permissões e auditoria; Copilot Memory e Claude Projects já ocupam o espaço |

Conta ilustrativa, só hipótese: 500 usuários ativos, 2% pagando US$ 4, dá US$ 40 por mês. Chegar a 500 ativos já seria difícil. **Não planeje receita com este produto.** Se um dia cobrar, confirme antes se o plano de hospedagem permite uso comercial.

---

## Minha recomendação

Se fosse meu produto, eu faria **A, depois B, e ofereceria C**. Usaria por duas semanas, mediria, e só então publicaria o setup com a web como visualizador, crédito claro ao original e conversa prévia com o autor. Pararia desktop, Android, grafo e novos visuais até o teste dizer alguma coisa. Não definiria preço.

---

## Teste barato, com critério para continuar ou parar

Teto: **10 horas de trabalho seu** e quatro semanas. Sem funcionalidade nova além da linha de instrução em cada ferramenta.

**Fase 1: você, duas semanas, duas IAs**

- IAs: Claude Code e Codex CLI (ou Antigravity CLI, ou Copilot CLI, a que você já tiver).
- Cinco projetos reais. Antes de começar, escreva 20 perguntas com resposta certa.
- Rode as perguntas nas duas IAs, com e sem o caderno (a base de comparação é a memória nativa ligada).
- Faça 10 passagens de bastão: decide numa IA, retoma na outra em sessão nova.

| Métrica | Continua se |
|---|---|
| Acertos nas 20 perguntas com o caderno | pelo menos 4 acima da base, em cada IA |
| Passagens de bastão corretas | 8 de 10 ou mais |
| Sessões em que a IA gravou e fez push sem você lembrar | 70% ou mais, em cada IA |
| Tokens por sessão (mediana de 10 tarefas iguais) | no máximo 15% acima da base |
| Texto perdido ou conflito não resolvido | zero |
| Vezes que você abriu o app para ler ou corrigir | 5 ou mais |

Se as passagens ficarem abaixo de 8 ou a gravação abaixo de 70%, **pare**. Se você abrir o app menos de 5 vezes, o app não é necessário: fique só com o setup.

**Fase 2: oito pessoas de fora, duas semanas (só se a fase 1 passar)**

| Métrica | Continua se |
|---|---|
| Conectam sozinhas em até 15 minutos | 5 de 8 |
| Usam com duas IAs diferentes | 3 de 8 |
| Ainda gravando notas no 14º dia | 3 de 8 |
| Pagam R$ 30 adiantados por manutenção ou suporte | 3 de 8 para pensar em cobrar; menos que isso, fica grátis |

Se falhar qualquer uma das três primeiras, deixe como ferramenta pessoal.

---

## O que investigaria antes de decidir

1. Sua própria dor: quantas vezes por semana você reexplica contexto entre IAs ou máquinas?
2. A resposta do José a uma oferta de contribuição.
3. Se `autoMemoryDirectory` apontado para um repositório Git já resolve o seu caso só com o Claude.

## O que não deu para verificar

- O post e os comentários do Reddit r/chorume: usei o relato do dono.
- Receita ou número de pagantes dos concorrentes.
- Nenhuma IA foi testada contra o caderno nesta análise. A tabela de compatibilidade vem da documentação.
- Se `--add-dir` no Codex carrega o `AGENTS.md` da pasta extra (pelo descrito na doc, suponho que não).
- Regras de `git push` no sandbox do Codex.
- Escrita por conector MCP no Claude.ai, ChatGPT e Gemini web.
- Custo de assinatura de código para Windows e macOS e regras de uso comercial da hospedagem.
- Várias fontes (preços de mem0, Supermemory, Letta, Obsidian e Basic Memory, páginas de ajuda da OpenAI e do Google, Antigravity, Gemini CLI, Codex, VS Code, Cursor, conectores do Claude) foram consultadas por resumo de busca, sem leitura da página inteira. Confirme antes de citar em público. O preço do Supermemory aparece divergente entre fontes.
- Disponibilidade do nome "Memória Web" como marca ou domínio.
