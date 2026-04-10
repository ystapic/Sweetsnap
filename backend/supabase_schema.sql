-- ============================================
-- Sweet Snap Database Schema for Supabase
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================

-- Profiles table (user settings for insulin calculation)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT,
    email TEXT,
    diabetes_type TEXT DEFAULT 'type1',
    insulin_to_carb_ratio FLOAT DEFAULT 10.0,
    correction_factor FLOAT DEFAULT 50.0,
    target_glucose FLOAT DEFAULT 100.0,
    max_bolus FLOAT DEFAULT 15.0,
    glp1_enabled BOOLEAN DEFAULT FALSE,
    insulin_pump BOOLEAN DEFAULT FALSE,
    preferred_units TEXT DEFAULT 'mg/dL',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Meals table (logged confirmed meals)
CREATE TABLE IF NOT EXISTS meals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    meal_analysis_id TEXT,
    foods JSONB DEFAULT '[]'::jsonb,
    total_carbs FLOAT,
    insulin_dose FLOAT,
    current_glucose FLOAT,
    notes TEXT,
    confirmed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Meal analyses (AI + USDA analysis results)
CREATE TABLE IF NOT EXISTS meal_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_id TEXT,
    status TEXT DEFAULT 'success',
    foods JSONB DEFAULT '[]'::jsonb,
    total_carbs FLOAT,
    total_carbs_min FLOAT,
    total_carbs_max FLOAT,
    confidence FLOAT,
    confidence_level TEXT,
    data_source TEXT DEFAULT 'USDA FoodData Central',
    meal_description TEXT,
    context_flags JSONB DEFAULT '[]'::jsonb,
    insulin_min FLOAT,
    insulin_max FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Meal feedback (user corrections)
CREATE TABLE IF NOT EXISTS meal_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    meal_id UUID REFERENCES meals(id) ON DELETE CASCADE,
    feedback_type TEXT,
    actual_carbs FLOAT,
    actual_glucose_response TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- USDA food cache (avoid re-fetching same foods)
CREATE TABLE IF NOT EXISTS usda_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    food_name TEXT NOT NULL,
    usda_fdc_id INTEGER,
    usda_description TEXT,
    usda_data_type TEXT,
    carbs_per_100g FLOAT,
    protein_per_100g FLOAT,
    fat_per_100g FLOAT,
    calories_per_100g FLOAT,
    fiber_per_100g FLOAT,
    cached_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(food_name)
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE usda_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own data
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own meals" ON meals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own meals" ON meals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own meals" ON meals FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own analyses" ON meal_analyses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own analyses" ON meal_analyses FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own feedback" ON meal_feedback FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own feedback" ON meal_feedback FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Anyone can read USDA cache" ON usda_cache FOR SELECT USING (true);
CREATE POLICY "Service can insert USDA cache" ON usda_cache FOR INSERT WITH CHECK (true);
CREATE POLICY "Service can update USDA cache" ON usda_cache FOR UPDATE USING (true);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_meals_user_id ON meals(user_id);
CREATE INDEX IF NOT EXISTS idx_meals_created_at ON meals(created_at);
CREATE INDEX IF NOT EXISTS idx_meal_analyses_user_id ON meal_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_usda_cache_food_name ON usda_cache(food_name);
