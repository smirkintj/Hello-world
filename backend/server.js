const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const cors = require('cors');
const db = require('./database');
const { getDailyPuzzle } = require('./puzzles');

const app = express();
app.use(express.json());
app.use(cors());

// ─── Auth middleware ───────────────────────────────────────────────────────────

function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return res.status(401).json({ error: 'Invalid or expired session' });

  req.userId = session.user_id;
  req.username = session.username;
  next();
}

// ─── Register ─────────────────────────────────────────────────────────────────

app.post('/api/register', async (req, res) => {
  try {
    const { username, pin } = req.body;

    if (!username?.trim()) {
      return res.status(400).json({ error: 'Username is required' });
    }
    if (!pin || !/^\d{4}$/.test(pin)) {
      return res.status(400).json({ error: '4-digit PIN is required' });
    }

    const trimmed = username.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      return res.status(400).json({ error: 'Username must be 2–20 characters' });
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      return res.status(400).json({ error: 'Username: letters, numbers, underscores only' });
    }

    const exists = db
      .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
      .get(trimmed);
    if (exists) return res.status(409).json({ error: 'Username already taken' });

    const pinHash = await bcrypt.hash(pin, 10);
    const result = db
      .prepare('INSERT INTO users (username, pin_hash) VALUES (?, ?)')
      .run(trimmed, pinHash);

    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, username) VALUES (?, ?, ?)').run(
      token,
      result.lastInsertRowid,
      trimmed
    );

    res.json({ token, username: trimmed });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Login ────────────────────────────────────────────────────────────────────

app.post('/api/login', async (req, res) => {
  try {
    const { username, pin } = req.body;
    const user = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)')
      .get(username?.trim());

    // Use a fixed-time comparison to prevent timing attacks
    const dummyHash = '$2a$10$invalidhashforcomparison000000000000000000000000000000';
    const valid = user
      ? await bcrypt.compare(pin, user.pin_hash)
      : await bcrypt.compare(pin, dummyHash);

    if (!user || !valid) {
      return res.status(401).json({ error: 'Invalid username or PIN' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, username) VALUES (?, ?, ?)').run(
      token,
      user.id,
      user.username
    );

    res.json({ token, username: user.username });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Today's puzzle (metadata only, no answer) ────────────────────────────────

app.get('/api/puzzle/today', auth, (req, res) => {
  const today = getLocalDate();
  const puzzle = getDailyPuzzle(today);

  const session = db
    .prepare('SELECT * FROM game_sessions WHERE user_id = ? AND date = ?')
    .get(req.userId, today);

  if (session) {
    const guesses = JSON.parse(session.guesses);
    return res.json({
      type: puzzle.type,
      maxAttempts: puzzle.maxAttempts,
      answerLength: puzzle.answerLength,
      completed: !!(session.won || session.lost),
      won: !!session.won,
      lost: !!session.lost,
      guesses,
      answer: session.won || session.lost ? puzzle.answer : undefined,
    });
  }

  res.json({
    type: puzzle.type,
    maxAttempts: puzzle.maxAttempts,
    answerLength: puzzle.answerLength,
    completed: false,
    guesses: [],
  });
});

// ─── Submit a guess ───────────────────────────────────────────────────────────

app.post('/api/puzzle/guess', auth, (req, res) => {
  const { guess } = req.body;
  const today = getLocalDate();
  const puzzle = getDailyPuzzle(today);

  if (!guess) return res.status(400).json({ error: 'Guess is required' });

  const normalized = guess.toString().toUpperCase().trim();

  if (normalized.length !== puzzle.answerLength) {
    return res.status(400).json({
      error: `Guess must be exactly ${puzzle.answerLength} ${
        puzzle.type === 'WORD' ? 'letters' : 'digits'
      }`,
    });
  }

  if (puzzle.type === 'WORD' && !/^[A-Z]+$/.test(normalized)) {
    return res.status(400).json({ error: 'Word guess must contain only letters' });
  }
  if (puzzle.type === 'NUMBER' && !/^\d+$/.test(normalized)) {
    return res.status(400).json({ error: 'Number guess must contain only digits' });
  }

  const existing = db
    .prepare('SELECT * FROM game_sessions WHERE user_id = ? AND date = ?')
    .get(req.userId, today);

  if (existing && (existing.won || existing.lost)) {
    return res.status(400).json({ error: "You've already completed today's puzzle" });
  }

  const guesses = existing ? JSON.parse(existing.guesses) : [];

  if (guesses.length >= puzzle.maxAttempts) {
    return res.status(400).json({ error: 'No attempts remaining' });
  }

  const result =
    puzzle.type === 'WORD'
      ? evaluateWord(puzzle.answer, normalized)
      : evaluateNumber(puzzle.answer, normalized);

  const won = result.every((r) => r === 'correct');
  guesses.push({ guess: normalized, result });
  const lost = !won && guesses.length >= puzzle.maxAttempts;
  const now = Date.now();

  if (!existing) {
    db.prepare(
      `INSERT INTO game_sessions
         (user_id, username, date, puzzle_type, guesses, won, lost, start_time, end_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.userId,
      req.username,
      today,
      puzzle.type,
      JSON.stringify(guesses),
      won ? 1 : 0,
      lost ? 1 : 0,
      now,
      won || lost ? now : null
    );
  } else {
    db.prepare(
      `UPDATE game_sessions
       SET guesses = ?, won = ?, lost = ?, end_time = ?
       WHERE user_id = ? AND date = ?`
    ).run(
      JSON.stringify(guesses),
      won ? 1 : 0,
      lost ? 1 : 0,
      won || lost ? now : null,
      req.userId,
      today
    );
  }

  res.json({
    result,
    won,
    lost,
    attemptsUsed: guesses.length,
    answer: won || lost ? puzzle.answer : undefined,
  });
});

// ─── Today's leaderboard ──────────────────────────────────────────────────────

app.get('/api/leaderboard/today', auth, (req, res) => {
  const today = getLocalDate();

  const entries = db
    .prepare(
      `SELECT
         username,
         won,
         lost,
         json_array_length(guesses) AS attempts_used,
         CASE WHEN end_time IS NOT NULL AND start_time IS NOT NULL
              THEN end_time - start_time
              ELSE NULL
         END AS duration_ms,
         puzzle_type
       FROM game_sessions
       WHERE date = ? AND (won = 1 OR lost = 1)
       ORDER BY
         won DESC,
         json_array_length(guesses) ASC,
         duration_ms ASC`
    )
    .all(today);

  res.json(entries.map((e, i) => ({ ...e, rank: i + 1 })));
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getLocalDate() {
  return new Date().toISOString().split('T')[0];
}

function evaluateWord(answer, guess) {
  const result = Array(5).fill('absent');
  const ansArr = answer.split('');
  const guessArr = guess.split('');
  const used = Array(5).fill(false);

  // Pass 1: exact position matches
  for (let i = 0; i < 5; i++) {
    if (guessArr[i] === ansArr[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  // Pass 2: present in wrong position
  for (let i = 0; i < 5; i++) {
    if (result[i] !== 'absent') continue;
    for (let j = 0; j < 5; j++) {
      if (!used[j] && guessArr[i] === ansArr[j]) {
        result[i] = 'present';
        used[j] = true;
        break;
      }
    }
  }

  return result;
}

function evaluateNumber(answer, guess) {
  const result = Array(4).fill('absent');
  const ansArr = answer.split('');
  const guessArr = guess.split('');
  const used = Array(4).fill(false);

  for (let i = 0; i < 4; i++) {
    if (guessArr[i] === ansArr[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  for (let i = 0; i < 4; i++) {
    if (result[i] !== 'absent') continue;
    for (let j = 0; j < 4; j++) {
      if (!used[j] && guessArr[i] === ansArr[j]) {
        result[i] = 'present';
        used[j] = true;
        break;
      }
    }
  }

  return result;
}

// ─── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎮 Daily Duel server running on port ${PORT}`);
  console.log(`   Players connect to: http://<YOUR_IP>:${PORT}\n`);
});
