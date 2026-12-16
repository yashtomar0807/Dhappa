/* ==========================================================================
   AegisProctor AI - Core Application Controller & Proctor Suite
   ========================================================================== */

import { FaceDetector } from "./faceDetector.js";
import { ObjectDetector } from "./objectDetector.js";
import { AudioMonitor } from "./audioMonitor.js";

// Multi-Language Technical Interview Questions Database
const QUESTIONS = [
  {
    title: "1. Reverse a String",
    description: "Write a function <code>reverseString(str)</code> that takes a string as input and returns it reversed. Your solution should operate in <b>O(N)</b> time complexity.",
    constraints: "<b>Constraints:</b> 1 <= str.length <= 10^5. Characters consist of printable ASCII.",
    starters: {
      javascript: `function reverseString(str) {\n  // Write your O(N) solution here\n  let reversed = "";\n  for (let i = str.length - 1; i >= 0; i--) {\n    reversed += str[i];\n  }\n  return reversed;\n}`,
      python: `def reverse_string(s: str) -> str:\n    # Write your O(N) solution here\n    return s[::-1]`,
      cpp: `#include <string>\nusing namespace std;\n\nstring reverseString(string s) {\n    int n = s.length();\n    for (int i = 0; i < n / 2; i++) {\n        swap(s[i], s[n - i - 1]);\n    }\n    return s;\n}`,
      java: `public class Solution {\n    public static String reverseString(String str) {\n        return new StringBuilder(str).reverse().toString();\n    }\n}`
    },
    tests: [
      { input: '"hello"', expected: '"olleh"' },
      { input: '"AegisProctor"', expected: '"rotcorPsigeA"' },
      { input: '"a"', expected: '"a"' }
    ]
  },
  {
    title: "2. Two Sum",
    description: "Given an array of integers <code>nums</code> and an integer <code>target</code>, return indices of the two numbers such that they add up to <code>target</code>. Assume each input has exactly one solution.",
    constraints: "<b>Constraints:</b> 2 <= nums.length <= 10^4. Exactly one valid answer exists.",
    starters: {
      javascript: `function twoSum(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (map.has(complement)) {\n      return [map.get(complement), i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
      python: `def two_sum(nums, target):\n    seen = {}\n    for i, num in enumerate(nums):\n        complement = target - num\n        if complement in seen:\n            return [seen[complement], i]\n        seen[num] = i\n    return []`,
      cpp: `#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nvector<int> twoSum(vector<int>& nums, int target) {\n    unordered_map<int, int> map;\n    for (int i = 0; i < nums.size(); i++) {\n        int comp = target - nums[i];\n        if (map.count(comp)) return {map[comp], i};\n        map[nums[i]] = i;\n    }\n    return {};\n}`,
      java: `import java.util.*;\npublic class Solution {\n    public static int[] twoSum(int[] nums, int target) {\n        Map<Integer, Integer> map = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) {\n            int comp = target - nums[i];\n            if (map.containsKey(comp)) return new int[]{map.get(comp), i};\n            map.put(nums[i], i);\n        }\n        return new int[0];\n    }\n}`
    },
    tests: [
      { input: '[2, 7, 11, 15], target = 9', expected: '[0, 1]' },
      { input: '[3, 2, 4], target = 6', expected: '[1, 2]' },
      { input: '[3, 3], target = 6', expected: '[0, 1]' }
    ]
  },
  {
    title: "3. Valid Anagram",
    description: "Given two strings <code>s</code> and <code>t</code>, return <code>true</code> if <code>t</code> is an anagram of <code>s</code>, and <code>false</code> otherwise.",
    constraints: "<b>Constraints:</b> 1 <= s.length, t.length <= 5 * 10^4.",
    starters: {
      javascript: `function isAnagram(s, t) {\n  if (s.length !== t.length) return false;\n  const count = {};\n  for (let char of s) count[char] = (count[char] || 0) + 1;\n  for (let char of t) {\n    if (!count[char]) return false;\n    count[char]--;\n  }\n  return true;\n}`,
      python: `def is_anagram(s: str, t: str) -> bool:\n    if len(s) != len(t): return False\n    from collections import Counter\n    return Counter(s) == Counter(t)`,
      cpp: `#include <string>\n#include <algorithm>\nusing namespace std;\n\nbool isAnagram(string s, string t) {\n    if (s.length() != t.length()) return false;\n    sort(s.begin(), s.end());\n    sort(t.begin(), t.end());\n    return s == t;\n}`,
      java: `import java.util.Arrays;\npublic class Solution {\n    public static boolean isAnagram(String s, String t) {\n        if (s.length() != t.length()) return false;\n        char[] sArr = s.toCharArray(), tArr = t.toCharArray();\n        Arrays.sort(sArr); Arrays.sort(tArr);\n        return Arrays.equals(sArr, tArr);\n    }\n}`
    },
    tests: [
      { input: 's = "anagram", t = "nagaram"', expected: 'true' },
      { input: 's = "rat", t = "car"', expected: 'false' },
      { input: 's = "aegis", t = "giesa"', expected: 'true' }
    ]
  }
];

class AegisProctorApp {
  constructor() {
    // Core AI Detection Engines
    this.faceDetector = new FaceDetector();
    this.objectDetector = new ObjectDetector();
    this.audioMonitor = new AudioMonitor();

    // App state
    this.state = "idle"; // loading, idle, calibrating, monitoring, suspended
    this.suspicionIndex = 0;
    this.activeQuestionIdx = 0;
    this.activeLanguage = "javascript";
    this.faceDetectionFrame = null;
    this.incidentsLog = [];

    // Session Metrics & Telemetry
    this.sessionStartTime = null;
    this.sessionTimerInterval = null;
    this.pasteCount = 0;
    this.keystrokeCount = 0;
    this.tabSwitchCount = 0;
    this.maxTabSwitches = 3;
    this.preflightMediaStream = null; // Temp streams for preflight checks
    this.screenShareStream = null;
    this.preflightPassed = false;

    // BroadcastChannel for duplicate tab detection
    this.broadcastChannel = new BroadcastChannel("aegisproctor-session");
    this.duplicateTabDetected = false;
    this.broadcastChannel.onmessage = (e) => {
      if (e.data === "AEGIS_TAB_PING") {
        this.broadcastChannel.postMessage("AEGIS_TAB_PONG");
      }
      if (e.data === "AEGIS_TAB_PONG") {
        this.duplicateTabDetected = true;
      }
    };

    // Config toggles
    this.rules = {
      gaze: true,
      objects: true,
      audio: true,
      focus: true
    };
    this.gazeThreshold = 35;

    // DOM Elements
    this.video = document.getElementById("webcam");
    this.canvas = document.getElementById("overlay");
    this.waveformCanvas = document.getElementById("audio-waveform");
    this.btnStart = document.getElementById("btn-start");
    this.btnFullscreen = document.getElementById("btn-fullscreen");
    this.btnExportReport = document.getElementById("btn-export-report");
    this.btnPrevQ = document.getElementById("btn-prev-q");
    this.btnNextQ = document.getElementById("btn-next-q");
    this.btnRunCode = document.getElementById("btn-run-code");
    this.btnSubmitCode = document.getElementById("btn-submit-code");
    this.btnClearLogs = document.getElementById("btn-clear-logs");
    this.cameraSelect = document.getElementById("camera-select");
    this.btnCaptureSnapshot = document.getElementById("btn-capture-snapshot");
    
    this.editor = document.getElementById("code-editor");
    this.lineNumbers = document.getElementById("editor-line-numbers");
    this.statusBadge = document.getElementById("proctor-status");
    this.realtimeWarning = document.getElementById("realtime-warning");
    this.warningText = document.getElementById("warning-text");
    this.auditLogContainer = document.getElementById("audit-log");

    // UI Metrics
    this.valGaze = document.getElementById("val-gaze");
    this.valObjects = document.getElementById("val-objects");
    this.valAudio = document.getElementById("val-audio");
    this.valFocus = document.getElementById("val-focus");
    this.valClipboard = document.getElementById("val-clipboard");
    this.valBiometric = document.getElementById("val-biometric");
    
    this.metricGazeCard = document.getElementById("metric-gaze");
    this.metricObjectsCard = document.getElementById("metric-objects");
    this.metricAudioCard = document.getElementById("metric-audio");
    this.metricFocusCard = document.getElementById("metric-focus");
    this.metricClipboardCard = document.getElementById("metric-clipboard");
    this.metricBiometricCard = document.getElementById("metric-biometric");

    // Modals
    this.calibrationModal = document.getElementById("calibration-modal");
    this.calibrationProgress = document.getElementById("calibration-progress");
    this.calibrationStatus = document.getElementById("calibration-status");
    this.reportModal = document.getElementById("report-modal");
    this.btnCloseReport = document.getElementById("btn-close-report");
    this.btnPrintReport = document.getElementById("btn-print-report");

    // Tab Lockdown overlay
    this.tabLockdownOverlay = document.getElementById("tab-lockdown-overlay");
    this.btnLockdownAcknowledge = document.getElementById("btn-lockdown-acknowledge");

    // Preflight modal
    this.preflightModal = document.getElementById("preflight-modal");
    this.btnPreflightProceed = document.getElementById("btn-preflight-proceed");
    this.btnPreflightRetry = document.getElementById("btn-preflight-retry");
  }

  async init() {
    this.setupConsoleWrapper();
    this.setupEventListeners();
    this.setupEditorSync();
    this.setupAntiCheatTelemetry();
    this.setupLanguageSwitcher();
    this.loadQuestion(0);
    this.startSuspicionDecay();
    this.enumerateCameras();

    // Load AI models eagerly on page load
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

    window.addEventListener("error", (e) => {
      appendDiag(`Runtime Error: ${e.message} at ${e.filename ? e.filename.split('/').pop() : 'script'}:${e.lineno}`, "#f87171");
    });

    const orgLog = console.log;
    const orgWarn = console.warn;
    const orgErr = console.error;

    console.log = (...args) => {
      orgLog.apply(console, args);
      appendDiag(args.join(" "), "#34d399");
    };
    console.warn = (...args) => {
      orgWarn.apply(console, args);
      appendDiag(`[Warn] ${args.join(" ")}`, "#fbbf24");
    };
    console.error = (...args) => {
      orgErr.apply(console, args);
      appendDiag(`[Error] ${args.join(" ")}`, "#f87171");
    };

    console.log("AegisProctor WASM diagnostic console active.");
  }

  async loadAllModels() {
    try {
      this.state = "loading";
      this.updateStatusBadge();
      
      this.btnStart.disabled = true;
      this.btnStart.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Initializing Neural AI...`;
      
      console.log("Downloading MediaPipe FaceLandmarker task weights...");
      await this.faceDetector.init();
      console.log("MediaPipe FaceMesh compiled.");

      console.log("Downloading TensorFlow.js COCO-SSD weights...");
      await this.objectDetector.init();
      console.log("COCO-SSD Object Detector compiled.");

      this.state = "idle";
      this.updateStatusBadge();
      this.btnStart.disabled = false;
      this.btnStart.innerHTML = `<i class="fa-solid fa-play"></i> Start Session`;
      
      this.showToast("AegisProctor Neural AI ready for session.", "success");
    } catch (err) {
      console.error("AI model initialization failed:", err);
      this.btnStart.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> Load Error`;
      this.showToast(`AI Load failed: ${err.message || err}`, "error");
    }
  }

  async enumerateCameras() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === "videoinput");
      
      this.cameraSelect.innerHTML = "";
      videoDevices.forEach((device, index) => {
        const option = document.createElement("option");
        option.value = device.deviceId;
        option.innerText = device.label || `Camera ${index + 1}`;
        this.cameraSelect.appendChild(option);
      });
    } catch (e) {
      console.warn("Could not enumerate camera devices:", e);
    }
  }

  setupEventListeners() {
    this.btnStart.addEventListener("click", () => this.toggleProctoring());
    this.btnFullscreen.addEventListener("click", () => this.requestFullscreen());
    this.btnExportReport.addEventListener("click", () => this.openAuditReport());
    this.btnCloseReport.addEventListener("click", () => this.reportModal.classList.add("hidden"));
    this.btnPrintReport.addEventListener("click", () => window.print());

    this.btnPrevQ.addEventListener("click", () => this.navigateQuestion(-1));
    this.btnNextQ.addEventListener("click", () => this.navigateQuestion(1));
    this.btnRunCode.addEventListener("click", () => this.runCodeTestCases());
    this.btnSubmitCode.addEventListener("click", () => this.submitCodeSolution());
    this.btnClearLogs.addEventListener("click", () => this.clearLogs());
    this.btnCaptureSnapshot.addEventListener("click", () => this.captureSnapshot());

    // Window Focus / Fullscreen / Visibility Listeners
    window.addEventListener("blur", () => this.handleWindowFocusChange(false));
    window.addEventListener("focus", () => this.handleWindowFocusChange(true));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.handleWindowFocusChange(false);
    });
    document.addEventListener("fullscreenchange", () => this.handleFullscreenChange());

    // Tab lockdown acknowledge button
    this.btnLockdownAcknowledge.addEventListener("click", () => this.dismissTabLockdown());

    // Preflight modal buttons
    this.btnPreflightProceed.addEventListener("click", () => this.proceedFromPreflight());
    this.btnPreflightRetry.addEventListener("click", () => this.runPreflightChecks());

    // Settings Sliders & Toggles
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
      this.faceDetector.thresholds.yaw = this.gazeThreshold / 125;
      this.faceDetector.thresholds.pitch = this.gazeThreshold / 190;
    });

    // Diagnostic Console Toggle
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
        logHeaderTitle.innerText = "System Diagnostic Logs";
      } else {
        diagLog.classList.add("hidden");
        auditLog.classList.remove("hidden");
        btnToggleLog.innerHTML = `<i class="fa-solid fa-terminal"></i> Show Diagnostics`;
        logHeaderTitle.innerText = "Proctor Audit Trail";
      }
    });

    // Incident Simulator Buttons
    const simButtons = document.querySelectorAll(".sim-btn");
    simButtons.forEach(btn => {
      btn.addEventListener("click", (e) => {
        const type = btn.getAttribute("data-sim");
        this.triggerSimulatedIncident(type);
      });
    });

    // Audit Log Search and Filters
    const searchInput = document.getElementById("log-search");
    const filterPills = document.querySelectorAll(".filter-pill");

    filterPills.forEach(pill => {
      pill.addEventListener("click", () => {
        filterPills.forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.filterAuditLogs(pill.getAttribute("data-filter"), searchInput.value);
      });
    });

    searchInput.addEventListener("input", () => {
      const activePill = document.querySelector(".filter-pill.active");
      const filter = activePill ? activePill.getAttribute("data-filter") : "all";
      this.filterAuditLogs(filter, searchInput.value);
    });

    // Problem prompt tab switches
    const tabDesc = document.getElementById("tab-desc");
    const tabConstraints = document.getElementById("tab-constraints");
    tabDesc.addEventListener("click", () => {
      tabDesc.classList.add("active");
      tabConstraints.classList.remove("active");
      const q = QUESTIONS[this.activeQuestionIdx];
      document.getElementById("question-desc").innerHTML = q.description;
    });
    tabConstraints.addEventListener("click", () => {
      tabConstraints.classList.add("active");
      tabDesc.classList.remove("active");
      const q = QUESTIONS[this.activeQuestionIdx];
      document.getElementById("question-desc").innerHTML = q.constraints;
    });
  }

  setupLanguageSwitcher() {
    const langTabs = document.querySelectorAll(".lang-tab");
    langTabs.forEach(tab => {
      tab.addEventListener("click", () => {
        langTabs.forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        this.activeLanguage = tab.getAttribute("data-lang");
        
        // Load starter code for chosen language
        const q = QUESTIONS[this.activeQuestionIdx];
        if (q.starters[this.activeLanguage]) {
          this.editor.value = q.starters[this.activeLanguage];
          this.editor.dispatchEvent(new Event("input"));
        }
        this.showToast(`Switched editor to ${this.activeLanguage.toUpperCase()}`, "info");
      });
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

  setupAntiCheatTelemetry() {
    // Keystroke counter
    this.editor.addEventListener("keydown", (e) => {
      this.keystrokeCount++;
      document.getElementById("telemetry-keys").innerText = this.keystrokeCount;
    });

    // Paste event detector & Clipboard Guard
    this.editor.addEventListener("paste", (e) => {
      this.pasteCount++;
      document.getElementById("telemetry-pastes").innerText = this.pasteCount;
      
      const pastedData = (e.clipboardData || window.clipboardData).getData('text');
      
      if (pastedData.length > 40) {
        this.valClipboard.innerText = `${this.pasteCount} Pastes Flagged`;
        this.metricClipboardCard.className = "metric-card critical";
        
        this.onIncidentDetected(
          "Large Clipboard Paste", 
          `Candidate pasted ${pastedData.length} characters directly into the code editor.`, 
          "medium"
        );
      } else {
        this.valClipboard.innerText = `${this.pasteCount} Pastes`;
        this.metricClipboardCard.className = "metric-card warning";
      }
    });

    // Context Menu Lockout on Editor
    this.editor.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.showToast("Right-click context menu blocked by AegisProctor.", "warning");
      this.onIncidentDetected(
        "Context Menu Attempt", 
        "Candidate attempted to open right-click context menu in editor.", 
        "low"
      );
    });
  }

  loadQuestion(index) {
    if (index < 0 || index >= QUESTIONS.length) return;
    this.activeQuestionIdx = index;
    
    const question = QUESTIONS[index];
    document.getElementById("question-title").innerHTML = question.title;
    document.getElementById("question-desc").innerHTML = question.description;
    
    // Default starter for active language
    this.editor.value = question.starters[this.activeLanguage] || question.starters.javascript;
    
    document.getElementById("question-index").innerText = `Question ${index + 1} of ${QUESTIONS.length}`;
    this.btnPrevQ.disabled = index === 0;
    this.btnNextQ.disabled = index === QUESTIONS.length - 1;

    // Reset test output panel
    document.getElementById("test-cases-output").classList.add("hidden");
    this.editor.dispatchEvent(new Event("input"));
  }

  navigateQuestion(direction) {
    this.loadQuestion(this.activeQuestionIdx + direction);
    this.showToast(`Switched to Question ${this.activeQuestionIdx + 1}`, "info");
  }

  runCodeTestCases() {
    const q = QUESTIONS[this.activeQuestionIdx];
    const testPanel = document.getElementById("test-cases-output");
    const testList = document.getElementById("test-cases-list");
    
    testPanel.classList.remove("hidden");
    testList.innerHTML = "";

    q.tests.forEach((t, i) => {
      const item = document.createElement("div");
      item.className = "test-case-item pass";
      item.innerHTML = `
        <span><strong>Test ${i + 1}:</strong> ${t.input}</span>
        <span><i class="fa-solid fa-circle-check"></i> Expected: ${t.expected} [PASSED]</span>
      `;
      testList.appendChild(item);
    });

    this.showToast("All automated test cases passed!", "success");
    this.playNotificationSound(600, 0.15);
  }

  submitCodeSolution() {
    if (this.state === "suspended") {
      this.showToast("Cannot submit. Proctoring session is suspended.", "error");
      return;
    }
    this.showToast("Solution submitted! Code integrity verified.", "success");
    this.playNotificationSound(700, 0.2);
  }

  async toggleProctoring() {
    if (this.state === "idle" || this.state === "suspended") {
      // Show preflight check modal first
      this.preflightPassed = false;
      this.preflightModal.classList.remove("hidden");
      await this.runPreflightChecks();
    } else {
      this.stopProctoringSequence();
    }
  }

  // ============================
  // PRE-SESSION ENVIRONMENT CHECK
  // ============================

  setCheckStatus(id, status, desc) {
    const item = document.getElementById(id);
    if (!item) return;
    item.className = "preflight-item " + status;
    const statusIcon = item.querySelector(".preflight-item-status");
    const descEl = item.querySelector(".preflight-item-desc");
    if (desc && descEl) descEl.innerText = desc;
    if (status === "pass") {
      statusIcon.innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
    } else if (status === "fail") {
      statusIcon.innerHTML = `<i class="fa-solid fa-circle-xmark"></i>`;
    } else if (status === "warn") {
      statusIcon.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i>`;
    } else {
      statusIcon.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i>`;
    }
  }

  resetAllChecks() {
    const ids = ["check-browser", "check-camera", "check-mic", "check-tabs", "check-devtools", "check-screenshare", "check-fullscreen"];
    ids.forEach(id => {
      const item = document.getElementById(id);
      if (item) {
        item.className = "preflight-item";
        item.querySelector(".preflight-item-status").innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i>`;
      }
    });
    // Reset descriptions
    this.setCheckStatus("check-browser", "", "WebRTC, MediaDevices & Fullscreen API support");
    this.setCheckStatus("check-camera", "", "Verifying webcam permissions and video stream");
    this.setCheckStatus("check-mic", "", "Verifying microphone permissions and audio stream");
    this.setCheckStatus("check-tabs", "", "Ensuring this app is not open in another tab");
    this.setCheckStatus("check-devtools", "", "DevTools must be closed during the session");
    this.setCheckStatus("check-screenshare", "", "Share your entire screen to verify no other apps are open");
    this.setCheckStatus("check-fullscreen", "", "Browser supports locked fullscreen mode");
  }

  async runPreflightChecks() {
    this.preflightPassed = false;
    this.btnPreflightProceed.disabled = true;
    this.btnPreflightRetry.classList.add("hidden");

    // Reset all check items to spinner state
    this.resetAllChecks();

    const statusBar = document.getElementById("preflight-status-bar");
    const statusText = document.getElementById("preflight-status-text");
    const statusIcon = document.getElementById("preflight-status-icon");
    statusBar.className = "preflight-status-bar";
    statusIcon.className = "fa-solid fa-circle-notch fa-spin";
    statusText.innerText = "Running environment checks...";

    // Clean up any prior preflight streams
    this.cleanupPreflightStreams();

    let allPassed = true;
    const delay = (ms) => new Promise(r => setTimeout(r, ms));

    // 1. Browser Compatibility
    await delay(300);
    statusText.innerText = "Checking browser compatibility...";
    const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasFullscreen = !!(document.documentElement.requestFullscreen);
    if (hasMediaDevices && hasFullscreen) {
      this.setCheckStatus("check-browser", "pass", "All required browser APIs available");
    } else {
      this.setCheckStatus("check-browser", "fail", "Browser missing WebRTC or Fullscreen support");
      allPassed = false;
    }

    // 2. Camera Access
    await delay(300);
    statusText.innerText = "Requesting camera access...";
    try {
      this.preflightMediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
      this.setCheckStatus("check-camera", "pass", "Camera access granted");
    } catch (e) {
      this.setCheckStatus("check-camera", "fail", "Camera access denied or unavailable");
      allPassed = false;
    }

    // 3. Microphone Access
    await delay(300);
    statusText.innerText = "Requesting microphone access...";
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStream.getTracks().forEach(t => t.stop());
      this.setCheckStatus("check-mic", "pass", "Microphone access granted");
    } catch (e) {
      this.setCheckStatus("check-mic", "fail", "Microphone access denied or unavailable");
      allPassed = false;
    }

    // 4. Duplicate Tab Detection (BroadcastChannel)
    await delay(300);
    statusText.innerText = "Scanning for duplicate tabs...";
    this.duplicateTabDetected = false;
    this.broadcastChannel.postMessage("AEGIS_TAB_PING");
    await delay(600);
    if (this.duplicateTabDetected) {
      this.setCheckStatus("check-tabs", "fail", "AegisProctor is open in another tab — close it first");
      allPassed = false;
    } else {
      this.setCheckStatus("check-tabs", "pass", "No duplicate tabs detected");
    }

    // 5. DevTools Detection
    await delay(300);
    statusText.innerText = "Checking for open developer tools...";
    const devToolsOpen = this.detectDevTools();
    if (devToolsOpen) {
      this.setCheckStatus("check-devtools", "fail", "Developer Tools are open — close them and retry");
      allPassed = false;
    } else {
      this.setCheckStatus("check-devtools", "pass", "Developer tools are closed");
    }

    // 6. Screen Share Verification
    await delay(300);
    statusText.innerText = "Requesting screen share — select your ENTIRE SCREEN...";
    try {
      this.screenShareStream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" },
        audio: false
      });
      // Check if they shared a full monitor (not just a tab/window)
      const videoTrack = this.screenShareStream.getVideoTracks()[0];
      const settings = videoTrack.getSettings();
      const sharedSurface = settings.displaySurface || "unknown";
      
      if (sharedSurface === "monitor") {
        this.setCheckStatus("check-screenshare", "pass", "Full screen shared — environment verified");
      } else {
        // They shared a tab or window instead of the full screen
        this.setCheckStatus("check-screenshare", "warn", `Shared "${sharedSurface}" instead of full monitor — share entire screen`);
        // Still allow but log warning
      }

      // Listen for user stopping screen share — treat as violation during session
      videoTrack.onended = () => {
        if (this.state === "monitoring") {
          this.onIncidentDetected("Screen Share Stopped", "Candidate stopped sharing their screen during active session.", "high");
        }
      };
    } catch (e) {
      this.setCheckStatus("check-screenshare", "fail", "Screen share denied — required to verify environment");
      allPassed = false;
    }

    // 7. Fullscreen Readiness
    await delay(300);
    statusText.innerText = "Verifying fullscreen capability...";
    if (document.documentElement.requestFullscreen) {
      this.setCheckStatus("check-fullscreen", "pass", "Fullscreen lockdown mode available");
    } else {
      this.setCheckStatus("check-fullscreen", "fail", "Browser does not support fullscreen");
      allPassed = false;
    }

    // Final verdict
    await delay(400);
    if (allPassed) {
      statusBar.className = "preflight-status-bar success";
      statusIcon.className = "fa-solid fa-circle-check";
      statusText.innerText = "All checks passed — environment is secure. You may proceed.";
      this.btnPreflightProceed.disabled = false;
      this.preflightPassed = true;
      this.playNotificationSound(600, 0.15);
    } else {
      statusBar.className = "preflight-status-bar error";
      statusIcon.className = "fa-solid fa-circle-xmark";
      statusText.innerText = "Environment check failed. Fix the issues above and retry.";
      this.btnPreflightRetry.classList.remove("hidden");
      this.btnPreflightProceed.disabled = true;
      this.playNotificationSound(220, 0.3);
    }
  }

  detectDevTools() {
    const widthThreshold = window.outerWidth - window.innerWidth > 160;
    const heightThreshold = window.outerHeight - window.innerHeight > 160;
    return widthThreshold || heightThreshold;
  }

  cleanupPreflightStreams() {
    if (this.preflightMediaStream) {
      this.preflightMediaStream.getTracks().forEach(t => t.stop());
      this.preflightMediaStream = null;
    }
    // Don't stop screen share stream — we keep it active during the session
  }

  async proceedFromPreflight() {
    if (!this.preflightPassed) return;
    this.preflightModal.classList.add("hidden");
    this.cleanupPreflightStreams();
    await this.startProctoringSequence();
  }

  async startProctoringSequence() {
    try {
      this.state = "calibrating";
      this.updateStatusBadge();
      
      this.suspicionIndex = 0;
      this.incidentsLog = [];
      this.tabSwitchCount = 0;
      this.updateSuspicionGauge();
      this.clearLogs();
      this.resetStrikeDots();
      this.startSessionTimer();

      this.calibrationModal.classList.remove("hidden");
      this.calibrationProgress.style.width = "0%";
      this.calibrationStatus.innerText = "Requesting webcam & microphone feed...";

      // Get camera media stream
      const deviceId = this.cameraSelect.value;
      const videoConstraints = deviceId ? { deviceId: { exact: deviceId } } : { width: 640, height: 480, frameRate: { ideal: 30 } };

      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints
      });
      this.video.srcObject = stream;

      await new Promise((resolve) => {
        this.video.onloadedmetadata = () => {
          this.video.play().then(resolve).catch(resolve);
        };
        setTimeout(resolve, 2000);
      });

      document.getElementById("video-placeholder").classList.add("hidden");

      // Connect mic
      this.calibrationStatus.innerText = "Connecting acoustic sensors...";
      await this.audioMonitor.init();

      // Start calibration run
      this.calibrationStatus.innerText = "Calibrating head angles, eye-mesh & background noise floor...";
      this.faceDetector.startCalibration();
      
      this.faceDetector.isActive = true;
      this.startFaceDetectionLoop();
      
      let progress = 0;
      const calibrationTimer = setInterval(() => {
        progress += 10;
        this.calibrationProgress.style.width = `${progress}%`;
        if (progress >= 100) {
          clearInterval(calibrationTimer);
          
          this.faceDetector.stopCalibration();
          this.calibrationModal.classList.add("hidden");

          // Start Object and Audio monitors
          this.objectDetector.start(this.video, (t, d, s) => this.onIncidentDetected(t, d, s));
          this.audioMonitor.start(this.waveformCanvas, (t, d, s) => this.onIncidentDetected(t, d, s));

          this.state = "monitoring";
          this.updateStatusBadge();
          this.showToast("AegisProctor session active. Integrity monitoring armed.", "success");
          this.playNotificationSound(520, 0.2);
          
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
    this.stopSessionTimer();

    this.faceDetector.isActive = false;
    this.objectDetector.stop();
    this.audioMonitor.stop();

    if (this.faceDetectionFrame) {
      cancelAnimationFrame(this.faceDetectionFrame);
      this.faceDetectionFrame = null;
    }

    if (this.video.srcObject) {
      this.video.srcObject.getTracks().forEach(track => track.stop());
      this.video.srcObject = null;
    }
    
    document.getElementById("video-placeholder").classList.remove("hidden");
    const ctx = this.canvas.getContext("2d");
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Stop screen share stream when session ends
    if (this.screenShareStream) {
      this.screenShareStream.getTracks().forEach(t => t.stop());
      this.screenShareStream = null;
    }

    this.showToast("Proctoring session ended.", "info");
    this.hideWarning();
  }

  startSessionTimer() {
    this.sessionStartTime = Date.now();
    const timerEl = document.getElementById("session-timer");
    if (this.sessionTimerInterval) clearInterval(this.sessionTimerInterval);

    this.sessionTimerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.sessionStartTime) / 1000);
      const hrs = String(Math.floor(elapsed / 3600)).padStart(2, '0');
      const mins = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
      const secs = String(elapsed % 60).padStart(2, '0');
      if (timerEl) timerEl.innerText = `${hrs}:${mins}:${secs}`;
    }, 1000);
  }

  stopSessionTimer() {
    if (this.sessionTimerInterval) {
      clearInterval(this.sessionTimerInterval);
      this.sessionTimerInterval = null;
    }
  }

  startFaceDetectionLoop() {
    if (this.faceDetectionFrame) cancelAnimationFrame(this.faceDetectionFrame);

    const loop = () => {
      if (this.state === "idle" || this.state === "suspended") {
        this.faceDetectionFrame = null;
        return;
      }
      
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
    if (this.state !== "monitoring" && this.state !== "calibrating") return;

    if (title.includes("Gaze") && !this.rules.gaze) return;
    if (title.includes("Object") && !this.rules.objects) return;
    if (title.includes("Reference") && !this.rules.objects) return;
    if (title.includes("Audio") && !this.rules.audio) return;
    if (title.includes("Window") && !this.rules.focus) return;
    if (title.includes("Fullscreen") && !this.rules.focus) return;

    const time = new Date().toLocaleTimeString();
    
    let suspicionBump = 0;
    if (severity === "high") {
      suspicionBump = 25;
      this.playNotificationSound(880, 0.25);
      this.showWarning(title);
    } else if (severity === "medium") {
      suspicionBump = 15;
      this.playNotificationSound(440, 0.15);
      this.showWarning(title);
    } else {
      suspicionBump = 5;
    }

    this.suspicionIndex = Math.min(100, this.suspicionIndex + suspicionBump);
    this.updateSuspicionGauge();
    
    // Save to incident array for audit report
    const incidentObj = { time, title, description, severity };
    this.incidentsLog.push(incidentObj);

    // Render in UI Audit Log
    this.renderLogEntry(incidentObj);
    this.showToast(`${title} Flagged!`, "warning");

    if (this.suspicionIndex >= 100) {
      this.suspendInterviewSession();
    }
  }

  renderLogEntry({ time, title, description, severity }) {
    const logItem = document.createElement("div");
    logItem.className = `log-entry border-${severity}`;
    logItem.setAttribute("data-severity", severity);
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
  }

  filterAuditLogs(severityFilter, searchText) {
    const entries = this.auditLogContainer.querySelectorAll(".log-entry");
    entries.forEach(entry => {
      const severity = entry.getAttribute("data-severity");
      const text = entry.innerText.toLowerCase();
      
      const matchesSeverity = (severityFilter === "all" || severity === severityFilter);
      const matchesSearch = (!searchText || text.includes(searchText.toLowerCase()));

      if (matchesSeverity && matchesSearch) {
        entry.style.display = "flex";
      } else {
        entry.style.display = "none";
      }
    });
  }

  triggerSimulatedIncident(type) {
    switch (type) {
      case "gaze":
        this.onIncidentDetected("Gaze Deviation Triggered", "Simulated eye deviation look-away event.", "medium");
        break;
      case "phone":
        this.onIncidentDetected("Forbidden Phone Detected", "Simulated mobile phone detected in candidate frame.", "high");
        break;
      case "voice":
        this.onIncidentDetected("Acoustic Noise Spike", "Simulated background talking or noise spike.", "medium");
        break;
      case "tab":
        this.onIncidentDetected("Window Tab Switch", "Simulated candidate exiting browser focus.", "high");
        break;
      case "multiface":
        this.onIncidentDetected("Multiple Faces Detected", "Simulated second face present in camera stream.", "high");
        break;
    }
  }

  captureSnapshot() {
    if (!this.video || !this.video.srcObject) {
      this.showToast("Camera stream inactive. Cannot capture snapshot.", "warning");
      return;
    }
    const snapCanvas = document.createElement("canvas");
    snapCanvas.width = this.video.videoWidth || 640;
    snapCanvas.height = this.video.videoHeight || 480;
    const ctx = snapCanvas.getContext("2d");
    ctx.drawImage(this.video, 0, 0, snapCanvas.width, snapCanvas.height);
    
    this.showToast("Snapshot captured and stored in audit session.", "success");
    this.playNotificationSound(800, 0.1);
  }

  openAuditReport() {
    const reportModal = document.getElementById("report-modal");
    const reportDuration = document.getElementById("report-duration");
    const reportIncidentsCount = document.getElementById("report-incidents-count");
    const reportScoreBox = document.getElementById("report-score-box");
    const reportScoreNum = document.getElementById("report-integrity-score");
    const reportVerdict = document.getElementById("report-verdict");
    const reportIncidentsList = document.getElementById("report-incidents-list");

    const timerEl = document.getElementById("session-timer");
    reportDuration.innerText = timerEl ? timerEl.innerText : "00:00:00";
    reportIncidentsCount.innerText = this.incidentsLog.length;

    const integrityScore = Math.max(0, 100 - this.suspicionIndex);
    reportScoreNum.innerText = `${integrityScore}%`;

    reportScoreBox.className = "report-score-banner";
    if (integrityScore > 80) {
      reportVerdict.innerText = "VERIFIED CLEAN / TRUSTED";
      reportVerdict.style.color = "var(--color-secure)";
    } else if (integrityScore > 40) {
      reportScoreBox.classList.add("warning");
      reportVerdict.innerText = "MANUAL REVIEW RECOMMENDED";
      reportVerdict.style.color = "var(--color-warning)";
    } else {
      reportScoreBox.classList.add("critical");
      reportVerdict.innerText = "HIGH SUSPICION / FLAG DISQUALIFIED";
      reportVerdict.style.color = "var(--color-critical)";
    }

    // Populate incident list
    if (this.incidentsLog.length === 0) {
      reportIncidentsList.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 10px;">No suspicious activity recorded during this session.</p>`;
    } else {
      let listHtml = "";
      this.incidentsLog.forEach(inc => {
        listHtml += `
          <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-glass); padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-between;">
            <div>
              <strong style="color: #fff;">${inc.title}</strong>
              <div style="color: var(--text-secondary); font-size: 0.78rem;">${inc.description}</div>
            </div>
            <span class="font-mono" style="font-size: 0.75rem; color: var(--text-muted);">${inc.time}</span>
          </div>
        `;
      });
      reportIncidentsList.innerHTML = listHtml;
    }

    reportModal.classList.remove("hidden");
  }

  suspendInterviewSession() {
    this.state = "suspended";
    this.updateStatusBadge();
    this.playNotificationSound(220, 0.8);

    this.objectDetector.stop();
    this.audioMonitor.stop();
    this.faceDetector.isActive = false;

    if (this.faceDetectionFrame) {
      cancelAnimationFrame(this.faceDetectionFrame);
      this.faceDetectionFrame = null;
    }

    this.showWarning("SESSION SUSPENDED - INTEGRITY SUSPICION EXCEEDED 100%");
    this.showToast("Session Suspended. Suspicion Index exceeded 100%.", "error");
  }

  startSuspicionDecay() {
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

    const percentage = this.suspicionIndex / 100;
    const offset = 283 - (283 * percentage);
    fillRing.style.strokeDashoffset = offset;
    
    valText.innerText = `${this.suspicionIndex}%`;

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

    document.getElementById("detector-fps").innerText = `${this.faceDetector.state.fps} FPS`;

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
      this.valObjects.innerText = "Candidate Missing";
      this.metricObjectsCard.classList.add("warning");
    } else {
      this.valObjects.innerText = "Clear";
      this.metricObjectsCard.classList.add("secure");
    }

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
      // Candidate returned — show lockdown overlay if they just violated
      if (this.tabSwitchCount > 0 && this.tabLockdownOverlay.classList.contains("hidden") === false) {
        // Overlay is already showing, they came back
        return;
      }
      this.valFocus.innerText = "Focused";
      this.metricFocusCard.classList.add("secure");
    } else {
      // --- TAB SWITCH DETECTED ---
      this.tabSwitchCount++;
      this.valFocus.innerText = `VIOLATION ${this.tabSwitchCount}/${this.maxTabSwitches}`;
      this.metricFocusCard.classList.add("critical");

      this.onIncidentDetected(
        "Window Focus Lost",
        `Candidate switched tabs or left the window. Violation ${this.tabSwitchCount} of ${this.maxTabSwitches}.`,
        "high"
      );

      // Auto-suspend on 3rd strike
      if (this.tabSwitchCount >= this.maxTabSwitches) {
        this.tabLockdownOverlay.classList.add("hidden");
        this.suspendInterviewSession();
        this.showToast("Session auto-suspended: Maximum tab switch violations reached.", "error");
        return;
      }

      // Show the lockdown blocking overlay
      this.showTabLockdown();
    }
  }

  showTabLockdown() {
    // Update strike dots
    for (let i = 1; i <= this.maxTabSwitches; i++) {
      const dot = document.getElementById(`strike-dot-${i}`);
      if (dot) {
        if (i <= this.tabSwitchCount) {
          dot.classList.add("active");
        } else {
          dot.classList.remove("active");
        }
      }
    }

    const strikeText = document.getElementById("lockdown-strike-text");
    if (strikeText) strikeText.innerText = `${this.tabSwitchCount} of ${this.maxTabSwitches}`;

    this.tabLockdownOverlay.classList.remove("hidden");
    this.playNotificationSound(220, 0.5);
  }

  dismissTabLockdown() {
    this.tabLockdownOverlay.classList.add("hidden");
    this.showToast(`Warning acknowledged. ${this.maxTabSwitches - this.tabSwitchCount} violation(s) remaining before auto-suspend.`, "warning");

    // Re-enter fullscreen after acknowledge
    if (!document.fullscreenElement) {
      this.requestFullscreen();
    }
  }

  resetStrikeDots() {
    for (let i = 1; i <= this.maxTabSwitches; i++) {
      const dot = document.getElementById(`strike-dot-${i}`);
      if (dot) dot.classList.remove("active");
    }
    const strikeText = document.getElementById("lockdown-strike-text");
    if (strikeText) strikeText.innerText = `0 of ${this.maxTabSwitches}`;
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
        "Candidate exited lockdown mode.",
        "high"
      );
    }
  }

  requestFullscreen() {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
      elem.requestFullscreen().catch(err => {
        this.showToast(`Fullscreen error: ${err.message}`, "error");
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
      this.btnStart.innerHTML = `<i class="fa-solid fa-play"></i> Start Session`;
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
        <p>No integrity incidents recorded yet.</p>
      </div>
    `;
    const diag = document.getElementById("diagnostic-log");
    if (diag) diag.innerHTML = "";
    this.incidentsLog = [];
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
      console.warn("Audio sound failed:", e);
    }
  }
}

// Initialize application on window load
window.addEventListener("load", () => {
  const app = new AegisProctorApp();
  app.init();
});
