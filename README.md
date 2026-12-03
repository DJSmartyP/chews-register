# CHeWs Class Register

An offline Android web app for recurring dog training courses, attendance, dog notes and Current Standard. The register starts empty. It uses the CHeWs website logo and newly generated dog artwork.

## Run locally

From this directory, run `python -m http.server 8765` and open `http://localhost:8765/` in Chrome. A secure context is required for the service worker and encrypted backups. The loopback address works for desktop testing. Use GitHub Pages over HTTPS for the tablet.

## Publish on GitHub Pages

Add this directory's contents to a dedicated repository. In **Settings → Pages**, publish the root of the default branch. The Pages repository contains the app files only. Open the HTTPS URL in Android Chrome, wait for **Ready offline**, then choose **Install app** from Chrome's menu. After any release, increment the cache version in `sw.js`. Close all views of the app and reopen it to activate a waiting update.

## Try the register with fictional records

In **Courses → Practice registers**, select **Load six weeks of practice data**. The app adds two fictional classes on this device, including former learners and learners flagged for four no-message absences. Real classes are kept in their own list. Loading the examples again preserves existing classes and their marks.

Open a course and select **Register history** to review past sessions. Former learners are labelled with their leaving date, and later sessions are shaded in their rows.

## Back up the tablet

The working register and its owner name save in the tablet's browser storage. Set the owner name once when prompted, including when upgrading an existing register. Use the same name when setting up a replacement device. Name matching ignores capitalisation and extra spaces.

In **Backups**, select **Save backup to this device** to download a password-encrypted file. Find it in Downloads and attach it manually in your email app when online. The filename includes the owner name, timestamp and a unique suffix. If you use the private GitHub repository, upload the encrypted file with an account that has write access. Keep the password separately.

**Restore backup** checks the owner name stored inside the encrypted file and replaces the tablet's register after confirmation. Older backups made before the name prompt can still be restored with their password after confirming which local profile the register belongs to.
