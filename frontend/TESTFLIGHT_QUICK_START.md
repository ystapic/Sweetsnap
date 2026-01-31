# 🚀 SweetSnap TestFlight Deployment - Quick Start

## Pre-requisites Checklist
- [ ] Apple Developer Account ($99/year) - [developer.apple.com](https://developer.apple.com/programs/)
- [ ] Expo Account (free) - [expo.dev](https://expo.dev/signup)
- [ ] Backend deployed (Railway, Render, or your hosting)

---

## Step 1: Export Code from Emergent
Click **"Save to GitHub"** or **"Download"** button in Emergent chat.

---

## Step 2: Local Setup
```bash
# Clone and install
git clone https://github.com/YOUR_USERNAME/sweetsnap-app.git
cd sweetsnap-app/frontend
npm install

# Install EAS CLI
npm install -g eas-cli
eas login
```

---

## Step 3: Link to Expo
```bash
eas init
# This creates your project on Expo servers
# Note down the PROJECT_ID shown
```

---

## Step 4: Update Configuration

### app.json - Add your Expo username and Project ID:
```json
{
  "expo": {
    "owner": "YOUR_EXPO_USERNAME",
    "extra": {
      "eas": {
        "projectId": "YOUR_PROJECT_ID_FROM_EAS_INIT"
      }
    }
  }
}
```

### eas.json - Add your Apple credentials:
```json
{
  "submit": {
    "production": {
      "ios": {
        "appleId": "YOUR_APPLE_ID@email.com",
        "ascAppId": "YOUR_APP_STORE_CONNECT_APP_ID",
        "appleTeamId": "YOUR_TEAM_ID"
      }
    }
  }
}
```

**Where to find these values:**
- **appleId**: Your Apple Developer email
- **appleTeamId**: [developer.apple.com](https://developer.apple.com/account) → Membership → Team ID
- **ascAppId**: App Store Connect → Your App → App Information → Apple ID

---

## Step 5: Build for iOS
```bash
cd frontend
eas build --platform ios --profile production
```
⏱️ Takes 15-30 minutes (cloud build)

---

## Step 6: Submit to TestFlight
```bash
eas submit --platform ios --latest
```

Or manually:
1. Download `.ipa` from [expo.dev](https://expo.dev) dashboard
2. Upload via **Transporter** app (Mac only)

---

## Step 7: TestFlight Setup
1. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Select your app → **TestFlight** tab
3. Add testers (internal or external)
4. Testers get email invite to download

---

## Quick Commands
```bash
# Build iOS
eas build --platform ios --profile production

# Submit to TestFlight
eas submit --platform ios --latest

# Check build status
eas build:list

# Build with cache clear (if issues)
eas build --platform ios --clear-cache
```

---

## App Store Requirements
Before public release, ensure you have:
- [ ] App icon (1024x1024px) ✅ Already included
- [ ] Screenshots for App Store
- [ ] Privacy Policy URL
- [ ] App description & keywords
- [ ] Support URL

---

## Current App Version
- **Version**: 1.0.0
- **Build**: 1
- **Bundle ID**: com.sweetsnap.app

---

*For detailed instructions, see DEPLOYMENT_GUIDE.md*
