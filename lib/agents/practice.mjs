// A scripted stand-in for trying the screen and the three buttons. It isn't AI and changes no files.
const wait = (ms, signal) => new Promise((resolve, reject) => {
  if (signal.aborted) return reject(new Error('stopped'));
  const t = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('stopped')); }, { once: true });
});

export function createPractice({ pace = 1 } = {}) {
  return {
    id: 'practice', name: 'Practice bot', maker: 'Scripted, not AI', practice: true, connected: true,
    refresh: async () => true,
    async run(ctx) {
      const say = async (text) => { for (const w of text.split(/(?<= )/)) { ctx.onText(w); await wait(28 * pace, ctx.signal); } return text; };
      ctx.onActivity('read', 'Pretending to read the project board');
      await wait(900 * pace, ctx.signal);
      if (ctx.images?.length) ctx.onActivity('read', `Got ${ctx.images.length} ${ctx.images.length === 1 ? 'picture' : 'pictures'}. This bot can't really look at them`);
      ctx.onActivity('tool', 'Pretending to make a title screen');
      await wait(1300 * pace, ctx.signal);
      let round = 1;
      for (;;) {
        ctx.onActivity('review', `Sent practice work for review, version ${round}`);
        const { decision, note } = await ctx.requestReview({ type: 'work', title: `Practice title screen, version ${round}`, detail: 'This is pretend work for trying the buttons. No files were made or changed.\n\nApprove finishes it. Decline stops it. Ask for changes sends your note back and you get a new version.' });
        if (decision === 'approve') return { text: await say(`You approved version ${round}. A real agent would finish up and update the board now.`) };
        if (decision === 'decline') return { text: await say('You declined it, so I stopped. A real agent would leave it there and ask what you want instead.') };
        round += 1;
        ctx.onActivity('tool', `Pretending to change: ${note}`);
        await wait(1500 * pace, ctx.signal);
      }
    },
  };
}
