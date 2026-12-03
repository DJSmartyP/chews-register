# CHeWs Class Register

An offline Android web app for recurring dog training courses, attendance, dog notes and Current Standard. The register starts empty. The artwork comes from the existing CHeWs website project.

## Run locally

From this directory, run `python -m http.server 8765` and open `http://localhost:8765/` in Chrome. A secure context is required for the service worker and encrypted backups. The loopback address works for desktop testing. Use GitHub Pages over HTTPS for the tablet.

## Publish on GitHub Pages

Add this directory's contents to a dedicated repository. In **Settings → Pages**, publish the root of the default branch. The Pages repository contains the app files only. Open the HTTPS URL in Android Chrome, wait for **Ready offline**, then choose **Install app** from Chrome's menu. After any release, increment the cache version in `sw.js`. Close all views of the app and reopen it to activate a waiting update.

## Back up the tablet

The working register saves in the tablet's browser storage. In **Backups**, create a password-encrypted file. Use **Open private GitHub repository** and choose **Add file → Upload files** to upload the exported `.chewsbackup` file using an account with write access. Keep the password separately. **Restore backup** imports the file and replaces the tablet's copy after confirmation.
