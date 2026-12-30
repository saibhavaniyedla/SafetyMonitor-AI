// backend/index.js
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import connectDB from './database.js';
import Scan from './models/Scan.js';
import generateExcel from './utils/generateExcel.js';

const app = express();
app.use(cors());
app.use(express.json());

// ===== LOGGING SETUP =====
const LOG_FILE = 'backend.log';
const log = (level, msg) => {
  const timestamp = new Date().toISOString();
  const logMsg = `[${timestamp}] [${level}] ${msg}`;
  console.log(logMsg);
  fs.appendFileSync(LOG_FILE, logMsg + '\n', { encoding: 'utf-8' });
};

log('INFO', 'Backend server starting...');

const runPythonScript = (scriptPath, timeoutMs = 120000) => new Promise((resolve, reject) => {
  const tryCommands = ['python', 'python3', 'py'];
  log('DEBUG', `Starting Python detection for: ${scriptPath}`);

  const runCmd = (cmds) => {
    if (cmds.length === 0) {
      log('ERROR', 'No python executable found on PATH');
      return reject(new Error('No python executable found on PATH'));
    }
    const cmd = cmds.shift();
    log('DEBUG', `Attempting to spawn: ${cmd} ${scriptPath}`);

    // Spawn the Python process
    const py = spawn(cmd, [scriptPath], { cwd: process.cwd(), windowsHide: true });

    let stdout = '';
    let stderr = '';
    let finished = false;

    const timeout = setTimeout(() => {
      if (!finished) {
        finished = true;
        try { py.kill(); } catch (e) {}
        log('WARN', `Process timeout after ${timeoutMs}ms, killing...`);
        resolve({ cmd, code: -1, stdout, stderr: stderr + '\nProcess killed due to timeout' });
      }
    }, timeoutMs);

    py.stdout.on('data', (data) => {
      const chunk = data.toString();
      stdout += chunk;
      log('STDOUT', chunk.trim());
    });

    py.stderr.on('data', (data) => {
      const chunk = data.toString();
      stderr += chunk;
      log('STDERR', chunk.trim());
    });

    py.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      log('INFO', `Python process exited with code: ${code}`);
      resolve({ cmd, code, stdout, stderr });
    });

    py.on('error', (err) => {
      clearTimeout(timeout);
      log('ERROR', `Spawn error for ${cmd}: ${err.message}`);
      if (err && err.code === 'ENOENT') {
        // Try the next candidate executable
        log('DEBUG', `${cmd} not found, trying next candidate...`);
        runCmd(cmds);
      } else {
        reject(err);
      }
    });
  };

  runCmd(tryCommands.slice());
});

// ===== Simple JSON user DB =====
const USERS_FILE = path.join(process.cwd(), 'backend', 'users.json');

const ensureUsersFile = () => {
  try {
    if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]', { encoding: 'utf8' });
  } catch (err) {
    log('ERROR', `Failed to ensure users file: ${String(err)}`);
  }
};

const readUsers = () => {
  ensureUsersFile();
  try {
    const raw = fs.readFileSync(USERS_FILE, { encoding: 'utf8' });
    return JSON.parse(raw || '[]');
  } catch (err) {
    log('ERROR', `Failed to read users: ${String(err)}`);
    return [];
  }
};

const writeUsers = (users) => {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), { encoding: 'utf8' });
  } catch (err) {
    log('ERROR', `Failed to write users: ${String(err)}`);
  }
};

const hashPassword = (password, salt = null) => {
  const _salt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, _salt, 64).toString('hex');
  return { salt: _salt, hash: derived };
};

const validatePassword = (password) => {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!/\d/.test(password)) {
    return 'Password must contain at least one number';
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return 'Password must contain at least one special character';
  }
  return null; // Valid password
};

app.post('/register', (req, res) => {
  log('INFO', 'POST /register called');
  const { name, email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });

  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  const users = readUsers();
  const exists = users.find(u => u.email.toLowerCase() === String(email).toLowerCase());
  if (exists) return res.status(409).json({ error: 'User already exists' });

  const { salt, hash } = hashPassword(password);
  const newUser = {
    id: `usr-${Date.now()}`,
    name: name || 'New Officer',
    email,
    salt,
    passwordHash: hash,
    role: 'Safety Officer',
    avatar: `https://picsum.photos/seed/${encodeURIComponent(email)}/100/100`,
    lastLogin: Date.now()
  };

  users.push(newUser);
  writeUsers(users);

  const safeUser = { ...newUser };
  delete safeUser.passwordHash;
  delete safeUser.salt;

  res.status(201).json({ user: safeUser });
});

app.post('/login', (req, res) => {
  log('INFO', 'POST /login called');
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });

  const users = readUsers();
  const user = users.find(u => u.email.toLowerCase() === String(email).toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const { hash } = hashPassword(password, user.salt);
  if (hash !== user.passwordHash) return res.status(401).json({ error: 'Invalid credentials' });

  user.lastLogin = Date.now();
  writeUsers(users);

  const safeUser = { ...user };
  delete safeUser.passwordHash;
  delete safeUser.salt;

  res.json({ user: safeUser });
});

app.post('/change-password', (req, res) => {
  log('INFO', 'POST /change-password called');
  const { email, oldPassword, newPassword } = req.body || {};
  
  if (!email || !oldPassword || !newPassword) {
    return res.status(400).json({ error: 'email, oldPassword, and newPassword are required' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  const users = readUsers();
  const user = users.find(u => u.email.toLowerCase() === String(email).toLowerCase());
  
  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }

  // Verify old password
  const { hash: oldHash } = hashPassword(oldPassword, user.salt);
  if (oldHash !== user.passwordHash) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  // Hash new password with new salt
  const { salt: newSalt, hash: newHash } = hashPassword(newPassword);
  user.salt = newSalt;
  user.passwordHash = newHash;
  user.lastLogin = Date.now();
  
  writeUsers(users);
  log('INFO', `Password changed for user: ${email}`);

  res.json({ success: true, message: 'Password changed successfully' });
});

app.post('/run-test', async (req, res) => {
  log('INFO', 'POST /run-test endpoint called');
  const scriptPath = path.join(process.cwd(), 'backend', 'test.py');
  log('DEBUG', `Script path resolved to: ${scriptPath}`);
  
  try {
    const result = await runPythonScript(scriptPath);
    log('SUCCESS', `Python execution completed successfully (code: ${result.code})`);
    res.json({ code: result.code, stdout: result.stdout, stderr: result.stderr });
  } catch (err) {
    log('ERROR', `Exception during Python execution: ${String(err)}`);
    res.status(500).json({ error: String(err) });
  }
});

// Connect to MongoDB
connectDB();

// Endpoint to save a scan
app.post('/api/scans', async (req, res) => {
  try {
    const { officerId, scanDetails } = req.body;
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      console.log('MongoDB not connected, skipping save');
      res.status(201).json({ message: 'Scan processed (database not available)', scanId: `local-${Date.now()}` });
      return;
    }
    const newScan = new Scan({ officerId, clientId: scanDetails.id, scanDetails });
    const savedScan = await newScan.save();
    res.status(201).json({ message: 'Scan saved successfully', scanId: savedScan._id.toString() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to save scan' });
  }
});

// Endpoint to get daily scans
app.get('/api/scans/:date', async (req, res) => {
  try {
    const { date } = req.params;
    const { officerId } = req.query;

    if (!officerId) {
      return res.status(400).json({ message: 'officerId is required' });
    }

    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);

    const scans = await Scan.find({
      officerId: officerId,
      timestamp: {
        $gte: startDate,
        $lt: endDate,
      },
    });

    res.status(200).json(scans);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch scans' });
  }
});

// Endpoint to download daily scan report as Excel
app.get('/api/scans/:date/download', async (req, res) => {
  try {
    const { date } = req.params;
    const { officerId } = req.query;

    if (!officerId) {
      return res.status(400).json({ message: 'officerId is required' });
    }

    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);

    const scans = await Scan.find({
      officerId: officerId,
      timestamp: {
        $gte: startDate,
        $lt: endDate,
      },
    });

    const filePath = path.join(process.cwd(), `Daily_Scan_Report_${date}.xlsx`);
    await generateExcel(scans, filePath);

    res.download(filePath, `Daily_Scan_Report_${date}.xlsx`, (err) => {
      if (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to download report' });
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to generate report' });
  }
});

// Endpoint to delete a scan
app.delete('/api/scans/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Log the incoming ID for debugging
    console.log(`Received request to delete scan with ID: ${id}`);

    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      console.log('MongoDB not connected, cannot delete scan from database');
      return res.status(404).json({ message: 'Scan not found in database' });
    }

    let deletedScan;

    if (id.startsWith('audit-')) {
      // Handle audit-prefixed id by extracting clientId and finding exact match
      const clientId = id.replace('audit-', '');
      console.log(`Extracted clientId: ${clientId}`);
      deletedScan = await Scan.findOneAndDelete({ clientId });
    } else {
      // Validate ObjectId format
      if (!mongoose.Types.ObjectId.isValid(id)) {
        console.error(`Invalid ObjectId format: ${id}`);
        return res.status(400).json({ message: 'Invalid scan ID format' });
      }
      deletedScan = await Scan.findByIdAndDelete(id);
    }

    if (!deletedScan) {
      return res.status(404).json({ message: 'Scan not found' });
    }
    res.status(200).json({ message: 'Scan deleted successfully' });
  } catch (error) {
    console.error('Delete scan error:', error);
    res.status(500).json({ message: 'Failed to delete scan', error: error.message });
  }
});

// Endpoint to download daily scan report as JSON
app.get('/api/scans/:date/download-json', async (req, res) => {
  try {
    console.log('Download JSON request for date:', req.params.date);
    console.log('Scan model loaded:', !!Scan);
    console.log('Mongoose connected:', mongoose.connection.readyState);

    const { date } = req.params;
    const { officerId } = req.query;

    if (!officerId) {
      return res.status(400).json({ message: 'officerId is required' });
    }

    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);
    console.log('Querying scans from', startDate, 'to', endDate, 'for officerId:', officerId);

    let scans = [];
    try {
      scans = await Scan.find({
        officerId: officerId,
        timestamp: {
          $gte: startDate,
          $lt: endDate,
        },
      });
    } catch (err) {
      console.error('Error querying scans:', err);
      log('ERROR', `Error querying scans: ${err.message}`);
      // scans remains []
    }
    console.log('Found scans:', scans.length);

    // Transform scans to match the desired JSON structure
    const transformedScans = scans.map(scan => {
      try {
        const timestamp = scan.timestamp instanceof Date ? scan.timestamp.getTime() : new Date(scan.timestamp).getTime();
        return {
          id: `audit-${timestamp}`,
          timestamp,
          ...scan.scanDetails
        };
      } catch (err) {
        console.error('Error processing scan:', scan._id, err);
        return null;
      }
    }).filter(s => s !== null);

    const fileName = `Daily_Scan_Report_${date}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    res.send(JSON.stringify(transformedScans, null, 2));
  } catch (error) {
    console.error('Error in download-json:', error);
    res.status(500).json({ message: 'Failed to generate JSON report', error: error.message });
  }
});

app.get('/', (_req, res) => {
  log('INFO', 'Health check: GET / endpoint called');
  res.send('Backend is running');
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  log('SUCCESS', `Server running on http://localhost:${PORT}`);
  log('INFO', `Logs saved to: ${path.resolve(LOG_FILE)}`);
});
