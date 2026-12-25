import { supabase } from './supabaseClient';

const LOCAL_LB_KEY = 'allhazards_local_leaderboard_v1';

function readLocalLeaderboard() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveLocalScore(name, score) {
  const list = readLocalLeaderboard();
  const entry = {
    id: `local_${Date.now()}`,
    name,
    score,
    created_at: new Date().toISOString()
  };
  const next = [...list, entry].sort((a, b) => b.score - a.score).slice(0, 50);
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  const rank = next.findIndex((x) => x.id === entry.id) + 1;
  return {
    success: true,
    rank: rank > 0 ? rank : next.length,
    id: entry.id,
    isLocalFallback: true
  };
}

function formatLeaderboardRows(rows = []) {
  return rows.slice(0, 10).map((item, index) => ({
    rank: index + 1,
    name: item.name,
    score: item.score,
    date: new Date(item.created_at || Date.now()).toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  }));
}

/**
 * LeaderboardService with Supabase Backend + Automatic Local Fallback when Supabase is paused/offline.
 */
export const LeaderboardService = {
  async getTopScores() {
    if (!supabase) {
      return { leaderboard: formatLeaderboardRows(readLocalLeaderboard()) };
    }

    try {
      const { data, error } = await supabase
        .from('leaderboard')
        .select('*')
        .order('score', { ascending: false })
        .limit(10);

      if (error) throw error;
      return { leaderboard: formatLeaderboardRows(data || []) };
    } catch {
      return { leaderboard: formatLeaderboardRows(readLocalLeaderboard()) };
    }
  },

  async submitScore(name, score) {
    // Always mirror to local fallback so score is never lost if Supabase pauses
    const localRes = saveLocalScore(name, score);
    if (!supabase) return localRes;

    try {
      const { data, error } = await supabase
        .from('leaderboard')
        .insert([{ name, score }])
        .select();

      if (error) throw error;

      const { count, error: countError } = await supabase
        .from('leaderboard')
        .select('*', { count: 'exact', head: true })
        .gt('score', score);

      if (countError) throw countError;

      return {
        success: true,
        rank: (count || 0) + 1,
        id: data?.[0]?.id || localRes.id
      };
    } catch {
      return localRes;
    }
  },

  subscribeToChanges(callback) {
    if (!supabase) return null;
    try {
      return supabase
        .channel('leaderboard-realtime')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'leaderboard' },
          (payload) => {
            callback(payload.new);
          }
        )
        .subscribe();
    } catch {
      return null;
    }
  }
};
