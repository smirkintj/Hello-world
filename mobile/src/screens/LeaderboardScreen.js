import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '../api';
import { useAuth } from '../../App';
import { COLORS } from '../theme';

const RANK_MEDAL = ['🥇', '🥈', '🥉'];

function formatDuration(ms) {
  if (!ms || ms < 0) return '—';
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

function LeaderboardRow({ item, isMe }) {
  const rankDisplay =
    item.rank <= 3 ? RANK_MEDAL[item.rank - 1] : `#${item.rank}`;
  const rankColor =
    item.rank === 1
      ? COLORS.gold
      : item.rank === 2
      ? COLORS.silver
      : item.rank === 3
      ? COLORS.bronze
      : COLORS.subtext;

  return (
    <View style={[styles.row, isMe && styles.rowMe]}>
      {/* Rank */}
      <View style={styles.rankCell}>
        <Text style={[styles.rank, { color: rankColor }]}>{rankDisplay}</Text>
      </View>

      {/* Player info */}
      <View style={styles.playerCell}>
        <Text style={[styles.playerName, isMe && styles.playerNameMe]} numberOfLines={1}>
          {item.username}
          {isMe ? '  (you)' : ''}
        </Text>
        <Text style={styles.playerType}>
          {item.puzzle_type === 'WORD' ? '🔤 Word' : '🔢 Number'}
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsCell}>
        <Text
          style={[
            styles.attempts,
            item.won ? styles.attemptsWon : styles.attemptsLost,
          ]}
        >
          {item.won ? `${item.attempts_used} tries` : 'DNF'}
        </Text>
        <Text style={styles.duration}>{formatDuration(item.duration_ms)}</Text>
      </View>
    </View>
  );
}

export default function LeaderboardScreen({ navigation }) {
  const { username } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await api.getLeaderboard();
      setEntries(data);
    } catch (_) {
      // silent fail — user can refresh
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.title}>LEADERBOARD</Text>
          <Text style={styles.date}>{today}</Text>
        </View>

        <TouchableOpacity onPress={() => loadLeaderboard(true)} style={styles.refreshBtn}>
          <Text style={styles.refresh}>{refreshing ? '…' : '↻'}</Text>
        </TouchableOpacity>
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={styles.legendItem}>🟩 correct spot</Text>
        <Text style={styles.legendItem}>🟨 wrong spot</Text>
        <Text style={styles.legendItem}>⬛ not in word</Text>
      </View>

      {/* Content */}
      {loading ? (
        <ActivityIndicator
          color={COLORS.correct}
          size="large"
          style={styles.spinner}
        />
      ) : entries.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🏜️</Text>
          <Text style={styles.emptyTitle}>No entries yet!</Text>
          <Text style={styles.emptySub}>Be the first to complete today's puzzle.</Text>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.username}
          renderItem={({ item }) => (
            <LeaderboardRow item={item} isMe={item.username === username} />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onRefresh={() => loadLeaderboard(true)}
          refreshing={refreshing}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={styles.listHeaderText}>
                {entries.length} player{entries.length !== 1 ? 's' : ''} completed today
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: { minWidth: 60 },
  back: {
    color: COLORS.correct,
    fontSize: 16,
    fontWeight: '600',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 4,
  },
  date: {
    fontSize: 12,
    color: COLORS.subtext,
    marginTop: 2,
  },
  refreshBtn: { minWidth: 60, alignItems: 'flex-end' },
  refresh: {
    color: COLORS.subtext,
    fontSize: 24,
  },

  // Legend
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  legendItem: {
    color: COLORS.subtext,
    fontSize: 11,
  },

  spinner: { marginTop: 60 },

  // List
  list: { padding: 16, paddingBottom: 32 },
  listHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  listHeaderText: {
    color: COLORS.subtext,
    fontSize: 13,
  },
  separator: { height: 8 },

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  rowMe: {
    borderColor: COLORS.correct,
    borderWidth: 2,
    backgroundColor: '#1a2d1a',
  },
  rankCell: { width: 44, alignItems: 'center' },
  rank: {
    fontSize: 20,
    fontWeight: '800',
  },
  playerCell: { flex: 1, gap: 3 },
  playerName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  playerNameMe: { color: COLORS.correct },
  playerType: {
    color: COLORS.subtext,
    fontSize: 12,
  },
  statsCell: { alignItems: 'flex-end', gap: 3 },
  attempts: {
    fontSize: 15,
    fontWeight: '700',
  },
  attemptsWon: { color: COLORS.correct },
  attemptsLost: { color: '#e05252' },
  duration: {
    color: COLORS.subtext,
    fontSize: 12,
  },

  // Empty
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyEmoji: { fontSize: 56, marginBottom: 8 },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
  },
  emptySub: {
    color: COLORS.subtext,
    fontSize: 15,
    textAlign: 'center',
  },
});
