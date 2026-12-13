import { AudioContext } from "node-web-audio-api";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

// Runs in a hidden child so playback can be stopped without blocking Pi.
const file = process.argv[2];
const bytes = await readFile(file);
const context = new AudioContext();
try {
  let audio;
  if (file.endsWith(".pcm")) {
    const {sample_rate,channel} = JSON.parse(await readFile(file + ".json","utf8"));
    const channels = channel === "stereo" ? 2 : 1;
    const frames = Math.floor(bytes.length / (channels * 2));
    audio = context.createBuffer(channels, frames, sample_rate);
    for (let c=0; c<channels; c++) {
      const data = audio.getChannelData(c);
      for (let i=0; i<frames; i++) data[i] = bytes.readInt16LE(2*(i*channels+c)) / 32768;
    }
  } else {
    audio = await context.decodeAudioData(Uint8Array.from(bytes).buffer);
  }
  const source = context.createBufferSource();
  source.buffer = audio;
  const gain = context.createGain();
  if (process.argv[3] === "--mute") gain.gain.value = 0;
  source.connect(gain).connect(context.destination);
  await context.resume();
  await new Promise(resolve => {
    source.onended = resolve;
    source.start();
  });
  await delay(150);
} finally {
  await context.close();
}
