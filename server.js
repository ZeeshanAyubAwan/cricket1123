const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { spawn } = require('child_process');
const path = require('path');

// Initialize Express App and HTTP Server
const app = express();
const server = http.createServer(app);

// Setup Socket.IO for real-time video transmission
const io = new Server(server, {
    cors: { origin: '*' }
});

// Serve the HTML, CSS, and JS files from the current folder
app.use(express.static(path.join(__dirname)));

// Variable to hold the FFMPEG process
let ffmpegProcess;

io.on('connection', (socket) => {
    console.log(`🔌 New client connected: ${socket.id}`);

    // When the Switcher Dashboard wants to START the broadcast
    socket.on('start-broadcast', (streamKey) => {
        if (ffmpegProcess) {
            console.log('Broadcast is already running.');
            return;
        }

        console.log('🚀 Starting Broadcast to Facebook Live...');
        const rtmpUrl = `rtmps://live-api-s.facebook.com:443/rtmp/${streamKey}`;

        // 🎥 FFMPEG COMMAND to convert WebM from the browser to RTMP for Facebook
        const ffmpegArgs = [
            '-i', '-', // Input comes from stdin (the browser via websockets)
            '-c:v', 'libx264', // Video codec required by Facebook
            '-preset', 'veryfast',
            '-tune', 'zerolatency',
            '-b:v', '2500k', // Video bitrate (quality)
            '-maxrate', '2500k',
            '-bufsize', '5000k',
            '-pix_fmt', 'yuv420p',
            '-g', '60', // Keyframe interval (2 seconds at 30fps)
            '-c:a', 'aac', // Audio codec required by Facebook
            '-b:a', '128k', // Audio bitrate
            '-ar', '44100', // Audio sample rate
            '-f', 'flv', // Output format for RTMP
            rtmpUrl // Target Facebook RTMP URL
        ];

        // Spawn the FFMPEG process
        ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

        ffmpegProcess.stdout.on('data', (data) => {
            console.log(`FFMPEG LOG: ${data}`);
        });

        ffmpegProcess.stderr.on('data', (data) => {
            console.error(`FFMPEG ERR: ${data}`);
        });

        ffmpegProcess.on('close', (code) => {
            console.log(`FFMPEG process exited with code ${code}`);
            ffmpegProcess = null;
        });
    });

    // Receive Video Data Chunks from the Browser Dashboard
    socket.on('video-stream', (data) => {
        if (ffmpegProcess && ffmpegProcess.stdin.writable) {
            // Write the incoming video chunk (Buffer) directly to FFMPEG's input
            ffmpegProcess.stdin.write(data);
        }
    });

    // When the Switcher Dashboard wants to STOP the broadcast
    socket.on('stop-broadcast', () => {
        if (ffmpegProcess) {
            console.log('🛑 Stopping Broadcast...');
            ffmpegProcess.stdin.end(); // Close the input stream which tells FFMPEG to finish
            ffmpegProcess.kill('SIGINT');
            ffmpegProcess = null;
        }
    });

    socket.on('disconnect', () => {
        console.log(`❌ Client disconnected: ${socket.id}`);
        // If the main dashboard disconnects, stop the broadcast
        if (ffmpegProcess) {
            ffmpegProcess.stdin.end();
            ffmpegProcess.kill('SIGINT');
            ffmpegProcess = null;
        }
    });
});

// Start the server on Port 3000
const PORT = 3000;
server.listen(PORT, () => {
    console.log(`🌍 Server is running on http://localhost:${PORT}`);
    console.log(`▶️ Open http://localhost:${PORT}/dashboard.html in your browser`);
});
