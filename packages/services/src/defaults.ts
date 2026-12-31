import type { Note } from '@shared-mind/model'

const agents = `# Memória Web: instruções para IA

Este repositório é um cérebro compartilhado entre uma pessoa e suas IAs. Tudo é Markdown, ligado por \`[[links]]\`. A pessoa usa o app Memória Web; você edita os arquivos direto pelo Git.

## Por onde começar

1. Leia \`index.md\`, o ponto de entrada, e abra só as notas do assunto em que vai trabalhar.
2. Se o índice não bastar, busque pelo assunto nos arquivos.
3. Com muitas notas, \`graph/REPORT.md\` mostra as centrais e os links quebrados, e \`graph/graph.json\` mostra as ligações. Só o app atualiza a pasta \`graph/\`: ela pode não ter o que outra IA acabou de gravar. \`EXTRACTED\` é um link escrito; \`INFERRED\` é só uma citação do nome.

## Pastas

| Pasta | Conteúdo |
|---|---|
| \`people/\` | Uma nota por pessoa |
| \`projects/\` | Uma nota por projeto |
| \`notes/\` | O resto, uma ideia por arquivo |
| \`inbox/\` | Capturas rápidas, ainda sem organizar |
| \`files/\` | PDFs, documentos e imagens, cada um com seu \`.desc.md\` |
| \`graph/\` | Gerada pelo app. Não edite. Se divergir, valem as notas |

## Pessoas em projetos

Vincule pessoas na nota do projeto, com o papel de cada uma:

\`\`\`markdown
## Pessoas

- [[Ana Souza]]: design
- [[Beto Lima]]: cliente
\`\`\`

Não repita a lista na nota da pessoa: o app já mostra ali os projetos que a citam.

## Arquivos anexados

\`Contrato.pdf\` tem ao lado \`Contrato.desc.md\`, com o conteúdo em Markdown. Leia o \`.desc.md\` em vez do original e ligue notas a ele com \`[[Contrato.desc]]\`.

- O app cria o \`.desc.md\` de PDF, DOCX, XLSX, PPTX, HTML, CSV e IPYNB, e o refaz se o original mudar. Suas anotações devem ir em outra nota.
- Para imagens, áudio e outros formatos, crie você o \`.desc.md\`, descrevendo o conteúdo. Comece com:

\`\`\`
---
source: foto.png
---
\`\`\`

## Regras

- Faça pull antes de editar. Commits pequenos, push ao terminar. Nunca use force push.
- Cada nota tem um nome único em todo o repositório, sem \`\\ / : * ? " < > | # ^ [ ]\`, e não difere de outro só por maiúsculas.
- Ligue notas com \`[[Nome]]\`, \`[[Nome|texto]]\` ou \`[[Nome#Seção]]\`.
- Ao renomear uma nota, atualize todos os links para ela.
- Mantenha \`index.md\` atualizado ao criar, renomear ou apagar notas importantes.
- Ao achar um arquivo com \`(conflito ...)\` no nome, junte o conteúdo na nota original e apague a cópia.
- Nunca grave senhas, tokens ou chaves.
`

const index = `# Índice

Mapa do cérebro. Ligue aqui as notas mais importantes.

## Projetos

## Pessoas

## Notas
`

/** Files that let an AI work in the repository without the app. */
export const defaultFiles: Note[] = [
  { path: 'AGENTS.md', text: agents },
  // Copilot and most others read AGENTS.md itself. These two only point to it.
  { path: 'CLAUDE.md', text: '@AGENTS.md\n' },
  { path: 'GEMINI.md', text: '@./AGENTS.md\n' },
  { path: 'index.md', text: index },
  ...['inbox', 'people', 'projects', 'notes', 'files'].map(folder => ({ path: `${folder}/.gitkeep`, text: '' })),
]
