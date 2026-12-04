# CHeWs Class Register

An offline Android web app for recurring dog training courses, attendance, dog notes and Current Standard. The register starts empty. It uses the CHeWs website logo and newly generated dog artwork.

## Run locally

From this directory, run `python -m http.server 8765` and open `http://localhost:8765/` in Chrome. A secure context is required for the service worker and encrypted backups. The loopback address works for desktop testing. Use GitHub Pages over HTTPS for the tablet.

## Publish on GitHub Pages

Add this directory's contents to a dedicated repository. In **Settings → Pages**, publish the root of the default branch. The Pages repository contains the app files only. Open the HTTPS URL in Android Chrome, wait for **Ready offline**, then choose **Install app** from Chrome's menu. After any release, increment the cache version in `sw.js`. Close all views of the app and reopen it to activate a waiting update.

## Try the register with fictional records

In **Courses → Practice registers**, select **Load six weeks of practice data**. The app adds two fictional classes on this device, including former learners and learners flagged for four no-message absences. Real classes are kept in their own list. Loading the examples again preserves existing classes and their marks.

Open a course and select **Register history** to review past sessions. Former learners are labelled with their leaving date, and later sessions are shaded in their rows.

Set **Course type** when creating or editing a course to choose the Bronze, Silver, Gold, Mixed or Other header badge. Existing courses default to Other until staff choose a type.

Bronze, Silver and Gold are shown on the session dates they apply to. Changing **Current Standard** applies from today and preserves the standard on sessions already marked. Older records created before standards were tracked by date have no dated level to show.

To return a former learner to the course, open **Former learners → Edit details**, tick **Reinstate learner**, and save. Their earlier attendance and time away stay in Register history.

**Close course** pauses the course from today. Find paused courses in **Closed courses** at the bottom of the Courses page, where staff can open the course to review its history or select **Reopen course**. For permanent removal, select **Delete course and all records** at the top of the course page and confirm. The deletion is included in the next successful cloud upload.

## Back up the tablet

The working register and its owner name save in the tablet's browser storage. Set the owner name once when prompted, including when upgrading an existing register. Use the same name when setting up a replacement device. Name matching ignores capitalisation and extra spaces.

In **Backups**, select **Save backup to this device** to download a password-encrypted file. Find it in Downloads and attach it manually in your email app when online. The filename includes the owner name, timestamp and a unique suffix. If you use the private GitHub repository, upload the encrypted file with an account that has write access. Keep the password separately.

**Restore backup** checks the owner name stored inside the encrypted file and replaces the tablet's register after confirmation. Older backups made before the name prompt can still be restored with their password after confirming which local profile the register belongs to.

## Back up online

Open **Backups → Cloud backup**. Create an account with an email address and a password of at least 12 characters, verify the email, then sign in. The register saves locally first and uploads the latest encrypted copy when the app is open and connected. **Upload backup to cloud now** retries a failed upload. **Last successful backup** uses the timestamp returned by Firestore.

On a replacement device, choose **Set up or restore cloud backup** and sign in with the same email and password. **Restore latest backup** restores the cloud copy after confirmation if the device already contains any courses. Password resets do not decrypt backups encrypted with an older password. Each account has its own latest backup. An older device must restore a newer cloud copy before it can upload again.

The app uses a dedicated, billing-disabled Firebase Spark project with email/password Authentication and one Firestore Standard database. The browser encrypts register data before upload. Deploy configuration changes with `firebase deploy --only auth,firestore --project chews-register-backups`. The static app itself is served from GitHub Pages.
