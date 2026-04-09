# ⚡ JUTSU CLASH

**Jutsu Clash** is a bleeding-edge, real-time AI-powered anime battle game. Harness the power of computer vision to cast legendary jutsus using actual hand signs in front of your webcam. Battle against a smart AI or challenge your friends in high-stakes PvP combat.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-purple.svg)
![Tech](https://img.shields.io/badge/tech-MediaPipe%20%7C%20Vite%20%7C%20WS-orange.svg)

---

## 🌟 Features

- ✋ **Hand Gesture Recognition**: Powered by Google MediaPipe for sub-millisecond gesture detection.
- 🥋 **15 Unique Jutsus**: Spread across 5 elements (Fire, Water, Lightning, Earth, Wind).
- ⚔️ **Combat Modes**: 
  - **Single Player**: Battle AI ranging from easy to punishing difficulty.
  - **Practice Mode**: Refine your hand signs and learn jutsu sequences.
  - **PvP Multiplayer**: Real-time synchronized battles using WebSockets.
- 🌀 **Deep Mechanics**: Elemental advantages, combo multipliers, and speed-based damage scaling.
- 🎨 **Rich Aesthetics**: Vibrant VFX, interactive HUD, and immersive sound effects.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- A working webcam

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/Lavn1sh/jutsu-clash.git
   cd jutsu-clash
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally
To launch both the frontend (Vite) and the backend (WebSocket Server):
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🎮 How to Play

Mastering the ancient arts is no easy feat. 

- **Hand Signs**: The game recognizes **FIST**, **PALM**, **TWO FINGERS**, **THUMBS UP**, and **POINT**.
- **Casting**: Perform a secret 3-gesture sequence within 2.5 seconds to unleash a jutsu.
- **Elemental Wheel**: Follow the cycle: `Fire > Wind > Earth > Lightning > Water > Fire`.

> [!IMPORTANT]
> For a full breakdown of every jutsu, elemental advantages, and the damage formula, check out the detailed guide:
> ### 📖 [Full Gameplay Guide](file:///c:/Users/lavni/OneDrive/Desktop/projects/jutsu-clash/gameplay.md)

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla JavaScript + Vite
- **AI Engine**: [Google MediaPipe Tasks Vision](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
- **Multiplayer**: Node.js + `ws` (WebSockets)
- **Styling**: Modern CSS3 with custom animation engine
- **Rendering**: HTML5 Canvas for real-time VFX

---

## 📜 License
Distributed under the MIT License. Feel free to use, modify, and distribute this project.

---

*“Real strength is not just in the jutsu, but in the heart of the shinobi.”* ⚡