
// Standalone generator script — prints JSON lines to stdout every 1s.

function getRandomSpeed() {
  return +(Math.random() * 120).toFixed(2); // 0 - 120
}

let running = true;
const intervalMs = 1000;

const interval = setInterval(() => {
  if (!running) return;
  const speed = getRandomSpeed();
  // Print JSON line so parent can parse it
  console.log(JSON.stringify({ speed }));
}, intervalMs);

// graceful shutdown when parent sends SIGTERM or SIGINT
function shutdown() {
  running = false;
  clearInterval(interval);
  // send a final event
  console.log(JSON.stringify({ event: 'stopping' }));
  // allow stdout to flush, then exit
  setTimeout(() => process.exit(0), 100);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// optional: listen to stdin "stop" command
process.stdin.resume();
process.stdin.on('data', (d) => {
  if ((d || '').toString().trim() === 'stop') shutdown();
});

