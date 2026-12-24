# Task manager

A task manager for students, for Windows, Mac, Linux and Android.

- Deadlines with a reminder before and at the exact time
- Repeating tasks, steps, courses, search and undo
- Quick add: `Lab report tomorrow 5pm #physics`
- Focus mode with a countdown timer and breaks
- Unfinished tasks move to the next day, and missed days are recorded
- Records: finished and missed tasks per day, streak, focus time, CSV export
- Tasks are stored only on the device

## Download

Get the app from the **Releases** section of this repository:

| System | File |
| --- | --- |
| Windows 10 or 11 | `Task-manager-setup-1.2.1.exe` |
| Mac with Apple silicon (M1 or newer), macOS 13+ | `Task-manager-mac-arm64.zip` |
| Mac with Intel, macOS 13+ | `Task-manager-mac-x64.zip` |
| Ubuntu, Debian, Mint | `Task-manager-linux.deb` |
| Other 64-bit Linux | `Task-manager-linux.AppImage` |
| Android 8 or newer | `Task-manager-phone.apk` |

The Mac app is not notarized by Apple. After the first blocked launch, open System Settings, Privacy & Security, and choose **Open Anyway**.

## Windows app (`windows/`)

Built with Electron. Needs Node.js.

```
cd windows
npm install
npm start
```

`npm run build` makes the program in `dist/win-unpacked`. To make the installer, run `makensis setup.nsi` inside `windows/nsis` (needs NSIS 3).

## Mac app (`mac/`)

On a Mac with Node.js:

```
cd mac
npm install
npm start
npm run build
```

The build puts a `.dmg` for each chip type in `dist/`.

## Linux app (`linux/`)

```
cd linux
npm install
npm start
npm run build
```

The build puts a `.deb` and an `.AppImage` in `dist/`.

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
