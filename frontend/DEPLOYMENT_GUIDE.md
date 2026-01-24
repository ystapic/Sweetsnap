# 🚀 SweetSnap App Store Deployment Guide

## Prerequisites

### 1. Developer Accounts (Required)

| Platform | Account | Cost | Link |
|----------|---------|------|------|
| 🍎 iOS | Apple Developer Program | $99/year | [developer.apple.com](https://developer.apple.com/programs/) |
| 🤖 Android | Google Play Console | $25 one-time | [play.google.com/console](https://play.google.com/console/signup) |

### 2. Expo Account (Free)
- Create at [expo.dev](https://expo.dev/signup)
- Required for EAS Build service

### 3. Backend Hosting (Choose One)
- **Railway** - Easy FastAPI hosting ($5-20/month)
- **Render** - Free tier available
- **DigitalOcean App Platform** - $5/month
- **AWS/GCP/Azure** - Enterprise options

---

## Step 1: Export Code from Emergent

### Option A: Save to GitHub (Recommended)
1. Click **"Save to GitHub"** button in Emergent chat
2. Connect your GitHub account
3. Choose repository name (e.g., `sweetsnap-app`)
4. Click Save

### Option B: Download ZIP
1. Click **"Download"** button in Emergent
2. Extract ZIP to your local machine

---

## Step 2: Setup Local Development

```bash
# Clone your repository
git clone https://github.com/YOUR_USERNAME/sweetsnap-app.git
cd sweetsnap-app

# Install frontend dependencies
cd frontend
npm install  # or yarn install

# Install EAS CLI globally
npm install -g eas-cli

# Login to Expo
eas login
```

---

## Step 3: Configure EAS Build

### Link to Expo Project
```bash
cd frontend
eas init
```
This will create/link your project on Expo's servers.

### Update Configuration Files

**app.json** - Update these fields:
```json
{
  "expo": {
    "owner": "your-expo-username",
    "extra": {
      "eas": {
        "projectId": "your-project-id-from-eas-init"
      }
    }
  }
}
```

**eas.json** - Update these fields:
```json
{
  "submit": {
    "production": {
      "ios": {
        "appleId": "your-apple-id@email.com",
        "ascAppId": "your-app-store-connect-app-id",
        "appleTeamId": "YOUR_TEAM_ID"
      }
    }
  }
}
```

---

## Step 4: Deploy Backend First

Your app needs a live backend URL before building. Here's how to deploy on **Railway**:

### Railway Deployment
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize project
cd backend
railway init

# Add MongoDB
railway add -p mongodb

# Set environment variables
railway variables set EMERGENT_LLM_KEY=your-key-here

# Deploy
railway up
```

You'll get a URL like: `https://sweetsnap-backend.up.railway.app`

### Update eas.json with Backend URL
```json
{
  "build": {
    "production": {
      "env": {
        "EXPO_PUBLIC_BACKEND_URL": "https://sweetsnap-backend.up.railway.app"
      }
    }
  }
}
```

---

## Step 5: Build for iOS (TestFlight)

### Create iOS Build
```bash
cd frontend

# Build for iOS App Store
eas build --platform ios --profile production
```

This takes 15-30 minutes. EAS builds it in the cloud.

### Submit to TestFlight
```bash
# Auto-submit to App Store Connect
eas submit --platform ios --latest
```

Or manually:
1. Download the `.ipa` file from EAS dashboard
2. Upload via **Transporter** app (Mac) or App Store Connect web

### TestFlight Setup
1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Navigate to your app → TestFlight
3. Add internal/external testers
4. Testers receive email invite to download

---

## Step 6: Build for Android (Play Store)

### Create Android Build
```bash
cd frontend

# Build APK (for testing)
eas build --platform android --profile production

# Or build AAB (for Play Store)
eas build --platform android --profile production
```

### Submit to Play Store
```bash
# Create service account key first (see below)
eas submit --platform android --latest
```

### Google Play Setup
1. Go to [Google Play Console](https://play.google.com/console)
2. Create new app
3. Upload AAB to Internal Testing track
4. Add testers via email list
5. Testers join via opt-in link

---

## Step 7: App Store Requirements Checklist

### iOS Requirements
- [ ] App icon (1024x1024px)
- [ ] Screenshots (6.5", 5.5" iPhone, optional iPad)
- [ ] Privacy Policy URL
- [ ] App description
- [ ] Keywords
- [ ] Support URL
- [ ] Age rating questionnaire

### Android Requirements
- [ ] App icon (512x512px)
- [ ] Feature graphic (1024x500px)
- [ ] Screenshots (phone, 7" tablet, 10" tablet)
- [ ] Privacy Policy URL
- [ ] App description (short + full)
- [ ] Content rating questionnaire

---

## Configuration Reference

### Apple Developer Setup
1. Create App ID in [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list)
   - Bundle ID: `com.sweetsnap.app`
2. Create App in App Store Connect
3. Note your **App Store Connect App ID** and **Team ID**

### Google Play Setup
1. Create app in Play Console
2. Create **Service Account** for automated uploads:
   - Go to Setup → API access
   - Create service account
   - Download JSON key file
   - Save as `play-store-credentials.json` in frontend folder

---

## Environment Variables Reference

### Frontend (eas.json)
```
EXPO_PUBLIC_BACKEND_URL=https://your-backend-url.com
```

### Backend (.env)
```
MONGO_URL=mongodb+srv://user:pass@cluster.mongodb.net/sweetsnap
DB_NAME=sweetsnap
EMERGENT_LLM_KEY=sk-emergent-xxxxx
```

---

## Troubleshooting

### Build Fails
```bash
# Clear cache and rebuild
eas build --platform ios --clear-cache
```

### Submission Rejected
- Check App Store guidelines
- Ensure privacy policy is accessible
- Remove any placeholder content

### Backend Not Connecting
- Verify EXPO_PUBLIC_BACKEND_URL is correct
- Check CORS settings allow your app's origin
- Test backend health endpoint directly

---

## Quick Commands Reference

```bash
# Build iOS for TestFlight
eas build --platform ios --profile production

# Build Android for Play Store
eas build --platform android --profile production

# Submit to iOS
eas submit --platform ios --latest

# Submit to Android
eas submit --platform android --latest

# Build both platforms
eas build --platform all --profile production

# Check build status
eas build:list

# View build logs
eas build:view
```

---

## Support

- **EAS Build Docs**: https://docs.expo.dev/build/introduction/
- **EAS Submit Docs**: https://docs.expo.dev/submit/introduction/
- **Expo Discord**: https://chat.expo.dev/

---

*Generated for SweetSnap v1.0.0*
