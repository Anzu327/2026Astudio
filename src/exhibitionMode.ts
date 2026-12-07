export type ExhibitionPhase = 'active' | 'preview' | 'returning';

export type ExhibitionSnapshot = {
  enabled: boolean;
  suspended: boolean;
  phase: ExhibitionPhase;
  idleRemainingMs: number;
};

const IDLE_INTERIOR_MS = 120_000;
const IDLE_COVER_MS = 60_000;
const PRESENCE_CONFIRM_MS = 450;
const PRESENCE_GRACE_MS = 180;
const WAKE_COOLDOWN_MS = 400;

export function spreadPreviewDwellMs(spreadIndex: number, maxSpread: number): number {
  if (spreadIndex === 0) return 7000;
  if (spreadIndex === maxSpread) return 3600;
  switch (spreadIndex) {
    case 1: return 4500; // P01–02 Prologue
    case 3:
    case 9:
    case 12:
    case 15: return 3000; // Text-focused reading spreads
    case 6: return 3600; // P11–12 Reading + redaction reveal
    case 10: return 6200; // P19–20 Failing industrial lamp (5.5s cycle)
    case 13: return 5800; // P25–26 Inner ink reveal (2.6s + hold)
    case 16: return 6000; // P31–32 Fossil spread (6s breathing tide)
    case 17: return 6000; // P33–34 Keisoudo mandala epilogue
    default: return 5400; // Chapter opening & illustrated response spreads
  }
}

function readInitialConfig(): {enabled: boolean; overrideIdleMs?: number} {
  if (typeof location === 'undefined') return {enabled: true};
  const params = new URLSearchParams(location.search);
  const exhibit = params.get('exhibit');
  const enabled = exhibit !== '0' && exhibit !== 'false';
  const idleRaw = params.get('idle');
  const idleSec = idleRaw ? Number(idleRaw) : NaN;
  const overrideIdleMs = Number.isFinite(idleSec) && idleSec >= 3 ? idleSec * 1000 : undefined;
  return {enabled, overrideIdleMs};
}

export function createExhibitionController(maxSpread: number) {
  const config = readInitialConfig();
  let enabled = config.enabled;
  const overrideIdleMs = config.overrideIdleMs;
  let cameraMode: 'hand' | 'paper' = 'hand';
  let debugOpen = false;
  let phase: ExhibitionPhase = 'active';
  let loopRewinding = false;
  let lastActivityAt = performance.now();
  let settledAt = performance.now();
  let presenceStartAt = -1;
  let lastPresenceAt = -1;
  let wakeCooldownUntil = -Infinity;

  function isSuspended(): boolean {
    return !enabled || cameraMode === 'paper' || debugOpen;
  }

  function idleLimitMs(spreadIndex: number): number {
    if (overrideIdleMs !== undefined) return overrideIdleMs;
    return spreadIndex === 0 || spreadIndex === maxSpread ? IDLE_COVER_MS : IDLE_INTERIOR_MS;
  }

  function resetPresence() {
    presenceStartAt = -1;
    lastPresenceAt = -1;
  }

  function wakeToCover(now: number, spreadIndex: number, hasMotion: boolean): boolean {
    lastActivityAt = now;
    resetPresence();
    if (phase === 'active') return false;
    loopRewinding = false;
    if (spreadIndex === 0 && !hasMotion) {
      phase = 'active';
      wakeCooldownUntil = Math.max(wakeCooldownUntil, now + 260);
      return true;
    }
    phase = 'returning';
    return true;
  }

  return {
    get enabled() {
      return enabled;
    },
    get phase() {
      return phase;
    },
    get isPreviewing() {
      return phase === 'preview';
    },
    get isReturning() {
      return phase === 'returning';
    },
    get isLoopRewinding() {
      return phase === 'preview' && loopRewinding;
    },
    get shouldRewindToCover() {
      return phase === 'returning' || (phase === 'preview' && loopRewinding);
    },
    isInWakeCooldown(now: number) {
      return now < wakeCooldownUntil;
    },
    setEnabled(next: boolean, now = performance.now()) {
      if (enabled === next) return;
      enabled = next;
      if (!enabled) {
        phase = 'active';
        loopRewinding = false;
        resetPresence();
      }
      lastActivityAt = now;
    },
    setCameraMode(next: 'hand' | 'paper', now = performance.now()) {
      if (cameraMode === next) return;
      cameraMode = next;
      if (next === 'paper') {
        phase = 'active';
        loopRewinding = false;
        resetPresence();
      }
      lastActivityAt = now;
    },
    setDebugOpen(open: boolean, now = performance.now()) {
      if (debugOpen === open) return;
      debugOpen = open;
      if (open && phase === 'preview') {
        phase = 'active';
        loopRewinding = false;
        resetPresence();
      }
      lastActivityAt = now;
    },
    startPreviewNow(now = performance.now()) {
      if (cameraMode === 'paper') return;
      enabled = true;
      debugOpen = false;
      phase = 'preview';
      loopRewinding = false;
      settledAt = now - 999_999;
      resetPresence();
    },
    onBookSettled(spreadIndex: number, now: number) {
      settledAt = now;
      if (phase === 'returning' && spreadIndex === 0) {
        phase = 'active';
        loopRewinding = false;
        lastActivityAt = now;
        wakeCooldownUntil = Math.max(wakeCooldownUntil, now + WAKE_COOLDOWN_MS);
      } else if (phase === 'preview' && loopRewinding && spreadIndex === 0) {
        loopRewinding = false;
      }
    },
    recordUserActivity(now: number, spreadIndex: number, hasMotion: boolean): boolean {
      lastActivityAt = now;
      if (phase === 'preview') {
        return wakeToCover(now, spreadIndex, hasMotion);
      }
      return false;
    },
    reportHandPresence(present: boolean, now: number, spreadIndex: number, hasMotion: boolean): boolean {
      if (phase === 'active') {
        if (present) lastActivityAt = now;
        resetPresence();
        return false;
      }
      if (phase === 'returning') {
        if (present) lastActivityAt = now;
        return false;
      }
      // In preview phase: confirm sustained presence before waking to cover.
      if (present) {
        if (presenceStartAt < 0) presenceStartAt = now;
        lastPresenceAt = now;
        if (now - presenceStartAt >= PRESENCE_CONFIRM_MS) {
          return wakeToCover(now, spreadIndex, hasMotion);
        }
      } else if (presenceStartAt >= 0 && now - lastPresenceAt > PRESENCE_GRACE_MS) {
        resetPresence();
      }
      return false;
    },
    tick(now: number, spreadIndex: number, isBusy: boolean): 'none' | 'advance' | 'rewind' {
      if (isSuspended()) {
        if (phase === 'preview') {
          phase = 'active';
          loopRewinding = false;
        }
        return phase === 'returning' ? 'rewind' : 'none';
      }

      if (phase === 'returning') {
        return 'rewind';
      }

      if (phase === 'active') {
        if (!isBusy && now - lastActivityAt >= idleLimitMs(spreadIndex)) {
          phase = 'preview';
          loopRewinding = false;
          settledAt = now;
          resetPresence();
        }
        return 'none';
      }

      // Preview phase
      if (loopRewinding) {
        return 'rewind';
      }
      if (isBusy) return 'none';

      const dwell = spreadPreviewDwellMs(spreadIndex, maxSpread);
      if (now - settledAt >= dwell) {
        if (spreadIndex >= maxSpread) {
          loopRewinding = true;
          return 'rewind';
        }
        return 'advance';
      }
      return 'none';
    },
    snapshot(now: number, spreadIndex: number): ExhibitionSnapshot {
      const limit = idleLimitMs(spreadIndex);
      const idleRemainingMs = phase === 'active' && !isSuspended()
        ? Math.max(0, limit - (now - lastActivityAt))
        : 0;
      return {
        enabled,
        suspended: isSuspended(),
        phase,
        idleRemainingMs,
      };
    },
  };
}
