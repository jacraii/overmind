// Placeholder so the screen shows honestly that Codex isn't wired up yet.
// It will use the official `codex app-server`: https://learn.chatgpt.com/docs/app-server
export const createCodex = () => ({
  id: 'astra', name: 'Astra', maker: 'Codex', connected: false,
  setup: 'Codex support is the next step. Nothing uses that account yet.',
  refresh: async () => false,
  run: async () => { throw new Error('Codex support is not built yet.'); },
});
