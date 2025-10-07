let _sirenCtx = null;
let _sirenOsc = null;
let _sirenGain = null;
let _sirenLoopTimer = null;

export function stopSiren() {
    try {
        if (typeof window !== 'undefined') {
            window._dgllSirenPlaying = false;
        }
        if (_sirenLoopTimer) {
            clearTimeout(_sirenLoopTimer);
            _sirenLoopTimer = null;
        }
        if (_sirenOsc) {
            try { _sirenOsc.stop(); } catch (_) {}
            try { _sirenOsc.disconnect(); } catch (_) {}
            _sirenOsc = null;
        }
        if (_sirenGain) {
            try { _sirenGain.disconnect(); } catch (_) {}
            _sirenGain = null;
        }
        if (_sirenCtx) {
            try { _sirenCtx.close(); } catch (_) {}
            _sirenCtx = null;
        }
    } catch (_) { /* noop */ }
}

function scheduleSirenChunk(ctx, osc, gain, startTime, durationSec) {
    // 3 seconds chunk alternating frequencies every 0.3s to mimic siren
    let t = startTime;
    const low = 700;
    const high = 900;
    while (t < startTime + durationSec) {
        const freq = Math.round(((t - startTime) / 0.3)) % 2 === 0 ? low : high;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.22, t);
        t += 0.3;
    }
}

export default function playSiren() {
    try {
        if (typeof window === 'undefined') return;
        if (window._dgllSirenPlaying) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        window._dgllSirenPlaying = true;

        const ctx = new AudioCtx();
        _sirenCtx = ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        _sirenOsc = osc;
        _sirenGain = gain;
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(ctx.destination);

        const ON_SEC = 3;
        const OFF_SEC = 3;

        const loop = () => {
            if (!window._dgllSirenPlaying) return;
            const now = ctx.currentTime;
            scheduleSirenChunk(ctx, osc, gain, now, ON_SEC);
            try { osc.start(now); } catch (_) { /* already started */ }
            // mute after ON_SEC
            gain.gain.setValueAtTime(0.0, now + ON_SEC);
            // schedule next loop after ON+OFF seconds
            _sirenLoopTimer = setTimeout(() => {
                if (window._dgllSirenPlaying) loop();
            }, (ON_SEC + OFF_SEC) * 1000);
        };

        loop();
    } catch (e) {
        stopSiren();
    }
}


