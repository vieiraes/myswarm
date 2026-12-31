// GitHub documents these parameters: they fill in its forms.
export const NEW_REPOSITORY = 'https://github.com/new?name=minha-memoria&visibility=private'
export const NEW_TOKEN = 'https://github.com/settings/personal-access-tokens/new?name=Memoria+Web&description=Notas+do+Memoria+Web&expires_in=365&contents=write'
export const EXAMPLE = 'https://github.com/seu-usuario/minha-memoria'

/** What the person sends to an AI so that it uses the notes. */
export const promptFor = (repository: string) => `Use o repositório ${repository.replace(/\.git$/, '')} como memória.
Clone numa pasta própria, leia o AGENTS.md e siga as instruções.
No começo do trabalho, leia as notas do assunto.
No fim, anote o que foi decidido e o que falta, e faça push.`
