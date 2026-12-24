// Whisper, a free speech model (Apache-2.0). The first use downloads it once, about 77 MB. After that it never goes online.
import { pipeline, env } from '@huggingface/transformers';
const [dir, state] = process.argv.slice(2);
env.cacheDir = dir;
const saved = state === 'ready'; // from then on only the saved copy is used, with no internet
const model = pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { revision: '51eefc0af78b103839eda9e7e4f4186acc6517fe', local_files_only: saved, dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 4 } });
model.catch(() => {});
process.on('message', async (pcm) => {
  try {
    const listen = await model.catch((e) => { console.error(e); throw new Error(saved ? 'The speech model would not open. Delete the data/models folder and try again.' : 'Could not download the speech model. Check your internet and try again.'); });
    const sound = new Float32Array(Math.floor(pcm.length / 2)), bytes = Buffer.from(pcm);
    for (let i = 0; i < sound.length; i++) sound[i] = bytes.readInt16LE(i * 2) / 32768;
    const { text } = await listen(sound, sound.length > 16000 * 29 ? { chunk_length_s: 30, stride_length_s: 5 } : {});
    process.send({ text: text.replace(/\[[^\]]*\]|\([^)]*\)/g, '').trim() });
  } catch (e) { console.error(e); process.send({ error: /speech model/.test(e.message) ? e.message : 'That could not be turned into words. Try again.' }); }
});
process.on('disconnect', () => process.exit());
