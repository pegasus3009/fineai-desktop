# FineAI Desktop 0.2.0 - release candidate
Based on user-accepted 0.1.5. Offline only. No public publishing.

## Build on Windows x64
Install Node.js LTS on the build computer, extract this archive, run BUILD-WINDOWS.bat. Internet access is required to download dependencies. Output: dist/FineAI-Desktop-Setup-0.2.0-x64.exe. Installer is unsigned; verify provenance before running. End users do not need Node.js. No installer has been built in the Linux preparation environment.

## Upgrade
Disable startup in the old development version and quit it before installing. Back up the old Electron userData folder, including settings-v012.json and Local Storage. The packaged application may use a different profile path or storage origin; automatic migration is not implemented or verified. Re-enable startup in the installed app if desired. Uninstall is configured not to delete app data. Test this before relying on it.

## Changes
Packaging metadata and NSIS settings; PowerShell detector is unpacked from ASAR so Windows can access the real script. All renderer, chat and settings files are unchanged from 0.1.5. No backend. No repository has been created. Dependency ranges inherited from 0.1.5; retain the generated package-lock.json after first successful build and use npm ci for subsequent builds.

## Acceptance
Install, launch shortcuts, repeat 0.1.5 tests, verify fullscreen detector, startup, profile preservation and uninstall/reinstall. Measure CPU/RAM. Do not publish until approved.
