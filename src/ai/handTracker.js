/**
 * HandTracker - MediaPipe Hand Landmarker wrapper
 * 
 * Handles webcam initialization, MediaPipe model loading,
 * and real-time hand landmark detection at ~30 FPS.
 * 
 * Uses the Tasks Vision API with the hand_landmarker.task model
 * running in VIDEO mode for continuous frame processing.
 */

import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';

export class HandTracker {
  constructor() {
    this.handLandmarker = null;
    this.videoElement = null;
    this.isRunning = false;
    this.animFrameId = null;
    this.lastVideoTime = -1;
    this.listeners = [];
    
    // FPS tracking
    this.frameCount = 0;
    this.fpsStartTime = 0;
    this.currentFPS = 0;
    
    // Status
    this.isModelLoaded = false;
    this.isCameraReady = false;
  }

  /**
   * Initialize the hand tracking pipeline
   * @param {HTMLVideoElement} videoElement - The video element to attach camera to
   * @returns {Promise<void>}
   */
  async init(videoElement) {
    this.videoElement = videoElement;
    
    // Load MediaPipe WASM + model
    console.log('[HandTracker] Loading MediaPipe vision tasks...');
    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    
    console.log('[HandTracker] Creating Hand Landmarker...');
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU'  // Use WebGL for best performance
      },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });
    
    this.isModelLoaded = true;
    console.log('[HandTracker] Model loaded successfully');
    
    // Start camera
    await this._startCamera();
  }

  /**
   * Start the webcam feed
   */
  async _startCamera() {
    console.log('[HandTracker] Requesting camera access...');
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
          frameRate: { ideal: 30 }
        }
      });
      
      this.videoElement.srcObject = stream;
      
      await new Promise((resolve) => {
        this.videoElement.onloadeddata = resolve;
      });
      
      this.videoElement.play();
      this.isCameraReady = true;
      console.log('[HandTracker] Camera ready');
    } catch (err) {
      console.error('[HandTracker] Camera access denied:', err);
      throw new Error('Camera access is required for Jutsu Clash. Please allow camera permissions.');
    }
  }

  /**
   * Start the detection loop
   */
  start() {
    if (this.isRunning) return;
    if (!this.isModelLoaded || !this.isCameraReady) {
      console.error('[HandTracker] Cannot start: model or camera not ready');
      return;
    }
    
    this.isRunning = true;
    this.fpsStartTime = performance.now();
    this.frameCount = 0;
    this._detectLoop();
    console.log('[HandTracker] Detection loop started');
  }

  /**
   * Stop the detection loop
   */
  stop() {
    this.isRunning = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  /**
   * Main detection loop - runs on every animation frame
   */
  _detectLoop() {
    if (!this.isRunning) return;
    
    const now = performance.now();
    
    // Only process if we have a new video frame
    if (this.videoElement.currentTime !== this.lastVideoTime && this.videoElement.readyState >= 2) {
      this.lastVideoTime = this.videoElement.currentTime;
      
      try {
        const results = this.handLandmarker.detectForVideo(this.videoElement, now);
        this._emitResults(results, now);
      } catch (err) {
        // Silently handle detection errors (e.g., during frame transitions)
        console.warn('[HandTracker] Detection error:', err.message);
      }
      
      // Update FPS counter
      this.frameCount++;
      const elapsed = now - this.fpsStartTime;
      if (elapsed >= 1000) {
        this.currentFPS = Math.round((this.frameCount * 1000) / elapsed);
        this.frameCount = 0;
        this.fpsStartTime = now;
      }
    }
    
    this.animFrameId = requestAnimationFrame(() => this._detectLoop());
  }

  /**
   * Emit results to all registered listeners
   */
  _emitResults(results, timestamp) {
    const data = {
      landmarks: results.landmarks.length > 0 ? results.landmarks[0] : null,
      worldLandmarks: results.worldLandmarks.length > 0 ? results.worldLandmarks[0] : null,
      handedness: results.handednesses.length > 0 ? results.handednesses[0] : null,
      timestamp,
      hasHand: results.landmarks.length > 0
    };
    
    for (const listener of this.listeners) {
      listener(data);
    }
  }

  /**
   * Register a callback for detection results
   * @param {Function} callback - Receives { landmarks, worldLandmarks, handedness, timestamp, hasHand }
   */
  onResults(callback) {
    this.listeners.push(callback);
  }

  /**
   * Remove a results listener
   */
  removeListener(callback) {
    this.listeners = this.listeners.filter(l => l !== callback);
  }

  /**
   * Get current processing FPS
   */
  getFPS() {
    return this.currentFPS;
  }

  /**
   * Cleanup all resources
   */
  destroy() {
    this.stop();
    
    if (this.videoElement && this.videoElement.srcObject) {
      const tracks = this.videoElement.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      this.videoElement.srcObject = null;
    }
    
    if (this.handLandmarker) {
      this.handLandmarker.close();
      this.handLandmarker = null;
    }
    
    this.listeners = [];
    console.log('[HandTracker] Destroyed');
  }
}
