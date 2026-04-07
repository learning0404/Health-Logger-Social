// api/trends.js — Authenticated trends data endpoint
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ error: 'Supabase config missing' });
  }

  // Create client authenticated as the user
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  // Verify user
  const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  // Date range filter
  const range = req.query.range || '30d';
  let dateFilter = null;
  if (range === '7d') {
    dateFilter = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  } else if (range === '30d') {
    dateFilter = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  }
  // 'all' => no date filter

  let query = supabase
    .from('health_entries')
    .select('*')
    .eq('user_id', user.id)
    .order('date', { ascending: true });

  if (dateFilter) {
    query = query.gte('date', dateFilter);
  }

  const { data: entries, error: queryErr } = await query;
  if (queryErr) {
    return res.status(500).json({ error: queryErr.message });
  }

  // Transform for charts
  const formatted = (entries || []).map(e => ({
    date: e.date,
    entryType: e.entry_type,
    sleepQuality: e.sleep_quality,
    energyLevel: e.energy_level,
    stressLevel: e.stress_level,
    studyHours: e.study_hours,
    screenTime: e.screen_time,
    socialMediaHrs: e.social_media_hrs,
    sportDuration: e.sport_duration,
    sportType: e.sport_type || [],
    caffeine: e.caffeine,
    mealsQuality: e.meals_quality,
    hydration: e.hydration,
    socialContact: e.social_contact,
    restingHR: e.resting_hr,
    hrv: e.hrv,
    sleepDuration: e.sleep_duration,
    steps: e.steps,
    activeCal: e.active_calories,
    spo2: e.spo2
  }));

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ entries: formatted, count: formatted.length });
}
