// GitHub documents these parameters: they fill in its forms.
export const NEW_REPOSITORY = 'https://github.com/new?name=my-swarm-memory&visibility=private'
export const NEW_TOKEN = 'https://github.com/settings/personal-access-tokens/new?name=MySwarm&description=MySwarm+notes&expires_in=365&contents=write'
export const EXAMPLE = 'https://github.com/your-username/my-swarm-memory'

/** What the person sends to an AI so that it uses the notes. */
export const promptFor = (repository: string) => `Use the repository ${repository.replace(/\.git$/, '')} as your memory.
Clone it into its own folder, read AGENTS.md and follow the instructions.
Find the note of the project you are working on: the line "Repository:" has the address of its code. If there is none, create it in projects/.
When you start working, read the notes on the subject.
When you finish, write down what was decided and what is left to do, then push.`
