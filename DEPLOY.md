# 🚀 Deploying Jutsu Clash Online

Now that Jutsu Clash has a PvP WebSocket server, you can deploy it to the internet so you and your friends can battle from different computers!

## Architecture

The project consists of two parts that need to be deployed:
1. **Frontend (Vite UI)**: Static HTML/JS/CSS that runs in the browser and accesses the webcam.
2. **Backend (Node.js WebSocket)**: The server that syncs the state between two players securely.

---

## Step 1: Deploy the Backend (WebSocket Server)

We recommend **Render.com** or **Railway.app** for free Node.js hosting with excellent WebSocket support.

### Option A: Render.com (Recommended Free Tier)
1. Commit your code to a GitHub repository.
2. Sign up at [Render.com](https://render.com) and click **New > Web Service**.
3. Connect your GitHub repository.
4. Set the following configuration:
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm run server` (Make sure your `package.json` has `"server": "node server/server.js"`)
5. Click **Create Web Service**.
6. Render will give you a URL (e.g., `https://jutsu-clash-server.onrender.com`).
   - *Note down this URL. For WebSockets, it will translate to `wss://jutsu-clash-server.onrender.com`.*

---

## Step 2: Configure the Frontend

Now that your server is running online, you need to tell the frontend GUI where to connect.

1. Open `src/network/pvpClient.js`
2. Scroll down to the `_getServerUrl()` method.
3. Update the production URL to point to your new Render server:

```javascript
  _getServerUrl() {
    const hostname = window.location.hostname;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    
    if (isLocal) {
      return `ws://${hostname}:8080`; // Keep local testing working
    }
    
    // PRODUCTION CONFIGURATION - REPLACE THIS URL!
    return `wss://jutsu-clash-server.onrender.com`;
  }
```

---

## Step 3: Deploy the Frontend

Because the frontend requires webcam access, it **MUST be served over HTTPS**. We recommend **Vercel** or **Netlify**.

### Option A: Vercel (Fastest for Vite)
1. Go to [Vercel.com](https://vercel.com/) and sign in with GitHub.
2. Click **Add New > Project** and select your GitHub repository.
3. Vercel automatically detects Vite and configures the build settings (`npm run build`, `dist` folder).
4. Click **Deploy**.
5. Once finished, Vercel gives you an `https://...` link. 

### Why HTTPS is Required:
Browser security prevents access to `navigator.mediaDevices.getUserMedia()` (the webcam) on non-HTTPS sites. The only exception is `localhost`. Your frontend *must* be deployed on a secure HTTPS domain for the game to work online.

---

## 🎬 Testing Your Production Build

1. Send your Vercel (frontend) link to a friend.
2. Both of you accept the webcam permissions.
3. You click **START > PvP Online > Create Room**.
4. You give your friend the 4-letter Room Code.
5. Your friend enters the code in **Join Room**.
6. You both click **READY**.
7. *Clash!*
