/**
 * GestureClassifier - Converts 21 hand landmarks into discrete gesture labels
 * 
 * Uses geometric analysis of finger extension/curl states to classify
 * hand poses into one of 5 distinct gestures used for jutsu casting.
 * 
 * v2 — Improved with explicit curl detection, angle-based checks,
 * and stricter separation between similar gestures.
 * 
 * MediaPipe Hand Landmark indices:
 *   WRIST: 0
 *   THUMB:  CMC=1, MCP=2, IP=3, TIP=4
 *   INDEX:  MCP=5, PIP=6, DIP=7, TIP=8
 *   MIDDLE: MCP=9, PIP=10, DIP=11, TIP=12
 *   RING:   MCP=13, PIP=14, DIP=15, TIP=16
 *   PINKY:  MCP=17, PIP=18, DIP=19, TIP=20
 */

// Gesture constants
export const GESTURES = {
  FIST: 'FIST',
  PALM: 'PALM',
  TWO_FINGERS: 'TWO_FINGERS',
  THUMBS_UP: 'THUMBS_UP',
  POINT: 'POINT',
  NEUTRAL: 'NEUTRAL'
};

// Landmark indices
const LM = {
  WRIST: 0,
  THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
  INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
  MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
  RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
  PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20
};

export class GestureClassifier {
  constructor() {
    this.lastGesture = GESTURES.NEUTRAL;
    this.confidence = 0;
  }

  /**
   * Classify a set of 21 hand landmarks into a gesture
   * @param {Array} landmarks - Array of 21 {x, y, z} normalized landmarks
   * @returns {{ gesture: string, confidence: number, fingerStates: boolean[] }}
   */
  classify(landmarks) {
    if (!landmarks || landmarks.length < 21) {
      return { gesture: GESTURES.NEUTRAL, confidence: 0, fingerStates: [false, false, false, false, false] };
    }

    // Determine which fingers are extended and which are curled
    const fingerStates = this._getFingerStates(landmarks); // extended?
    const curlStates = this._getCurlStates(landmarks);      // curled?
    const [thumb, index, middle, ring, pinky] = fingerStates;
    const [thumbCurl, indexCurl, middleCurl, ringCurl, pinkyCurl] = curlStates;
    const extendedCount = fingerStates.filter(Boolean).length;
    const curledCount = curlStates.filter(Boolean).length;

    let gesture = GESTURES.NEUTRAL;
    let confidence = 0;

    // ===== Classification rules (ordered by specificity) =====
    
    // THUMBS_UP: Only thumb extended, ALL other fingers clearly curled
    if (thumb && indexCurl && middleCurl && ringCurl && pinkyCurl) {
      gesture = GESTURES.THUMBS_UP;
      confidence = 0.93;
    }
    // FIST: All fingers curled (including thumb tucked or ambiguous)
    else if (!thumb && indexCurl && middleCurl && ringCurl && pinkyCurl) {
      gesture = GESTURES.FIST;
      confidence = 0.95;
    }
    // Also count as FIST if nothing is clearly extended and most are curled
    else if (extendedCount === 0 && curledCount >= 3) {
      gesture = GESTURES.FIST;
      confidence = 0.85;
    }
    // POINT: Only index finger extended, rest curled
    else if (index && !middle && middleCurl && ringCurl && pinkyCurl) {
      gesture = GESTURES.POINT;
      confidence = 0.92;
    }
    // TWO_FINGERS (peace): Index + middle extended, ring AND pinky curled
    else if (index && middle && ringCurl && pinkyCurl) {
      gesture = GESTURES.TWO_FINGERS;
      confidence = 0.90;
    }
    // PALM: 4+ fingers clearly extended
    else if (extendedCount >= 4) {
      gesture = GESTURES.PALM;
      confidence = extendedCount === 5 ? 0.95 : 0.82;
    }
    // PALM fallback: 3 fingers extended AND neither ring nor pinky is curled (more like open hand)
    else if (extendedCount >= 3 && !ringCurl && !pinkyCurl) {
      gesture = GESTURES.PALM;
      confidence = 0.72;
    }
    // Ambiguous
    else {
      gesture = GESTURES.NEUTRAL;
      confidence = 0.25;
    }

    this.lastGesture = gesture;
    this.confidence = confidence;

    return { gesture, confidence, fingerStates };
  }

  /**
   * Determine extension state for each finger
   * A finger is "extended" when tip is clearly above PIP and DIP is above PIP
   */
  _getFingerStates(lm) {
    return [
      this._isThumbExtended(lm),
      this._isFingerExtended(lm, LM.INDEX_MCP, LM.INDEX_PIP, LM.INDEX_DIP, LM.INDEX_TIP),
      this._isFingerExtended(lm, LM.MIDDLE_MCP, LM.MIDDLE_PIP, LM.MIDDLE_DIP, LM.MIDDLE_TIP),
      this._isFingerExtended(lm, LM.RING_MCP, LM.RING_PIP, LM.RING_DIP, LM.RING_TIP),
      this._isFingerExtended(lm, LM.PINKY_MCP, LM.PINKY_PIP, LM.PINKY_DIP, LM.PINKY_TIP)
    ];
  }

  /**
   * Determine curl state for each finger (inverse of extended, with different thresholds)
   * A finger is "curled" when tip is clearly BELOW PIP (finger is folded in)
   */
  _getCurlStates(lm) {
    return [
      this._isThumbCurled(lm),
      this._isFingerCurled(lm, LM.INDEX_MCP, LM.INDEX_PIP, LM.INDEX_DIP, LM.INDEX_TIP),
      this._isFingerCurled(lm, LM.MIDDLE_MCP, LM.MIDDLE_PIP, LM.MIDDLE_DIP, LM.MIDDLE_TIP),
      this._isFingerCurled(lm, LM.RING_MCP, LM.RING_PIP, LM.RING_DIP, LM.RING_TIP),
      this._isFingerCurled(lm, LM.PINKY_MCP, LM.PINKY_PIP, LM.PINKY_DIP, LM.PINKY_TIP)
    ];
  }

  /**
   * Check if a finger (non-thumb) is extended
   * Requires: TIP above PIP AND DIP above PIP (strict)
   * Plus: tip-to-MCP distance > PIP-to-MCP distance (finger is reaching out)
   */
  _isFingerExtended(lm, mcp, pip, dip, tip) {
    const tipAbovePIP = lm[tip].y < lm[pip].y;
    const dipAbovePIP = lm[dip].y < lm[pip].y;
    
    // Both tip AND dip must be above PIP for confident extension
    if (tipAbovePIP && dipAbovePIP) {
      return true;
    }
    
    // Fallback: tip is significantly above PIP (handles angled hands)
    const tipToPipDist = lm[pip].y - lm[tip].y;
    const mcpToPipDist = Math.abs(lm[mcp].y - lm[pip].y);
    if (tipAbovePIP && tipToPipDist > mcpToPipDist * 0.5) {
      return true;
    }
    
    return false;
  }

  /**
   * Check if a finger is curled (folded into palm)
   * Requires: TIP is BELOW PIP (or very close) AND tip is close to palm
   */
  _isFingerCurled(lm, mcp, pip, dip, tip) {
    // Tip is at or below PIP level
    const tipBelowPIP = lm[tip].y >= lm[pip].y;
    
    // DIP is at or below PIP (finger is bending)
    const dipBelowPIP = lm[dip].y >= lm[pip].y;
    
    // Strong curl: both are below
    if (tipBelowPIP && dipBelowPIP) {
      return true;
    }
    
    // Moderate curl: tip is below PIP and close to MCP (finger folded back)
    if (tipBelowPIP) {
      const tipToMcp = this._distance(lm[tip], lm[mcp]);
      const pipToMcp = this._distance(lm[pip], lm[mcp]);
      if (tipToMcp < pipToMcp * 1.3) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Thumb extended: tip is far from palm laterally
   */
  _isThumbExtended(lm) {
    const wrist = lm[LM.WRIST];
    const thumbTip = lm[LM.THUMB_TIP];
    const thumbIP = lm[LM.THUMB_IP];
    const thumbMCP = lm[LM.THUMB_MCP];
    const indexMCP = lm[LM.INDEX_MCP];
    
    // Palm reference
    const palmCenterX = (wrist.x + indexMCP.x) / 2;
    
    // Thumb tip should be further from palm center than thumb MCP
    const tipDistFromPalm = Math.abs(thumbTip.x - palmCenterX);
    const mcpDistFromPalm = Math.abs(thumbMCP.x - palmCenterX);
    
    // Also check IP → TIP extension
    const tipToIP = this._distance(thumbTip, thumbIP);
    const ipToMCP = this._distance(thumbIP, thumbMCP);
    const extensionRatio = tipToIP / (ipToMCP + 0.001);
    
    return tipDistFromPalm > mcpDistFromPalm * 1.15 && extensionRatio > 0.6;
  }

  /**
   * Thumb curled: tip is close to palm / close to index MCP
   */
  _isThumbCurled(lm) {
    const thumbTip = lm[LM.THUMB_TIP];
    const indexMCP = lm[LM.INDEX_MCP];
    const middleMCP = lm[LM.MIDDLE_MCP];
    const wrist = lm[LM.WRIST];
    
    // Thumb tip is close to palm area (between wrist and middle MCP area)
    const palmCenter = {
      x: (wrist.x + middleMCP.x) / 2,
      y: (wrist.y + middleMCP.y) / 2,
      z: (wrist.z + middleMCP.z) / 2
    };
    
    const tipToPalm = this._distance(thumbTip, palmCenter);
    const wristToMiddle = this._distance(wrist, middleMCP);
    
    // Thumb tip is within the palm area
    return tipToPalm < wristToMiddle * 0.6;
  }

  /**
   * Euclidean distance between two landmarks
   */
  _distance(a, b) {
    return Math.sqrt(
      (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
    );
  }

  /**
   * Get all available gesture types
   */
  static getGestureTypes() {
    return Object.values(GESTURES);
  }

  /**
   * Get emoji representation of a gesture
   */
  static getGestureEmoji(gesture) {
    const emojis = {
      [GESTURES.FIST]: '✊',
      [GESTURES.PALM]: '🖐️',
      [GESTURES.TWO_FINGERS]: '✌️',
      [GESTURES.THUMBS_UP]: '👍',
      [GESTURES.POINT]: '☝️',
      [GESTURES.NEUTRAL]: '❓'
    };
    return emojis[gesture] || '❓';
  }
}
