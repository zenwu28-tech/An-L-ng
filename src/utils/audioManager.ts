import { SceneAudioConfig } from '../types/engine';
import { fetchAuthenticatedObjectUrl } from './apiClient';
import { normalizeAssetPath } from './assetPaths';
import { playPreviewAudio } from './phase2Helpers';

type Listener = () => void;

class WebAudioManager {
  private activeFolder = 'NewProject';
  private masterBgmPct = 75;
  private masterSfxPct = 90;

  private bgmAudio: HTMLAudioElement | null = null;
  private bgmPath: string | null = null;
  private bgmBaseVol = 0.75;
  private bgmFadeGain = 1;
  private fadeTimer: number | null = null;

  private bgsAudio: HTMLAudioElement | null = null;
  private bgsPath: string | null = null;
  private bgsBaseVol = 0.45;

  private previewAudio: HTMLAudioElement | null = null;
  private previewPath: string | null = null;
  private previewVol = 0.85;

  private listeners = new Set<Listener>();

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public setActiveFolder(folderName: string) {
    if (this.activeFolder !== folderName) {
      this.stopAll();
      this.activeFolder = folderName || 'NewProject';
    }
  }

  public setMasterVolumes(bgmPct: number, sfxPct: number) {
    this.masterBgmPct = Math.max(0, Math.min(100, bgmPct));
    this.masterSfxPct = Math.max(0, Math.min(100, sfxPct));
    this.syncStreamVolumes();
  }

  private syncStreamVolumes() {
    const masterBgm = this.masterBgmPct / 100;
    if (this.bgmAudio) {
      this.bgmAudio.volume = Math.max(0, Math.min(1, this.bgmBaseVol * this.bgmFadeGain * masterBgm));
    }
    if (this.bgsAudio) {
      this.bgsAudio.volume = Math.max(0, Math.min(1, this.bgsBaseVol * masterBgm));
    }
    if (this.previewAudio) {
      this.previewAudio.volume = Math.max(0, Math.min(1, this.previewVol * masterBgm));
    }
  }

  public resolveAudioUrl(relPath: string): string | null {
    const clean = normalizeAssetPath(relPath);
    if (!clean) return null;

    // Normalize aliases like "dash", "heal", "slash"
    const normalized = clean.includes('/')
      ? clean
      : `assets/audio/sfx/${clean.endsWith('.wav') || clean.endsWith('.ogg') || clean.endsWith('.mp3') ? clean : `${clean}.wav`}`;

    const parts = normalized.split('/');
    // Expect assets/audio/<category>/<filename>
    if (parts.length === 4 && parts[0] === 'assets' && parts[1] === 'audio') {
      const cat = parts[2] === 'se' ? 'sfx' : parts[2];
      const file = parts[3];
      if ((cat === 'bgm' || cat === 'bgs' || cat === 'sfx') && /\.(wav|ogg|mp3)$/i.test(file)) {
        return `/api/projects/${encodeURIComponent(this.activeFolder)}/audio/${encodeURIComponent(cat)}/${encodeURIComponent(file)}`;
      }
    }
    return null;
  }

  private clearFadeTimer() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  public playBgm(relPath: string, volume = 0.75, fadeInSeconds = 0) {
    if (!relPath || !relPath.trim()) {
      this.stopBgm();
      return;
    }
    const clean = relPath.trim().replace(/\\/g, '/');
    if (this.bgmAudio && this.bgmPath === clean) {
      this.clearFadeTimer();
      this.bgmBaseVol = Math.max(0, Math.min(1, volume));
      this.bgmFadeGain = 1;
      this.syncStreamVolumes();
      if (this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }

    this.stopBgm();
    const url = this.resolveAudioUrl(clean);
    if (!url) return;

    this.bgmPath = clean;
    this.bgmBaseVol = Math.max(0, Math.min(1, volume));
    this.bgmFadeGain = fadeInSeconds > 0.05 ? 0 : 1;
    this.emit();

    void fetchAuthenticatedObjectUrl(url).then((objUrl) => {
      if (!objUrl || this.bgmPath !== clean) return;
      const el = new Audio(objUrl);
      el.loop = true;
      this.bgmAudio = el;
      this.syncStreamVolumes();

      el.play()
        .then(() => {
          if (fadeInSeconds > 0.05 && this.bgmAudio === el) {
            const startedAt = performance.now();
            this.clearFadeTimer();
            this.fadeTimer = window.setInterval(() => {
              if (this.bgmAudio !== el) {
                this.clearFadeTimer();
                return;
              }
              const t = Math.min(1, (performance.now() - startedAt) / (fadeInSeconds * 1000));
              this.bgmFadeGain = t;
              this.syncStreamVolumes();
              if (t >= 1) this.clearFadeTimer();
            }, 40);
          }
        })
        .catch(() => {
          // Fallback softly if autoplay blocked or file unavailable
        });
      this.emit();
    });
  }

  public fadeOutBgm(durationSeconds = 1.0) {
    if (!this.bgmAudio) return;
    if (durationSeconds <= 0.05) {
      this.stopBgm();
      return;
    }
    const targetEl = this.bgmAudio;
    const startGain = this.bgmFadeGain;
    const startedAt = performance.now();
    this.clearFadeTimer();
    this.fadeTimer = window.setInterval(() => {
      if (this.bgmAudio !== targetEl) {
        this.clearFadeTimer();
        return;
      }
      const t = Math.min(1, (performance.now() - startedAt) / (durationSeconds * 1000));
      this.bgmFadeGain = startGain * (1 - t);
      this.syncStreamVolumes();
      if (t >= 1) {
        this.stopBgm();
      }
    }, 40);
  }

  public stopBgm() {
    this.clearFadeTimer();
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.src = '';
      this.bgmAudio = null;
    }
    this.bgmPath = null;
    this.bgmFadeGain = 1;
    this.emit();
  }

  public playBgs(relPath: string, volume = 0.45) {
    if (!relPath || !relPath.trim()) {
      this.stopBgs();
      return;
    }
    const clean = relPath.trim().replace(/\\/g, '/');
    if (this.bgsAudio && this.bgsPath === clean) {
      this.bgsBaseVol = Math.max(0, Math.min(1, volume));
      this.syncStreamVolumes();
      if (this.bgsAudio.paused) {
        this.bgsAudio.play().catch(() => {});
      }
      return;
    }

    this.stopBgs();
    const url = this.resolveAudioUrl(clean);
    if (!url) return;

    this.bgsPath = clean;
    this.bgsBaseVol = Math.max(0, Math.min(1, volume));
    this.emit();

    void fetchAuthenticatedObjectUrl(url).then((objUrl) => {
      if (!objUrl || this.bgsPath !== clean) return;
      const el = new Audio(objUrl);
      el.loop = true;
      this.bgsAudio = el;
      this.syncStreamVolumes();
      el.play().catch(() => {});
      this.emit();
    });
  }

  public stopBgs() {
    if (this.bgsAudio) {
      this.bgsAudio.pause();
      this.bgsAudio.src = '';
      this.bgsAudio = null;
    }
    this.bgsPath = null;
    this.emit();
  }

  public playSfx(relPath: string, volume = 0.9) {
    this.playSfxWithPitch(relPath, volume, 1.0);
  }

  public playSfxWithPitch(relPath: string, volume = 0.9, pitchRate = 1.0) {
    if (!relPath || !relPath.trim()) return;
    const url = this.resolveAudioUrl(relPath);
    const gain = Math.max(0, Math.min(1, volume * (this.masterSfxPct / 100)));
    if (!url) {
      playPreviewAudio(relPath);
      return;
    }
    void fetchAuthenticatedObjectUrl(url)
      .then((objUrl) => {
        if (!objUrl) {
          playPreviewAudio(relPath);
          return;
        }
        const el = new Audio(objUrl);
        el.volume = gain;
        if (pitchRate > 0.1 && pitchRate < 4.0) {
          el.playbackRate = pitchRate;
        }
        el.play().catch(() => {
          playPreviewAudio(relPath);
        });
      })
      .catch(() => {
        playPreviewAudio(relPath);
      });
  }

  public previewTrack(relPath: string, loop = false, volume = 0.85, playbackRate = 1.0) {
    this.stopPreview();
    const url = this.resolveAudioUrl(relPath);
    if (!url) {
      playPreviewAudio(relPath);
      return;
    }
    const cleanPath = relPath.trim().replace(/\\/g, '/');
    this.previewPath = cleanPath;
    this.previewVol = Math.max(0, Math.min(1, volume));
    this.emit();

    void fetchAuthenticatedObjectUrl(url).then((objUrl) => {
      if (!objUrl) {
        if (this.previewPath === cleanPath) {
          this.stopPreview();
          playPreviewAudio(relPath);
        }
        return;
      }
      if (this.previewPath !== cleanPath) return;
      const el = new Audio(objUrl);
      el.loop = loop;
      if (playbackRate > 0.1 && playbackRate < 4.0) {
        el.playbackRate = playbackRate;
      }
      this.previewAudio = el;
      this.syncStreamVolumes();

      el.onended = () => {
        if (this.previewAudio === el && !el.loop) {
          this.previewAudio = null;
          this.previewPath = null;
          this.emit();
        }
      };

      el.play().catch(() => {
        this.stopPreview();
        playPreviewAudio(relPath);
      });
      this.emit();
    });
  }

  public pausePreview() {
    if (this.previewAudio && !this.previewAudio.paused) {
      this.previewAudio.pause();
      this.emit();
    }
  }

  public resumePreview() {
    if (this.previewAudio && this.previewAudio.paused) {
      this.previewAudio.play().catch(() => {});
      this.emit();
    }
  }

  public seekPreview(seconds: number) {
    if (this.previewAudio && !Number.isNaN(seconds)) {
      this.previewAudio.currentTime = Math.max(0, Math.min(this.previewAudio.duration || 9999, seconds));
      this.emit();
    }
  }

  public setPreviewPlaybackRate(rate: number) {
    if (this.previewAudio && rate > 0.1 && rate < 4.0) {
      this.previewAudio.playbackRate = rate;
    }
  }

  public setPreviewVolume(vol: number) {
    this.previewVol = Math.max(0, Math.min(1, vol));
    this.syncStreamVolumes();
  }

  public getPreviewElement(): HTMLAudioElement | null {
    return this.previewAudio;
  }

  public stopPreview() {
    if (this.previewAudio) {
      this.previewAudio.pause();
      this.previewAudio.src = '';
      this.previewAudio = null;
    }
    this.previewPath = null;
    this.emit();
  }

  public applySceneAudio(sceneAudio?: SceneAudioConfig | null) {
    if (!sceneAudio) {
      this.stopBgm();
      this.stopBgs();
      return;
    }
    if (sceneAudio.autoPlayBgm && sceneAudio.bgmPath) {
      this.playBgm(sceneAudio.bgmPath, sceneAudio.bgmVolume, sceneAudio.fadeInSeconds);
    } else if (sceneAudio.fadeOutBgmOnExit) {
      this.stopBgm();
    }

    if (sceneAudio.autoPlayBgs && sceneAudio.bgsPath) {
      this.playBgs(sceneAudio.bgsPath, sceneAudio.bgsVolume);
    } else {
      this.stopBgs();
    }
  }

  public stopSceneAudio() {
    this.stopBgm();
    this.stopBgs();
  }

  public stopAll() {
    this.stopBgm();
    this.stopBgs();
    this.stopPreview();
  }

  public getStatus() {
    return {
      currentBgmPath: this.bgmPath,
      currentBgsPath: this.bgsPath,
      currentPreviewPath: this.previewPath,
    };
  }
}

export const webAudioManager = new WebAudioManager();
