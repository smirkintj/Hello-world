import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { api } from '../api';
import { useAuth } from '../../App';
import { COLORS } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TILE_GAP = 5;
const GRID_H_PADDING = 32;

// ─── Keyboard layouts ─────────────────────────────────────────────────────────

const QWERTY = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['⌫', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '↵'],
];

const NUMPAD = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['⌫', '0', '↵'],
];

// ─── Tile ─────────────────────────────────────────────────────────────────────

function Tile({ letter, state, size }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (letter && state === 'tbd') {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.12, duration: 60, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 60, useNativeDriver: true }),
      ]).start();
    }
  }, [letter]);

  const bgColor = {
    correct: COLORS.correct,
    present: COLORS.present,
    absent: COLORS.absent,
    tbd: 'transparent',
    empty: 'transparent',
  }[state] || 'transparent';

  const borderColor = {
    correct: COLORS.correct,
    present: COLORS.present,
    absent: COLORS.absent,
    tbd: '#565758',
    empty: COLORS.border,
  }[state] || COLORS.border;

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          backgroundColor: bgColor,
          borderColor,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <Text style={[styles.tileLetter, { fontSize: size * 0.42 }]}>{letter}</Text>
    </Animated.View>
  );
}

// ─── Guess row ────────────────────────────────────────────────────────────────

function GuessRow({ guess, result, currentGuess, answerLength, isActive, tileSize }) {
  const cells = Array.from({ length: answerLength }, (_, i) => {
    let letter = '';
    let state = 'empty';

    if (guess) {
      letter = guess[i] || '';
      state = result ? result[i] : 'tbd';
    } else if (isActive) {
      letter = currentGuess[i] || '';
      state = letter ? 'tbd' : 'empty';
    }

    return <Tile key={i} letter={letter} state={state} size={tileSize} />;
  });

  return <View style={styles.guessRow}>{cells}</View>;
}

// ─── Key color helper ─────────────────────────────────────────────────────────

function getKeyState(key, guesses) {
  let state = null;
  for (const { guess, result } of guesses) {
    for (let i = 0; i < guess.length; i++) {
      if (guess[i] !== key) continue;
      if (result[i] === 'correct') return 'correct';
      if (result[i] === 'present') state = 'present';
      else if (!state) state = 'absent';
    }
  }
  return state;
}

// ─── Keyboard ─────────────────────────────────────────────────────────────────

function Keyboard({ layout, guesses, isWord, onKey }) {
  return (
    <View style={styles.keyboard}>
      {layout.map((row, ri) => (
        <View key={ri} style={styles.keyRow}>
          {row.map((key) => {
            const keyState = isWord ? getKeyState(key, guesses) : null;
            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.key,
                  (key === '↵' || key === '⌫') && styles.keyWide,
                  keyState === 'correct' && { backgroundColor: COLORS.correct },
                  keyState === 'present' && { backgroundColor: COLORS.present },
                  keyState === 'absent' && { backgroundColor: COLORS.absent },
                ]}
                onPress={() => onKey(key)}
                activeOpacity={0.7}
              >
                <Text style={styles.keyText}>{key}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ─── Results modal ────────────────────────────────────────────────────────────

function ResultsModal({ visible, puzzle, guesses, gameStatus, answer, username, onClose, onLeaderboard }) {
  const shareText = () => {
    const today = new Date().toISOString().split('T')[0];
    const attemptsStr = gameStatus === 'won' ? `${guesses.length}/${puzzle.maxAttempts}` : 'X';
    const grid = guesses
      .map((g) =>
        g.result
          .map((r) => (r === 'correct' ? '🟩' : r === 'present' ? '🟨' : '⬛'))
          .join('')
      )
      .join('\n');
    return `Daily Duel — ${puzzle.type} — ${today}\n${attemptsStr}\n\n${grid}`;
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: shareText() });
    } catch (_) {}
  };

  const wonMessages = [
    'Genius!', 'Magnificent!', 'Impressive!',
    'Splendid!', 'Great!', 'Phew!',
  ];

  const headerMsg =
    gameStatus === 'won'
      ? wonMessages[Math.min(guesses.length - 1, wonMessages.length - 1)]
      : 'Better luck tomorrow!';

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>
            {gameStatus === 'won' ? '🏆 ' : '😔 '}
            {headerMsg}
          </Text>

          <Text style={styles.modalSub}>
            {gameStatus === 'won'
              ? `Solved in ${guesses.length} of ${puzzle.maxAttempts} attempts`
              : `The answer was  `}
            {gameStatus === 'lost' && (
              <Text style={styles.answerReveal}>{answer}</Text>
            )}
          </Text>

          {/* Emoji grid */}
          <View style={styles.emojiGrid}>
            {guesses.map((g, i) => (
              <Text key={i} style={styles.emojiRow}>
                {g.result
                  .map((r) => (r === 'correct' ? '🟩' : r === 'present' ? '🟨' : '⬛'))
                  .join('')}
              </Text>
            ))}
          </View>

          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.btnSecondary} onPress={handleShare}>
              <Text style={styles.btnSecondaryText}>📤  Share</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnPrimary} onPress={onLeaderboard}>
              <Text style={styles.btnPrimaryText}>🏆  Leaderboard</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function GameScreen({ navigation }) {
  const { username, logout } = useAuth();
  const [puzzle, setPuzzle] = useState(null);
  const [guesses, setGuesses] = useState([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [gameStatus, setGameStatus] = useState('playing'); // 'playing' | 'won' | 'lost'
  const [answer, setAnswer] = useState(null);
  const [toast, setToast] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(true);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef(null);

  useEffect(() => {
    loadPuzzle();
  }, []);

  const loadPuzzle = async () => {
    try {
      setLoading(true);
      const data = await api.getPuzzleToday();
      setPuzzle(data);
      setGuesses(data.guesses || []);
      if (data.completed) {
        setGameStatus(data.won ? 'won' : 'lost');
        if (data.answer) setAnswer(data.answer);
      }
    } catch (err) {
      Alert.alert('Connection error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg, duration = 2000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(''), duration);
  };

  const shake = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  };

  const handleKey = useCallback(
    async (key) => {
      if (gameStatus !== 'playing' || !puzzle) return;

      if (key === '⌫') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setCurrentGuess((g) => g.slice(0, -1));
        return;
      }

      if (key === '↵') {
        await submitGuess();
        return;
      }

      if (currentGuess.length < puzzle.answerLength) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setCurrentGuess((g) => g + key);
      }
    },
    [gameStatus, puzzle, currentGuess]
  );

  const submitGuess = async () => {
    if (currentGuess.length !== puzzle.answerLength) {
      shake();
      showToast(
        `Need ${puzzle.answerLength} ${puzzle.type === 'WORD' ? 'letters' : 'digits'}`
      );
      return;
    }

    try {
      const res = await api.submitGuess(currentGuess);
      const newGuess = { guess: currentGuess, result: res.result };

      setGuesses((prev) => [...prev, newGuess]);
      setCurrentGuess('');

      if (res.won) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setGameStatus('won');
        setAnswer(res.answer);
        setTimeout(() => setShowResults(true), 1600);
      } else if (res.lost) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setGameStatus('lost');
        setAnswer(res.answer);
        setTimeout(() => setShowResults(true), 1600);
      }
    } catch (err) {
      shake();
      showToast(err.message);
    }
  };

  if (loading || !puzzle) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>Loading today's puzzle…</Text>
      </SafeAreaView>
    );
  }

  // Tile sizing: fill screen width
  const tileSize = Math.floor(
    (SCREEN_WIDTH - GRID_H_PADDING - TILE_GAP * (puzzle.answerLength - 1)) /
      puzzle.answerLength
  );
  const clampedTileSize = Math.min(tileSize, puzzle.type === 'WORD' ? 64 : 72);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const keyboard = puzzle.type === 'WORD' ? QWERTY : NUMPAD;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => Alert.alert('Logout', 'Sign out?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Logout', style: 'destructive', onPress: logout },
        ])}>
          <Text style={styles.headerUser}>👤 {username}</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>DAILY DUEL</Text>

        <TouchableOpacity onPress={() => navigation.navigate('Leaderboard')}>
          <Text style={styles.headerIcon}>🏆</Text>
        </TouchableOpacity>
      </View>

      {/* Game type badge */}
      <View style={styles.meta}>
        <View style={[styles.badge, puzzle.type === 'WORD' ? styles.badgeWord : styles.badgeNum]}>
          <Text style={styles.badgeText}>
            {puzzle.type === 'WORD' ? '🔤  WORD' : '🔢  NUMBER'}
          </Text>
        </View>
        <Text style={styles.metaDate}>{today}</Text>
      </View>

      {/* Toast */}
      {!!toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      {/* Grid */}
      <Animated.View
        style={[styles.grid, { transform: [{ translateX: shakeAnim }] }]}
      >
        {Array.from({ length: puzzle.maxAttempts }, (_, i) => {
          const pastGuess = guesses[i];
          const isActive = i === guesses.length && gameStatus === 'playing';
          return (
            <GuessRow
              key={i}
              guess={pastGuess?.guess}
              result={pastGuess?.result}
              currentGuess={isActive ? currentGuess : ''}
              answerLength={puzzle.answerLength}
              isActive={isActive}
              tileSize={clampedTileSize}
            />
          );
        })}
      </Animated.View>

      {/* "View results" bar if already completed */}
      {gameStatus !== 'playing' && !showResults && (
        <View style={styles.completedBar}>
          <Text style={styles.completedText}>
            {gameStatus === 'won' ? '🎉 Completed!' : `Answer: ${answer}`}
          </Text>
          <TouchableOpacity
            style={styles.viewResultsBtn}
            onPress={() => setShowResults(true)}
          >
            <Text style={styles.viewResultsBtnText}>Results →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Keyboard — only while playing */}
      {gameStatus === 'playing' && (
        <Keyboard
          layout={keyboard}
          guesses={guesses}
          isWord={puzzle.type === 'WORD'}
          onKey={handleKey}
        />
      )}

      {/* Results modal */}
      {puzzle && (
        <ResultsModal
          visible={showResults}
          puzzle={puzzle}
          guesses={guesses}
          gameStatus={gameStatus}
          answer={answer}
          username={username}
          onClose={() => setShowResults(false)}
          onLeaderboard={() => {
            setShowResults(false);
            navigation.navigate('Leaderboard');
          }}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.subtext,
    fontSize: 16,
    marginTop: '50%',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerUser: {
    color: COLORS.subtext,
    fontSize: 13,
    maxWidth: 100,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 5,
  },
  headerIcon: {
    fontSize: 24,
  },

  // Meta row
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  badgeWord: { backgroundColor: '#1a3a5c' },
  badgeNum: { backgroundColor: '#3d1a1a' },
  badgeText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  metaDate: {
    color: COLORS.subtext,
    fontSize: 13,
  },

  // Toast
  toast: {
    position: 'absolute',
    top: 110,
    backgroundColor: COLORS.text,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    zIndex: 99,
  },
  toastText: {
    color: COLORS.bg,
    fontWeight: '700',
    fontSize: 14,
  },

  // Grid
  grid: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: TILE_GAP,
    paddingVertical: 12,
  },
  guessRow: {
    flexDirection: 'row',
    gap: TILE_GAP,
  },
  tile: {
    borderWidth: 2,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLetter: {
    color: COLORS.text,
    fontWeight: '800',
  },

  // Completed bar
  completedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  completedText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  viewResultsBtn: {
    backgroundColor: COLORS.correct,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  viewResultsBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 14,
  },

  // Keyboard
  keyboard: {
    width: '100%',
    paddingHorizontal: 6,
    paddingBottom: 16,
    paddingTop: 4,
    gap: 7,
  },
  keyRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  key: {
    flex: 1,
    maxWidth: 40,
    height: 52,
    backgroundColor: COLORS.key,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyWide: {
    maxWidth: 58,
    flex: 1.5,
  },
  keyText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modal: {
    width: '88%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  modalSub: {
    fontSize: 15,
    color: COLORS.subtext,
    textAlign: 'center',
  },
  answerReveal: {
    color: COLORS.correct,
    fontWeight: '800',
    fontSize: 22,
    letterSpacing: 6,
  },
  emojiGrid: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  emojiRow: {
    fontSize: 22,
    letterSpacing: 3,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  btnPrimary: {
    flex: 1,
    backgroundColor: COLORS.correct,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnPrimaryText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 15,
  },
  btnSecondary: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnSecondaryText: {
    color: COLORS.text,
    fontWeight: '600',
    fontSize: 15,
  },
  closeText: {
    color: COLORS.subtext,
    fontSize: 14,
    paddingVertical: 4,
  },
});
