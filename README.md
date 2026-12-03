# CHeWs Class Register

An offline Android web app for recurring dog training courses, attendance, dog notes and Current Standard. The register starts empty. The artwork comes from the existing CHeWs website project.

## Run locally

From this directory, run `python -m http.server 8765` and open `http://localhost:8765/` in Chrome. A secure context is required for the service worker and encrypted backups. The loopback address works for desktop testing. Use GitHub Pages over HTTPS for the tablet.

## Publish on GitHub Pages

Add this directory's contents to a dedicated repository. In **Settings → Pages**, publish the root of the default branch. The Pages repository contains the app files only. Open the HTTPS URL in Android Chrome, wait for **Ready offline**, then choose **Install app** from Chrome's menu. After any release, increment the cache version in `sw.js`. Close all views of the app and reopen it to activate a waiting update.

## Back up the tablet

The working register and its owner name save in the tablet's browser storage. Set the owner name once when prompted, including when upgrading an existing register. Use the same name when setting up a replacement device. Name matching ignores capitalisation and extra spaces.

In **Backups**, create a password-encrypted file. The download includes the owner name, timestamp and a unique suffix, so multiple backups can share a GitHub folder. Use **Open private GitHub repository** and choose **Add file → Upload files** with an account that has write access. Keep the password separately.

**Restore backup** checks the owner name stored inside the encrypted file and replaces the tablet's register after confirmation. Older backups made before the name prompt can still be restored with their password after confirming which local profile the register belongs to.
