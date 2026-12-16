import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_RULES,
  INITIAL_METRICS,
  MAX_TAB_SWITCHES,
  SUSPICION_WEIGHTS,
  ruleForIncident,
} from '../../../shared/proctoring.js';
import { api } from '../services/api.js';
import { runPreflight } from '../services/preflight.js';
import { notifySound } from '../utils/format.js';

const initialSnapshot = () => ({
  status: 'idle',
  suspicion: 0,
  peakSuspicion: 0,
  elapsedSeconds: 0,
  startedAt: null,
  metrics: { ...INITIAL_METRICS },
  rules: { ...DEFAULT_RULES },
  incidents: [],
  warning: '',
});
const stopStream = (stream) => stream?.getTracks().forEach((track) => track.stop());

function releaseMedia(runtime) {
  cancelAnimationFrame(runtime.frame);
  clearInterval(runtime.timer);
  runtime.engines?.objects.stop();
  runtime.engines?.audio.stop();
  if (runtime.engines) runtime.engines.face.isActive = false;
  stopStream(runtime.stream);
  stopStream(runtime.screen);
  runtime.stream = null;
  runtime.screen = null;
  if (runtime.video) runtime.video.srcObject = null;
  runtime.canvas?.getContext('2d')?.clearRect(0, 0, runtime.canvas.width, runtime.canvas.height);
}

// Owns browser resources. React components render snapshots and issue actions;
// detector classes never manipulate the React interface.
export function useProctoring(candidate, notify) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const current = useRef(snapshot);
  const runtime = useRef({ generation: 0, queue: Promise.resolve(), active: true });
  const sessionRef = useRef(null);
  const [session, setSession] = useState(null);
  const [reportState, setReportState] = useState('idle');
  const [mediaStream, setMediaStream] = useState(null);
  const [preflight, setPreflight] = useState(null);
  const [calibration, setCalibration] = useState(null);
  const [lockdown, setLockdown] = useState(false);
  const [diagnostics, setDiagnostics] = useState([]);
  const [spectrum, setSpectrum] = useState(Array(8).fill(0));
  const videoRef = useRef(null),
    canvasRef = useRef(null),
    waveformRef = useRef(null);

  const update = useCallback((patch) => {
    current.current = { ...current.current, ...patch };
    if (runtime.current.active) setSnapshot(current.current);
  }, []);
  const log = useCallback((message) => {
    if (runtime.current.active)
      setDiagnostics((items) => [
        ...items.slice(-199),
        { time: new Date().toISOString(), message },
      ]);
  }, []);
  const enqueue = useCallback(
    (task) => {
      const rt = runtime.current;
      rt.queue = rt.queue.then(task).catch((error) => {
        log(`API: ${error.message}`);
        if (!rt.syncError) notify(`Session data could not be saved: ${error.message}`, 'error');
        rt.syncError = true;
        return false;
      });
      return rt.queue;
    },
    [log, notify],
  );
  // Publish structured findings once the local session finishes. Never upload media.
  const publishReport = useCallback(() => {
    const owner = sessionRef.current;
    if (!owner) return Promise.resolve(true);
    const {
      status,
      suspicion,
      peakSuspicion,
      elapsedSeconds,
      startedAt,
      metrics,
      rules,
      incidents,
    } = current.current;
    const report = {
      status,
      suspicion,
      peakSuspicion,
      elapsedSeconds,
      startedAt,
      metrics,
      rules,
      incidents,
    };
    const rt = runtime.current;
    rt.reportPending = true;
    rt.reportError = false;
    if (rt.active) setReportState('saving');
    return enqueue(async () => {
      try {
        await api.publishReport(owner, report);
        if (rt.active && sessionRef.current?.id === owner.id) setReportState('saved');
        rt.syncError = false;
        return true;
      } catch (error) {
        rt.reportError = true;
        if (rt.active && sessionRef.current?.id === owner.id) setReportState('error');
        throw error;
      } finally {
        rt.reportPending = false;
      }
    });
  }, [enqueue]);

  const stop = useCallback(
    (status = 'completed') => {
      const rt = runtime.current;
      if (['completed', 'suspended'].includes(current.current.status)) return rt.queue;
      rt.generation++;
      rt.abort?.abort();
      releaseMedia(rt);
      setMediaStream(null);
      setPreflight(null);
      setCalibration(null);
      setLockdown(false);
      update({
        status,
        warning: status === 'suspended' ? 'SESSION SUSPENDED — REVIEW REQUIRED' : '',
      });
      log(`Session ${status}. Camera, microphone, screen share, and timers released.`);
      return publishReport();
    },
    [log, publishReport, update],
  );

  const incident = useCallback(
    (title, description, severity) => {
      const state = current.current;
      if (state.status !== 'monitoring') return;
      const rule = ruleForIncident(title);
      if (rule && !state.rules[rule]) return;
      const item = {
        id: crypto.randomUUID(),
        time: new Date().toISOString(),
        title,
        description,
        severity,
      };
      const suspicion = Math.min(100, state.suspicion + SUSPICION_WEIGHTS[severity]);
      update({
        suspicion,
        peakSuspicion: Math.max(state.peakSuspicion, suspicion),
        incidents: [...state.incidents, item],
        warning: title,
      });
      clearTimeout(runtime.current.warningTimer);
      runtime.current.warningTimer = setTimeout(() => {
        if (current.current.status === 'monitoring') update({ warning: '' });
      }, 2500);
      notify(title, 'warning');
      notifySound(severity === 'high' ? 880 : 440);
      if (suspicion >= 100) stop('suspended');
    },
    [notify, stop, update],
  );

  const prepare = useCallback(
    async (cameraId = '') => {
      const rt = runtime.current;
      if (rt.reportPending || rt.reportError) {
        notify('Save the previous audit report before starting another assessment.', 'info');
        return;
      }
      if (rt.starting) {
        notify(
          'The previous permission or model request is still finishing. Close its prompt before restarting.',
          'info',
        );
        return;
      }
      rt.abort?.abort();
      stopStream(rt.screen);
      rt.screen = null;
      const abort = new AbortController();
      rt.abort = abort;
      setPreflight({ running: true, checks: {}, passed: false });
      try {
        const result = await runPreflight({
          signal: abort.signal,
          cameraId,
          onCheck: (id, check) => {
            setPreflight(
              (value) => value && { ...value, checks: { ...value.checks, [id]: check } },
            );
          },
        });
        if (abort.signal.aborted) {
          stopStream(result.screen);
          return;
        }
        rt.screen = result.screen;
        rt.cameraId = cameraId;
        setPreflight((value) => ({ ...value, running: false, passed: result.passed }));
      } catch (error) {
        if (!abort.signal.aborted) {
          setPreflight((value) => ({ ...value, running: false, passed: false }));
          notify(error.message, 'error');
        }
      }
    },
    [notify],
  );

  const cancelPreflight = () => {
    runtime.current.abort?.abort();
    stopStream(runtime.current.screen);
    runtime.current.screen = null;
    setPreflight(null);
  };

  const proceed = async () => {
    if (!preflight?.passed) return;
    const rt = runtime.current;
    if (rt.starting) return;
    rt.starting = true;
    const generation = ++rt.generation;
    const checkActive = () => {
      if (!rt.active || generation !== rt.generation) throw new Error('Session start cancelled');
    };
    setPreflight(null);
    sessionRef.current = null;
    setSession(null);
    setReportState('idle');
    setCalibration({ progress: 0, message: 'Loading face and object detection models…' });
    update({ ...initialSnapshot(), rules: current.current.rules, status: 'calibrating' });
    try {
      // This invocation is directly inside the Proceed click, preserving user activation.
      await document.documentElement.requestFullscreen();
      checkActive();
      if (!rt.engines) {
        const [{ FaceDetector }, { ObjectDetector }, { AudioMonitor }] = await Promise.all([
          import('../services/monitoring/faceDetector.js'),
          import('../services/monitoring/objectDetector.js'),
          import('../services/monitoring/audioMonitor.js'),
        ]);
        checkActive();
        rt.engines = {
          face: new FaceDetector(),
          objects: new ObjectDetector(),
          audio: new AudioMonitor(),
        };
      }
      if (!rt.engines.face.faceLandmarker) {
        log('Loading MediaPipe Face Landmarker…');
        await rt.engines.face.init();
      }
      checkActive();
      if (!rt.engines.objects.model) {
        log('Loading TensorFlow.js COCO-SSD…');
        await rt.engines.objects.init();
      }
      checkActive();
      const owner = await api.createSession(candidate);
      checkActive();
      sessionRef.current = owner;
      setSession(owner);
      setCalibration({ progress: 10, message: 'Connecting camera and microphone…' });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: rt.cameraId
          ? { deviceId: { exact: rt.cameraId } }
          : { width: 640, height: 480, frameRate: { ideal: 30 } },
      });
      if (generation !== rt.generation || !rt.active) {
        stopStream(stream);
        return;
      }
      rt.stream = stream;
      setMediaStream(stream);
      rt.video = videoRef.current;
      rt.canvas = canvasRef.current;
      rt.video.srcObject = stream;
      await rt.video.play();
      checkActive();
      await rt.engines.audio.init();
      checkActive();
      const { face, objects, audio } = rt.engines;
      face.thresholds.yaw = current.current.rules.gazeThreshold / 125;
      face.thresholds.pitch = current.current.rules.gazeThreshold / 190;
      face.startCalibration();
      face.isActive = true;
      const calibrationStarted = performance.now();
      let lastMetrics = 0;
      const loop = () => {
        if (generation !== rt.generation || !rt.active) return;
        try {
          const video = rt.video,
            canvas = rt.canvas;
          if (video.readyState >= 2) {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            face.processFrame(video, canvas, incident);
          }
          const now = performance.now();
          if (now - lastMetrics > 200) {
            const found = objects.state.forbiddenObjects;
            update({
              metrics: {
                ...current.current.metrics,
                gaze: Math.min(100, Math.round(face.state.gazeDevScore * 100)),
                gazeStatus: face.state.gazeStatus,
                gazeX: face.state.gazeX,
                gazeY: face.state.gazeY,
                facePresent: face.state.facePresent,
                multipleFaces: face.state.multipleFaces,
                fps: face.state.fps,
                objects:
                  found[0] ||
                  (objects.state.personCount > 1
                    ? `Multi-Person (${objects.state.personCount})`
                    : 'Clear'),
                objectStatus: found.length || objects.state.personCount > 1 ? 'critical' : 'secure',
                audio: audio.state.currentVolume,
              },
            });
            lastMetrics = now;
          }
          if (current.current.status === 'calibrating') {
            const progress = Math.min(100, Math.round((now - calibrationStarted) / 40));
            setCalibration({
              progress,
              message: 'Look straight at the camera while your gaze is calibrated…',
            });
            if (progress >= 100) {
              face.stopCalibration();
              if (!face.isCalibrated)
                throw new Error('No clear face samples captured. Improve lighting and retry.');
              if (!rt.screen?.getVideoTracks().some((track) => track.readyState === 'live'))
                throw new Error('Screen sharing ended. Start again and keep sharing.');
              objects.start(video, incident);
              let lastSpectrum = 0;
              audio.start(waveformRef.current, incident, (values) => {
                if (performance.now() - lastSpectrum > 100) {
                  setSpectrum(values);
                  lastSpectrum = performance.now();
                }
              });
              update({ status: 'monitoring', startedAt: new Date().toISOString() });
              setCalibration(null);
              log('Calibration complete. Monitoring active.');
              notify('Session active. Integrity monitoring enabled.', 'success');
              const owner = sessionRef.current;
              const startedAt = current.current.startedAt;
              enqueue(() => api.startSession(owner, startedAt));
            }
          }
        } catch (error) {
          notify(error.message, 'error');
          stop('completed');
          return;
        }
        if (generation === rt.generation) rt.frame = requestAnimationFrame(loop);
      };
      rt.frame = requestAnimationFrame(loop);
      let ticks = 0;
      rt.timer = setInterval(() => {
        if (current.current.status !== 'monitoring') return;
        ticks++;
        const elapsedSeconds = Math.floor(
          (Date.now() - Date.parse(current.current.startedAt)) / 1000,
        );
        update({
          elapsedSeconds,
          suspicion:
            ticks % 4 === 0
              ? Math.max(0, current.current.suspicion - 1)
              : current.current.suspicion,
        });
      }, 1000);
      rt.screen?.getVideoTracks().forEach((track) => {
        track.onended = () =>
          incident(
            'Screen Share Stopped',
            'Screen sharing was stopped during the assessment.',
            'high',
          );
      });
    } catch (error) {
      if (generation === rt.generation && rt.active) {
        log(error.message);
        notify(`Start failed: ${error.message}`, 'error');
        stop('completed');
      }
      // A permission prompt may have resolved after the component was unmounted.
      if (generation !== rt.generation || !rt.active) releaseMedia(rt);
      if (!rt.active) {
        rt.engines?.face.dispose();
        rt.engines?.objects.dispose();
      }
    } finally {
      rt.starting = false;
    }
  };

  useEffect(() => {
    const rt = runtime.current;
    rt.active = true;
    let away = false;
    const focusChanged = () => {
      const focused = !document.hidden && document.hasFocus();
      if (current.current.status !== 'monitoring') {
        away = false;
        return;
      }
      update({ metrics: { ...current.current.metrics, focused } });
      if (focused) {
        away = false;
        return;
      }
      if (away || !current.current.rules.focus) return;
      away = true; // blur and visibilitychange describe the same departure.
      const tabSwitches = current.current.metrics.tabSwitches + 1;
      update({ metrics: { ...current.current.metrics, tabSwitches } });
      incident(
        'Window Focus Lost',
        `Tab or window switch ${tabSwitches} of ${MAX_TAB_SWITCHES}.`,
        'high',
      );
      if (tabSwitches >= MAX_TAB_SWITCHES) stop('suspended');
      else if (current.current.status === 'monitoring') setLockdown(true);
    };
    const fullscreenChanged = () => {
      if (!document.fullscreenElement)
        incident('Fullscreen Mode Exited', 'Candidate exited fullscreen mode.', 'high');
    };
    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('aegisproctor-assessment')
        : null;
    if (channel)
      channel.onmessage = ({ data }) => {
        if (data === 'PING' && ['monitoring', 'calibrating'].includes(current.current.status))
          channel.postMessage('ACTIVE');
      };
    window.addEventListener('blur', focusChanged);
    window.addEventListener('focus', focusChanged);
    document.addEventListener('visibilitychange', focusChanged);
    document.addEventListener('fullscreenchange', fullscreenChanged);
    return () => {
      rt.active = false;
      rt.generation++;
      rt.abort?.abort();
      clearTimeout(rt.warningTimer);
      releaseMedia(rt);
      rt.engines?.face.dispose();
      rt.engines?.objects.dispose();
      channel?.close();
      window.removeEventListener('blur', focusChanged);
      window.removeEventListener('focus', focusChanged);
      document.removeEventListener('visibilitychange', focusChanged);
      document.removeEventListener('fullscreenchange', fullscreenChanged);
    };
  }, [incident, stop, update]);

  const telemetry = (type, text = '') => {
    const metrics = { ...current.current.metrics };
    if (type === 'keydown') metrics.keystrokes++;
    if (type === 'paste') metrics.pastes++;
    update({ metrics });
    if (type === 'paste' && text.length > 40)
      incident(
        'Large Clipboard Paste',
        `${text.length} characters pasted into the editor.`,
        'medium',
      );
    if (type === 'contextmenu') {
      notify('Context menu is disabled during an assessment.', 'warning');
      incident('Context Menu Attempt', 'Candidate opened the editor context menu.', 'low');
    }
  };
  const acknowledge = async () => {
    setLockdown(false);
    if (!document.fullscreenElement)
      await document.documentElement
        .requestFullscreen()
        .catch((error) => notify(error.message, 'error'));
  };
  const submit = async (data) => {
    if (!sessionRef.current || current.current.status !== 'monitoring')
      throw new Error('Start an active assessment before submitting.');
    await runtime.current.queue;
    return api.submit(sessionRef.current, data);
  };
  return {
    snapshot,
    session,
    mediaStream,
    videoRef,
    canvasRef,
    waveformRef,
    preflight,
    calibration,
    lockdown,
    diagnostics,
    spectrum,
    prepare,
    proceed,
    stop,
    cancelPreflight,
    acknowledge,
    telemetry,
    reportState,
    publishReport,
    incident,
    submit,
  };
}
