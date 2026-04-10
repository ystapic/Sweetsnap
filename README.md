# Sweet Snap — Personal Metabolism Companion

AI-powered meal analysis with USDA-backed carb estimates and personalized insulin ranges.

## Architecture

```
User takes photo → Gemini AI (detect foods) → USDA FoodData Central (validate carbs) → Deterministic insulin calc → User confirms
```

**Key principle:** AI detects food, USDA validates nutrition, system calculates insulin safely, user stays in control.

## Tech Stack

- **Frontend:** Expo (React Native) — iPhone-first
- **Backend:** FastAPI (Python)
- **Database:** Supabase (Postgres + Auth)
- **AI:** Google Gemini 2.5 Flash
- **Nutrition:** USDA FoodData Central API

## Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env  # Fill in your keys
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend

```bash
cd frontend
yarn install
cp .env.example .env  # Set backend URL
yarn expo start
```

### Database Setup

1. Create a Supabase project at https://supabase.com
2. Run `backend/supabase_schema.sql` in the SQL Editor
3. Copy your project URL and keys to `.env`

## API Keys Required

| Service | Get Key | Cost |
|---------|---------|------|
| Gemini AI | https://ai.google.dev | ~$0.002/scan |
| USDA FoodData Central | https://api.nal.usda.gov | Free |
| Supabase | https://supabase.com | Free tier available |

## Deploy to Railway

1. Push to GitHub
2. Connect repo to Railway
3. Add environment variables from `.env.example`
4. Deploy!

## Deploy to TestFlight

```bash
cd frontend
eas build --platform ios
eas submit --platform ios
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/signup` | POST | Create account (email/password) |
| `/api/auth/login` | POST | Login (returns access_token) |
| `/api/profile` | GET/POST | User profile (insulin settings) |
| `/api/analyze-meal` | POST | Photo → AI → USDA → Insulin calc |
| `/api/usda-lookup` | POST | Standalone USDA food search |
| `/api/meals` | POST | Log confirmed meal |
| `/api/example-meal` | GET | Demo meal analysis |
| `/api/health` | GET | Health check |
