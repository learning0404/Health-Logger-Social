// api/setup-db.js — One-time Supabase database setup
// Run once via: GET /api/setup-db?key=YOUR_SERVICE_ROLE_KEY

import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  // Only allow GET with service role key for safety
  const serviceKey = req.query.key || req.headers['x-service-key'];
  if (!serviceKey) {
    return res.status(400).json({ error: 'Provide service_role key as ?key= or x-service-key header' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    return res.status(500).json({ error: 'SUPABASE_URL not set in environment' });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const results = [];

  // ---------- 1. profiles ----------
  const { error: e1 } = await supabase.rpc('exec_sql', {
    query: `
      CREATE TABLE IF NOT EXISTS profiles (
        id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
        display_name text,
        language    text DEFAULT 'en',
        theme       text DEFAULT 'dark',
        created_at  timestamptz DEFAULT now()
      );

      ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can view own profile'
        ) THEN
          CREATE POLICY "Users can view own profile"
            ON profiles FOR SELECT USING (auth.uid() = id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can update own profile'
        ) THEN
          CREATE POLICY "Users can update own profile"
            ON profiles FOR UPDATE USING (auth.uid() = id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can insert own profile'
        ) THEN
          CREATE POLICY "Users can insert own profile"
            ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
        END IF;
      END $$;
    `
  });
  results.push({ table: 'profiles', error: e1?.message || null });

  // ---------- 2. health_entries ----------
  const { error: e2 } = await supabase.rpc('exec_sql', {
    query: `
      CREATE TABLE IF NOT EXISTS health_entries (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id         uuid REFERENCES profiles(id) ON DELETE CASCADE,
        date            date,
        entry_type      text,
        sleep_quality   int,
        energy_level    int,
        stress_level    int,
        study_hours     float,
        screen_time     float,
        social_media_hrs float,
        sport_type      text[],
        sport_duration  int,
        caffeine        int,
        alcohol         text,
        meals_quality   int,
        hydration       text,
        social_contact  text,
        supplements     text[],
        intention       text,
        reflection      text,
        bevel_tags      text[],
        resting_hr      float,
        hrv             float,
        sleep_duration  float,
        steps           int,
        active_calories float,
        spo2            float,
        raw_transcript  text,
        created_at      timestamptz DEFAULT now()
      );

      ALTER TABLE health_entries ENABLE ROW LEVEL SECURITY;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can view own entries'
        ) THEN
          CREATE POLICY "Users can view own entries"
            ON health_entries FOR SELECT USING (auth.uid() = user_id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can insert own entries'
        ) THEN
          CREATE POLICY "Users can insert own entries"
            ON health_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can update own entries'
        ) THEN
          CREATE POLICY "Users can update own entries"
            ON health_entries FOR UPDATE USING (auth.uid() = user_id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can delete own entries'
        ) THEN
          CREATE POLICY "Users can delete own entries"
            ON health_entries FOR DELETE USING (auth.uid() = user_id);
        END IF;
      END $$;
    `
  });
  results.push({ table: 'health_entries', error: e2?.message || null });

  // ---------- 3. supplements_config ----------
  const { error: e3 } = await supabase.rpc('exec_sql', {
    query: `
      CREATE TABLE IF NOT EXISTS supplements_config (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id         uuid REFERENCES profiles(id) ON DELETE CASCADE,
        supplement_name text NOT NULL,
        is_default      boolean DEFAULT false
      );

      ALTER TABLE supplements_config ENABLE ROW LEVEL SECURITY;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can view own or default supplements'
        ) THEN
          CREATE POLICY "Users can view own or default supplements"
            ON supplements_config FOR SELECT
            USING (auth.uid() = user_id OR is_default = true);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can insert own supplements'
        ) THEN
          CREATE POLICY "Users can insert own supplements"
            ON supplements_config FOR INSERT WITH CHECK (auth.uid() = user_id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can update own supplements'
        ) THEN
          CREATE POLICY "Users can update own supplements"
            ON supplements_config FOR UPDATE USING (auth.uid() = user_id);
        END IF;
      END $$;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE policyname = 'Users can delete own supplements'
        ) THEN
          CREATE POLICY "Users can delete own supplements"
            ON supplements_config FOR DELETE USING (auth.uid() = user_id);
        END IF;
      END $$;
    `
  });
  results.push({ table: 'supplements_config', error: e3?.message || null });

  // ---------- 4. Auto-create profile on signup ----------
  const { error: e4 } = await supabase.rpc('exec_sql', {
    query: `
      CREATE OR REPLACE FUNCTION public.handle_new_user()
      RETURNS trigger AS $$
      BEGIN
        INSERT INTO public.profiles (id, display_name, language, theme)
        VALUES (
          NEW.id,
          COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
          'en',
          'dark'
        );
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql SECURITY DEFINER;

      DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
      CREATE TRIGGER on_auth_user_created
        AFTER INSERT ON auth.users
        FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
    `
  });
  results.push({ trigger: 'handle_new_user', error: e4?.message || null });

  // ---------- 5. Seed default supplements ----------
  const { error: e5 } = await supabase.rpc('exec_sql', {
    query: `
      INSERT INTO supplements_config (user_id, supplement_name, is_default)
      SELECT '00000000-0000-0000-0000-000000000000'::uuid, name, true
      FROM unnest(ARRAY[
        'Vitamin D', 'Omega-3', 'Magnesium', 'Zinc', 'Vitamin C',
        'Iron', 'B-Complex', 'Probiotics', 'Creatine', 'Ashwagandha',
        'Collagen', 'Melatonin', 'Electrolytes'
      ]) AS name
      ON CONFLICT DO NOTHING;
    `
  });
  results.push({ seed: 'default_supplements', error: e5?.message || null });

  const hasErrors = results.some(r => r.error);
  return res.status(hasErrors ? 207 : 200).json({
    message: hasErrors ? 'Completed with some errors' : 'All tables created successfully',
    results
  });
}
