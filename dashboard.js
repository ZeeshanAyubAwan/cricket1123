// State Variables
let activeCameraId = 1;
const videos = {
    1: document.getElementById('vid-cam1'),
    2: document.getElementById('vid-cam2'),
    3: document.getElementById('vid-cam3')
};
const canvas = document.getElementById('programCanvas');
const ctx = canvas.getContext('2d');

let isBroadcasting = false;
let overlayActive = true;

// Scoreboard State
let scoreData = {
    runs: 0,
    wickets: 0,
    teamName: "AAM CC",
    totalBalls: 0,
    target: 0
};

// History for Undo functionality
let actionHistory = [];

// Formatting Helper for Overs (e.g., 7 balls -> "1.1")
function getFormattedOvers(totalB) {
    const overs = Math.floor(totalB / 6);
    const balls = totalB % 6;
    return `${overs}.${balls}`;
}

// ==========================================
// 1. CAMERA ACCESS & SIMULATION
// ==========================================
async function initCameras() {
    try {
        // In a real multi-cam setup, you'd use WebRTC data streams (like PeerJS or Socket.io) 
        // to receive video tracks from 3 mobile phones connected via a unique URL.
        // For this demo, we will try to get the local webcam for Cam 1, 
        // and simulate Cam 2 and Cam 3 with placeholders/black screens if no other cameras exist.

        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        videos[1].srcObject = stream;

        // Simulating other feeds. If user has multiple cameras, we could loop mediaDevices.
        // For now, CAM 2 & 3 will just be static placeholder colors to demonstrate switching.
        drawPlaceholder(videos[2], "Waiting for Camera 2 (WebRTC)");
        drawPlaceholder(videos[3], "Waiting for Camera 3 (WebRTC)");

    } catch (e) {
        console.warn("Could not access local camera. Showing placeholders.");
        drawPlaceholder(videos[1], "Camera 1 Error/Missing");
        drawPlaceholder(videos[2], "Camera 2 Error/Missing");
        drawPlaceholder(videos[3], "Camera 3 Error/Missing");
    }
}

function drawPlaceholder(videoElement, text) {
    // Create a temporary canvas stream to fake a video input
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = 640; tmpCanvas.height = 360;
    const tCtx = tmpCanvas.getContext('2d');

    // Draw background
    tCtx.fillStyle = '#1e293b';
    tCtx.fillRect(0, 0, 640, 360);

    // Draw bouncing text
    tCtx.fillStyle = '#94a3b8';
    tCtx.font = '24px Outfit';
    tCtx.textAlign = 'center';
    tCtx.fillText(text, 320, 180);

    // Stream it to the video tag
    const stream = tmpCanvas.captureStream(30);
    videoElement.srcObject = stream;
}

// ==========================================
// 2. VIDEO SWITCHING & COMPOSITING (OBS STYLE)
// ==========================================
function switchCamera(id) {
    activeCameraId = id;

    // Update Badges
    document.querySelectorAll('.badge').forEach(b => {
        b.classList.remove('active');
        b.textContent = '';
    });

    const activeBadge = document.getElementById(`badge-cam${id}`);
    activeBadge.classList.add('active');
    activeBadge.textContent = 'LIVE';
}

// Render Loop for the Program Canvas
function renderLoop() {
    // 1. Draw Active Camera Feed
    const activeVideo = videos[activeCameraId];
    if (activeVideo && activeVideo.readyState >= 2) { // HAVE_CURRENT_DATA
        // Draw video to fill the 1280x720 canvas
        ctx.drawImage(activeVideo, 0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 2. Draw Scoreboard Overlay 
    if (overlayActive) {
        drawScoreboardOverlay();
    }

    requestAnimationFrame(renderLoop);
}

function drawScoreboardOverlay() {
    const marginX = 60;
    const marginY = 600;
    const w = 500;
    const h = 70;

    // Draw Background Bar (Glassmorphism look)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(marginX, marginY, w, h, 8);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)'; // Accent color border
    ctx.stroke();

    // Draw Team Name Container
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(marginX, marginY, 140, h, [8, 0, 0, 8]);
    ctx.fill();

    // Text settings
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';

    // Team Name
    ctx.font = 'bold 24px Outfit';
    ctx.textAlign = 'center';
    ctx.fillText(scoreData.teamName, marginX + 70, marginY + (h / 2));

    // Score (Runs/Wickets)
    ctx.textAlign = 'left';
    ctx.font = 'bold 36px Outfit';
    ctx.fillText(`${scoreData.runs}-${scoreData.wickets}`, marginX + 160, marginY + (h / 2));

    // Overs
    ctx.font = '20px Outfit';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`OVERS: ${getFormattedOvers(scoreData.totalBalls)}`, marginX + 300, marginY + (h / 2));

    // Target (if set)
    if (scoreData.target > 0) {
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 18px Outfit';
        ctx.fillText(`TARGET: ${scoreData.target}`, marginX + 300, marginY + (h / 2) - 30);
    }
}

// ==========================================
// 3. SCOREBOARD LOGIC & UNDO
// ==========================================
function addScore(type, amount, isLegalBall = true) {
    // Record action for undo functionality
    actionHistory.push({ type: type, amount: amount, isLegalBall: isLegalBall });

    if (type === 'runs') {
        scoreData.runs += amount;
        document.getElementById('runsDisplay').textContent = scoreData.runs;
        if (isLegalBall) addBall(1, false);
    } else if (type === 'extras') {
        scoreData.runs += amount;
        document.getElementById('runsDisplay').textContent = scoreData.runs;
        if (isLegalBall) addBall(1, false);
    } else if (type === 'wickets') {
        if (scoreData.wickets < 10) {
            scoreData.wickets += amount;
            document.getElementById('wicketsDisplay').textContent = scoreData.wickets;
            if (isLegalBall) addBall(1, false);
        }
    }
}

// Function to manually adjust balls
function addBall(amount, recordHistory = true) {
    if (recordHistory && amount > 0) {
        actionHistory.push({ type: 'manual_ball', amount: amount, isLegalBall: true });
    }

    scoreData.totalBalls += amount;
    if (scoreData.totalBalls < 0) scoreData.totalBalls = 0;

    const ovDisp = document.getElementById('oversDisplay');
    if (ovDisp) ovDisp.textContent = getFormattedOvers(scoreData.totalBalls);
}

// Undo the last action (runs + ball)
function undoLastAction() {
    if (actionHistory.length === 0) return; // Nothing to undo

    const lastAction = actionHistory.pop();

    if (lastAction.type === 'runs' || lastAction.type === 'extras') {
        scoreData.runs -= lastAction.amount;
        if (scoreData.runs < 0) scoreData.runs = 0;
        document.getElementById('runsDisplay').textContent = scoreData.runs;
    } else if (lastAction.type === 'wickets') {
        scoreData.wickets -= lastAction.amount;
        if (scoreData.wickets < 0) scoreData.wickets = 0;
        document.getElementById('wicketsDisplay').textContent = scoreData.wickets;
    }

    if (lastAction.isLegalBall) {
        scoreData.totalBalls -= 1;
        if (scoreData.totalBalls < 0) scoreData.totalBalls = 0;
        const ovDisp = document.getElementById('oversDisplay');
        if (ovDisp) ovDisp.textContent = getFormattedOvers(scoreData.totalBalls);
    }
}

function resetScore() {
    scoreData.runs = 0;
    scoreData.wickets = 0;
    scoreData.totalBalls = 0;
    actionHistory = [];
    document.getElementById('runsDisplay').textContent = 0;
    document.getElementById('wicketsDisplay').textContent = 0;
    const ovDisp = document.getElementById('oversDisplay');
    if (ovDisp) ovDisp.textContent = "0.0";
}

function toggleOverlay() {
    overlayActive = !overlayActive;
    const btn = document.getElementById('toggleOverlayBtn');
    if (overlayActive) {
        btn.textContent = 'Hide Overlay';
        btn.classList.add('btn-outline');
        btn.classList.remove('btn-danger');
    } else {
        btn.textContent = 'Show Overlay';
        btn.classList.remove('btn-outline');
        btn.classList.add('btn-danger');
    }
}

// Update UI listeners
document.getElementById('battingTeam').addEventListener('input', (e) => scoreData.teamName = e.target.value.toUpperCase());
document.getElementById('targetInput').addEventListener('input', (e) => scoreData.target = parseInt(e.target.value) || 0);

// ==========================================
// 4. BROADCASTING LOGIC (FACEBOOK LIVE RTMP)
// ==========================================
let mediaRecorder;

function toggleBroadcast() {
    const streamKey = document.getElementById('streamKey').value;
    const btn = document.getElementById('goLiveBtn');
    const statusText = document.getElementById('broadcastStatusText');
    const statusIndicator = document.getElementById('broadcastStatusIndicator');

    if (!isBroadcasting) {
        if (!streamKey || streamKey.trim() === '') {
            alert("Please enter a Facebook Stream Key to broadcast.");
            return;
        }

        /* 
           ARCHITECTURAL IMPLEMENTATION TRUTH:
           Using `canvas.captureStream(30)` gives us a MediaStream.
           Browsers cannot send RTMP natively to Facebook.
           We would send this stream via WebSocket to a Node.js backend.
           The Node.js backend uses FFMPEG to transcode the webm/vp8 websocket data into RTMP.
        */

        // Mocking the connection setup
        isBroadcasting = true;

        btn.textContent = 'End Broadcast';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-danger');

        statusText.textContent = 'LIVE ON FACEBOOK';
        statusText.style.color = '#ef4444';
        statusIndicator.classList.remove('offline');
        statusIndicator.classList.add('live');

        // In a real app:
        // const fbStream = canvas.captureStream(30);
        // mediaRecorder = new MediaRecorder(fbStream, { mimeType: 'video/webm;codecs=vp8' });
        // mediaRecorder.ondataavailable = (e) => { websocket.send(e.data); }
        // mediaRecorder.start(100);

    } else {
        isBroadcasting = false;

        btn.textContent = 'Start Broadcasting';
        btn.classList.add('btn-primary');
        btn.classList.remove('btn-danger');

        statusText.textContent = 'OFFLINE';
        statusText.style.color = 'inherit';
        statusIndicator.classList.add('offline');
        statusIndicator.classList.remove('live');

        // if (mediaRecorder) mediaRecorder.stop();
    }
}

// Initialize
initCameras();
requestAnimationFrame(renderLoop);
