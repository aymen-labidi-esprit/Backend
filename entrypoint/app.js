var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var { spawn } = require('child_process');
var ioClient = require('socket.io-client');
var axios = require('axios');

var app = express();

const DISCOVERY_URL = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://gateway:3000';

// Serve React build (production) or proxy to React dev server (development)
// For production: build React app first with: cd client && npm run build
// For development: run React dev server with: cd client && npm start

// view engine setup (kept for backward compatibility)
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'twig');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Serve React static files in production
const reactBuildPath = path.join(__dirname, 'client', 'build');
if (require('fs').existsSync(reactBuildPath)) {
  console.log('✓ Serving React build from:', reactBuildPath);
  app.use(express.static(reactBuildPath));
} else {
  console.log('⚠ React build not found. Run: cd client && npm run build');
  console.log('   Or run React dev server: cd client && npm start');
}

app.use(express.static(path.join(__dirname, 'public')));

// --- Socket.io Server (For Dashboard Logs) ---
// var server = require('http').Server(app); // REMOVED: Using server from bin/www
// var io = require('socket.io')(server); // REMOVED: Passed from bin/www

let io; // Will be set via app.setSocketIo

app.setSocketIo = function (socketIoInstance) {
  io = socketIoInstance;

  // --- Socket.io Server Events ---
  io.on('connection', (socket) => {
    socket.on('subscribe_logs', (serviceName) => {
      socket.join(serviceName);
      // Send history
      if (logs[serviceName]) {
        socket.emit('log_history', logs[serviceName]);
      }
    });

    socket.on('unsubscribe_logs', (serviceName) => {
      socket.leave(serviceName);
    });
  });
};

// --- Process Management ---
const servicesConfig = {
  'discovery': { path: '../service-discovery/server.js', port: 4000 },
  'gateway': { path: '../getway/gateway.js', port: 3000 },
  'user-service': { path: '../microservices/user/app.js', port: 3001 },
  'trotinette-service': { path: '../microservices/trotinette/app.js', port: 3002 },
  'reservation-service': { path: '../microservices/reservation/app.js', port: 3003 },
  'maintenance-service': { path: '../microservices/maintenance/app.js', port: 3004 },
  'events-service': { path: '../microservices/events/app.js', port: 3005 },
  'warehouse-service': { path: '../microservices/warehouse/app.js', port: 3006 }
};

const processes = {}; // Map: serviceName -> ChildProcess
const logs = {}; // Map: serviceName -> Array of strings (Circular Buffer)

function addLog(name, message) {
  if (!logs[name]) logs[name] = [];
  const timestamp = new Date().toLocaleTimeString();
  const logLine = `[${timestamp}] ${message}`;
  logs[name].push(logLine);
  if (logs[name].length > 100) logs[name].shift(); // Keep last 100 lines

  // Broadcast to subscribers
  if (io) {
    io.to(name).emit('log_chunk', logLine);
  }
}

function startService(name) {
  if (processes[name]) return; // Already running managed process

  const config = servicesConfig[name];
  if (!config) return console.error(`Unknown service: ${name}`);

  console.log(`Starting ${name}...`);
  addLog(name, `--- Starting ${name} ---`);

  const scriptPath = path.resolve(__dirname, config.path);
  const child = spawn('node', [scriptPath], { cwd: path.join(__dirname, '..') });

  child.stdout.on('data', (data) => {
    const msg = data.toString().trim();
    console.log(`[${name}] ${msg}`);
    addLog(name, msg);
  });

  child.stderr.on('data', (data) => {
    const msg = data.toString().trim();
    console.error(`[${name}] ${msg}`);
    addLog(name, `ERROR: ${msg}`);
  });

  child.on('close', (code) => {
    console.log(`[${name}] exited with code ${code}`);
    addLog(name, `--- Exited with code ${code} ---`);
    delete processes[name];
  });

  processes[name] = child;
}

function stopService(name) {
  const child = processes[name];
  if (child) {
    console.log(`Stopping ${name}...`);
    addLog(name, `--- Stopping ${name} ---`);
    child.kill('SIGKILL'); // Force kill to ensure it stops immediately
    delete processes[name];
  }
}

// --- Socket.io Client (Connect to Discovery) ---
const discoverySocket = ioClient(DISCOVERY_URL, {
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});

let discoveredServices = [];

discoverySocket.on('connect', () => {
  console.log('Connected to Discovery Service');
});

discoverySocket.on('services_update', (services) => {
  discoveredServices = services;
});



// --- Auto-start Discovery ---
async function ensureDiscoveryRunning() {
  try {
    await axios.get(`${DISCOVERY_URL}/health`, { timeout: 1000 });
    console.log('Discovery service is already running.');
  } catch (error) {
    console.log('Discovery service not reachable. Starting it...');
    startService('discovery');
  }
}

// Run check on startup
// ensureDiscoveryRunning(); // Disabled to allow manual control by user

// --- Expose Data for Routes ---
app.getServiceData = function () {
  return {
    processes,
    discoveredServices,
    servicesConfig,
    discoverySocket
  };
};

// --- Routes ---
var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');

app.use('/', indexRouter);
app.use('/users', usersRouter);

app.post('/api/start/:name', (req, res) => {
  startService(req.params.name);
  res.json({ status: 'ok' });
});

app.post('/api/stop/:name', (req, res) => {
  stopService(req.params.name);
  res.json({ status: 'ok' });
});

app.post('/api/restart/:name', (req, res) => {
  stopService(req.params.name);
  setTimeout(() => startService(req.params.name), 1000); // Wait a bit
  res.json({ status: 'ok' });
});

// simple health endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'entrypoint', port: 5050 });
});

// Serve React app for all other routes (SPA fallback)
app.get('*', (req, res, next) => {
  // Skip API routes and health check
  if (req.path.startsWith('/api/') || req.path === '/health') {
    return next();
  }

  const indexPath = path.join(__dirname, 'client', 'build', 'index.html');
  if (require('fs').existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    // Fallback to Twig views if React build doesn't exist
    next();
  }
});

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;
