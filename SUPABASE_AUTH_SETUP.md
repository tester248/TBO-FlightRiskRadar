# 🔐 Supabase Authentication Setup Guide

## Current Status

✅ Supabase REST API configured
✅ Middleware checking for authentication
❌ `users` table does NOT exist yet

## Quick Fix (2 minutes)

### Step 1: Open Supabase Dashboard

Go to: **https://rqgsnueqtbtsynvqbtml.supabase.co**

Login with your Supabase credentials.

### Step 2: Go to SQL Editor

1. Click **"SQL Editor"** in the left sidebar
2. Click **"New Query"** or **"+"** button

### Step 3: Run the Schema SQL

Copy and paste the ENTIRE contents of `supabase-schema.sql` into the SQL editor:

```sql
-- FlightRiskRadar - Supabase Database Schema

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index on email
CREATE INDEX IF NOT EXISTS users_email_idx ON users(email);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own data"
  ON users FOR SELECT
  USING (auth.uid()::text = id::text);

CREATE POLICY "Allow registration"
  ON users FOR INSERT
  WITH CHECK (true);

-- Create update function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Insert test user (password: demo1234)
INSERT INTO users (email, password_hash, role)
VALUES (
  'demo@travelguardian.ai',
  '$2b$10$qJYW8yKxDHZQZLx5vGxfxOjU9K.WH6Vt7xqHHVQZz/E1Y5jGEJm8.',
  'user'
)
ON CONFLICT (email) DO NOTHING;

-- Verify
SELECT table_name, column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'users'
ORDER BY ordinal_position;
```

### Step 4: Click "Run" (or press Ctrl+Enter/Cmd+Enter)

You should see:
- ✅ Table created
- ✅ Policies created
- ✅ Test user inserted
- ✅ Verification query results

### Step 5: Verify It Worked

Run this test from your terminal:

```bash
cd /workspaces/FlightRiskRadar
export $(cat .env.local | grep -v '^#' | xargs)
node scripts/test-supabase.mjs
```

Expected output:
```
✅ Users table exists and is readable!
   Found 1 users
   - demo@travelguardian.ai (user)
```

### Step 6: Test Login

```bash
curl -s "http://localhost:3000/api/auth/login" \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@travelguardian.ai","password":"demo1234"}' | jq .
```

Expected response:
```json
{
  "success": true,
  "user": {
    "id": "...",
    "email": "demo@travelguardian.ai",
    "role": "user"
  }
}
```

### Step 7: Access Dashboard

Now you can:
1. Open http://localhost:3000/login in your browser
2. Login with:
   - Email: `demo@travelguardian.ai`
   - Password: `demo1234`
3. Get redirected to the dashboard!

---

## Alternative: Disable Auth for Demo Mode

If you want to skip auth temporarily and just test the app:

### Option A: Remove Supabase URL from .env.local

Comment out these lines in `.env.local`:

```bash
# NEXT_PUBLIC_SUPABASE_URL=https://rqgsnueqtbtsynvqbtml.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
```

Restart the server:

```bash
pkill -f "next dev" && npm run dev
```

The middleware will detect no database is configured and allow access in demo mode.

### Option B: Keep Supabase but Allow Demo Access

Modify the middleware to always allow demo access if no token exists (not recommended for production).

---

## Troubleshooting

### Issue: "Could not find the table 'public.users'"

**Cause:** Table doesn't exist in Supabase
**Fix:** Run Step 3 above

### Issue: "Authentication is disabled (database not configured)"

**Cause:** Supabase URL is not in environment variables
**Fix:** Check `.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and restart server

### Issue: "Invalid email or password"

**Cause:** Either:
1. Wrong credentials (use `demo@travelguardian.ai` / `demo1234`)
2. Test user wasn't created
3. Password hash is wrong

**Fix:** Re-run the SQL schema to recreate the test user

### Issue: "RLS policy violation"

**Cause:** Row Level Security blocking access
**Fix:** The schema includes proper policies, but if issues persist:

```sql
-- Temporarily disable RLS (for testing only)
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
```

---

## Test User Credentials

After running the schema, you have:

**Email:** `demo@travelguardian.ai`
**Password:** `demo1234`
**Role:** `user`

---

## Next Steps

Once Supabase auth is working:

1. ✅ Create additional users via `/api/auth/register`
2. ✅ Test login flow in browser
3. ✅ Access all dashboard pages
4. ✅ Test AI chat with authenticated user
5. ✅ Save trips (when that feature is added)

---

## Quick Commands Reference

```bash
# Test Supabase connection
cd /workspaces/FlightRiskRadar
export $(cat .env.local | grep -v '^#' | xargs)
node scripts/test-supabase.mjs

# Test login API
curl -s "http://localhost:3000/api/auth/login" \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@travelguardian.ai","password":"demo1234"}' | jq .

# Test auth status
curl -s http://localhost:3000/api/auth/me | jq .

# Register new user
curl -s "http://localhost:3000/api/auth/register" \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234!"}' | jq .
```

---

## Summary

**Problem:** Middleware checks for Supabase auth, but tables don't exist
**Solution:** Run `supabase-schema.sql` in Supabase Dashboard > SQL Editor
**Time:** 2 minutes
**Result:** Full authentication working with test user

🚀 After setup, you'll have secure, working Supabase authentication!
