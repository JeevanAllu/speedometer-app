const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const bodyParser = require('body-parser');
const cors = require('cors');

// Create Express app and HTTP server
const app = express();
const server = http.createServer(app);

// Configure Socket.io with CORS
const io = new Server(server, {
    cors: {
        origin: 'http://localhost:3000', // Allow your frontend
        methods: ['GET', 'POST'],        // Allow these HTTP methods
    },
});

// Middleware
app.use(cors({ origin: 'http://localhost:3000' })); // Enable CORS for frontend
app.use(bodyParser.json());                         // Parse JSON request bodies

//MongoDB Connection
const mongoURI = "mongodb://localhost:27017/";
mongoose.connect(mongoURI)
    .then(() => {
        console.log("Connected to MongoDB using Mongoose!");
    })
    .catch((error) => {
        console.error("Error connecting to MongoDB:", error);
    });

// Defining Speed Schema and Model
const speedSchema = new mongoose.Schema({
    speed: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
});
const SpeedData = mongoose.model('SpeedData', speedSchema);

// POST Endpoint to Save the Speed Data
app.post('/speed', async (req, res) => {
    const { speed } = req.body;
    try {
        const newSpeed = new SpeedData({ speed });
        await newSpeed.save();
        console.log('Saved speed:', speed);

        // Emit real-time speed updates to WebSocket clients
        io.emit('speedUpdate', { speed, timestamp: newSpeed.timestamp });
        res.sendStatus(200);
    } catch (error) {
        console.error('Error saving speed data:', error);
        res.status(500).send('Error saving data');
    }
});

// WebSocket Connection for Real-Time Updates
io.on('connection', (socket) => {
    console.log('WebSocket connected');

    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('WebSocket disconnected');
    });
});

// Start Server
const PORT = 5000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
