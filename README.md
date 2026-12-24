# Task manager

A task manager for students, as a Windows app and an Android app.

- Deadlines with a reminder before and at the exact time
- Repeating tasks, steps, courses, search and undo
- Quick add: `Lab report tomorrow 5pm #physics`
- Focus mode with a countdown timer and breaks
- Unfinished tasks move to the next day, and missed days are recorded
- Records: finished and missed tasks per day, streak, focus time, CSV export
- Tasks are stored only on the device

## Download

Get the Windows installer and the Android APK from the **Releases** section of this repository.

## Windows app (`windows/`)

Built with Electron. Needs Node.js.

```
cd windows
npm install
npm start
```

`npm run build` makes the program in `dist/win-unpacked`. To make the installer, run `makensis setup.nsi` inside `windows/nsis` (needs NSIS 3).

## Android app (`android/`)

Uses the same screens as the Windows app inside a small Java app, which handles alarms and notifications. Builds on Ubuntu 24.04 with:

```
sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-17-jdk-headless
cd android
KEY_PASS=your-key-password ./build.sh
```

The first build creates a signing key, `key.jks`. Keep it private and backed up: updates only install over the app if they are signed with the same key.

## Credits

Ubuntu font, under the Ubuntu Font Licence (`windows/src/ubuntu-LICENSE.txt`).
# Task-Manager
# Task-Manager
