export type VocalMetrics = {
  activeSeconds: number; words: number; wordsPerMinute: number | null;
  pauseCount: number; averagePauseSeconds: number | null;
  pitchStdDevHz: number | null; pitchRangeSemitones: number | null;
  energyStdDevDb: number | null; phraseEndDropDb: number | null;
};

type Recognition = {
  processLocally: boolean; lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
type LanguageOptions = { langs: string[]; processLocally: true };
type RecognitionClass = {
  new(): Recognition;
  available?(options: LanguageOptions): Promise<string>;
  install?(options: LanguageOptions): Promise<boolean>;
};

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const deviation = (values: number[]) => {
  const mean = average(values);
  return Math.sqrt(average(values.map(value => (value - mean) ** 2)));
};
const round = (value: number) => Math.round(value * 10) / 10;

function estimatePitch(samples: Float32Array, rate: number) {
  const start = Math.ceil(rate / 400);
  const end = Math.floor(rate / 75);
  let best = 0;
  let previous = 0;
  let rising = false;
  for (let lag = start; lag <= end; lag++) {
    let cross = 0, left = 0, right = 0;
    for (let i = 0; i < samples.length - end; i += 4) {
      const a = samples[i], b = samples[i + lag];
      cross += a * b;
      left += a * a;
      right += b * b;
    }
    const similarity = cross / Math.sqrt(left * right || 1);
    if (rising && similarity < previous && previous > 0.82) {
      best = lag - 1;
      break;
    }
    rising = similarity > previous;
    previous = similarity;
  }
  return best ? rate / best : null;
}

export async function startLocalSpeech(
  signal: AbortSignal, language: string,
  onText: (text: string) => void,
  onDone: (text: string, metrics: VocalMetrics | null, error?: string) => void,
  onStatus: (status: string) => void,
) {
  const browser = window as Window & { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  const Reader = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const unavailable = 'On-device speech recognition is unavailable in this browser. Try a browser with on-device language packs or type your message.';
  if (!Reader?.available || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) throw new Error(unavailable);
  const recognition = new Reader();
  if (!('processLocally' in recognition)) throw new Error(unavailable);
  recognition.processLocally = true;
  recognition.lang = language;
  recognition.continuous = true;
  recognition.interimResults = true;
  const options = { langs: [language], processLocally: true } as const;
  let availability = await Reader.available(options);
  if (!signal.aborted && ['downloadable', 'downloading'].includes(availability) && Reader.install) {
    onStatus('Preparing the on-device language pack...');
    if (await Reader.install(options)) availability = await Reader.available(options);
  }
  if (signal.aborted) return;
  if (availability !== 'available') throw new Error(unavailable);

  const context = new AudioContext();
  let stream: MediaStream | undefined;
  let timer = 0, watchdog = 0, limit = 0;
  let finished = false;
  let finalText = '', interim = '', active = 0, gap = 0;
  const pauses: number[] = [], pitches: number[] = [], energy: number[] = [], phrase: number[] = [], drops: number[] = [];
  const cleanup = () => {
    clearInterval(timer);
    clearTimeout(watchdog);
    clearTimeout(limit);
    stream?.getTracks().forEach(track => track.stop());
    void context.close().catch(() => undefined);
    signal.removeEventListener('abort', abort);
  };
  const abort = () => {
    finished = true;
    try { recognition.abort(); } finally { cleanup(); }
  };
  const closePhrase = () => {
    if (phrase.length >= 12) {
      drops.push(average(phrase.slice(0, -6)) - average(phrase.slice(-6)));
    }
    phrase.length = 0;
  };
  const finish = (error?: string) => {
    if (finished) return;
    finished = true;
    cleanup();
    closePhrase();
    const text = finalText.trim();
    const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
    const sorted = pitches.sort((a, b) => a - b);
    const pitchReliable = sorted.length >= 10;
    onDone(text, words && active ? {
      activeSeconds: round(active), words, wordsPerMinute: active >= 1 ? Math.round(words * 60 / active) : null,
      pauseCount: pauses.length, averagePauseSeconds: pauses.length ? round(average(pauses)) : null,
      pitchStdDevHz: pitchReliable ? round(deviation(sorted)) : null,
      pitchRangeSemitones: pitchReliable ? round(12 * Math.log2(sorted[Math.floor(sorted.length * .9)] / sorted[Math.floor(sorted.length * .1)])) : null,
      energyStdDevDb: energy.length >= 10 ? round(deviation(energy)) : null,
      phraseEndDropDb: drops.length ? round(average(drops)) : null,
    } : null, error ?? (words ? undefined : 'No speech was recognized. Try again or type your message.'));
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, echoCancellation: true, noiseSuppression: true } });
    if (signal.aborted) { cleanup(); return; }
    signal.addEventListener('abort', abort, { once: true });
    await context.resume();
    if (signal.aborted) return;
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const spectrum = new Float32Array(analyser.frequencyBinCount);
    let lastTime = performance.now(), frames = 0, floorDb = -65;
    timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, .12);
      lastTime = now;
      const db = 10 * Math.log10(Math.max(1e-10, samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length));
      if (db > Math.max(-54, floorDb + 10)) {
        if (gap > .6 && active > 0) pauses.push(gap);
        gap = 0;
        active += dt;
        energy.push(db);
        phrase.push(db);
        if (++frames % 3 === 0) {
          analyser.getFloatFrequencyData(spectrum);
          const speechBand = spectrum.subarray(Math.ceil(75 * analyser.fftSize / context.sampleRate), Math.ceil(400 * analyser.fftSize / context.sampleRate));
          if (speechBand.some(bin => bin > -75)) {
            const pitch = estimatePitch(samples, context.sampleRate);
            if (pitch !== null) pitches.push(pitch);
          }
        }
      } else {
        floorDb = .98 * floorDb + .02 * Math.max(-85, db);
        if (active > 0) gap += dt;
        if (gap > .6 && phrase.length) closePhrase();
      }
    }, 50);
    recognition.onresult = event => {
      finalText = '';
      interim = '';
      for (const result of Array.from(event.results)) {
        if (result.isFinal) finalText += ' ' + result[0].transcript;
        else interim += ' ' + result[0].transcript;
      }
      onText((finalText + interim).trim());
    };
    recognition.onerror = event => {
      if (!finished) finish(event.error === 'not-allowed' ? 'Microphone permission denied.' : `On-device recognition stopped (${event.error}). You can type instead.`);
    };
    recognition.onend = () => finish();
    recognition.start();
    const stop = () => {
      if (finished) return;
      try { recognition.stop(); } catch { finish(); return; }
      watchdog = window.setTimeout(() => { finish(); recognition.abort(); }, 2000);
    };
    limit = window.setTimeout(stop, 120_000);
    return { stop };
  } catch (error) {
    cleanup();
    throw error;
  }
}
