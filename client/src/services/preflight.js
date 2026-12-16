const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());
export const CHECKS = [
  ['browser', 'Browser compatibility', 'Camera, microphone, and fullscreen APIs'],
  ['camera', 'Webcam access', 'Camera permission and video stream'],
  ['mic', 'Microphone access', 'Microphone permission and audio stream'],
  ['tabs', 'Duplicate assessment tabs', 'Only one active assessment tab'],
  ['devtools', 'Developer tools heuristic', 'Window dimensions provide an approximate check'],
  ['screenshare', 'Screen sharing', 'Share your entire screen'],
  ['fullscreen', 'Fullscreen readiness', 'Fullscreen is requested when you proceed'],
];

export async function runPreflight({ onCheck, signal, cameraId }) {
  let screen;
  const checkAbort = () => signal.throwIfAborted();
  const result = (id, ok, description, warning = false) => {
    checkAbort();
    onCheck(id, { status: ok ? (warning ? 'warn' : 'pass') : 'fail', description });
    return ok;
  };
  let passed = true;
  const media = navigator.mediaDevices;
  const supported = !!(
    media?.getUserMedia &&
    media?.getDisplayMedia &&
    document.documentElement.requestFullscreen
  );
  passed =
    result(
      'browser',
      supported,
      supported
        ? 'Required browser APIs available'
        : 'Use a supported browser on localhost or HTTPS',
    ) && passed;
  try {
    // Invoke screen capture before the first await, while the button's transient
    // user activation is still available. Permission dialogs can outlast it.
    try {
      screen = await media.getDisplayMedia({ video: { displaySurface: 'monitor' }, audio: false });
      checkAbort();
      const surface = screen.getVideoTracks()[0]?.getSettings().displaySurface;
      result(
        'screenshare',
        true,
        surface === 'monitor'
          ? 'Entire screen shared'
          : 'A window or tab was shared; an entire screen is recommended',
        surface !== 'monitor',
      );
    } catch (error) {
      checkAbort();
      passed = result('screenshare', false, `${error.name}: screen sharing is required`) && passed;
    }
    for (const [id, constraints] of [
      ['camera', { video: cameraId ? { deviceId: { exact: cameraId } } : true }],
      ['mic', { audio: true }],
    ]) {
      checkAbort();
      try {
        const stream = await media.getUserMedia(constraints);
        stop(stream);
        result(id, true, 'Permission granted');
      } catch (error) {
        checkAbort();
        passed =
          result(id, false, `${error.name}: permission denied or device unavailable`) && passed;
      }
    }
    checkAbort();
    let duplicate = false;
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('aegisproctor-assessment');
      channel.onmessage = ({ data }) => {
        if (data === 'ACTIVE') duplicate = true;
      };
      channel.postMessage('PING');
      await new Promise((resolve) => setTimeout(resolve, 400));
      channel.close();
      passed =
        result(
          'tabs',
          !duplicate,
          duplicate
            ? 'Close the other active assessment first'
            : 'No other active assessment detected',
        ) && passed;
    } else result('tabs', true, 'Duplicate-tab detection unavailable', true);
    const heuristic =
      window.outerWidth - window.innerWidth > 160 || window.outerHeight - window.innerHeight > 160;
    result(
      'devtools',
      true,
      heuristic
        ? 'Window dimensions suggest docked tools or a browser sidebar. Close tools before proceeding.'
        : 'No docked-tools indicator detected (approximate check)',
      heuristic,
    );
    passed =
      result(
        'fullscreen',
        !!document.documentElement.requestFullscreen,
        'Fullscreen will be requested by the Proceed button',
      ) && passed;
    return { passed, screen };
  } catch (error) {
    stop(screen);
    throw error;
  }
}
