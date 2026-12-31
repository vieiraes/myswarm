import type { ReactNode } from 'react'
import { Copy, LinkExternal } from './icons.ts'
import { NEW_REPOSITORY, NEW_TOKEN } from './links.ts'

const Out = ({ to, children }: { to: string; children: ReactNode }) => <a className="button primary wide" href={to} target="_blank" rel="noreferrer">{children} <LinkExternal /><span className="sr-only">, abre em outra aba</span></a>
const Drawing = ({ label, children }: { label: string; children: ReactNode }) => <div className="drawing" role="img" aria-label={`Ilustração: ${label}`}>{children}</div>

export const RepositoryStep = ({ next }: { next(): void }) => (
  <>
    <p>É onde as notas ficam guardadas. Crie um novo, <b>privado</b>. Não use o de um projeto que já existe.</p>
    <Out to={NEW_REPOSITORY}>Criar repositório no GitHub</Out>
    <p className="hint">No GitHub, não marque mais nada e clique em <b>Create repository</b>. Depois, copie o endereço da página.</p>
    <button type="button" className="button wide" onClick={next}>Já criei, próximo</button>
  </>
)

export const TokenStep = ({ next }: { next(): void }) => (
  <>
    <p>O token é uma chave que deixa o app ler e gravar <b>só</b> nesse repositório.</p>
    <Out to={NEW_TOKEN}>Criar token no GitHub</Out>
    <ol>
      <li>Em <b>Repository access</b>, marque <b>Only select repositories</b> e escolha o repositório das notas.</li>
      <li>Em <b>Permissions</b>, confira <b>Contents: Read and write</b>.</li>
      <li>Clique em <b>Generate token</b> e copie o código que começa com <code>github_pat_</code>. Ele aparece uma vez só.</li>
    </ol>
    <details>
      <summary>Ver como fica a tela do GitHub</summary>
      <Drawing label="em Repository access, a opção Only select repositories marcada, com o repositório das notas selecionado">
        <strong>Repository access</strong>
        <span>○ Public repositories</span>
        <span>○ All repositories</span>
        <span className="mark">◉ Only select repositories</span>
        <span className="mark box-in">seu-usuario/minha-memoria</span>
      </Drawing>
      <Drawing label="em Permissions, Contents com Read and write e Metadata com Read-only">
        <strong>Permissions</strong>
        <span className="mark pair"><span>Contents</span><span>Read and write</span></span>
        <span className="pair"><span>Metadata</span><span>Read-only</span></span>
      </Drawing>
      <Drawing label="o token gerado, com o botão de copiar ao lado">
        <span className="pair"><span>github_pat_••••••••</span><span className="mark"><Copy /></span></span>
      </Drawing>
    </details>
    <button type="button" className="button wide" onClick={next}>Já copiei, próximo</button>
  </>
)
