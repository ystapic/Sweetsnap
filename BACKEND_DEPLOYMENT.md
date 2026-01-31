# 🚀 SweetSnap Backend Deployment Guide

## Quick Deploy Options

### Option 1: Railway (Recommended - Easiest)

**Time:** 5 minutes | **Cost:** ~$5/month

1. Go to [railway.app](https://railway.app) and sign up
2. Click "New Project" → "Deploy from GitHub"
3. Select your repository → select the `backend` folder
4. Railway auto-detects Python and deploys!

**Add Environment Variables:**
```
MONGO_URL = your-mongodb-url
EMERGENT_LLM_KEY = your-emergent-key
DB_NAME = sweetsnap
```

**Get MongoDB Free:**
- Go to [mongodb.com/atlas](https://www.mongodb.com/atlas)
- Create free cluster (M0 - Free forever)
- Get connection string

---

### Option 2: Render (Free Tier Available)

**Time:** 5 minutes | **Cost:** Free (with sleep) or $7/month

1. Go to [render.com](https://render.com) and sign up
2. New → Web Service → Connect GitHub
3. Select your repo
4. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn server:app --host 0.0.0.0 --port $PORT`

**Add Environment Variables** (same as above)

---

### Option 3: Fly.io

```bash
cd backend
fly launch
fly secrets set MONGO_URL=your-url EMERGENT_LLM_KEY=your-key
fly deploy
```

---

## MongoDB Setup (Free)

1. Go to [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create account → Create FREE cluster (M0)
3. Database Access → Add user with password
4. Network Access → Add `0.0.0.0/0` (allow all IPs)
5. Connect → Drivers → Copy connection string

**Your URL will look like:**
```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/sweetsnap?retryWrites=true&w=majority
```

---

## After Deployment

Once deployed, you'll get a URL like:
- Railway: `https://sweetsnap-production.up.railway.app`
- Render: `https://sweetsnap-api.onrender.com`

**Test it works:**
```bash
curl https://your-backend-url.com/api/health
```

Should return: `{"status": "healthy"}`

---

## Update Your App

After deploying backend, update your app's `eas.json`:

```json
{
  "build": {
    "production": {
      "env": {
        "EXPO_PUBLIC_BACKEND_URL": "https://your-backend-url.com"
      }
    }
  }
}
```

Then rebuild the iOS app:
```bash
eas build --platform ios --profile production
```

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URL` | Yes | MongoDB connection string |
| `EMERGENT_LLM_KEY` | Yes | For AI features (get from Emergent profile) |
| `DB_NAME` | No | Database name (default: sweetsnap) |

---

## Troubleshooting

**Build fails:**
- Check Python version (needs 3.9+)
- Verify requirements.txt exists

**Can't connect to MongoDB:**
- Check Network Access allows your IP (or 0.0.0.0/0)
- Verify username/password in connection string

**API returns errors:**
- Check environment variables are set
- View logs in Railway/Render dashboard
