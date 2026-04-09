/**
 * AIDebugOverlay - Visual debugging canvas overlay for the hand tracking pipeline
 * 
 * Draws hand landmarks, connections, gesture labels, and pipeline state
 * on a canvas overlay above the video feed.
 */

import { GestureClassifier, GESTURES } from './gestureClassifier.js';

// MediaPipe hand landmark connections for drawing skeleton
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17]              // Palm
];

const FINGER_COLORS = {
  thumb: '#FF6B6B',
  index: '#4ECDC4',
  middle: '#45B7D1',
  ring: '#96CEB4',
  pinky: '#FFEAA7'
};

export class AIDebugOverlay {
  /**
   * @param {HTMLCanvasElement} canvas - Canvas element to draw on
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.isVisible = true;
    
    // Cached state
    this.lastLandmarks = null;
    this.lastGesture = GESTURES.NEUTRAL;
    this.lastConfidence = 0;
    this.lastFingerStates = [false, false, false, false, false];
    this.stability = 0;
    this.bufferState = { gestures: [], length: 0, maxLength: 3 };
    this.fps = 0;
  }

  /**
   * Update overlay with new tracking data
   */
  update({ landmarks, gesture, confidence, fingerStates, stability, bufferState, fps }) {
    this.lastLandmarks = landmarks;
    if (gesture !== undefined) this.lastGesture = gesture;
    if (confidence !== undefined) this.lastConfidence = confidence;
    if (fingerStates) this.lastFingerStates = fingerStates;
    if (stability !== undefined) this.stability = stability;
    if (bufferState) this.bufferState = bufferState;
    if (fps !== undefined) this.fps = fps;
  }

  /**
   * Draw the full debug overlay
   */
  draw() {
    if (!this.isVisible) return;
    
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw hand skeleton
    if (this.lastLandmarks) {
      this._drawConnections(this.lastLandmarks);
      this._drawLandmarks(this.lastLandmarks);
    }
    
    // Draw gesture info (top-left)
    this._drawGestureInfo();
    
    // Draw sequence buffer (bottom center)
    this._drawSequenceBuffer();
    
    // Draw FPS (top-right)
    this._drawFPS();
  }

  /**
   * Draw landmark connections (skeleton lines)
   */
  _drawConnections(landmarks) {
    const { ctx, canvas } = this;
    
    for (const [start, end] of HAND_CONNECTIONS) {
      const lmStart = landmarks[start];
      const lmEnd = landmarks[end];
      
      // Determine finger color
      let color = '#ffffff44';
      if (start >= 1 && start <= 4) color = FINGER_COLORS.thumb;
      else if (start >= 5 && start <= 8) color = FINGER_COLORS.index;
      else if (start >= 9 && start <= 12) color = FINGER_COLORS.middle;
      else if (start >= 13 && start <= 16) color = FINGER_COLORS.ring;
      else if (start >= 17 && start <= 20) color = FINGER_COLORS.pinky;
      
      // Mirror X to match the CSS-mirrored video feed
      ctx.beginPath();
      ctx.moveTo(canvas.width - lmStart.x * canvas.width, lmStart.y * canvas.height);
      ctx.lineTo(canvas.width - lmEnd.x * canvas.width, lmEnd.y * canvas.height);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  /**
   * Draw landmark points
   */
  _drawLandmarks(landmarks) {
    const { ctx, canvas } = this;
    
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      // Mirror X to match the CSS-mirrored video feed
      const x = canvas.width - lm.x * canvas.width;
      const y = lm.y * canvas.height;
      
      // Different sizes for fingertips vs joints
      const isTip = [4, 8, 12, 16, 20].includes(i);
      const radius = isTip ? 6 : 3;
      
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#FFD93D' : '#ffffff';
      ctx.fill();
      
      if (isTip) {
        ctx.strokeStyle = '#ffffff44';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  /**
   * Draw gesture label and confidence
   */
  _drawGestureInfo() {
    const { ctx } = this;
    const emoji = GestureClassifier.getGestureEmoji(this.lastGesture);
    
    // Background panel
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 200, 70, 8);
    ctx.fill();
    
    // Gesture name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Rajdhani, sans-serif';
    ctx.fillText(`${emoji} ${this.lastGesture}`, 20, 35);
    
    // Confidence bar
    const barWidth = 180;
    const barHeight = 6;
    const barX = 20;
    const barY = 48;
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    const hue = this.lastConfidence * 120; // Red to green
    ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
    ctx.fillRect(barX, barY, barWidth * this.lastConfidence, barHeight);
    
    // Stability indicator
    ctx.fillStyle = '#aaa';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText(`Stability: ${Math.round(this.stability * 100)}%`, 20, 70);
  }

  /**
   * Draw the gesture sequence buffer
   */
  _drawSequenceBuffer() {
    const { ctx, canvas } = this;
    const slotSize = 50;
    const gap = 10;
    const totalWidth = this.bufferState.maxLength * slotSize + (this.bufferState.maxLength - 1) * gap;
    const startX = (canvas.width - totalWidth) / 2;
    const y = canvas.height - 70;
    
    for (let i = 0; i < this.bufferState.maxLength; i++) {
      const x = startX + i * (slotSize + gap);
      
      // Slot background
      const isFilled = i < this.bufferState.gestures.length;
      ctx.fillStyle = isFilled ? 'rgba(78, 205, 196, 0.3)' : 'rgba(255, 255, 255, 0.1)';
      ctx.strokeStyle = isFilled ? '#4ECDC4' : 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, slotSize, slotSize, 8);
      ctx.fill();
      ctx.stroke();
      
      // Gesture emoji
      if (isFilled) {
        const gesture = this.bufferState.gestures[i];
        const emoji = GestureClassifier.getGestureEmoji(gesture);
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(emoji, x + slotSize / 2, y + slotSize / 2);
      } else {
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillText('?', x + slotSize / 2, y + slotSize / 2);
      }
    }
    
    // Reset text align
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /**
   * Draw FPS counter
   */
  _drawFPS() {
    const { ctx, canvas } = this;
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(canvas.width - 80, 10, 70, 30, 8);
    ctx.fill();
    
    const color = this.fps >= 25 ? '#4ECDC4' : this.fps >= 15 ? '#FFEAA7' : '#FF6B6B';
    ctx.fillStyle = color;
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText(`${this.fps} FPS`, canvas.width - 70, 30);
  }

  /**
   * Toggle visibility
   */
  toggle() {
    this.isVisible = !this.isVisible;
    if (!this.isVisible) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  /**
   * Set canvas dimensions to match video
   */
  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }
}
