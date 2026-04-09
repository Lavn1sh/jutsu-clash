# ⚡ JUTSU CLASH — Gameplay Guide

Welcome to **Jutsu Clash**, a real-time anime battle game where you cast jutsus using hand signs detected by your webcam!

---

## 🎯 Objective

Defeat your opponent by reducing their HP to 0 using jutsu attacks. Manage your chakra, exploit elemental advantages, and build combo streaks for maximum damage.

---

## ✋ Hand Signs

The game recognizes **5 distinct hand gestures** through your webcam:

| Gesture | Emoji | How to Perform |
|---------|-------|----------------|
| **FIST** | ✊ | Close all fingers into a fist. Tuck your thumb in. |
| **PALM** | 🖐️ | Open your hand wide with all 5 fingers clearly extended. |
| **TWO FINGERS** | ✌️ | Hold up your index and middle fingers (peace sign). Keep ring and pinky curled in. |
| **THUMBS UP** | 👍 | Give a thumbs up — only thumb extended, all other fingers clearly curled. |
| **POINT** | ☝️ | Extend only your index finger, curling all other fingers in. |

### Tips for Reliable Detection
- **Hold each gesture for ~0.3 seconds** before transitioning to the next one
- **Keep your hand clearly in frame** — centered and well-lit works best
- **Be deliberate with transitions** — go to a neutral (relaxed) position briefly between signs if gestures are being confused
- **Avoid ambiguous poses** — make sure non-active fingers are clearly curled in

---

## 🔮 Casting Jutsus

Each jutsu requires a **sequence of 3 hand signs** performed within a **2.5-second window**.

### How It Works
1. Perform the first hand sign → it appears in **Slot 1** of the Sequence bar
2. Transition to the second sign → **Slot 2** fills
3. Transition to the third sign → **Slot 3** fills
4. If the 3-sign sequence matches a jutsu, it fires automatically!

### Rules
- You must perform **3 different gestures in order** (consecutive duplicate gestures are ignored)
- The sequence **times out after 2.5 seconds** — if you're too slow, the buffer resets
- After a jutsu fires, you can immediately start a new sequence
- If your 3-gesture combo doesn't match any jutsu, the buffer shifts (drops the oldest gesture and keeps trying)

---

## 🔥 The 15 Jutsus

### 🔥 Fire Element

| Jutsu | Sequence | Damage | Chakra | Cooldown | Description |
|-------|----------|--------|--------|----------|-------------|
| **Fireball Jutsu** | ✊ → 🖐️ → ✌️ | 22 | 20 | 3s | A blazing ball of fire hurled at the opponent |
| **Fire Dragon Flame** | 🖐️ → ✊ → 👍 | 35 | 35 | 6s | A massive dragon of flame that engulfs the battlefield |
| **Phoenix Flower Jutsu** | ✌️ → ☝️ → ✊ | 15 | 12 | 2s | Multiple small fireballs that scatter toward the enemy |

### 💧 Water Element

| Jutsu | Sequence | Damage | Chakra | Cooldown | Description |
|-------|----------|--------|--------|----------|-------------|
| **Water Dragon Jutsu** | 🖐️ → ✌️ → ✊ | 30 | 30 | 5s | A towering dragon of water crashes down on the enemy |
| **Water Bullet** | ✊ → ☝️ → 🖐️ | 18 | 15 | 2.5s | A high-pressure burst of water aimed at the foe |
| **Water Prison Jutsu** | 👍 → 🖐️ → ✊ | 12 | 25 | 8s | Traps the opponent in a sphere of water |

### ⚡ Lightning Element

| Jutsu | Sequence | Damage | Chakra | Cooldown | Description |
|-------|----------|--------|--------|----------|-------------|
| **Lightning Bolt** | ☝️ → ✌️ → 🖐️ | 25 | 22 | 3.5s | A crackling bolt of lightning strikes from above |
| **Chidori** | ✊ → ✌️ → ☝️ | 40 | 40 | 8s | A devastating blade of lightning chakra |
| **Lightning Net** | 👍 → ☝️ → 🖐️ | 16 | 18 | 3s | An electrified net that shocks the opponent |

### 🪨 Earth Element

| Jutsu | Sequence | Damage | Chakra | Cooldown | Description |
|-------|----------|--------|--------|----------|-------------|
| **Earth Wall** | 🖐️ → ✊ → ☝️ | 14 | 15 | 2.5s | A defensive wall of stone that crumbles into the enemy |
| **Rock Avalanche** | ✊ → 👍 → ✊ | 32 | 32 | 6s | A cascade of massive boulders rains down |
| **Earth Spear** | ☝️ → ✊ → ✌️ | 20 | 18 | 3s | Sharp spikes of stone erupt from below the enemy |

### 🌪️ Wind Element

| Jutsu | Sequence | Damage | Chakra | Cooldown | Description |
|-------|----------|--------|--------|----------|-------------|
| **Wind Blade** | ✌️ → 🖐️ → ☝️ | 20 | 16 | 2.5s | Razor-sharp blades of wind slice through the air |
| **Great Hurricane** | 🖐️ → 👍 → ✌️ | 28 | 28 | 5s | A devastating tornado that tears through everything |
| **Air Bullet** | 👍 → ✊ → ☝️ | 17 | 14 | 2s | A compressed ball of air fired at high speed |

---

## 🌀 Elemental Advantage Wheel

Elements follow a rock-paper-scissors cycle. Using the right element gives you **1.5× damage**, but the wrong one cuts damage to **0.5×**.

```
         🔥 Fire
        ↗       ↘
   💧 Water    🌪️ Wind
      ↑           ↓
   ⚡ Lightning ← 🪨 Earth
```

| Attacker ↓ / Defender → | 🔥 Fire | 💧 Water | ⚡ Lightning | 🪨 Earth | 🌪️ Wind |
|--------------------------|---------|----------|-------------|---------|---------|
| 🔥 **Fire** | 1.0× | 0.5× | 1.0× | 1.0× | **1.5×** |
| 💧 **Water** | **1.5×** | 1.0× | 0.5× | 1.0× | 1.0× |
| ⚡ **Lightning** | 1.0× | **1.5×** | 1.0× | 0.5× | 1.0× |
| 🪨 **Earth** | 1.0× | 1.0× | **1.5×** | 1.0× | 0.5× |
| 🌪️ **Wind** | 0.5× | 1.0× | 1.0× | **1.5×** | 1.0× |

### Quick Memory Aid
> **Fire burns Wind → Wind sweeps Earth → Earth grounds Lightning → Lightning shocks Water → Water douses Fire**

### Strategic Tip
The elemental multiplier is based on the **opponent's last-used element**. If the AI just cast a Fire jutsu, hitting back with Water deals 1.5× damage!

---

## 💫 Chakra System

- **Starting Chakra**: 100
- **Regeneration**: 5 per second (passive)
- Every jutsu costs chakra to cast — if you don't have enough, the jutsu fails
- **Strategy**: Cheap jutsus (12–18 chakra) let you attack frequently, while expensive ones (35–40) deal massive damage but leave you vulnerable

### Chakra Costs by Tier
| Tier | Cost Range | Examples |
|------|-----------|---------|
| Quick attacks | 12–18 | Phoenix Flower, Air Bullet, Earth Wall |
| Standard attacks | 20–30 | Fireball, Water Dragon, Lightning Bolt |
| Ultimate attacks | 32–40 | Chidori, Fire Dragon, Rock Avalanche |

---

## 🔥 Combo Streak System

Landing consecutive hits builds a **combo streak** that multiplies your damage:

| Combo | Multiplier | Notification |
|-------|-----------|-------------|
| 1 hit | 1.0× | — |
| 2 hits | 1.1× | — |
| 3 hits | 1.25× | 🔥 3-HIT COMBO! |
| 4 hits | 1.4× | — |
| 5+ hits | 1.6× | ⚡ 5-HIT COMBO! |
| 7+ hits | 1.6× | 💀 UNSTOPPABLE! |

### Combo Rules
- Each successful jutsu that deals damage **increases the combo counter**
- **Taking damage from the AI resets your combo to 0**
- The combo also resets after **8 seconds of inactivity** (no hits)
- **Strategy**: Use fast, cheap jutsus to build combo, then unleash an expensive one at high multiplier!

---

## ⏱️ Speed Multiplier

How fast you perform the 3-gesture sequence affects your damage:

| Speed | Time | Multiplier |
|-------|------|-----------|
| ⚡ Lightning fast | < 0.5s | 1.5× |
| 🔥 Very fast | 0.5 – 0.8s | 1.3× |
| ✅ Fast | 0.8 – 1.2s | 1.15× |
| 🟡 Normal | 1.2 – 1.6s | 1.0× |
| 🟠 Slow | 1.6 – 2.0s | 0.85× |
| 🔴 Very slow | > 2.0s | 0.7× |

Quick, clean hand sign transitions = more damage!

---

## 🧮 Damage Formula

Final damage is calculated as:

```
Damage = Base Damage × Element Multiplier × Speed Multiplier × Combo Multiplier
```

### Example
> You cast **Chidori** (base 40, Lightning) against an opponent who last used Water.
> You performed the sequence in 0.7 seconds, and you're on a 3-hit combo.
>
> `40 × 1.5 (Lightning beats Water) × 1.3 (very fast) × 1.25 (3-combo) = 97 damage!`

---

## ⏳ Cooldowns

Each jutsu has a **cooldown timer** after use — you can't spam the same attack:

| Cooldown | Jutsus |
|----------|--------|
| 2–2.5s | Phoenix Flower, Air Bullet, Earth Wall, Wind Blade |
| 3–3.5s | Fireball, Lightning Bolt, Lightning Net, Earth Spear |
| 5–6s | Water Dragon, Fire Dragon, Rock Avalanche, Great Hurricane |
| 8s | Chidori, Water Prison |

**Tip**: While one jutsu is on cooldown, switch to a different element or jutsu!

---

## 🤖 AI Opponent (PvE Mode)

### Difficulty Levels

| Difficulty | Reaction Speed | Behavior |
|-----------|---------------|----------|
| 😊 **Easy** | Slow (3–6s) | Picks random jutsus, rarely counters |
| 😤 **Medium** | Moderate (2–4s) | Sometimes exploits elemental advantage |
| 💀 **Hard** | Fast (1–2.5s) | Frequently counters your last element, aggressive |

The AI opponent:
- Uses the same jutsu database as you
- Has the same HP (100) and chakra (100) pools
- Gets smarter about element countering at higher difficulties
- Has slightly imperfect timing to feel human-like

---

## 🎮 Game Modes

### ⚔️ VS AI
Battle against a computer opponent. Choose Easy, Medium, or Hard difficulty. The game ends when one fighter's HP reaches 0.

### 🎯 Practice
Free-play mode to test gesture recognition. No opponent, no damage — just practice your hand signs and see which jutsus you can trigger.

### 🌐 PvP Online *(Coming Soon)*
Battle another player in real-time over the internet.

---

## 🖥️ HUD Guide

| Element | Location | Description |
|---------|----------|-------------|
| **Health Bars** | Top | Your HP (left, cyan) and Opponent HP (right, pink) |
| **Timer** | Top center | Elapsed battle time |
| **Chakra Bar** | Bottom left | Your remaining chakra (blue/purple bar) |
| **Combo Counter** | Bottom center-left | Current combo streak and damage multiplier |
| **Gesture Icon** | Bottom center | Shows your currently detected hand sign |
| **Sequence Slots** | Bottom right | 3 slots showing your current gesture sequence progress |
| **Jutsu List** | Bottom right corner | Click 📜 to see all jutsu sequences during battle |
| **DEBUG** | Top left | Toggle hand tracking skeleton overlay |
| **✕ EXIT** | Top left | Return to main menu |
| **🔊** | Top right | Toggle sound effects |

---

## 💡 Pro Tips

1. **Learn 2–3 jutsus first** — Don't try to memorize all 15. Pick a few from different elements.
2. **Read the AI's attacks** — When you see what element the AI used, counter with the one that beats it!
3. **Build combos with cheap jutsus** — Phoenix Flower (12 chakra) and Air Bullet (14 chakra) are great combo builders.
4. **Save Chidori for big moments** — At 40 chakra and 8s cooldown, it's high risk but devastating (40 base damage × multipliers).
5. **Speed matters** — Practice smooth transitions between signs. Sub-1-second sequences get up to 1.5× damage.
6. **Watch your chakra** — Don't spam expensive jutsus or you'll run out and have to wait for regen.
7. **Use the Practice mode** — Get comfortable with gesture detection before battling the AI.

---

## 🎮 Controls

| Action | Input |
|--------|-------|
| Cast jutsu | Perform a 3-gesture hand sign sequence in front of camera |
| View jutsu list | Click 📜 **Jutsu List** button |
| Toggle debug overlay | Click **DEBUG** button |
| Toggle sound | Click 🔊 button |
| Exit to menu | Click **✕ EXIT** button |

---

*Good luck, shinobi! Master the hand signs, exploit the elements, and become the ultimate jutsu master! ⚡*
