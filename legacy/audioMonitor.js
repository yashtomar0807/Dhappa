/* ==========================================================================
   AegisProctor AI - Acoustic Energy & Audio Spectrum Monitor
   ========================================================================== */

export class AudioMonitor {
  constructor() {
    this.audioContext = null;
    this.stream = null;
    this.analyser = null;
    this.isActive = false;
    this.animationFrame = null;
    
    // Configurable parameters
    this.config = {
      volumeThreshold: 18,    // Average amplitude deviation from silence (0-128 range)
      sustainedNoiseMs: 2200 // Noise must persist for 2.2s to trigger cheat log
    };

    // Tracking state
    this.state = {
      currentVolume: 0,
      noiseStartTime: 0,
      noiseFlagged: false
    };
  }

  async init() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioCtx();
      
      const source = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      
      this.analyser.fftSize = 128;
      source.connect(this.analyser);
      
      return true;
    } catch (error) {
      console.error("Failed to access microphone or initialize AudioContext:", error);
      throw error;
    }
  }

  start(canvas, onIncident) {
    if (!this.analyser) {
      console.warn("Audio monitor is not initialized.");
      return;
    }

    this.isActive = true;
    const ctx = canvas.getContext("2d");
    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const freqArray = new Uint8Array(bufferLength);
    const spectrumBars = document.querySelectorAll("#audio-spectrum-bars .spectrum-bar");

    const drawWave = () => {
      if (!this.isActive) return;

      this.animationFrame = requestAnimationFrame(drawWave);
      
      // Get time-domain data (waveform) and frequency data
      this.analyser.getByteTimeDomainData(dataArray);
      this.analyser.getByteFrequencyData(freqArray);

      // 1. Calculate Average Amplitude (Volume)
      let sumOfSquares = 0;
      for (let i = 0; i < bufferLength; i++) {
        const val = dataArray[i] - 128;
        sumOfSquares += val * val;
      }
      
      const rms = Math.sqrt(sumOfSquares / bufferLength);
      this.state.currentVolume = Math.min(100, Math.round(rms * 2.5));

      // Update HTML FFT Spectrum Bars
      if (spectrumBars && spectrumBars.length > 0) {
        spectrumBars.forEach((bar, idx) => {
          const sampleIdx = Math.floor((idx / spectrumBars.length) * (bufferLength / 2));
          const val = freqArray[sampleIdx] || 0;
          const barHeight = Math.max(3, Math.round((val / 255) * 26));
          bar.style.height = `${barHeight}px`;
          if (val > 180) {
            bar.style.background = "var(--color-critical)";
          } else if (val > 100) {
            bar.style.background = "var(--color-warning)";
          } else {
            bar.style.background = "var(--primary)";
          }
        });
      }

      // 2. Run sustained noise detection logic
      if (rms > this.config.volumeThreshold) {
        if (this.state.noiseStartTime === 0) {
          this.state.noiseStartTime = Date.now();
        } else {
          const duration = Date.now() - this.state.noiseStartTime;
          if (duration > this.config.sustainedNoiseMs && !this.state.noiseFlagged) {
            onIncident(
              "Suspicious Audio Spikes", 
              "Sustained talking or loud background noise was detected.", 
              "medium"
            );
            this.state.noiseFlagged = true;
          }
        }
      } else {
        this.state.noiseStartTime = 0;
        this.state.noiseFlagged = false;
      }

      // 3. Render waveform visualization
      ctx.fillStyle = "rgba(10, 15, 29, 0.5)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.lineWidth = 2;
      
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
      gradient.addColorStop(0, "#6366f1");
      gradient.addColorStop(0.5, "#a78bfa");
      gradient.addColorStop(1, "#818cf8");
      
      ctx.strokeStyle = gradient;
      ctx.beginPath();

      const sliceWidth = canvas.width / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }

        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };

    drawWave();
  }

  stop() {
    this.isActive = false;
    
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      this.audioContext.close();
    }
  }
}
