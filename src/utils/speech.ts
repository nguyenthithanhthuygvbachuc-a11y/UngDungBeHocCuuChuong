import type { MathOperation, MathQuestion } from '../types';

export interface SpeakCallbacks {
  onLoadingChange?: (loading: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

class VietnameseSpeechHelper {
  private audioEl: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private activeRequestId = 0;
  private audioUrlCache = new Map<string, string>();
  private readonly maxClientCache = 80;

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && typeof Audio !== 'undefined';
  }

  public stop(): void {
    this.activeRequestId += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.onended = null;
        this.audioEl.onerror = null;
      } catch {
        // ignore audio stop errors
      }
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private getNativeVietnameseVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    return (
      voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ||
      voices.find((v) => v.name.toLowerCase().includes('vietnam')) ||
      voices.find((v) => v.name.toLowerCase().includes('tiếng việt')) ||
      null
    );
  }

  private speakWithNativeVietnameseFallback(
    text: string,
    requestId: number,
    callbacks: SpeakCallbacks
  ): boolean {
    const viVoice = this.getNativeVietnameseVoice();
    if (!viVoice || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.voice = viVoice;
      utter.lang = 'vi-VN';
      utter.rate = 0.9;
      utter.pitch = 1.02;
      utter.onstart = () => {
        if (requestId === this.activeRequestId) callbacks.onStart?.();
      };
      utter.onend = () => {
        if (requestId === this.activeRequestId) callbacks.onEnd?.();
      };
      utter.onerror = () => {
        if (requestId === this.activeRequestId) callbacks.onEnd?.();
      };
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  private cacheObjectUrl(text: string, url: string): void {
    if (this.audioUrlCache.has(text)) {
      this.audioUrlCache.delete(text);
    } else if (this.audioUrlCache.size >= this.maxClientCache) {
      const oldestKey = this.audioUrlCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = this.audioUrlCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.audioUrlCache.delete(oldestKey);
      }
    }
    this.audioUrlCache.set(text, url);
  }

  private playUrl(url: string, requestId: number, callbacks: SpeakCallbacks): void {
    if (requestId !== this.activeRequestId) return;
    const audio = new Audio(url);
    this.audioEl = audio;
    audio.onended = () => {
      if (requestId === this.activeRequestId) {
        this.audioEl = null;
        callbacks.onEnd?.();
      }
    };
    audio.onerror = () => {
      if (requestId === this.activeRequestId) {
        this.audioEl = null;
        callbacks.onError?.('Không thể phát âm thanh giọng đọc.');
        callbacks.onEnd?.();
      }
    };
    callbacks.onStart?.();
    void audio.play().catch(() => {
      if (requestId === this.activeRequestId) {
        this.audioEl = null;
        callbacks.onError?.('Trình duyệt tạm chặn phát âm thanh. Con hãy bấm Nghe đọc lại nhé.');
        callbacks.onEnd?.();
      }
    });
  }

  public async speak(
    text: string,
    onEndOrCallbacks?: (() => void) | SpeakCallbacks
  ): Promise<boolean> {
    const callbacks: SpeakCallbacks =
      typeof onEndOrCallbacks === 'function'
        ? { onEnd: onEndOrCallbacks }
        : onEndOrCallbacks || {};

    const cleaned = text.trim();
    if (!cleaned || !this.isAvailable()) {
      callbacks.onEnd?.();
      return false;
    }

    this.stop();
    const requestId = this.activeRequestId;

    const cachedUrl = this.audioUrlCache.get(cleaned);
    if (cachedUrl) {
      this.playUrl(cachedUrl, requestId, callbacks);
      return true;
    }

    const controller = new AbortController();
    this.abortController = controller;
    callbacks.onLoadingChange?.(true);

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned }),
        signal: controller.signal,
      });

      if (requestId !== this.activeRequestId) return false;

      if (!response.ok) {
        let errMessage = 'Không thể tạo giọng đọc Tiếng Việt lúc này.';
        try {
          const data = (await response.json()) as { error?: string };
          if (data?.error) errMessage = data.error;
        } catch {
          // ignore JSON parse errors
        }
        throw new Error(errMessage);
      }

      const wavBlob = await response.blob();
      if (requestId !== this.activeRequestId) return false;

      const url = URL.createObjectURL(wavBlob);
      this.cacheObjectUrl(cleaned, url);
      callbacks.onLoadingChange?.(false);
      this.playUrl(url, requestId, callbacks);
      return true;
    } catch (err) {
      if (controller.signal.aborted || requestId !== this.activeRequestId) {
        callbacks.onLoadingChange?.(false);
        return false;
      }
      callbacks.onLoadingChange?.(false);

      // Only fall back to browser speech if a genuine Vietnamese voice is installed (never English!)
      if (this.speakWithNativeVietnameseFallback(cleaned, requestId, callbacks)) {
        return true;
      }

      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối giọng đọc Tiếng Việt. Vui lòng thử lại.';
      callbacks.onError?.(msg);
      callbacks.onEnd?.();
      return false;
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  public formatQuestionSpeech(question: MathQuestion): string {
    const product = question.table * question.factor;
    if (question.operation === 'mul') {
      if (question.prompt.includes('? =')) {
        return `${question.table} nhân mấy bằng ${product}?`;
      }
      return `${question.table} nhân ${question.factor} bằng mấy?`;
    }
    if (question.prompt.startsWith('?')) {
      return `Mấy chia ${question.table} bằng ${question.factor}?`;
    }
    return `${product} chia ${question.table} bằng mấy?`;
  }

  public formatTableSpeech(operation: MathOperation, table: number): string {
    const parts: string[] = [
      operation === 'mul' ? `Bảng nhân ${table}.` : `Bảng chia ${table}.`,
    ];
    for (let i = 1; i <= 10; i++) {
      if (operation === 'mul') {
        parts.push(`${table} nhân ${i} bằng ${table * i}.`);
      } else {
        parts.push(`${table * i} chia ${table} bằng ${i}.`);
      }
    }
    return parts.join(' ');
  }
}

export const speechHelper = new VietnameseSpeechHelper();
