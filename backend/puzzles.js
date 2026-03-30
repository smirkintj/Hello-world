// Daily puzzle definitions
// Game alternates: even days = WORD, odd days = NUMBER

const WORDS = [
  'CRANE', 'SLATE', 'TRACE', 'AUDIO', 'RAISE', 'SHINE', 'BLAZE', 'CRISP',
  'FROWN', 'GLARE', 'HONEY', 'JELLY', 'KNACK', 'LIGHT', 'MIRTH', 'NERVE',
  'OCEAN', 'PLUMB', 'QUIET', 'RIVER', 'SUGAR', 'TIGER', 'UNITY', 'VAPOR',
  'WALTZ', 'YACHT', 'ZESTY', 'BRAVE', 'CHUNK', 'DWELL', 'ELDER', 'FANCY',
  'GHOST', 'HASTE', 'IRONY', 'JOKER', 'KUDOS', 'LEMON', 'MAGIC', 'NASTY',
  'OLIVE', 'PIXEL', 'QUIRK', 'SCOUT', 'THORN', 'ULTRA', 'VIVID', 'WRATH',
  'YOUNG', 'ZEBRA', 'ANGER', 'BEARD', 'CLIFF', 'DEPTH', 'EIGHT', 'FLINT',
  'GRIND', 'HARSH', 'IDEAL', 'JEWEL', 'LYRIC', 'MANOR', 'NIGHT', 'ORBIT',
  'PANIC', 'QUEEN', 'RALLY', 'SPARK', 'THEME', 'USHER', 'VIGOR', 'WITCH',
  'ALBUM', 'BENCH', 'CLAIM', 'DRAFT', 'EPOCH', 'FLAME', 'GROAN', 'HABIT',
  'IMAGE', 'JUDGE', 'KNEEL', 'LOVER', 'MARSH', 'NORTH', 'OPTIC', 'PLAZA',
  'ROUGE', 'SHELF', 'TRAIN', 'UNIFY', 'VERGE', 'WRECK', 'YIELD', 'ZONES',
  'ABIDE', 'BLAND', 'CREST', 'DROVE', 'FORGE', 'GRIMY', 'INLET', 'JAZZY',
  'LUSTY', 'MUDDY', 'NOBLE', 'OZONE', 'PRIVY', 'RINSE', 'SMIRK', 'TENSE',
  'VALVE', 'WINDY', 'ZIPPY', 'AGILE', 'BRINE', 'CORAL', 'DINGO', 'EVOKE',
  'FIZZY', 'GAUZE', 'HIPPO', 'IONIC', 'JAUNT', 'KIOSK', 'LOFTY', 'MOCHA',
  'NIFTY', 'OVARY', 'PROXY', 'QUERY', 'RUNIC', 'SCONE', 'TAPIR', 'UDDER',
  'VENOM', 'WALRUS', 'EXACT', 'YARNS', 'ZONAL', 'ACORN', 'BROOD', 'CYNIC',
  'DERBY', 'ENVOY', 'FROST', 'GLYPH', 'HERON', 'ICILY', 'JULEP', 'KHAKI',
  'LLAMA', 'MINTY', 'NOTCH', 'OUTDO', 'PERCH', 'QUEST', 'ROWDY', 'SAVOR',
];

function getDayIndex(dateStr) {
  // Count days since Unix epoch (UTC)
  return Math.floor(new Date(dateStr + 'T12:00:00Z').getTime() / (1000 * 60 * 60 * 24));
}

// Simple LCG pseudo-random for deterministic number generation
function lcg(seed) {
  return ((seed * 1664525) + 1013904223) >>> 0;
}

function getDailyPuzzle(dateStr) {
  const dayIndex = getDayIndex(dateStr);
  const type = dayIndex % 2 === 0 ? 'WORD' : 'NUMBER';

  if (type === 'WORD') {
    const wordIndex = Math.floor(dayIndex / 2) % WORDS.length;
    return {
      type: 'WORD',
      answer: WORDS[wordIndex],
      maxAttempts: 6,
      answerLength: 5,
    };
  } else {
    // Generate a unique 4-digit number (1000–9999) from the day index
    const rand = lcg(dayIndex);
    const num = 1000 + (rand % 9000);
    return {
      type: 'NUMBER',
      answer: num.toString(),
      maxAttempts: 8,
      answerLength: 4,
    };
  }
}

module.exports = { getDailyPuzzle };
