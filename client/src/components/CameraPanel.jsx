import { useEffect, useState } from 'react';
import { Icon } from './Icon.jsx';

export function CameraPanel({ monitor, snapshot, cameraId, onCameraChange, notify }) {
  const [cameras, setCameras] = useState([]);
  const ref = monitor.videoRef;
  const stream = monitor.mediaStream;
  useEffect(() => {
    const media = navigator.mediaDevices;
    let mounted = true;
    const enumerate = () =>
      media
        ?.enumerateDevices?.()
        .then((devices) => {
          if (mounted) setCameras(devices.filter((device) => device.kind === 'videoinput'));
        })
        .catch(() => {});
    enumerate();
    media?.addEventListener?.('devicechange', enumerate);
    return () => {
      mounted = false;
      media?.removeEventListener?.('devicechange', enumerate);
    };
  }, [stream]);
  const capture = () => {
    if (!ref.current?.videoWidth || !stream) {
      notify('Camera stream is inactive.', 'warning');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = ref.current.videoWidth;
    canvas.height = ref.current.videoHeight;
    canvas.getContext('2d').drawImage(ref.current, 0, 0);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `aegis-snapshot-${Date.now()}.png`;
    link.click();
    notify('Snapshot downloaded.', 'success');
  };
  return (
    <section className="webcam-card glass-panel">
      <div className="card-header flex-between">
        <h3>
          <Icon name="video" /> Camera & Detection
        </h3>
        <div className="video-tools">
          <select
            className="camera-select"
            aria-label="Select camera"
            value={cameraId}
            disabled={!!stream}
            onChange={(event) => onCameraChange(event.target.value)}
          >
            <option value="">Default Camera</option>
            {cameras.map((camera, n) => (
              <option value={camera.deviceId} key={camera.deviceId || n}>
                {camera.label || `Camera ${n + 1}`}
              </option>
            ))}
          </select>
          <button
            className="btn btn-icon"
            title="Download camera snapshot"
            aria-label="Capture snapshot"
            onClick={capture}
          >
            <Icon name="camera" />
          </button>
          <span className="fps-counter">{snapshot.metrics.fps} FPS</span>
        </div>
      </div>
      <div className="video-container">
        <video ref={ref} autoPlay playsInline muted />
        <canvas ref={monitor.canvasRef} />
        <div className="video-tactical-overlay" />
        {!stream && (
          <div className="video-placeholder">
            <div className="placeholder-icon">
              <Icon name="user-shield" />
            </div>
            <p>Begin a session to activate the camera and calibrate gaze tracking.</p>
          </div>
        )}
        {snapshot.warning && (
          <div className="realtime-warning" role="alert">
            <Icon name="triangle-exclamation" /> {snapshot.warning}
          </div>
        )}
      </div>
      <div className="video-footer">
        <div className="indicator-group">
          <span className="indicator-title">Audio Spectrum</span>
          <div className="audio-spectrum-container">
            {monitor.spectrum.map((value, n) => (
              <div
                key={n}
                className="spectrum-bar"
                style={{ height: `${Math.max(3, (value / 255) * 26)}px` }}
              />
            ))}
          </div>
        </div>
        <div className="indicator-group font-mono">
          <span className="indicator-title">Gaze Vector (X / Y)</span>
          <span>
            {snapshot.metrics.gazeX.toFixed(1)} / {snapshot.metrics.gazeY.toFixed(1)}
          </span>
        </div>
      </div>
      <canvas
        className="audio-waveform"
        ref={monitor.waveformRef}
        width="640"
        height="70"
        aria-label="Microphone waveform"
      />
    </section>
  );
}
