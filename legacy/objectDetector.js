/* ==========================================================================
   AegisProctor AI - Object & Device Detector (COCO-SSD)
   ========================================================================== */

export class ObjectDetector {
  constructor() {
    this.model = null;
    this.isActive = false;
    this.detectionInterval = null;
    this.lastDetections = [];
    
    // Configurable parameters
    this.config = {
      minConfidence: 0.5,
      pollRateMs: 1200 // run object detection every 1.2s to optimize CPU/GPU
    };

    // Tracking state
    this.state = {
      forbiddenObjects: [],
      personCount: 0,
      phoneDetected: false,
      bookDetected: false,
      isScanning: false
    };
  }

  async init() {
    try {
      if (!window.cocoSsd) {
        throw new Error("COCO-SSD library is not loaded from CDN.");
      }
      
      // Load COCO-SSD with lightweight Mobilenet v2 backend for browser speed
      this.model = await window.cocoSsd.load({
        base: "lite_mobilenet_v2"
      });
      return true;
    } catch (error) {
      console.error("Failed to load COCO-SSD model:", error);
      throw error;
    }
  }

  start(videoElement, onIncident) {
    if (!this.model) {
      console.warn("Object detector model not initialized.");
      return;
    }

    this.isActive = true;
    this.state.isScanning = true;

    this.detectionInterval = setInterval(async () => {
      if (!this.isActive || videoElement.paused || videoElement.ended) return;

      try {
        const predictions = await this.model.detect(videoElement);
        this.processPredictions(predictions, onIncident);
      } catch (err) {
        console.error("Error during object detection inference:", err);
      }
    }, this.config.pollRateMs);
  }

  stop() {
    this.isActive = false;
    this.state.isScanning = false;
    if (this.detectionInterval) {
      clearInterval(this.detectionInterval);
      this.detectionInterval = null;
    }
  }

  processPredictions(predictions, onIncident) {
    let persons = 0;
    const forbidden = [];
    let phoneFound = false;
    let bookFound = false;

    predictions.forEach(prediction => {
      // Filter by confidence threshold
      if (prediction.score < this.config.minConfidence) return;

      const objClass = prediction.class.toLowerCase();

      if (objClass === "person") {
        persons++;
      } else if (objClass === "cell phone" || objClass === "phone") {
        phoneFound = true;
        forbidden.push(`Cell Phone (${Math.round(prediction.score * 100)}%)`);
      } else if (objClass === "book") {
        bookFound = true;
        forbidden.push(`Book/Document (${Math.round(prediction.score * 100)}%)`);
      } else if (objClass === "laptop") {
        // Laptops are technically allowed since the user is in an interview,
        // but if another second laptop screen is visible, it could be logged as info.
        // We will ignore primary laptop detection to avoid false positives.
      }
    });

    this.state.personCount = persons;
    this.state.phoneDetected = phoneFound;
    this.state.bookDetected = bookFound;
    this.state.forbiddenObjects = forbidden;

    // Trigger alerts based on results
    if (phoneFound) {
      onIncident(
        "Forbidden Object Detected", 
        "A mobile phone was detected in the candidate's camera frame.", 
        "high"
      );
    }

    if (bookFound) {
      onIncident(
        "Reference Material Detected", 
        "A book or document was detected in the candidate's frame.", 
        "medium"
      );
    }
  }
}
