const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const bodyParser = require('body-parser');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET','POST']
  }
});

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(bodyParser.json());

// MongoDB Connection
const mongoURI = "mongodb://localhost:27017/speedometer";
mongoose.connect(mongoURI)
  .then(() => console.log("Connected to MongoDB using Mongoose!"))
  .catch((err) => console.error("Error connecting to MongoDB:", err));

// Speed Schema and Model
const speedSchema = new mongoose.Schema({
  speed: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
});
const SpeedData = mongoose.model('SpeedData', speedSchema);

// existing POST /speed endpoint still works (optional)
app.post('/speed', async (req, res) => {
  const { speed } = req.body;
  try {
    const newSpeed = new SpeedData({ speed });
    await newSpeed.save();
    console.log('Saved speed via /speed endpoint:', speed);
    io.emit('speedUpdate', { speed, timestamp: newSpeed.timestamp });
    res.sendStatus(200);
  } catch (error) {
    console.error('Error saving speed data:', error);
    res.status(500).send('Error saving data');
  }
});

// ---- spawn generator.js and pipe its output ----
let generatorProc = null;
let generatorRl = null;

function startGenerator(res) {
  if (generatorProc) {
    const msg = 'Generator already running';
    if (res) return res.status(409).json({ error: msg });
    return;
  }

  const scriptPath = path.join(__dirname, 'generator.js');

  generatorProc = spawn(process.execPath, [scriptPath], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env }
  });

  // read stdout line-by-line
  generatorRl = readline.createInterface({ input: generatorProc.stdout });

  generatorRl.on('line', async (line) => {
    // try parse JSON lines from generator
    try {
      const parsed = JSON.parse(line);
      if (parsed && typeof parsed.speed !== 'undefined') {
        const speedVal = Number(parsed.speed);
        // save to DB
        try {
          const doc = new SpeedData({ speed: speedVal });
          await doc.save();
          // broadcast to clients
          io.emit('speedUpdate', { speed: speedVal, timestamp: doc.timestamp });
        } catch (dbErr) {
          console.error('DB save error:', dbErr);
          io.emit('generatorLog', `DB error: ${dbErr.message}`);
        }
      } else if (parsed && parsed.event) {
        io.emit('generatorLog', `Event: ${parsed.event}`);
      } else {
        io.emit('generatorLog', `Out: ${line}`);
      }
    } catch (err) {
      // not JSON — forward raw
      io.emit('generatorLog', `Raw: ${line}`);
    }
  });

  generatorProc.stderr.on('data', (chunk) => {
    io.emit('generatorLog', `ERR: ${chunk.toString()}`);
  });

  generatorProc.on('close', (code, signal) => {
    io.emit('generatorLog', `Generator exited (code=${code}, signal=${signal})`);
    io.emit('generatorStatus', { running: false, message: `Exited (code ${code})` });
    try { generatorRl.close(); } catch {}
    generatorRl = null;
    generatorProc = null;
  });

  generatorProc.on('error', (err) => {
    io.emit('generatorLog', `Spawn error: ${err.message}`);
    io.emit('generatorStatus', { running: false, message: `Error: ${err.message}` });
    generatorProc = null;
  });

  io.emit('generatorStatus', { running: true, message: 'Generator started' });
  if (res) return res.json({ started: true, pid: generatorProc.pid });
}

function stopGenerator(res) {
  if (!generatorProc) {
    const msg = 'Generator is not running';
    if (res) return res.status(404).json({ error: msg });
    return;
  }
  try {
    generatorProc.kill('SIGTERM'); // graceful shutdown
    io.emit('generatorStatus', { running: false, message: 'Stopping generator' });
    if (res) return res.json({ stopping: true, pid: generatorProc.pid });
  } catch (err) {
    if (res) return res.status(500).json({ error: err.message });
  }
}

// Routes to control generator
app.post('/start-generator', (req, res) => startGenerator(res));
app.post('/stop-generator', (req, res) => stopGenerator(res));

// Optional status route
app.get('/status', (req, res) => {
  res.json({ running: !!generatorProc, pid: generatorProc ? generatorProc.pid : null });
});

// socket.io connection
io.on('connection', (socket) => {
  console.log('Client connected', socket.id);
  socket.emit('generatorStatus', { running: !!generatorProc, message: generatorProc ? 'Generator running' : 'Idle' });

  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
  });
});

// Start server
const PORT = 5000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
