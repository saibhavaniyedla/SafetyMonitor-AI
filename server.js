import express from 'express';
import cors from 'cors';
import { spawn } from 'child_process';
import path from 'path';

const app = express();
app.use(cors());
app.use(express.json());

const runPythonScript = (scriptPath) => new Promise((resolve, reject) => {
  const tryCommands = ['python', 'python3'];
  const runCmd = (cmds) => {
    if (cmds.length === 0) return reject(new Error('No python executable found'));
    const cmd = cmds.shift();
    const py = spawn(cmd, [scriptPath], { cwd: process.cwd() });

    let stdout = '';
    let stderr = '';

    py.stdout.on('data', (data) => { stdout += data.toString(); });
    py.stderr.on('data', (data) => { stderr += data.toString(); });

    py.on('close', (code) => resolve({ cmd, code, stdout, stderr }));
    py.on('error', (err) => {
      if (err && err.code === 'ENOENT') {
        // try next candidate
        runCmd(cmds);
      } else {
        reject(err);
      }
    });
  };
  runCmd(tryCommands.slice());
});

const executeHandler = async (req, res) => {
  const scriptPath = path.join(process.cwd(), 'cam', 'test.py');
  try {
    const result = await runPythonScript(scriptPath);
    res.json({ ok: true, cmd: result.cmd, code: result.code, stdout: result.stdout, stderr: result.stderr });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
};

app.post('/run-test', executeHandler);
app.post('/start-live-feed', executeHandler);

app.get('/health', (_req, res) => res.send('ok'));

const port = process.env.PORT || 3001;
app.listen(port, '0.0.0.0', () => console.log(`Python runner server listening on http://localhost:${port}`));
