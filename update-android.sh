#!/bin/bash
# Rebuild the latest web code and sync into the Android Studio project

echo "🔨 Building latest React/Vite web application..."
cd "$(dirname "$0")/frontend"
npm run build

echo "📦 Syncing built assets to Android Studio project..."
rm -rf android/app/src/main/assets/public/*
cp -r dist/* android/app/src/main/assets/public/
cp capacitor.config.json android/app/src/main/assets/capacitor.config.json

echo "✅ Android Studio project successfully updated!"
echo "📁 Project location: $(pwd)/android"
echo "💡 You can now build the APK in Android Studio (Build > Build Bundle(s) / APK(s) > Build APK(s))"
