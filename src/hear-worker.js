// Listens to the microphone stream: finds each sentence and turns it into text, away from the main thread.
import { parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const sherpa = createRequire(import.meta.url)('sherpa-onnx-node');

const { kind, dir, vad: vadFile, threads } = workerData, f = n => join(dir, n);
const model = kind === 'moonshine'
  ? { moonshine: { preprocessor: f('preprocess.onnx'), encoder: f('encode.int8.onnx'), uncachedDecoder: f('uncached_decode.int8.onnx'), cachedDecoder: f('cached_decode.int8.onnx') } }
  : { transducer: { encoder: f('encoder.int8.onnx'), decoder: f('decoder.int8.onnx'), joiner: f('joiner.int8.onnx') }, modelType: 'nemo_transducer' };
const ears = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { ...model, tokens: f('tokens.txt'), numThreads: threads, debug: 0 } });
const vad = new sherpa.Vad({ sileroVad: { model: vadFile, threshold: .5, minSpeechDuration: .2, minSilenceDuration: .55, maxSpeechDuration: 40, windowSize: 512 }, sampleRate: 16000, numThreads: 1, debug: 0 }, 60);

let rest = new Float32Array(0), speaking = false;
parentPort.on('message', m => {
  if (m.reset) { vad.clear?.(); vad.reset?.(); rest = new Float32Array(0); speaking = false; return; }
  const a = new Int16Array(m.pcm.buffer, m.pcm.byteOffset, m.pcm.byteLength >> 1), x = new Float32Array(rest.length + a.length);
  x.set(rest); for (let i = 0; i < a.length; i++) x[rest.length + i] = a[i] / 32768;
  let i = 0;
  for (; i + 512 <= x.length; i += 512) vad.acceptWaveform(x.slice(i, i + 512));
  rest = x.slice(i);
  const now = vad.isDetected();
  if (now !== speaking) { speaking = now; parentPort.postMessage({ speaking }); }
  while (!vad.isEmpty()) {
    const { samples } = vad.front(false); vad.pop();
    const t0 = performance.now(), s = ears.createStream();
    s.acceptWaveform({ sampleRate: 16000, samples }); ears.decode(s);
    parentPort.postMessage({ text: ears.getResult(s).text.replace(/(\w)(?=[$€£])/g, '$1 ').trim(), ms: Math.round(performance.now() - t0), seconds: samples.length / 16000 });
  }
});
parentPort.postMessage({ ready: true });
