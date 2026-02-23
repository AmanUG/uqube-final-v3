# U'Qube — ROSCA Savings Platform

Complete group-based ROSCA platform with mock payments, real email invites, wheel spin, real-time chat, and video calls.

## Stack
- **Frontend**: Static HTML/JS
- **Serverless API**: Vercel Functions (Node.js)  
- **Database + Auth**: Supabase (PostgreSQL)
- **Email**: Resend (free tier)
- **Video**: Jitsi Meet embed (free)

---

## Setup Guide

### Step 1: Run the Database Migration

In Supabase → **SQL Editor**, run `supabase-migration.sql`. This creates all tables, RLS policies, and enables realtime.

### Step 2: Set Up Resend Email

1. Sign up at [resend.com](https://resend.com) (free: 3,000 emails/month)
2. Create an API key
3. Verify your sending domain (or use `onboarding@resend.dev` for testing)

### Step 3: Deploy to Vercel

```bash
vercel --prod
```

### Step 4: Set Environment Variables in Vercel

| Variable | Value |
|----------|-------|
| `RESEND_API_KEY` | Your Resend API key |
| `NEXT_PUBLIC_APP_URL` | `https://uqube-app.vercel.app` |

Redeploy after adding variables.

---

## User Flow

1. **Sign Up** → redirected to create group
2. **Create Group** → enter details, invite emails → real invites sent
3. **Members Accept** → via email link on `invite.html`
4. **Setup Dashboard** (`dashboard-pending.html`) → track acceptances, mock-pay deposits, schedule wheel spin
5. **Wheel Spin** (`wheel-spin.html`) → creator spins animated canvas wheel → payout order saved
6. **Active Dashboard** (`dashboard.html`) → Overview, Payouts, Payments, Members, Chat+Video tabs

---

## New / Changed Files

| File | Status | Description |
|------|--------|-------------|
| `supabase-migration.sql` | **NEW** | Complete DB schema |
| `invite.html` | **NEW** | Email invite accept/decline page |
| `wheel-spin.html` | **NEW** | Animated canvas wheel + DB persistence |
| `api/send-invite.js` | **NEW** | Resend invite email |
| `api/send-wheel-notification.js` | **NEW** | Wheel spin schedule emails |
| `api/send-contribution-reminder.js` | **NEW** | Contribution reminders |
| `vercel.json` | **NEW** | Vercel routing |
| `package.json` | **NEW** | Node config |
| `create-group.html` | **UPDATED** | Cycle frequency, real invites, fixed DB |
| `dashboard-pending.html` | **UPDATED** | Member status, mock payments, wheel scheduling |
| `dashboard.html` | **UPDATED** | Full rebuild: tabs, realtime chat, Jitsi, payments |
| `dashboard-empty.html` | **UPDATED** | Fixed redirect with groupId |
