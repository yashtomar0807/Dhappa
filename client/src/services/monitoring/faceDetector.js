/* ==========================================================================
   AegisProctor AI - Face Landmark & Gaze Tracking Engine (MediaPipe WASM)
   ========================================================================== */

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export class FaceDetector {
  constructor() {
    this.faceLandmarker = null;
    this.isActive = false;
    this.isCalibrated = false;
    this.calibrationData = {
      yawRatios: [],
      pitchRatios: [],
      leftGazeOffsets: [],
      rightGazeOffsets: [],
      samplesCount: 0,
      baseline: {
        yaw: 1.0,
        pitch: 1.2,
        leftGaze: 0.5,
        rightGaze: 0.5,
      },
    };

    // Configurable thresholds (deviations from baseline)
    this.thresholds = {
      yaw: 0.28, // Looking too far left/right
      pitch: 0.18, // Looking too far up/down
      gaze: 0.08, // Looking away with eyes only
      faceMissingTime: 1500, // Ms before raising high alert
      multiFaceTime: 1000,
    };

    this.state = {
      gazeDevScore: 0,
      headYawDev: 0,
      headPitchDev: 0,
      gazeStatus: 'secure', // secure, warning, critical
      facePresent: false,
      multipleFaces: false,
      lastFaceSeen: Date.now(),
      lastMultiFaceSeen: 0,
      fps: 0,
      gazeX: 0, // HUD offset X
      gazeY: 0, // HUD offset Y
    };

    this.lastFrameTime = -1;
    this.frameCount = 0;
    this.lastTimestamp = 0;
    this.fpsWindowStart = performance.now();
  }

  async init() {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm',
      );
      const options = {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        runningMode: 'VIDEO',
        numFaces: 3, // Detect multiple faces
      };
      try {
        this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
      } catch {
        // Integrated/disabled GPUs may not support MediaPipe's WebGL delegate.
        options.baseOptions.delegate = 'CPU';
        this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
      }
      return true;
    } catch (error) {
      console.error('Failed to initialize MediaPipe Face Landmarker:', error);
      throw error;
    }
  }

  dispose() {
    this.isActive = false;
    this.faceLandmarker?.close();
    this.faceLandmarker = null;
  }

  startCalibration() {
    this.state.lastFaceSeen = Date.now();
    this.lastGazeAlertTime = 0;
    this.isCalibrated = false;
    this.calibrationData.yawRatios = [];
    this.calibrationData.pitchRatios = [];
    this.calibrationData.leftGazeOffsets = [];
    this.calibrationData.rightGazeOffsets = [];
    this.calibrationData.samplesCount = 0;
  }

  stopCalibration() {
    if (this.calibrationData.samplesCount > 10) {
      const getAverage = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;

      this.calibrationData.baseline.yaw = getAverage(this.calibrationData.yawRatios);
      this.calibrationData.baseline.pitch = getAverage(this.calibrationData.pitchRatios);
      this.calibrationData.baseline.leftGaze = getAverage(this.calibrationData.leftGazeOffsets);
      this.calibrationData.baseline.rightGaze = getAverage(this.calibrationData.rightGazeOffsets);

      this.isCalibrated = true;
      console.log('Calibration successful! Baselines:', this.calibrationData.baseline);
    } else {
      console.warn('Calibration failed: insufficient face samples captured.');
    }
  }

  // Calculate distance between two 3D landmarks
  getDistance(p1, p2) {
    return Math.sqrt(
      Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2),
    );
  }

  processFrame(video, canvas, onIncident) {
    if (!this.faceLandmarker) return;

    const ctx = canvas.getContext('2d');
    let timestamp = performance.now();
    if (timestamp <= this.lastTimestamp) {
      timestamp = this.lastTimestamp + 1.0;
    }
    this.lastTimestamp = timestamp;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Run detection
    let results = null;
    try {
      results = this.faceLandmarker.detectForVideo(video, timestamp);
    } catch (e) {
      console.error('Error during face mesh detection:', e);
      return;
    }

    this.frameCount++;
    if (timestamp - this.fpsWindowStart >= 1000) {
      this.state.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsWindowStart = timestamp;
    }

    if (!results || !results.faceLandmarks || results.faceLandmarks.length === 0) {
      // Candidate not in frame
      this.state.facePresent = false;
      this.state.gazeStatus = 'critical';

      // Draw warning indicator on canvas
      this.drawStatusHUD(ctx, 'NO FACE DETECTED', '#ef4444');

      const timeSinceLastSeen = Date.now() - this.state.lastFaceSeen;
      if (timeSinceLastSeen > this.thresholds.faceMissingTime) {
        onIncident('Candidate Missing', 'No face detected in camera frame.', 'high');
        this.state.lastFaceSeen = Date.now(); // Rate limit alerts
      }
      return;
    }

    this.state.facePresent = true;
    this.state.lastFaceSeen = Date.now();

    // Check multiple faces
    if (results.faceLandmarks.length > 1) {
      this.state.multipleFaces = true;
      this.state.gazeStatus = 'critical';
      this.drawStatusHUD(ctx, 'MULTIPLE FACES DETECTED', '#ef4444');

      const timeSinceLastMulti = Date.now() - this.state.lastMultiFaceSeen;
      if (timeSinceLastMulti > this.thresholds.multiFaceTime) {
        onIncident(
          'Multiple Faces Detected',
          `AI detected ${results.faceLandmarks.length} faces in the camera frame.`,
          'high',
        );
        this.state.lastMultiFaceSeen = Date.now();
      }
    } else {
      this.state.multipleFaces = false;
    }

    // Process primary face (first face)
    const landmarks = results.faceLandmarks[0];

    // Key landmarks for head pose & gaze tracking
    const nose = landmarks[4];
    const leftFaceEdge = landmarks[454]; // Mirrored left outer edge
    const rightFaceEdge = landmarks[234]; // Mirrored right outer edge
    const forehead = landmarks[10];
    const chin = landmarks[152];

    // Left eye corner indices
    const leftInnerCorner = landmarks[133];
    const leftOuterCorner = landmarks[33];
    const leftIris = landmarks[468];

    // Right eye corner indices
    const rightInnerCorner = landmarks[362];
    const rightOuterCorner = landmarks[263];
    const rightIris = landmarks[473];

    // Calculate Head Pose Ratios
    const distNoseLeft = this.getDistance(nose, leftFaceEdge);
    const distNoseRight = this.getDistance(nose, rightFaceEdge);
    const currentYawRatio = distNoseLeft / (distNoseRight || 0.001);

    const distNoseForehead = this.getDistance(nose, forehead);
    const distNoseChin = this.getDistance(nose, chin);
    const currentPitchRatio = distNoseForehead / (distNoseChin || 0.001);

    // Calculate Eye Gaze Ratios (Horizontal iris offset in eye)
    // Left eye
    const leftEyeWidth = this.getDistance(leftInnerCorner, leftOuterCorner);
    // Iris ratio relative to inner corner (x coordinates)
    const leftGazeOffset = (leftIris.x - leftInnerCorner.x) / (leftEyeWidth || 0.001);

    // Right eye
    const rightEyeWidth = this.getDistance(rightInnerCorner, rightOuterCorner);
    const rightGazeOffset = (rightIris.x - rightInnerCorner.x) / (rightEyeWidth || 0.001);

    // Handle Calibration mode
    if (this.isActive && !this.isCalibrated) {
      this.calibrationData.yawRatios.push(currentYawRatio);
      this.calibrationData.pitchRatios.push(currentPitchRatio);
      this.calibrationData.leftGazeOffsets.push(leftGazeOffset);
      this.calibrationData.rightGazeOffsets.push(rightGazeOffset);
      this.calibrationData.samplesCount++;

      this.drawCalibrationHUD(ctx);
      this.drawFaintMesh(ctx, landmarks);
      return;
    }

    // Normal Monitoring Mode
    if (this.isCalibrated) {
      const baseline = this.calibrationData.baseline;

      // Calculate deviation from baseline
      const yawDev = currentYawRatio - baseline.yaw;
      const pitchDev = currentPitchRatio - baseline.pitch;
      const leftGazeDev = leftGazeOffset - baseline.leftGaze;
      const rightGazeDev = rightGazeOffset - baseline.rightGaze;

      this.state.headYawDev = Math.abs(yawDev);
      this.state.headPitchDev = Math.abs(pitchDev);

      // Average horizontal eye gaze deviation
      const avgGazeDev = (leftGazeDev + rightGazeDev) / 2;
      this.state.gazeDevScore = Math.abs(avgGazeDev);

      // Determine gaze status and position coordinates for HUD
      // Map deviations to screen coordinates (HUD target circle)
      this.state.gazeX = Math.max(-50, Math.min(50, yawDev * 120 + avgGazeDev * 350));
      this.state.gazeY = Math.max(-50, Math.min(50, -pitchDev * 180));

      let gazeReason = '';
      let devLevel = 'low';

      if (this.state.headYawDev > this.thresholds.yaw) {
        gazeReason = yawDev > 0 ? 'Looking far Left' : 'Looking far Right';
        devLevel = 'high';
      } else if (this.state.headPitchDev > this.thresholds.pitch) {
        gazeReason = pitchDev > 0 ? 'Looking Down' : 'Looking Up';
        devLevel = pitchDev > 0 ? 'high' : 'medium'; // Looking down is highly suspicious (phone/notes)
      } else if (this.state.gazeDevScore > this.thresholds.gaze) {
        gazeReason =
          avgGazeDev > 0 ? 'Looking sideways (Eye deviation)' : 'Looking sideways (Eye deviation)';
        devLevel = 'medium';
      }

      if (gazeReason !== '') {
        this.state.gazeStatus = devLevel === 'high' ? 'critical' : 'warning';
        this.drawStatusHUD(ctx, gazeReason, devLevel === 'high' ? '#ef4444' : '#f59e0b');

        // Rate-limited warning triggers (once every 4 seconds)
        if (!this.lastGazeAlertTime || Date.now() - this.lastGazeAlertTime > 4000) {
          onIncident(
            'Gaze Deviation Detected',
            `${gazeReason}. Candidate is looking away from the screen.`,
            devLevel,
          );
          this.lastGazeAlertTime = Date.now();
        }
      } else {
        if (!this.state.multipleFaces) {
          this.state.gazeStatus = 'secure';
        }
      }

      // Draw modern cyberpunk style HUD overlays
      this.drawProctorHUD(
        ctx,
        landmarks,
        this.state.gazeX,
        this.state.gazeY,
        this.state.gazeStatus,
      );
    }
  }

  // Draw a fainted, premium visual mesh
  drawFaintMesh(ctx, landmarks) {
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.25)';
    ctx.lineWidth = 0.5;

    // Draw silhouette contour
    const silhouetteIndices = [
      10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
      148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
    ];

    ctx.beginPath();
    for (let i = 0; i < silhouetteIndices.length; i++) {
      const pt = landmarks[silhouetteIndices[i]];
      const canvasX = pt.x * ctx.canvas.width;
      const canvasY = pt.y * ctx.canvas.height;
      if (i === 0) ctx.moveTo(canvasX, canvasY);
      else ctx.lineTo(canvasX, canvasY);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw eye boundaries
    const drawEye = (indices) => {
      ctx.beginPath();
      indices.forEach((idx, i) => {
        const pt = landmarks[idx];
        const canvasX = pt.x * ctx.canvas.width;
        const canvasY = pt.y * ctx.canvas.height;
        if (i === 0) ctx.moveTo(canvasX, canvasY);
        else ctx.lineTo(canvasX, canvasY);
      });
      ctx.closePath();
      ctx.stroke();
    };

    drawEye([33, 160, 158, 133, 153, 144]); // Left eye
    drawEye([362, 385, 387, 263, 373, 380]); // Right eye
  }

  drawProctorHUD(ctx, landmarks, gazeX, gazeY, status) {
    const primaryColor =
      status === 'secure' ? '#10b981' : status === 'warning' ? '#f59e0b' : '#ef4444';
    const glowColor =
      status === 'secure'
        ? 'rgba(16, 185, 129, 0.2)'
        : status === 'warning'
          ? 'rgba(245, 158, 11, 0.2)'
          : 'rgba(239, 68, 68, 0.3)';

    // 1. Draw a fainted mesh for a rich aesthetic
    this.drawFaintMesh(ctx, landmarks);

    // 2. Draw Eye Bounding Boxes & Iris Centers
    const leftIris = landmarks[468];
    const rightIris = landmarks[473];

    ctx.fillStyle = primaryColor;
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 1;

    // Draw left iris center point
    ctx.beginPath();
    ctx.arc(leftIris.x * ctx.canvas.width, leftIris.y * ctx.canvas.height, 2, 0, 2 * Math.PI);
    ctx.fill();

    // Draw right iris center point
    ctx.beginPath();
    ctx.arc(rightIris.x * ctx.canvas.width, rightIris.y * ctx.canvas.height, 2, 0, 2 * Math.PI);
    ctx.fill();

    // 3. Draw a modern gaze-tracking HUD crosshair in top right corner
    const hudSize = 70;
    const hudX = ctx.canvas.width - hudSize - 20;
    const hudY = hudSize + 20;

    // HUD background ring
    ctx.beginPath();
    ctx.arc(hudX, hudY, hudSize - 20, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    // Crosshair axes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(hudX - hudSize + 25, hudY);
    ctx.lineTo(hudX + hudSize - 25, hudY);
    ctx.moveTo(hudX, hudY - hudSize + 25);
    ctx.lineTo(hudX, hudY + hudSize - 25);
    ctx.stroke();

    // Safe boundary circle
    ctx.beginPath();
    ctx.arc(hudX, hudY, 15, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.stroke();

    // Gaze indicator dot (scaled gaze coordinates)
    const targetX = hudX + gazeX * 0.8;
    const targetY = hudY + gazeY * 0.8;

    // Glow ring behind gaze dot
    ctx.beginPath();
    ctx.arc(targetX, targetY, 6, 0, 2 * Math.PI);
    ctx.fillStyle = glowColor;
    ctx.fill();

    // Center gaze dot
    ctx.beginPath();
    ctx.arc(targetX, targetY, 3, 0, 2 * Math.PI);
    ctx.fillStyle = primaryColor;
    ctx.fill();

    // Connect center of crosshair to gaze dot with a thin laser line
    ctx.beginPath();
    ctx.moveTo(hudX, hudY);
    ctx.lineTo(targetX, targetY);
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // HUD title text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = "bold 9px 'JetBrains Mono', monospace";
    ctx.fillText('GAZE RADAR', hudX - 25, hudY + hudSize - 7);
  }

  drawCalibrationHUD(ctx) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.font = "bold 13px 'JetBrains Mono', monospace";
    ctx.fillText('CALIBRATING... LOOK STRAIGHT', 20, 30);

    // Draw rotating calibration brackets on face
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;

    // Top-left
    ctx.beginPath();
    ctx.moveTo(40, 80);
    ctx.lineTo(40, 40);
    ctx.lineTo(80, 40);
    ctx.stroke();
    // Top-right
    ctx.beginPath();
    ctx.moveTo(w - 40, 80);
    ctx.lineTo(w - 40, 40);
    ctx.lineTo(w - 80, 40);
    ctx.stroke();
    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(40, h - 80);
    ctx.lineTo(40, h - 40);
    ctx.lineTo(80, h - 40);
    ctx.stroke();
    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(w - 40, h - 80);
    ctx.lineTo(w - 40, h - 40);
    ctx.lineTo(w - 80, h - 40);
    ctx.stroke();
  }

  drawStatusHUD(ctx, text, color) {
    ctx.fillStyle = color;
    ctx.font = "bold 14px 'Outfit', sans-serif";

    // Draw shadow background block
    ctx.fillStyle = 'rgba(10, 10, 10, 0.75)';
    ctx.fillRect(15, 15, ctx.measureText(text).width + 30, 26);

    // Draw text with accent bar
    ctx.fillStyle = color;
    ctx.fillRect(15, 15, 4, 26);
    ctx.fillText(text, 26, 33);
  }
}
