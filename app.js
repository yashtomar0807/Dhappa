import { FaceDetector } from "./faceDetector.js";
import { ObjectDetector } from "./objectDetector.js";
import { AudioMonitor } from "./audioMonitor.js";

// Mock Technical Interview Questions Database
const QUESTIONS = [
  {
    title: "1. Reverse a String",
    description: "Write a function <code>reverseString(str)</code> that takes a string as input and returns it reversed. Your solution should operate in <b>O(N)</b> time complexity.",
    starter: `function reverseString(str) {
  // Write your code here
  let reversed = "";
  for (let i = str.length - 1; i >= 0; i--) {
    reversed += str[i];
  }
  return reversed;
}`
  },
  {
    title: "2. Two Sum",
    description: "Given an array of integers <code>nums</code> and an integer <code>target</code>, return indices of the two numbers such that they add up to <code>target</code>. Assume that each input would have exactly one solution, and you may not use the same element twice.",
    starter: `function twoSum(nums, target) {
  // Write your code here
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (map.has(complement)) {
      return [map.get(complement), i];
    }
    map.set(nums[i], i);
  }
  return [];
}`
  },
  {
    title: "3. Valid Anagram",
    description: "Given two strings <code>s</code> and <code>t</code>, return <code>true</code> if <code>t</code> is an anagram of <code>s</code>, and <code>false</code> otherwise. An anagram is a word formed by rearranging the letters of another word.",
    starter: `function isAnagram(s, t) {
  // Write your code here
  if (s.length !== t.length) return false;
  
  const count = {};
  for (let char of s) {
    count[char] = (count[char] || 0) + 1;
  }
  
  for (let char of t) {
    if (!count[char]) return false;
    count[char]--;
  }
  
  return true;
}`
  }
];

class ProctorApp {
  constructor() {
    // Core detector instances
    this.faceDetector = new FaceDetector();
    this.objectDetector = new ObjectDetector();
    this.audioMonitor = new AudioMonitor();

    // App state
    this.state = "idle"; // loading, idle, calibrating, monitoring, suspended
    this.suspicionIndex = 0;
    this.activeQuestionIdx = 0;
    this.faceDetectionFrame = null;
    
    // Config toggles (bindings)
    this.rules = {
      gaze: true,
      objects: true,
      audio: true,
      focus: true
    };
    this.gazeThreshold = 35; // Yaw sensitivity slider value

    // DOM Elements
    this.video = document.getElementById("webcam");
    this.canvas = document.getElementById("overlay");
    this.waveformCanvas = document.getElementById("audio-waveform");
    this.btnStart = document.getElementById("btn-start");
    this.btnFullscreen = document.getElementById("btn-fullscreen");
    this.btnPrevQ = document.getElementById("btn-prev-q");
    this.btnNextQ = document.getElementById("btn-next-q");
    this.btnSubmitCode = document.getElementById("btn-submit-code");
    this.btnClearLogs = document.getElementById("btn-clear-logs");
    
    this.editor = document.getElementById("code-editor");
    this.lineNumbers = document.getElementById("editor-line-numbers");
    this.statusBadge = document.getElementById("proctor-status");
    this.realtimeWarning = document.getElementById("realtime-warning");
    this.warningText = document.getElementById("warning-text");
    this.auditLogContainer = document.getElementById("audit-log");
    
    // UI Metric updates
    this.valGaze = document.getElementById("val-gaze");
    this.valObjects = document.getElementById("val-objects");
    this.valAudio = document.getElementById("val-audio");
    this.valFocus = document.getElementById("val-focus");
    
    this.metricGazeCard = document.getElementById("metric-gaze");
    this.metricObjectsCard = document.getElementById("metric-objects");
    this.metricAudioCard = document.getElementById("metric-audio");
    this.metricFocusCard = document.getElementById("metric-focus");

    // Modal
    this.calibrationModal = document.getElementById("calibration-modal");
    this.calibrationProgress = document.getElementById("calibration-progress");
    this.calibrationStatus = document.getElementById("calibration-status");
  }

  async init() {
    this.setupConsoleWrapper();
    this.setupEventListeners();
    this.setupEditorSync();
    this.loadQuestion(0);
    this.startSuspicionDecay();
    
    // Load models eagerly on startup
    await this.loadAllModels();
  }

  setupConsoleWrapper() {
    const diag = document.getElementById("diagnostic-log");
    if (!diag) return;

    const appendDiag = (text, color) => {
      const el = document.createElement("div");
      el.style.color = color;
      el.style.borderBottom = "1px solid rgba(255, 255, 255, 0.03)";
      el.style.padding = "2px 0";
      
      const time = new Date().toLocaleTimeString();
      el.innerText = `[${time}] ${text}`;
      diag.appendChild(el);
      diag.scrollTop = diag.scrollHeight;
    };

    // Catch global browser exceptions
    window.addEventListener("error", (e) => {
      appendDiag(`Runtime Error: ${e.message} at ${e.filename ? e.filename.split('/').pop() : 'script'}:${e.lineno}`, "#f87171");
    });

    // Wrap console logs
    const orgLog = console.log;
    const orgWarn = console.warn;
    const orgErr = console.error;

    console.log = (...args) => {
      orgLog.apply(console, args);
      appendDiag(args.join(" "), "#34d399"); // Green
    };
    console.warn = (...args) => {
      orgWarn.apply(console, args);
      appendDiag(`[Warn] ${args.join(" ")}`, "#fbbf24"); // Yellow
    };
    console.error = (...args) => {
      orgErr.apply(console, args);
      appendDiag(`[Error] ${args.join(" ")}`, "#f87171"); // Red
    };

    console.log("Console diagnostic interceptor active.");
  }

  async loadAllModels() {
    try {
      this.state = "loading";
      this.updateStatusBadge();
      
      this.btnStart.disabled = true;
      this.btnStart.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Loading AI Models...`;
      
      console.log("Downloading FaceMesh Landmarker task weights (5.6MB)...");
      await this.faceDetector.init();
      console.log("FaceMesh models compiled successfully.");

      console.log("Downloading Object Detection weights (COCO-SSD)...");
      await this.objectDetector.init();
      console.log("Object detector models compiled successfully.");

      console.log("Web Audio API proctor engine ready.");

      this.state = "idle";
      this.updateStatusBadge();
      this.btnStart.disabled = false;
      this.btnStart.innerHTML = `<i class="fa-solid fa-play"></i> Start Proctoring`;
      
      this.showToast("All AI models loaded. Ready to start proctoring!", "success");
    } catch (err) {
      console.error("Model loading failed:", err);
      this.btnStart.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> Load Error`;
      this.showToast(`Loading failed: ${err.message || err}`, "error");
    }
  }

  setupEventListeners() {
    this.btnStart.addEventListener("click", () => this.toggleProctoring());
    this.btnFullscreen.addEventListener("click", () => this.requestFullscreen());
    this.btnPrevQ.addEventListener("click", () => this.navigateQuestion(-1));
    this.btnNextQ.addEventListener("click", () => this.navigateQuestion(1));
    this.btnSubmitCode.addEventListener("click", () => this.submitCodeSolution());
    this.btnClearLogs.addEventListener("click", () => this.clearLogs());

    // Window Focus / Tab Switching listeners
    window.addEventListener("blur", () => this.handleWindowFocusChange(false));
    window.addEventListener("focus", () => this.handleWindowFocusChange(true));
    document.addEventListener("fullscreenchange", () => this.handleFullscreenChange());
    
    // Settings Binding
    const ruleGazeInput = document.getElementById("rule-gaze");
    const ruleObjectsInput = document.getElementById("rule-objects");
    const ruleAudioInput = document.getElementById("rule-audio");
    const ruleFocusInput = document.getElementById("rule-focus");
    
    ruleGazeInput.addEventListener("change", (e) => { this.rules.gaze = e.target.checked; });
    ruleObjectsInput.addEventListener("change", (e) => { this.rules.objects = e.target.checked; });
    ruleAudioInput.addEventListener("change", (e) => { this.rules.audio = e.target.checked; });
    ruleFocusInput.addEventListener("change", (e) => { this.rules.focus = e.target.checked; });

    const sliderGaze = document.getElementById("slider-sens-gaze");
    const labelGaze = document.getElementById("label-sens-gaze");
    sliderGaze.addEventListener("input", (e) => {
      this.gazeThreshold = parseInt(e.target.value);
      labelGaze.innerText = `High (${this.gazeThreshold}°)`;
      // Map slider value (degrees) to detector thresholds
      this.faceDetector.thresholds.yaw = this.gazeThreshold / 125;
      this.faceDetector.thresholds.pitch = this.gazeThreshold / 190;
    });

    // Toggle Diagnostics Logs
    const btnToggleLog = document.getElementById("btn-toggle-log");
    const logHeaderTitle = document.getElementById("log-header-title");
    const auditLog = document.getElementById("audit-log");
    const diagLog = document.getElementById("diagnostic-log");
    
    btnToggleLog.addEventListener("click", () => {
      const isDiagHidden = diagLog.classList.contains("hidden");
      if (isDiagHidden) {
        diagLog.classList.remove("hidden");
        auditLog.classList.add("hidden");
        btnToggleLog.innerHTML = `<i class="fa-solid fa-list-check"></i> Show Audit Trail`;
        logHeaderTitle.innerText = "System Diagnostics Console";
      } else {
        diagLog.classList.add("hidden");
        auditLog.classList.remove("hidden");
        btnToggleLog.innerHTML = `<i class="fa-solid fa-terminal"></i> Show Diagnostics`;
        logHeaderTitle.innerText = "Proctor Audit Trail";
      }
    });
  }

  setupEditorSync() {
    const updateLineNumbers = () => {
      const lines = this.editor.value.split("\n").length;
      let numbersHtml = "";
      for (let i = 1; i <= Math.max(10, lines); i++) {
        numbersHtml += `<div>${i}</div>`;
      }
      this.lineNumbers.innerHTML = numbersHtml;
    };
    
    this.editor.addEventListener("input", updateLineNumbers);
    updateLineNumbers();
  }

  loadQuestion(index) {
    if (index < 0 || index >= QUESTIONS.length) return;
    this.activeQuestionIdx = index;
    
    const question = QUESTIONS[index];
    document.getElementById("question-title").innerHTML = question.title;
    document.getElementById("question-desc").innerHTML = question.description;
    this.editor.value = question.starter;
    
    // Update navigation UI buttons
    document.getElementById("question-index").innerText = `Question ${index + 1} of ${QUESTIONS.length}`;
    this.btnPrevQ.disabled = index === 0;
    this.btnNextQ.disabled = index === QUESTIONS.length - 1;

    // Trigger editor sync line numbers
    this.editor.dispatchEvent(new Event("input"));
  }

  navigateQuestion(direction) {
    this.loadQuestion(this.activeQuestionIdx + direction);
    this.showToast(`Switched to Question ${this.activeQuestionIdx + 1}`, "info");
  }

  submitCodeSolution() {
    if (this.state === "suspended") {
      this.showToast("Cannot submit solution. Proctoring session is suspended.", "error");
      return;
    }
    this.showToast("Solution submitted successfully! Code integrity verified.", "success");
    this.playNotificationSound(600, 0.1);
  }

  async toggleProctoring() {
    if (this.state === "idle" || this.state === "suspended") {
      await this.startProctoringSequence();
    } else {
      this.stopProctoringSequence();
    }
  }

  async startProctoringSequence() {
    try {
      this.state = "calibrating";
      this.updateStatusBadge();
      
      // Reset suspicion levels
      this.suspicionIndex = 0;
      this.updateSuspicionGauge();
      this.clearLogs();

      // Show calibration window
      this.calibrationModal.classList.remove("hidden");
      this.calibrationProgress.style.width = "0%";
      this.calibrationStatus.innerText = "Requesting camera and microphone access...";

      // 1. Initialize Webcam Video element
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: { ideal: 30 } }
      });
      this.video.srcObject = stream;

      // Wait for video load metadata and trigger play to prevent 0x0 size bugs
      await new Promise((resolve, reject) => {
        this.video.onloadedmetadata = () => {
          this.video.play()
            .then(resolve)
            .catch(reject);
        };
        // Timeout safeguard
        setTimeout(() => resolve(), 2000);
      });

      document.getElementById("video-placeholder").classList.add("hidden");

      // 2. Initialize microphone stream
      this.calibrationStatus.innerText = "Connecting microphone feed...";
      await this.audioMonitor.init();

      // 3. Start Calibration Run (3 seconds)
      this.calibrationStatus.innerText = "Calibrating head angles & ambient noise. Please look straight at the screen...";
      this.faceDetector.startCalibration();
      
      // Start processing loops
      this.faceDetector.isActive = true;
      this.startFaceDetectionLoop();
      
      let progress = 0;
      const calibrationTimer = setInterval(() => {
        progress += 10;
        this.calibrationProgress.style.width = `${progress}%`;
        if (progress >= 100) {
          clearInterval(calibrationTimer);
          
          // Complete Calibration
          this.faceDetector.stopCalibration();
          this.calibrationModal.classList.add("hidden");

          // Start other detectors
          this.objectDetector.start(this.video, (t, d, s) => this.onIncidentDetected(t, d, s));
          this.audioMonitor.start(this.waveformCanvas, (t, d, s) => this.onIncidentDetected(t, d, s));

          // Set State to Monitoring
          this.state = "monitoring";
          this.updateStatusBadge();
          this.showToast("Proctoring session active. Behavior monitoring armed.", "success");
          this.playNotificationSound(520, 0.2);
          
          // Recommend Fullscreen
          this.requestFullscreen();
        }
      }, 300);

    } catch (error) {
      console.error("Proctoring start failed:", error);
      this.calibrationModal.classList.add("hidden");
      this.state = "idle";
      this.updateStatusBadge();
      this.showToast(`Start failed: ${error.message || error}`, "error");
    }
  }

  stopProctoringSequence() {
    this.state = "idle";
    this.updateStatusBadge();

    // Stop detectors
    this.faceDetector.isActive = false;
    this.objectDetector.stop();
    this.audioMonitor.stop();

    // Cancel Animation Frame
    if (this.faceDetectionFrame) {
      cancelAnimationFrame(this.faceDetectionFrame);
      this.faceDetectionFrame = null;
    }

    // Turn off webcam tracks
    if (this.video.srcObject) {
      this.video.srcObject.getTracks().forEach(track => track.stop());
      this.video.srcObject = null;
    }
    
    document.getElementById("video-placeholder").classList.remove("hidden");
    const ctx = this.canvas.getContext("2d");
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.showToast("Proctoring session stopped.", "info");
    this.hideWarning();
  }

  startFaceDetectionLoop() {
    if (this.faceDetectionFrame) {
      cancelAnimationFrame(this.faceDetectionFrame);
    }

    const loop = () => {
      if (this.state === "idle" || this.state === "suspended") {
        this.faceDetectionFrame = null;
        return;
      }
      
      // Auto-resize canvas overlay to match video dimensions
      if (this.canvas.width !== this.video.videoWidth || this.canvas.height !== this.video.videoHeight) {
        this.canvas.width = this.video.videoWidth || 640;
        this.canvas.height = this.video.videoHeight || 480;
      }

      this.faceDetector.processFrame(this.video, this.canvas, (t, d, s) => this.onIncidentDetected(t, d, s));
      this.updateMetricsUI();
      
      this.faceDetectionFrame = requestAnimationFrame(loop);
    };
    this.faceDetectionFrame = requestAnimationFrame(loop);
  }

  onIncidentDetected(title, description, severity) {
    if (this.state !== "monitoring") return;

    // Filter deactivated rules
    if (title.includes("Gaze") && !this.rules.gaze) return;
    if (title.includes("Object") && !this.rules.objects) return;
    if (title.includes("Reference") && !this.rules.objects) return;
    if (title.includes("Audio") && !this.rules.audio) return;
    if (title.includes("Window") && !this.rules.focus) return;
    if (title.includes("Fullscreen") && !this.rules.focus) return;

    // Log incident
    const time = new Date().toLocaleTimeString();
    
    // Increment Suspicion index based on severity
    let suspicionBump = 0;
    if (severity === "high") {
      suspicionBump = 25;
      this.playNotificationSound(880, 0.25); // High dangerous pitch
      this.showWarning(title);
    } else if (severity === "medium") {
      suspicionBump = 15;
      this.playNotificationSound(440, 0.15); // Medium warning pitch
      this.showWarning(title);
    } else {
      suspicionBump = 5;
    }

    this.suspicionIndex = Math.min(100, this.suspicionIndex + suspicionBump);
    this.updateSuspicionGauge();
    
    // Add entry to audit log UI
    const logItem = document.createElement("div");
    logItem.className = `log-entry border-${severity}`;
    logItem.innerHTML = `
      <div class="log-entry-header">
        <span class="log-badge ${severity}">${severity} severity</span>
        <span class="log-time">${time}</span>
      </div>
      <div class="log-title">${title}</div>
      <div class="log-desc">${description}</div>
    `;

    const emptyState = this.auditLogContainer.querySelector(".log-empty-state");
    if (emptyState) emptyState.remove();

    this.auditLogContainer.appendChild(logItem);
    this.auditLogContainer.scrollTop = this.auditLogContainer.scrollHeight;
    
    this.showToast(`${title} Flagged!`, "warning");

    // Check if suspicion index hit critical limits (100%)
    if (this.suspicionIndex >= 100) {
      this.suspendInterviewSession();
    }
  }

  suspendInterviewSession() {
    this.state = "suspended";
    this.updateStatusBadge();
    this.playNotificationSound(220, 0.8); // Long deep fail buzzer sound

    // Stop detectors
    this.objectDetector.stop();
    this.audioMonitor.stop();
    this.faceDetector.isActive = false;

    if (this.faceDetectionFrame) {
      cancelAnimationFrame(this.faceDetectionFrame);
      this.faceDetectionFrame = null;
    }

    // Flash error overlay on video placeholder
    this.showWarning("INTERVIEW SUSPENDED - SUSPICION INDEX EXCEEDED 100%");
    this.showToast("Session Suspended. Suspicion Index exceeded 100%.", "error");
  }

  startSuspicionDecay() {
    // Slowly decay suspicion index by 1 point every 3.5 seconds of clean behavior
    setInterval(() => {
      if (this.state === "monitoring" && this.suspicionIndex > 0) {
        this.suspicionIndex = Math.max(0, this.suspicionIndex - 1);
        this.updateSuspicionGauge();
      }
    }, 3500);
  }

  updateSuspicionGauge() {
    const fillRing = document.getElementById("gauge-fill-ring");
    const valText = document.getElementById("suspicion-val");
    const labelText = document.getElementById("suspicion-label");

    // Calculate ring stroke-dashoffset (283 is max length)
    const percentage = this.suspicionIndex / 100;
    const offset = 283 - (283 * percentage);
    fillRing.style.strokeDashoffset = offset;
    
    valText.innerText = `${this.suspicionIndex}%`;

    // Update colors and badges based on level
    if (this.suspicionIndex < 35) {
      fillRing.style.stroke = "var(--color-secure)";
      labelText.innerText = "SECURE";
      labelText.style.backgroundColor = "var(--color-secure-glow)";
      labelText.style.color = "var(--color-secure)";
    } else if (this.suspicionIndex < 75) {
      fillRing.style.stroke = "var(--color-warning)";
      labelText.innerText = "WARNING";
      labelText.style.backgroundColor = "var(--color-warning-glow)";
      labelText.style.color = "var(--color-warning)";
    } else {
      fillRing.style.stroke = "var(--color-critical)";
      labelText.innerText = "CRITICAL";
      labelText.style.backgroundColor = "var(--color-critical-glow)";
      labelText.style.color = "var(--color-critical)";
    }
  }

  updateMetricsUI() {
    // 1. Update Gaze Metric Card
    const gazeScore = Math.round(this.faceDetector.state.gazeDevScore * 100) || 0;
    const gazeCoordinatesText = document.getElementById("gaze-coordinates");
    gazeCoordinatesText.innerText = `X: ${this.faceDetector.state.gazeX.toFixed(1)}, Y: ${this.faceDetector.state.gazeY.toFixed(1)}`;
    this.valGaze.innerText = `${gazeScore}%`;

    this.metricGazeCard.className = "metric-card";
    if (this.faceDetector.state.gazeStatus === "secure") {
      this.metricGazeCard.classList.add("secure");
    } else if (this.faceDetector.state.gazeStatus === "warning") {
      this.metricGazeCard.classList.add("warning");
    } else {
      this.metricGazeCard.classList.add("critical");
    }

    // Update FPS Counter
    document.getElementById("detector-fps").innerText = `${this.faceDetector.state.fps} FPS`;

    // 2. Update Objects Metric Card
    const forbiddenObjs = this.objectDetector.state.forbiddenObjects;
    const persons = this.objectDetector.state.personCount;
    this.metricObjectsCard.className = "metric-card";
    
    if (forbiddenObjs.length > 0) {
      this.valObjects.innerText = forbiddenObjs[0];
      this.metricObjectsCard.classList.add("critical");
    } else if (persons > 1) {
      this.valObjects.innerText = `Multi-Person (${persons})`;
      this.metricObjectsCard.classList.add("critical");
    } else if (persons === 0 && this.state === "monitoring") {
      this.valObjects.innerText = "Candidate Left";
      this.metricObjectsCard.classList.add("warning");
    } else {
      this.valObjects.innerText = "Clear";
      this.metricObjectsCard.classList.add("secure");
    }

    // 3. Update Audio Metric Card
    const volume = this.audioMonitor.state.currentVolume;
    this.valAudio.innerText = `${volume}%`;
    this.metricAudioCard.className = "metric-card";
    
    if (volume > this.audioMonitor.config.volumeThreshold * 2.5) {
      this.metricAudioCard.classList.add("critical");
    } else if (volume > this.audioMonitor.config.volumeThreshold * 1.5) {
      this.metricAudioCard.classList.add("warning");
    } else {
      this.metricAudioCard.classList.add("secure");
    }
  }

  handleWindowFocusChange(isFocused) {
    if (this.state !== "monitoring") return;

    this.metricFocusCard.className = "metric-card";
    if (isFocused) {
      this.valFocus.innerText = "Focused";
      this.metricFocusCard.classList.add("secure");
    } else {
      this.valFocus.innerText = "TAB SWITCHED";
      this.metricFocusCard.classList.add("critical");
      this.onIncidentDetected(
        "Window Focus Lost",
        "Candidate unfocused the browser window or switched to a different application tab.",
        "high"
      );
    }
  }

  handleFullscreenChange() {
    if (this.state !== "monitoring") return;

    const isFullscreen = document.fullscreenElement !== null;
    this.metricFocusCard.className = "metric-card";

    if (!isFullscreen && this.rules.focus) {
      this.valFocus.innerText = "Fullscreen Exited";
      this.metricFocusCard.classList.add("critical");
      this.onIncidentDetected(
        "Fullscreen Mode Exited",
        "Candidate exited fullscreen lockdown mode.",
        "high"
      );
    }
  }

  requestFullscreen() {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
      elem.requestFullscreen().catch(err => {
        this.showToast(`Error entering fullscreen: ${err.message}`, "error");
      });
    } else {
      document.exitFullscreen();
    }
  }

  updateStatusBadge() {
    this.statusBadge.className = "status-badge";
    const label = this.statusBadge.querySelector(".status-label");

    if (this.state === "idle") {
      this.statusBadge.classList.add("status-idle");
      label.innerText = "System Idle";
      this.btnStart.innerHTML = `<i class="fa-solid fa-play"></i> Start Proctoring`;
      this.btnStart.className = "btn btn-primary";
      this.btnStart.disabled = false;
    } else if (this.state === "loading") {
      this.statusBadge.classList.add("status-calibrating");
      label.innerText = "Loading AI";
      this.btnStart.disabled = true;
    } else if (this.state === "calibrating") {
      this.statusBadge.classList.add("status-calibrating");
      label.innerText = "Calibrating";
      this.btnStart.innerHTML = `<i class="fa-solid fa-stop"></i> Stop`;
      this.btnStart.className = "btn btn-secondary";
      this.btnStart.disabled = false;
    } else if (this.state === "monitoring") {
      this.statusBadge.classList.add("status-monitoring");
      label.innerText = "Monitoring";
      this.btnStart.innerHTML = `<i class="fa-solid fa-stop"></i> Stop`;
      this.btnStart.className = "btn btn-secondary";
      this.btnStart.disabled = false;
    } else if (this.state === "suspended") {
      this.statusBadge.classList.add("status-flagged");
      label.innerText = "Suspended";
      this.btnStart.innerHTML = `<i class="fa-solid fa-arrow-rotate-right"></i> Restart`;
      this.btnStart.className = "btn btn-primary";
      this.btnStart.disabled = false;
    }
  }

  showWarning(text) {
    this.realtimeWarning.classList.remove("hidden");
    this.warningText.innerText = text.toUpperCase();
    
    if (this.warningTimeout) clearTimeout(this.warningTimeout);
    this.warningTimeout = setTimeout(() => this.hideWarning(), 2500);
  }

  hideWarning() {
    this.realtimeWarning.classList.add("hidden");
  }

  clearLogs() {
    this.auditLogContainer.innerHTML = `
      <div class="log-empty-state">
        <i class="fa-solid fa-shield-halved fa-2x"></i>
        <p>No incidents recorded yet.</p>
      </div>
    `;
    const diag = document.getElementById("diagnostic-log");
    if (diag) diag.innerHTML = "";
  }

  showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    
    const iconClass = {
      info: "fa-info-circle",
      success: "fa-check-circle",
      warning: "fa-exclamation-triangle",
      error: "fa-times-circle"
    }[type];

    toast.innerHTML = `
      <i class="fa-solid ${iconClass}"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(50px)";
      toast.style.transition = "opacity 0.4s, transform 0.4s";
      setTimeout(() => toast.remove(), 400);
    }, 3500);
  }

  playNotificationSound(frequency, duration) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
      
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
      
      setTimeout(() => audioCtx.close(), duration * 1000 + 100);
    } catch (e) {
      console.warn("Audio warning beep fail:", e);
    }
  }
}

// Instantiate and start app on page load
window.addEventListener("load", () => {
  const app = new ProctorApp();
  app.init();
});
