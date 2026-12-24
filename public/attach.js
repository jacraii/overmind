// Gets pictures, videos and speech ready to send. Everything here happens on this computer.
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const blobOf = (canvas, type, quality) => new Promise((r) => canvas.toBlob(r, type, quality));
const wait = (node, event, ms, words) => new Promise((resolve, reject) => {
  const t = setTimeout(() => done(new Error(words)), ms), ok = () => done(), no = () => done(new Error(words));
  const done = (e) => { clearTimeout(t); node.removeEventListener(event, ok); node.removeEventListener('error', no); if (e) reject(e); else resolve(); };
  node.addEventListener(event, ok); node.addEventListener('error', no);
});

async function upload(url, blob, type) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': type }, body: blob }), data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const send = (blob) => upload('/api/picture', blob, blob.type).then((d) => d.id);

// Agents see big pictures shrunk anyway, so shrinking first saves your plan.
async function picture(file) {
  const image = await createImageBitmap(file).catch(() => { throw new Error(`${file.name || 'That picture'} can't be opened. Try a PNG or JPG.`); });
  const scale = Math.min(1, 1568 / Math.max(image.width, image.height)), canvas = canvasOf(image.width * scale, image.height * scale), g = canvas.getContext('2d');
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob = await blobOf(canvas, 'image/png');
  if (blob.size > 1_500_000) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); blob = await blobOf(canvas, 'image/jpeg', 0.88); }
  image.close();
  return [{ id: await send(blob), name: file.name || 'pasted picture' }];
}

// Agents can't watch video, so they get still pictures spread evenly through it.
async function video(file) {
  const bad = `${file.name} can't be opened. Try an MP4 or WebM.`, node = document.createElement('video'), url = URL.createObjectURL(file);
  try {
    Object.assign(node, { muted: true, preload: 'auto', playsInline: true, src: url });
    await wait(node, 'loadeddata', 20_000, bad);
    if (!Number.isFinite(node.duration)) { node.currentTime = 1e7; await wait(node, 'seeked', 20_000, bad); }
    const long = Number.isFinite(node.duration) ? node.duration : node.currentTime, n = Math.max(4, Math.min(10, Math.ceil(long / 2)));
    if (!node.videoWidth || !long) throw new Error(bad);
    const scale = Math.min(1, 1024 / Math.max(node.videoWidth, node.videoHeight)), canvas = canvasOf(node.videoWidth * scale, node.videoHeight * scale), shots = [];
    for (let i = 0; i < n; i++) {
      const at = (long * (i + 0.5)) / n, seeked = wait(node, 'seeked', 15_000, bad);
      node.currentTime = at; await seeked;
      canvas.getContext('2d').drawImage(node, 0, 0, canvas.width, canvas.height);
      shots.push({ id: await send(await blobOf(canvas, 'image/jpeg', 0.8)), name: file.name, at });
    }
    return shots;
  } finally { node.removeAttribute('src'); node.load(); URL.revokeObjectURL(url); }
}
export const prepare = (file) => {
  if (file.type.startsWith('image/')) return picture(file);
  if (file.type.startsWith('video/')) return video(file);
  return Promise.reject(new Error(`${file.name} isn't a picture or video.`));
};

/** Records until stop(), which gives back the words. */
export async function listen(most = 120_000, full) {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
    .catch((e) => { throw new Error(e.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone is blocked. Allow it from the icon in the address bar.'); });
  const recorder = new MediaRecorder(mic), parts = [];
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.start();
  const limit = setTimeout(() => full?.(), most), end = () => new Promise((r) => { clearTimeout(limit); recorder.onstop = r; recorder.stop(); mic.getTracks().forEach((t) => t.stop()); });
  return {
    cancel: end,
    async stop() {
      await end();
      const context = new OfflineAudioContext(1, 1, 16_000), sound = await context.decodeAudioData(await new Blob(parts).arrayBuffer()).catch(() => { throw new Error('That was too short. Hold on a moment before you stop.'); });
      const wave = sound.getChannelData(0), pcm = new Int16Array(wave.length);
      for (let i = 0; i < wave.length; i++) pcm[i] = Math.max(-1, Math.min(1, wave[i])) * 32767;
      return (await upload('/api/hear', pcm, 'application/octet-stream')).text;
    },
  };
}
