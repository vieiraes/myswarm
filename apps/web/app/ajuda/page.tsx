import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { EXAMPLE, NEW_REPOSITORY, NEW_TOKEN, promptFor } from '@shared-mind/pages/links'

export const metadata: Metadata = { title: 'Ajuda | Memória Web' }


const Out = ({ to, children }: { to: string; children: ReactNode }) => <a className="button out" href={to} target="_blank" rel="noreferrer">{children}</a>

export default () => (
  <main className="help">
    <div>
      <p><a href="/">← Voltar para a Memória Web</a></p>
      <h1>Como começar</h1>
      <p>A Memória Web é um caderno que você e as suas IAs dividem. O que uma anota, a outra lê, e você não precisa explicar tudo de novo.</p>
      <p>As notas ficam em um repositório privado, na sua conta do GitHub. Para conectar, você precisa de duas coisas: o <b>endereço</b> desse repositório e um <b>token</b>, que é uma chave de acesso só para ele. Leva uns cinco minutos.</p>

      <h2 id="repositorio">1. Crie o repositório das notas</h2>
      <ol>
        <li>Entre na sua conta do GitHub e clique no botão abaixo. <Out to={NEW_REPOSITORY}>Criar repositório no GitHub</Out></li>
        <li>O nome já vem como <code>minha-memoria</code>. Pode trocar, se quiser.</li>
        <li>Confira se está marcado <b>Private</b>. Se ficar público, qualquer pessoa lê as suas notas.</li>
        <li>Não marque mais nada e clique em <b>Create repository</b>.</li>
        <li>Copie o endereço da página que abrir. Ele é assim: <code>https://github.com/seu-usuario/minha-memoria</code></li>
      </ol>
      <p className="hint">Use um repositório novo, só para as notas. Não use o de um projeto que já existe.</p>

      <h2 id="token">2. Crie o token</h2>
      <ol>
        <li>Clique no botão abaixo. O nome, a validade e a permissão já vêm preenchidos. <Out to={NEW_TOKEN}>Criar token no GitHub</Out></li>
        <li>Em <b>Repository access</b>, marque <b>Only select repositories</b> e escolha só o repositório das notas.</li>
        <li>Em <b>Permissions</b>, confira se <b>Contents</b> está em <b>Read and write</b>.</li>
        <li>Clique em <b>Generate token</b>.</li>
        <li>Copie o código que começa com <code>github_pat_</code>. O GitHub só mostra esse código uma vez.</li>
      </ol>
      <p className="hint">O token vale como uma senha. Cole só na Memória Web, nunca em conversa, e-mail ou nota.</p>

      <h2 id="conectar">3. Conecte</h2>
      <p>Volte para a tela inicial, clique em <b>Já tenho o endereço e o token</b> e preencha:</p>
      <table>
        <thead><tr><th>Campo</th><th>O que colar</th></tr></thead>
        <tbody>
          <tr><td>Repositório</td><td>O endereço do passo 1</td></tr>
          <tr><td>Token de acesso</td><td>O código do passo 2</td></tr>
        </tbody>
      </table>
      <p>Clique em <b>Conectar</b>. Você só faz isso uma vez em cada navegador.</p>

      <h2 id="notas">4. Escreva um lembrete e ligue à memória</h2>
      <p>Clique em <b>Novo lembrete</b> e escreva. Ele nasce <b>solto</b>: fica só neste navegador, e as suas IAs não leem.</p>
      <p>Embaixo do título, responda <b>Isso é sobre</b>: <b>Assunto</b>, <b>Projeto</b> ou <b>Pessoa</b>. É só organização: define em que região do núcleo ele aparece. Dá para trocar enquanto ele estiver solto.</p>
      <p>No <b>Início</b>, puxe a linha do lembrete até o núcleo, ou clique em <b>Lembrar</b>. Quando o GitHub confirma, ele vira memória e as suas IAs já podem ler.</p>
      <p>Não quer mais que ele lembre? Puxe o ponto até a <b>zona do esquecimento</b>, ou clique em <b>Esquecer</b>. O lembrete volta a ficar solto. O histórico do GitHub ainda guarda a versão antiga.</p>
      <p>Para ligar um lembrete a outro, escreva o nome dele entre colchetes duplos: <code>[[Nome do lembrete]]</code>. Para guardar um PDF, documento ou imagem, clique em <b>Adicionar arquivo</b>. De PDF, Word, Excel e PowerPoint, o texto é extraído para as suas IAs lerem.</p>
      <p><b>Sincronizar</b> iguala a memória deste navegador com a da web: envia o que você mudou e traz o que as IAs anotaram. Lembrete solto não vai junto.</p>

      <h2 id="ia">5. Ligue as suas IAs</h2>
      <p>A IA precisa conseguir usar o Git e ter acesso ao repositório das notas. Mande esta mensagem para cada uma que você usa, como Claude Code, Antigravity CLI (Gemini) ou Copilot, com o seu endereço:</p>
      <pre>{promptFor(EXAMPLE)}</pre>
      <p className="hint">O arquivo AGENTS.md é criado pela Memória Web quando você conecta. Ele ensina a IA a usar o caderno. Já testamos com o Claude Code. Antigravity CLI (Gemini) e Copilot leem essas instruções segundo a documentação deles, mas ainda não testamos.</p>

      <h2 id="problemas">Se algo der errado</h2>
      <dl>
        <dt>“O GitHub recusou o token”</dt>
        <dd>O token foi copiado pela metade, venceu ou está sem permissão. Crie outro no passo 2.</dd>
        <dt>“Repositório não encontrado”</dt>
        <dd>Confira o endereço. Se estiver certo, o token não foi liberado para esse repositório: refaça o passo 2 e escolha o repositório das notas.</dd>
        <dt>“O app já está aberto em outra aba”</dt>
        <dd>Use a outra aba, ou feche-a e clique em <b>Tentar de novo</b>.</dd>
        <dt>“Esse repositório é público”</dt>
        <dd>A Memória Web só aceita repositório privado. No GitHub, abra <b>Settings</b>, depois <b>Change visibility</b>, e marque como privado.</dd>
        <dt>“Sem conexão”</dt>
        <dd>As notas continuam salvas neste navegador. Sincronize quando a internet voltar.</dd>
        <dt>“Este aparelho já usa…”</dt>
        <dd>Este navegador já está ligado a outro repositório. Para trocar, clique em <b>Sair</b> e conecte o outro.</dd>
        <dt>Como eu saio?</dt>
        <dd>Clique em <b>Sair</b>, no alto da tela. No celular, o botão fica no Início. As notas e o token são apagados deste navegador, e o que já foi sincronizado continua no GitHub. Para entrar de novo, você vai precisar do endereço e do token.</dd>
      </dl>

      <h2 id="seguranca">Onde ficam os meus dados</h2>
      <p>As notas ficam no seu navegador e no seu repositório do GitHub. O token fica salvo no navegador, então não use em computador compartilhado. Na sincronização, notas e token passam por este site a caminho do GitHub, sem ficar guardados nele. Em um computador emprestado, clique em <b>Sair</b> ao terminar. Para cortar o acesso, apague o token nas configurações do GitHub.</p>

      <p><a className="button primary" href="/">Conectar agora</a></p>

      <p className="hint" id="sobre">Memória Web é um projeto independente, sem vínculo com o GitHub. Parte do código vem do <a href="https://github.com/josedinizdev/shared-mind" target="_blank" rel="noreferrer">Shared Mind</a>, de josedinizdev, com modificações, sob a <a href="/licenca.txt" target="_blank">licença Apache 2.0</a>.</p>
    </div>
  </main>
)
