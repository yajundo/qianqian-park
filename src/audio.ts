export type VoiceEntry = {
  file: string;
  text?: string;
  lang?: 'zh-CN' | 'en-US';
};

export type EffectName = 'click' | 'correct' | 'wrong' | 'complete';

type AudioContextCtor = typeof AudioContext;

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;

let audioContext: AudioContext | null = null;
const rawCache = new Map<string, Promise<ArrayBuffer>>();
const bufferCache = new Map<string, AudioBuffer>();

let voiceToken = 0;
let voiceSource: AudioBufferSourceNode | null = null;
let voiceGain: GainNode | null = null;

function getAudioContextCtor(): AudioContextCtor | undefined {
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  );
}

function getContext(): AudioContext {
  if (!audioContext) {
    const Ctor = getAudioContextCtor();
    if (!Ctor) throw new Error('当前环境不支持 Web Audio');
    audioContext = new Ctor();
  }
  return audioContext;
}

function audioUrl(file: string): string {
  return `${AUDIO_BASE}${file}`;
}

/** 需在首次用户触摸事件中调用，解除移动端音频播放限制。 */
export function unlockAudio(): void {
  try {
    const context = getContext();
    if (context.state === 'suspended') void context.resume();
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, 1, 22050);
    source.connect(context.destination);
    source.start(0);
  } catch {
    // 音频不可用时由界面与视觉反馈兜底。
  }
}

function fetchRaw(file: string): Promise<ArrayBuffer> {
  const url = audioUrl(file);
  const cached = rawCache.get(url);
  if (cached) return cached;
  const request = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`语音加载失败（${response.status}）：${url}`);
    return response.arrayBuffer();
  });
  rawCache.set(url, request);
  request.catch(() => {
    rawCache.delete(url);
  });
  return request;
}

async function decodeBuffer(file: string): Promise<AudioBuffer> {
  const url = audioUrl(file);
  const cached = bufferCache.get(url);
  if (cached) return cached;

  const raw = await fetchRaw(file);
  const context = getContext();
  const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    const succeed = (buffer: AudioBuffer) => {
      if (!settled) {
        settled = true;
        resolve(buffer);
      }
    };
    const fail = (error: unknown) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    };
    try {
      const maybePromise = context.decodeAudioData(raw.slice(0), succeed, fail) as unknown as
        | Promise<AudioBuffer>
        | undefined;
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(succeed, fail);
      }
    } catch (error) {
      fail(error);
    }
  });
  bufferCache.set(url, decoded);
  return decoded;
}

function haltCurrentVoice(): void {
  if (voiceSource) {
    const source = voiceSource;
    const gain = voiceGain;
    voiceSource = null;
    voiceGain = null;
    try {
      if (gain && audioContext) {
        const now = audioContext.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.03);
        source.stop(now + 0.04);
      } else {
        source.stop();
      }
    } catch {
      // 已停止的音频源无需处理。
    }
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略语音合成中断异常。
    }
  }
}

function playBuffer(buffer: AudioBuffer, context: AudioContext): Promise<void> {
  return new Promise((resolve) => {
    let finished = false;
    let timer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      resolve();
    };

    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(context.destination);
      voiceSource = source;
      voiceGain = gain;
      source.onended = () => {
        if (voiceSource === source) {
          voiceSource = null;
          voiceGain = null;
        }
        finish();
      };
      timer = window.setTimeout(finish, buffer.duration * 1000 + 1500);
      source.start(0);
    } catch {
      finish();
    }
  });
}

function speakFallback(entry: VoiceEntry): Promise<void> {
  return new Promise((resolve) => {
    if (!entry.text || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    let finished = false;
    let timer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      resolve();
    };
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(entry.text);
      utterance.lang = entry.lang ?? 'zh-CN';
      utterance.rate = 0.85;
      utterance.pitch = 1;
      utterance.onend = finish;
      utterance.onerror = finish;
      timer = window.setTimeout(finish, Math.max(1500, entry.text.length * 450));
      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }
  });
}

/** 依次播放语音。调用新序列时中断上一段。 */
export async function playVoiceSequence(entries: VoiceEntry[]): Promise<void> {
  const token = ++voiceToken;
  haltCurrentVoice();
  if (entries.length === 0) return;

  try {
    const context = getContext();
    if (context.state === 'suspended') {
      await context.resume();
    }
  } catch {
    // 音频上下文不可用时继续尝试，由后续步骤兜底。
  }

  for (const entry of entries) {
    if (token !== voiceToken) return;
    try {
      const buffer = await decodeBuffer(entry.file);
      if (token !== voiceToken) return;
      await playBuffer(buffer, getContext());
    } catch {
      if (token !== voiceToken) return;
      await speakFallback(entry);
    }
  }
}

export function stopAllAudio(): void {
  voiceToken += 1;
  haltCurrentVoice();
}

/** 提前拉取语音数据，减少首听延迟。 */
export function prefetchAudio(files: string[], concurrency = 4): void {
  let cursor = 0;
  const run = async () => {
    while (cursor < files.length) {
      const file = files[cursor++];
      try {
        await fetchRaw(file);
      } catch {
        // 预取失败不影响按需加载。
      }
    }
  };
  for (let index = 0; index < Math.min(concurrency, files.length); index += 1) {
    void run();
  }
}

type Tone = {
  frequency: number;
  start: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
};

const EFFECTS: Record<EffectName, Tone[]> = {
  click: [{ frequency: 720, start: 0, duration: 0.05, gain: 0.05, type: 'triangle' }],
  correct: [
    { frequency: 523.25, start: 0, duration: 0.2, gain: 0.11, type: 'sine' },
    { frequency: 659.25, start: 0.09, duration: 0.22, gain: 0.11, type: 'sine' },
    { frequency: 783.99, start: 0.18, duration: 0.32, gain: 0.12, type: 'sine' },
  ],
  wrong: [
    { frequency: 392, start: 0, duration: 0.16, gain: 0.065, type: 'triangle' },
    { frequency: 329.63, start: 0.13, duration: 0.2, gain: 0.06, type: 'triangle' },
  ],
  complete: [
    { frequency: 523.25, start: 0, duration: 0.24, gain: 0.11, type: 'sine' },
    { frequency: 659.25, start: 0.13, duration: 0.24, gain: 0.11, type: 'sine' },
    { frequency: 783.99, start: 0.26, duration: 0.24, gain: 0.11, type: 'sine' },
    { frequency: 1046.5, start: 0.42, duration: 0.45, gain: 0.12, type: 'sine' },
    { frequency: 783.99, start: 0.42, duration: 0.45, gain: 0.05, type: 'triangle' },
  ],
};

export function playEffect(name: EffectName): void {
  try {
    const context = getContext();
    if (context.state === 'suspended') void context.resume();
    const baseTime = context.currentTime + 0.01;
    for (const tone of EFFECTS[name]) {
      const start = baseTime + tone.start;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = tone.type ?? 'sine';
      oscillator.frequency.setValueAtTime(tone.frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + tone.duration + 0.02);
    }
  } catch {
    // 音效失败时不影响动作本身。
  }
}
