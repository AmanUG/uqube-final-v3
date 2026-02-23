-- ============================================
-- U'Qube ROSCA Platform - Complete DB Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  phone TEXT,
  address TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, email, phone, address)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'address'
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- GROUPS
-- ============================================
CREATE TABLE IF NOT EXISTS groups (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  creator_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  monthly_contribution NUMERIC(10,2) NOT NULL,
  deposit_amount NUMERIC(10,2) NOT NULL,
  cycle_frequency TEXT NOT NULL DEFAULT '1 month', -- '1 week', '2 weeks', '3 weeks', '1 month'
  total_members INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, active, completed
  wheel_spin_scheduled_at TIMESTAMPTZ,
  wheel_spin_completed BOOLEAN DEFAULT FALSE,
  started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- GROUP MEMBERS
-- ============================================
CREATE TABLE IF NOT EXISTS group_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  email TEXT, -- for pending invites before user signs up
  role TEXT DEFAULT 'member', -- 'creator' or 'member'
  invite_status TEXT DEFAULT 'pending', -- pending, accepted, declined
  deposit_paid BOOLEAN DEFAULT FALSE,
  deposit_paid_at TIMESTAMPTZ,
  first_contribution_paid BOOLEAN DEFAULT FALSE,
  first_contribution_paid_at TIMESTAMPTZ,
  payout_position INTEGER, -- position in payout order (1,2,3...)
  payout_date TIMESTAMPTZ,
  payout_status TEXT DEFAULT 'scheduled', -- scheduled, completed
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- ============================================
-- INVITES
-- ============================================
CREATE TABLE IF NOT EXISTS invites (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  group_member_id UUID REFERENCES group_members(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invite_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  status TEXT DEFAULT 'pending', -- pending, accepted, declined, expired
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '7 days',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  payment_type TEXT NOT NULL, -- 'deposit', 'contribution'
  amount NUMERIC(10,2) NOT NULL,
  cycle_number INTEGER DEFAULT 1,
  status TEXT DEFAULT 'completed', -- mock: always completed when button clicked
  paid_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PAYOUT ORDER
-- ============================================
CREATE TABLE IF NOT EXISTS payout_order (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  position INTEGER NOT NULL,
  payout_date TIMESTAMPTZ,
  payout_amount NUMERIC(10,2),
  status TEXT DEFAULT 'scheduled', -- scheduled, completed
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(group_id, position),
  UNIQUE(group_id, user_id)
);

-- ============================================
-- CONTRIBUTION SCHEDULE
-- ============================================
CREATE TABLE IF NOT EXISTS contribution_schedule (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  cycle_number INTEGER NOT NULL,
  due_date TIMESTAMPTZ NOT NULL,
  reminder_sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CHAT MESSAGES
-- ============================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- EMAIL LOGS (track sent emails)
-- ============================================
CREATE TABLE IF NOT EXISTS email_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  recipient_email TEXT NOT NULL,
  email_type TEXT NOT NULL, -- 'invite', 'wheel_spin_scheduled', 'reminder_24h', 'reminder_1h', 'contribution_reminder', 'payout_notification'
  group_id UUID REFERENCES groups(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'sent',
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  metadata JSONB
);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payout_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE contribution_schedule ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read all, update own
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Groups: members can view their groups
CREATE POLICY "Members can view their groups" ON groups FOR SELECT
  USING (
    id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid())
    OR creator_id = auth.uid()
  );
CREATE POLICY "Authenticated users can create groups" ON groups FOR INSERT
  WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creators can update their groups" ON groups FOR UPDATE
  USING (creator_id = auth.uid());

-- Group members: members can view their group's members
CREATE POLICY "Members can view group members" ON group_members FOR SELECT
  USING (
    group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid())
    OR user_id = auth.uid()
    OR email IN (SELECT email FROM profiles WHERE id = auth.uid())
  );
CREATE POLICY "Creators can insert members" ON group_members FOR INSERT
  WITH CHECK (
    group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
    OR user_id = auth.uid()
  );
CREATE POLICY "Members can update own record" ON group_members FOR UPDATE
  USING (user_id = auth.uid() OR group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid()));

-- Invites: recipients and creators can view
CREATE POLICY "Invite recipients can view their invites" ON invites FOR SELECT
  USING (
    email IN (SELECT email FROM profiles WHERE id = auth.uid())
    OR group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid())
  );
CREATE POLICY "Anyone can view invite by token" ON invites FOR SELECT USING (true);
CREATE POLICY "Creators can insert invites" ON invites FOR INSERT
  WITH CHECK (group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid()));
CREATE POLICY "Anyone can update invite status" ON invites FOR UPDATE USING (true);

-- Payments: members can view/insert own payments
CREATE POLICY "Members can view group payments" ON payments FOR SELECT
  USING (group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid()));
CREATE POLICY "Members can insert own payments" ON payments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Payout order: members can view
CREATE POLICY "Members can view payout order" ON payout_order FOR SELECT
  USING (group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid()));
CREATE POLICY "Creators can manage payout order" ON payout_order FOR INSERT
  WITH CHECK (group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid()));

-- Chat: members can view and send
CREATE POLICY "Members can view chat" ON chat_messages FOR SELECT
  USING (group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid()));
CREATE POLICY "Members can send messages" ON chat_messages FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid())
  );

-- Email logs: service role only (no user policy needed)
CREATE POLICY "Authenticated can view email logs" ON email_logs FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Anyone can insert email logs" ON email_logs FOR INSERT WITH CHECK (true);

-- Contribution schedule
CREATE POLICY "Members can view schedule" ON contribution_schedule FOR SELECT
  USING (group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid()));
CREATE POLICY "Creators can manage schedule" ON contribution_schedule FOR INSERT
  WITH CHECK (group_id IN (SELECT id FROM groups WHERE creator_id = auth.uid()));

-- ============================================
-- ENABLE REALTIME for chat
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE group_members;
ALTER PUBLICATION supabase_realtime ADD TABLE payout_order;
