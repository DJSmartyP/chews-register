import { MARKS, STANDARDS, COURSE_TYPES, WEEKDAYS, dateKey, fromKey, shift, sessionOn, nearestSession,
  courseIsClosed, courseClosedOn, setCourseClosed, enrolledOn, absencePeriod, enrollmentStart, reinstate, standardOn, saveStandard,
  streak, pendingRemoval, REMOVAL_THRESHOLD, load, save, validate } from './model.mjs';
import { createBackup, restoreBackup } from './backup.mjs';
import { backupFilename, loadOwner, setOwner } from './owner.mjs';
import { addPracticeCourses, isPracticeCourse, practiceAvailable } from './practice.mjs';
import { actionIcons, icon } from './icons.mjs';
import { CloudBackup } from './cloud-backup.mjs';

const content = document.querySelector('#content');
const status = document.querySelector('#status');
const dialog = document.querySelector('#editor');
const offline = document.querySelector('#offline');
const navigation = document.querySelector('.nav');
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const datedYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const buttonLabel = (label, symbol) => `${symbol ? icon(symbol) : ''}<span class="button-label">${label}</span>`;
const button = (label, action, attrs = '', symbol = actionIcons[action]) =>
  `<button type="button" data-action="${action}" ${attrs}>${buttonLabel(label, symbol)}</button>`;
const submitButton = (label, symbol, attrs = '') =>
  `<button type="submit" ${attrs}>${buttonLabel(label, symbol)}</button>`;
const lookup = () => state.courses.find(item => item.id === courseId);
const showDate = date => longDate.format(fromKey(date));
let state;
let screen = 'today';
let sessionSection = 'courses';
let courseId;
let date = dateKey();
let weekEnd;
let historyReturnEnd;
const HISTORY_WEEKS = 8;
let closedCoursesExpanded = false;
let readyOffline = false;
let storageError = '';
let owner = '';
let ownerError = '';
const cloud = new CloudBackup({
  read: ({ recovering = false } = {}) => ({
    owner: loadOwner(localStorage),
    state: recovering && storageError ? null : load(localStorage)
  }),
  apply: data => {
    save(localStorage, data.state);
    setOwner(localStorage, data.owner);
    refreshState();
  },
  notify: updateCloudPanel
});

function refreshState() {
  try {
    owner = loadOwner(localStorage);
    ownerError = '';
  } catch {
    ownerError = 'The tablet could not open the local profile. Check that browser storage is available.';
  }
  try {
    state = load(localStorage);
    storageError = '';
  } catch {
    storageError = 'The tablet could not open the saved register. You can recover it with Restore backup.';
  }
}
function persist(change, message) {
  const next = load(localStorage);
  change(next);
  save(localStorage, validate(next));
  state = next;
  status.textContent = message;
  cloud.queue();
}
function hero(title, sub, { section = 'today', art = [] } = {}) {
  return `<section class="hero hero-${section}${art.length ? ' hero-with-art' : ''}">
    ${art.length ? `<div class="hero-art">${art.map(name =>
      `<img src="./assets/${name}.png" alt="" width="320" height="320">`).join('')}</div>` : ''}
    <div class="hero-copy"><h1>${escape(title)}</h1><p>${escape(sub)}</p></div></section>`;
}
function courseList(courses, byDay) {
  return courses.map(course => `<article class="panel course-row course-list-row">
    <div><h2>${escape(course.name)}</h2><p class="muted">${byDay ? '' : WEEKDAYS[course.day] + ' · '}${course.time}
      ${!byDay && courseIsClosed(course) ? ' · <strong class="course-state">Closed</strong>' : ''}</p></div>
    ${button(byDay ? 'Take register' : 'Open course', byDay ? 'session' : 'course',
       `${isPracticeCourse(course) ? '' : 'class="primary" '}data-course="${course.id}"`)}
    </article>`).join('');
}
function todayPanel() {
  const courses = state.courses.filter(course => sessionOn(course, date) && !courseClosedOn(course, date))
    .sort((a, b) => a.time.localeCompare(b.time));
  const classes = courses.filter(course => !isPracticeCourse(course));
  const practice = courses.filter(isPracticeCourse);
  const otherDay = date !== dateKey();
  return `${hero(otherDay ? 'Class registers' : 'Today’s registers', showDate(date), { art: ['register-clipboard'] })}
    <div class="toolbar"><div class="row-actions">${button('Previous day', 'day-back')}${button('Next day', 'day-next')}
    ${otherDay ? button('Back to today', 'today') : ''}</div>
    <label>Choose a date <input type="date" id="day-picker" value="${date}"></label></div>
    <div class="stack">${courseList(classes, true) || '<article class="panel"><h2>No classes scheduled</h2><p>Choose another date or add a weekly class in Courses.</p></article>'}</div>
    ${practice.length ? `<section class="stack practice-section"><h2>Practice registers</h2>${courseList(practice, true)}</section>` : ''}`;
}
function coursesPanel() {
  const courses = [...state.courses].sort((a, b) => ((a.day + 6) % 7 - (b.day + 6) % 7) || a.time.localeCompare(b.time));
  const open = courses.filter(course => !courseIsClosed(course));
  const closed = courses.filter(courseIsClosed);
  const practice = open.filter(isPracticeCourse);
  const canLoadPractice = practiceAvailable(state);
  const empty = closed.some(course => !isPracticeCourse(course))
    ? '<article class="panel"><h2>No open courses</h2><p>Find paused courses under Closed courses.</p></article>'
    : '<article class="panel"><h2>No courses yet</h2><p>Add your first weekly course to start taking attendance.</p></article>';
  return `${hero('Courses', 'Manage courses and learners.', {
    section: 'courses', art: ['course-bronze', 'course-silver', 'course-gold']
  })}
    <div class="toolbar">${button('Add a weekly course', 'add-course', 'class="primary"')}</div>
    <div class="stack">${courseList(open.filter(course => !isPracticeCourse(course)), false) || empty}</div>
    ${practice.length || canLoadPractice ? `<section class="stack practice-section" aria-labelledby="practice-title">
      <h2 id="practice-title" tabindex="-1">Practice registers</h2>
      ${courseList(practice, false)}
      ${canLoadPractice ? `<div class="panel practice-load">
        <p>Try attendance and weekly reports with fictional classes.</p>
        ${button('Load six weeks of practice data', 'load-practice')}
      </div>` : ''}
    </section>` : ''}
    ${closed.length ? `<details class="closed-courses" id="closed-courses" ${closedCoursesExpanded ? 'open' : ''}>
      <summary>${icon('disclosure')} Closed courses (${closed.length})</summary>
      <div class="stack">${courseList(closed, false)}</div>
    </details>` : ''}`;
}
function dogTitle(dog) {
  return `<h3>${escape(dog.name)}</h3><p class="muted">${escape(dog.handler)}</p>`;
}
function standardBadge(code) {
  if (!code) return '';
  const label = STANDARDS.find(([key]) => key === code)[1];
  return `<span class="standard-badge" data-level="${label.toLowerCase()}"><span class="standard-medal">${icon('medal')}</span>${label}</span>`;
}
function registerMark(mark) {
  return mark ? `<span class="register-mark" data-mark="${mark}">${mark}</span>` : '';
}
function coursePanel(course) {
  const dogCard = dog => `<article class="panel course-row"><div>${dogTitle(dog)}
    ${dog.standard ? `<p class="learner-standard">Current Standard ${standardBadge(dog.standard)}</p>` : ''}
    ${dog.notes ? `<p>${escape(dog.notes)}</p>` : ''}
    ${dog.left ? `<p class="muted">Left course · ${showDate(dog.left)}</p>` : ''}</div>
    <div class="row-actions">${button('Edit details', 'edit-dog', `data-dog="${dog.id}"`)}
    ${dog.left ? '' : button('Remove from course', 'remove-dog', `class="danger" data-dog="${dog.id}"`)}</div></article>`;
  const active = course.dogs.filter(dog => !dog.left);
  const former = course.dogs.filter(dog => dog.left);
  const closed = courseIsClosed(course);
  const type = course.type ?? 'other';
  return `${hero(course.name, `${closed ? 'Course closed · ' : ''}${COURSE_TYPES[type]} · Every ${WEEKDAYS[course.day]} at ${course.time}`, {
    section: 'courses', art: ['course-' + type]
  })}
    <div class="toolbar"><div class="row-actions">${button('All courses', 'courses')}${button('Edit course', 'edit-course')}
    ${button('Register history', 'history')}${closed ? '' : button('Open next session', 'next-session')}
    ${closed ? button('Reopen course', 'toggle-course', '', 'reopen') : button('Close course', 'toggle-course')}
    ${button('Delete course and all records', 'delete-course', 'class="danger"')}</div>
    ${button('Add dog and handler', 'add-dog', 'class="primary"')}</div>
    <section class="stack"><h2>Dogs and handlers</h2>${active.map(dogCard).join('') ||
      '<p class="panel">Add a dog and handler to start taking attendance.</p>'}</section>
    ${former.length ? `<details><summary>${icon('disclosure')} Former learners (${former.length})</summary><div class="stack">${former.map(dogCard).join('')}</div></details>` : ''}`;
}
function sessionPanel(course) {
  const closed = course.closed.includes(date);
  const paused = courseClosedOn(course, date);
  const dogs = course.dogs.filter(dog => enrolledOn(dog, date));
  const entries = course.marks[date] || {};
  const marked = dogs.filter(dog => entries[dog.id]).length;
  const review = new Set(dogs.filter(dog => !paused && pendingRemoval(course, dog, date)).map(dog => dog.id));
  const attendance = dog => {
    const reviewing = review.has(dog.id);
    const currentMark = entries[dog.id];
    return `<article class="panel dog-row${reviewing ? ' removal-row' : ''}" data-learner="${dog.id}" tabindex="-1" aria-label="${escape(dog.name)}">
      <div class="attendance-info">
        <div class="attendance-name">
          <div class="attendance-title"><h3>${escape(dog.name)}</h3>${standardBadge(standardOn(dog, date))}</div>
          <p class="muted">${escape(dog.handler)}</p>
        </div>
      </div>
      <div class="attendance-controls">
        <div class="marks"${currentMark ? '' : ' data-unmarked'} role="group" aria-label="Attendance for ${escape(dog.name)}">
          ${MARKS.map(([mark, label]) => button(label, 'mark',
            `class="mark" data-dog="${dog.id}" data-mark="${mark}" aria-pressed="${currentMark === mark}" ${paused ? 'disabled' : ''}`, null)).join('')}
        </div>
        ${dog.notes.trim() ? button('Notes', 'notes', `class="notes-button" data-dog="${dog.id}"`) : ''}
      </div>
      ${reviewing ? `<div class="attendance-review">
        <span class="removal-label">${icon('warning')} Review removal</span>
        <span class="muted">${REMOVAL_THRESHOLD} consecutive Absent (No Call) marks.</span>
        ${button('Remove from future sessions', 'remove-after', `class="danger" data-dog="${dog.id}"`)}
      </div>` : ''}
    </article>`;
  };
  return `${hero(course.name, `${showDate(date)} · ${course.time}`, { section: sessionSection })}
    <div class="toolbar"><div class="row-actions">${button('Register history', 'history')}${button('Course details', 'course')}
    ${shift(date, -7) >= course.start ? button('Previous session', 'session-back') : ''}
    ${button('Next session', 'session-next')}</div>
    ${paused ? '' : closed ? button('Reopen session', 'close-session', '', 'reopen') : marked ? '' : button('Close session', 'close-session')}</div>
    <section class="stack"><h2>${paused ? 'Course closed on this date' : closed ? 'Session closed' : `Attendance · ${marked} of ${dogs.length} marked`}</h2>
    ${paused && !marked ? '<p class="panel">No attendance is taken while the course is closed.</p>' :
      closed ? '<p class="panel">This date is skipped for attendance and absence streaks.</p>' :
      dogs.map(attendance).join('') || '<p class="panel">No dogs enrolled for this date. Open course details to add a dog and handler.</p>'}</section>`;
}
function historyPanel(course) {
  const lastOpened = window.history.state?.openedAttendance;
  const dates = Array.from({ length: HISTORY_WEEKS }, (_, index) =>
    shift(weekEnd, (index + 1 - HISTORY_WEEKS) * 7)).filter(day => day >= course.start);
  const firstDate = dates[0];
  const inRange = day => day && day >= firstDate && day <= weekEnd;
  const visible = course.dogs.filter(dog => dates.some(day => enrolledOn(dog, day)) ||
    inRange(dog.left) || dog.breaks?.some(period => inRange(period.left)));
  const today = dateKey();
  let showThresholdKey = false;
  let showDepartureKey = false;
  const historyRow = dog => {
    const status = dog.left > today ? 'Leaves' : 'Left';
    const lastReturn = dog.breaks?.at(-1)?.rejoined;
    const recordDate = dog.left || (inRange(lastReturn) ? lastReturn : '');
    const formatter = recordDate.slice(0, 4) === weekEnd.slice(0, 4) ? shortDate : datedYear;
    const review = pendingRemoval(course, dog, weekEnd);
    return `<tr><th scope="row">${escape(dog.name)}<span class="history-handler">${escape(dog.handler)}</span>
      ${recordDate ? `<span class="departure-label">${dog.left ? status : 'Rejoined'} <time datetime="${recordDate}">${formatter.format(fromKey(recordDate))}</time></span>` : ''}
      ${review ? `<span class="removal-label">${icon('warning')} Review removal</span>` : ''}</th>
      ${dates.map((day, index) => {
        const mark = course.marks[day]?.[dog.id];
        const period = absencePeriod(dog, day);
        if (period && !mark) {
          showDepartureKey = true;
          const first = !index || dates[index - 1] < period.left;
          return `<td class="after-departure" aria-label="Not enrolled on this date">${first ? (period.rejoined ? 'Away' : status) : ''}</td>`;
        }
        if (course.closed.includes(day)) return '<td>Closed</td>';
        if (courseClosedOn(course, day) && !mark) return '<td>Closed</td>';
        if (!mark && !enrolledOn(dog, day)) return '<td></td>';
        const level = mark ? standardOn(dog, day) : '';
        const threshold = mark === '–' && streak(course, dog, day) === REMOVAL_THRESHOLD;
        if (threshold) showThresholdKey = true;
        const attendance = threshold
          ? `<span class="register-mark threshold-mark" data-mark="–" role="img" aria-label="Removal threshold reached: ${REMOVAL_THRESHOLD} consecutive no-call absences">${icon('warning')} –</span>`
          : registerMark(mark);
        const highlighted = lastOpened?.dog === dog.id && lastOpened.date === day;
        const label = [dog.name, showDate(day), MARKS.find(([value]) => value === mark)?.[1] || 'Unmarked',
          level && STANDARDS.find(([value]) => value === level)?.[1], threshold && 'Removal threshold reached',
          highlighted && 'Last opened']
          .filter(Boolean).join(', ');
        return `<td class="history-cell">${button(attendance + standardBadge(level), 'history-date',
          `class="history-day" data-date="${day}" data-dog="${dog.id}" aria-label="${escape(label)}"${highlighted ? ' data-last-opened' : ''}`, null)}</td>`;
      }).join('')}</tr>`;
  };
  return `${hero('Register history', course.name, { section: 'courses' })}
    <div class="toolbar"><div class="row-actions">${button('Course details', 'course')}
    ${shift(weekEnd, -HISTORY_WEEKS * 7) >= course.start ? button('Earlier weeks', 'history-back') : ''}
    ${button('Later weeks', 'history-next')}</div></div>
    <section class="stack"><p id="weekly-help" class="muted">Tap a date or an attendance cell to review or edit that register. Blank cells have no attendance mark.</p>
    <div class="panel table-scroll" tabindex="0" aria-label="Register history" aria-describedby="weekly-help">
    <table><thead><tr><th scope="col">Dog and handler</th>${dates.map(day => `<th scope="col" class="history-cell">${button(
      shortDate.format(fromKey(day)), 'history-date', `class="history-date" data-date="${day}" aria-label="${showDate(day)}"`)}</th>`).join('')}</tr></thead><tbody>
    ${visible.map(historyRow).join('') ||
      `<tr><td colspan="${dates.length + 1}">No dogs enrolled for these dates.</td></tr>`}</tbody></table></div>
    <p class="muted history-key">${MARKS.map(([mark, label]) => mark + ' ' + label).join(' · ')}
    ${showThresholdKey ? `<span class="threshold-key">${icon('warning')} Removal threshold reached on this date.</span>` : ''}
    ${showDepartureKey ? '<span><span class="departure-swatch" aria-hidden="true"></span> Shaded cells are weeks away from the course.</span>' : ''}</p></section>`;
}
function backupPanel() {
  return `${hero('Backups', `Register owner · ${owner}`, { section: 'backup', art: ['backup-archive'] })}
    <div class="stack">
      <div id="cloud-panel"></div>
      <article class="panel"><h2>Save a backup</h2>
        <p>Save an encrypted file to this device. This works offline.</p>
        <form data-form="export"><label>Backup password <input type="password" name="password" minlength="12" required autocomplete="new-password"></label>
        <p class="muted">Use at least 12 characters. Keep the password somewhere separate from the email so you can restore the file later.</p>
        <label>Confirm password <input type="password" name="confirm" minlength="12" required autocomplete="new-password"></label>
        <div class="row-actions">${submitButton('Save backup to this device', 'download', `class="primary" ${storageError ? 'disabled' : ''}`)}</div>
        <p id="backup-result" class="backup-result" role="status"></p></form>
        <div class="backup-instructions">
          <h3>Send the file by email</h3>
          <p>Once you’re online, open Gmail or your email app, choose who to send it to, and attach the <strong>.chewsbackup</strong> file from Downloads.</p>
          <details><summary>${icon('disclosure')} Private GitHub storage</summary>
          <a class="backup-link" href="https://github.com/DJSmartyP/chews-register-backups" target="_blank" rel="noopener noreferrer">${icon('archive')} Open private GitHub repository</a></details>
        </div>
      </article>
      <article class="panel"><h2>Restore backup</h2><p>Choose a backup under your register name. Restoring replaces the register on this tablet.</p>
        <form data-form="restore"><div class="file-field">
          <strong id="backup-file-label">Backup file</strong>
          <div class="file-picker">
            <input id="backup-file" type="file" name="file" accept=".chewsbackup" aria-labelledby="backup-file-label" required>
            <label class="file-picker-face" for="backup-file">${icon('folder')} Choose file</label>
            <span class="file-picker-name muted" aria-hidden="true">No file chosen</span>
          </div>
        </div>
        <label>Backup password <input type="password" name="password" required autocomplete="off"></label>
        <div class="row-actions">${submitButton('Restore backup', 'upload')}</div></form></article>
    </div>`;
}
function cloudPanelMode() {
  return cloud.profile?.offer ? 'restore' : cloud.profile ? 'connected' : 'setup';
}
function cloudForm(kind, title, symbol, fields = '') {
  return `<form data-form="cloud-${kind}">${fields}<div class="row-actions">${submitButton(title, symbol)}</div></form>`;
}
function cloudPanelBody(mode) {
  if (mode === 'setup') {
    const nameField = owner ? '' : '<label>Your name <input name="name" maxlength="50" autocomplete="name" required></label>';
    return `<p>Sign in to upload encrypted backups automatically when the app is online.</p>
      ${cloudForm('signin', 'Sign in', 'folder', `
        <label>Email address <input type="email" name="email" autocomplete="email" required></label>
        <label>Password <input type="password" name="password" autocomplete="current-password" required></label>`)}
      <details><summary>${icon('disclosure')} Create a backup account</summary>
        ${cloudForm('signup', 'Create account', 'personAdd', `${nameField}
          <label>Email address <input type="email" name="email" autocomplete="email" required></label>
          <label>Password <input type="password" name="password" autocomplete="new-password" minlength="12" required></label>
          <p class="muted">Use at least 12 characters. Keep this password to restore backups.</p>`)}
      </details>`;
  }
  const account = escape(cloud.profile.account.email);
  return `<p>Signed in as <strong>${account}</strong></p><p id="cloud-last"></p>
    ${mode === 'restore' ? `<p>Restore the saved register before uploading from this device.</p>
      ${cloudForm('restore', 'Restore latest backup', 'download')}` :
    `${cloudForm('upload', 'Upload backup to cloud now', 'upload')}
      ${cloud.profile.latest ? cloudForm('restore', 'Restore latest backup', 'download') : ''}`}
    ${cloudForm('signout', 'Sign out of cloud backup', 'close')}`;
}
function updateCloudPanel() {
  const panel = content.querySelector('#cloud-panel');
  if (!panel) return;
  const mode = cloudPanelMode();
  const view = mode + (cloud.profile?.latest ? '-saved' : '');
  if (panel.dataset.mode !== view) {
    panel.dataset.mode = view;
    panel.innerHTML = `<article class="panel"><h2>Cloud backup</h2>${cloudPanelBody(mode)}
      <p class="muted" id="cloud-result" role="status"></p></article>`;
  }
  const last = panel.querySelector('#cloud-last');
  const latest = cloud.profile?.offer || cloud.profile?.latest;
  if (last) last.textContent = latest ? 'Last successful backup · ' + new Date(latest.savedAt).toLocaleString('en-GB') :
    'No successful cloud backup yet.';
  panel.querySelector('#cloud-result').textContent = cloud.working ? 'Working on cloud backup…' :
    cloud.pending ? ['Backup pending.', cloud.message === 'Cloud backup saved.' ? '' : cloud.message].filter(Boolean).join(' ') : cloud.message;
  panel.querySelectorAll('button[type="submit"]').forEach(item => { item.disabled = cloud.working; });
}
function render() {
  const closedCourses = content.querySelector('#closed-courses');
  if (closedCourses) closedCoursesExpanded = closedCourses.open;
  navigation.hidden = Boolean(ownerError) || !owner;
  if (ownerError) {
    content.innerHTML = `<div class="stack">${hero('Register unavailable', ownerError)}</div>`;
    return;
  }
  if (!owner) {
    if (screen === 'backup') {
      content.innerHTML = `<div class="stack">${hero('Set up cloud backup', 'Sign in to restore a saved register.', { section: 'backup', art: ['backup-archive'] })}
        ${button('Start or continue offline', 'today')}<div id="cloud-panel"></div></div>`;
      updateCloudPanel();
      return;
    }
    content.innerHTML = `<div class="stack">${hero('Set up your register', 'Enter the name you want to use for your backups.', { art: ['golden-retriever'] })}
      <article class="panel">
        <p>Use the same name if you set up the register on a replacement tablet.</p>
        <form data-form="owner">
          <label>Your name <input name="owner" required maxlength="50" autocomplete="name"></label>
          <div class="row-actions">${submitButton('Continue', 'check', 'class="primary"')}</div>
        </form>
        <div class="toolbar">${button('Set up or restore cloud backup', 'backup')}</div>
      </article></div>`;
    return;
  }
  const course = lookupSafe();
  const nav = screen === 'session' ? sessionSection : ['course', 'history'].includes(screen) ? 'courses' : screen;
  document.querySelectorAll('.nav button').forEach(item => {
    if (item.dataset.action === nav) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  if (screen === 'backup') {
    content.innerHTML = backupPanel();
    updateCloudPanel();
  }
  else if (storageError) content.innerHTML = `${hero('Register unavailable', storageError)}<div class="toolbar">${button('Open backups', 'backup')}</div>`;
  else if (screen === 'today') content.innerHTML = todayPanel();
  else if (screen === 'course' && course) content.innerHTML = coursePanel(course);
  else if (screen === 'session' && course) content.innerHTML = sessionPanel(course);
  else if (screen === 'history' && course) content.innerHTML = historyPanel(course);
  else content.innerHTML = coursesPanel();
}
function registerView() {
  return { screen, courseId, date, weekEnd, historyReturnEnd, sessionSection };
}
function rememberView(previous) {
  const view = registerView();
  if (!Object.keys(view).some(key => view[key] !== previous[key])) return;
  // Paging updates the current entry so Back returns to the screen we came from.
  const method = view.screen === previous.screen ? 'replaceState' : 'pushState';
  window.history[method]({ registerView: view }, '');
}
function restoreView(entry) {
  if (!entry?.registerView) return;
  ({ screen, courseId, date, weekEnd, historyReturnEnd, sessionSection } = entry.registerView);
  const course = lookupSafe();
  if (['course', 'history', 'session'].includes(screen) && !course) {
    screen = 'courses';
    courseId = undefined;
  } else if (screen === 'session' && !sessionOn(course, date)) {
    screen = 'course';
  } else if (screen === 'history' && !sessionOn(course, weekEnd)) {
    weekEnd = nearestSession(course, dateKey());
  }
}
function lookupSafe() {
  return state && lookup();
}
function openEditor(title, kind, fields) {
  dialog.innerHTML = `<h2 id="editor-title">${title}</h2><form data-form="${kind}">${fields}
    <div class="row-actions">${submitButton('Save', 'save', 'class="primary"')}${button('Cancel', 'cancel')}</div></form>
    <p class="warning" id="editor-error" role="alert"></p>`;
  dialog.showModal();
}
function openNotes(dog) {
  if (!dog?.notes.trim()) return;
  dialog.innerHTML = `<h2 id="editor-title">Notes for ${escape(dog.name)}</h2>
    <p class="notes-text">${escape(dog.notes)}</p>
    <div class="row-actions">${button('Close', 'cancel', 'autofocus')}</div>`;
  dialog.showModal();
}
function editCourse(course) {
  const courseDay = course?.day ?? fromKey(date).getDay();
  const hasHistory = course && (Object.keys(course.marks).length || course.closed.length ||
    course.dogs.some(dog => Object.keys(dog.sessionStandards || {}).length));
  openEditor(course ? 'Edit weekly course' : 'Add a weekly course', 'course', `
    <label>Course name <input name="name" required maxlength="80" value="${escape(course?.name || '')}"></label>
    <label>Course type <select name="type">${Object.entries(COURSE_TYPES).map(([type, label]) =>
      `<option value="${type}" ${(course?.type ?? 'other') === type ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <label>Repeats every <select name="day" ${hasHistory ? 'disabled' : ''}>${WEEKDAYS.map((day, i) =>
      `<option value="${i}" ${i === courseDay ? 'selected' : ''}>${day}</option>`).join('')}</select></label>
    <label>Class time <input name="time" type="time" required value="${course?.time || ''}"></label>
    <label>Start date <input name="start" type="date" required ${hasHistory ? 'disabled' : ''} value="${course?.start || date}"></label>
    ${hasHistory ? '<p class="muted">The weekday and start date are fixed once a course has register history.</p>' : ''}
    <input type="hidden" name="id" value="${course?.id || ''}">`);
}
function editDog(course, dog) {
  const fixedJoin = dog && (dog.left || dog.breaks?.length || Object.values(course.marks).some(entries => entries[dog.id]));
  openEditor(dog ? 'Edit dog and handler' : 'Add dog and handler', 'dog', `
    <label>Dog name <input name="name" required maxlength="80" value="${escape(dog?.name || '')}"></label>
    <label>Handler name <input name="handler" required maxlength="80" value="${escape(dog?.handler || '')}"></label>
    <label>Joined course <input name="joined" type="date" required ${fixedJoin ? 'disabled' : ''} value="${dog?.joined || dateKey()}"></label>
    <label>Current Standard <select name="standard">${STANDARDS.map(([code, label]) =>
      `<option value="${code}" ${dog?.standard === code ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    ${dog ? '<p class="muted">Changes apply from today. Sessions already recorded keep their previous standard.</p>' : ''}
    <label>Dog notes <textarea name="notes" maxlength="2000" rows="3">${escape(dog?.notes || '')}</textarea></label>
    ${dog?.left ? `<label class="checkbox-field"><input type="checkbox" name="reinstate"> Reinstate learner</label>
      <p class="muted">They return from today. Past attendance and weeks away stay in the register history.</p>` : ''}
    <input type="hidden" name="id" value="${dog?.id || ''}">`);
}
function viewedCourse(next) {
  const course = next.courses.find(item => item.id === courseId);
  if (!course) throw new Error('This course is no longer available.');
  return course;
}
function setMark(dogId, mark) {
  persist(next => {
    const course = viewedCourse(next);
    const dog = course.dogs.find(item => item.id === dogId);
    if (!sessionOn(course, date) || course.closed.includes(date) || courseClosedOn(course, date) ||
        !dog || !enrolledOn(dog, date)) {
      throw new Error('This learner is unavailable for this date.');
    }
    const entries = course.marks[date] ||= {};
    if (entries[dogId] === mark) {
      delete entries[dogId];
    } else {
      const standard = standardOn(dog, date);
      if (standard !== undefined) (dog.sessionStandards ||= {})[date] = standard;
      entries[dogId] = mark;
    }
    if (!Object.keys(entries).length) delete course.marks[date];
  }, 'Attendance saved on this tablet.');
}
function removeDog(id, fromDate) {
  const course = lookup();
  const dog = course.dogs.find(item => item.id === id);
  const lastMarked = Object.keys(course.marks).sort().findLast(day => course.marks[day][id]);
  const effective = [fromDate, shift(enrollmentStart(dog, dateKey()), 1), lastMarked ? shift(lastMarked, 1) : ''].sort().at(-1);
  if (window.confirm(`Remove ${dog.name} from sessions from ${showDate(effective)}? Their previous marks will stay in the register.`)) {
    persist(next => { viewedCourse(next).dogs.find(item => item.id === id).left = effective; }, 'Course list updated.');
  }
}
document.addEventListener('click', event => {
  const target = event.target.closest('button[data-action]');
  if (!target) return;
  const previous = registerView();
  const { action, course: selected, dog, mark, date: selectedDate } = target.dataset;
  if (selected) courseId = selected;
  const course = lookupSafe();
  status.textContent = '';
  try {
    switch (action) {
      case 'today': screen = 'today'; date = dateKey(); break;
      case 'courses': screen = 'courses'; break;
      case 'load-practice':
        persist(addPracticeCourses, 'Six weeks of practice data saved on this device.');
        render();
        content.querySelector('#practice-title').focus();
        return;
      case 'backup': screen = 'backup'; break;
      case 'course': screen = 'course'; break;
      case 'session': sessionSection = 'today'; historyReturnEnd = undefined; screen = 'session'; break;
      case 'day-back': date = shift(date, -1); break;
      case 'day-next': date = shift(date, 1); break;
      case 'session-back': date = shift(date, -7); break;
      case 'session-next': date = shift(date, 7); break;
      case 'next-session':
        date = nearestSession(course, dateKey());
        sessionSection = 'courses';
        historyReturnEnd = undefined;
        screen = 'session';
        break;
      case 'history':
        if (screen === 'session' && historyReturnEnd) {
          window.history.back();
          return;
        }
        weekEnd = screen === 'session' ? date : nearestSession(course, dateKey());
        screen = 'history';
        break;
      case 'history-date': {
        const table = content.querySelector('.table-scroll');
        window.history.replaceState({
          registerView: previous,
          historyScroll: table.scrollLeft,
          historyScrollTop: table.scrollTop,
          pageScroll: window.scrollY,
          openedAttendance: dog ? { dog, date: selectedDate } : undefined
        }, '');
        date = selectedDate;
        sessionSection = 'courses';
        historyReturnEnd = weekEnd;
        screen = 'session';
        break;
      }
      case 'history-back': weekEnd = shift(weekEnd, -HISTORY_WEEKS * 7); break;
      case 'history-next': weekEnd = shift(weekEnd, HISTORY_WEEKS * 7); break;
      case 'add-course': editCourse(); return;
      case 'edit-course': editCourse(course); return;
      case 'toggle-course': {
        const closing = !courseIsClosed(course);
        persist(next => setCourseClosed(viewedCourse(next), closing), closing ? 'Course closed.' : 'Course reopened.');
        break;
      }
      case 'delete-course':
        if (!window.confirm(`Permanently delete “${course.name}” and all its records? This removes its learners, notes, standards, and attendance from this register.`)) return;
        persist(next => {
          viewedCourse(next);
          next.courses = next.courses.filter(item => item.id !== courseId);
        }, 'Course and its records deleted.');
        courseId = undefined;
        screen = 'courses';
        break;
      case 'add-dog': editDog(course); return;
      case 'edit-dog': editDog(course, course.dogs.find(item => item.id === dog)); return;
      case 'notes': openNotes(course.dogs.find(item => item.id === dog)); return;
      case 'cancel': dialog.close(); return;
      case 'mark': setMark(dog, mark); break;
      case 'remove-after': removeDog(dog, shift(date, 1)); break;
      case 'remove-dog': removeDog(dog, dateKey()); break;
      case 'close-session':
        persist(next => {
          const saved = viewedCourse(next);
          if (courseClosedOn(saved, date)) throw new Error('This course is closed on this date.');
          if (saved.closed.includes(date)) saved.closed = saved.closed.filter(day => day !== date);
          else if (!Object.keys(saved.marks[date] || {}).length) saved.closed.push(date);
        }, 'Session updated.');
        break;
      default: return;
    }
    rememberView(previous);
    render();
    if (action.endsWith('-back') || action.endsWith('-next')) {
      const forward = action.replace(/-back$/, '-next');
      const control = content.querySelector(`[data-action="${action}"]`) || content.querySelector(`[data-action="${forward}"]`);
      control?.focus({ preventScroll: true });
    }
    if (action === 'mark') content.querySelector(`[data-dog="${dog}"][data-mark="${mark}"]`)?.focus({ preventScroll: true });
    if (action === 'history-date') {
      const learner = dog && content.querySelector(`[data-learner="${dog}"]`);
      const destination = learner || content.querySelector('.hero h1');
      destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
      destination.scrollIntoView({ block: 'nearest' });
    }
  } catch (error) {
    status.textContent = error.message;
  }
});
content.addEventListener('change', event => {
  const filePicker = event.target.closest('.file-picker');
  if (filePicker) {
    filePicker.querySelector('.file-picker-name').textContent = event.target.files[0]?.name || 'No file chosen';
    return;
  }
  if (event.target.id === 'day-picker' && event.target.value) {
    const previous = registerView();
    date = event.target.value;
    rememberView(previous);
    render();
  }
});
document.addEventListener('submit', async event => {
  const kind = event.target.dataset.form;
  if (!kind) return;
  event.preventDefault();
  const previous = registerView();
  const form = event.target;
  const data = new FormData(form);
  const value = key => data.get(key)?.trim();
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  status.textContent = '';
  try {
    if (kind.startsWith('cloud-')) {
      await submitCloud(kind.slice(6), data);
      return;
    } else if (kind === 'owner') {
      owner = setOwner(localStorage, value('owner'));
      screen = 'today';
    } else if (kind === 'course') {
      const id = value('id');
      persist(next => {
        const course = id ? viewedCourse(next) : { id: crypto.randomUUID(), dogs: [], marks: {}, closed: [] };
        Object.assign(course, { name: value('name'), time: value('time'), type: value('type') });
        if (data.has('day')) Object.assign(course, { day: Number(value('day')), start: value('start') });
        if (!id) next.courses.push(course);
        courseId = course.id;
      }, 'Course saved.');
      screen = 'course';
    } else if (kind === 'dog') {
      persist(next => {
        const course = viewedCourse(next);
        const id = value('id');
        const dog = id ? course.dogs.find(item => item.id === id) : { id: crypto.randomUUID(), left: '' };
        Object.assign(dog, { name: value('name'), handler: value('handler'), notes: value('notes') });
        if (data.has('joined')) dog.joined = value('joined');
        saveStandard(course, dog, value('standard'), id ? dateKey() : dog.joined);
        if (data.has('reinstate')) reinstate(dog);
        if (!id) course.dogs.push(dog);
      }, 'Dog and handler details saved.');
    } else if (kind === 'export') {
      const result = form.querySelector('#backup-result');
      result.textContent = '';
      if (data.get('password') !== data.get('confirm')) throw new Error('The passwords do not match.');
      const backupOwner = loadOwner(localStorage);
      const encrypted = await createBackup(load(localStorage), data.get('password'), backupOwner);
      const url = URL.createObjectURL(new Blob([encrypted], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFilename(backupOwner);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      result.textContent = `Backup prepared for download. Look for ${link.download} in Downloads.`;
      form.reset();
      return;
    } else if (kind === 'restore') {
      const file = data.get('file');
      if (file.size > 10 * 1024 * 1024) throw new Error('This file is too large to be a tablet register backup.');
      const backupOwner = loadOwner(localStorage);
      const restored = await restoreBackup(await file.text(), data.get('password'), backupOwner);
      if (backupOwner !== loadOwner(localStorage)) throw new Error('The local profile changed. Try restoring again.');
      const message = restored.legacy
        ? `This older backup has no register name. Restore it as ${backupOwner} and replace the register on this tablet?`
        : `Replace the register on this tablet with this backup of ${restored.state.courses.length} course(s)?`;
      if (!window.confirm(message)) return;
      save(localStorage, restored.state);
      refreshState();
      cloud.queue();
      status.textContent = 'Backup restored to this tablet.';
      form.reset();
    }
    if (dialog.open) dialog.close();
    rememberView(previous);
    render();
  } catch (error) {
    const errorOutput = kind === 'export' ? form.querySelector('#backup-result') :
      dialog.open ? dialog.querySelector('#editor-error') : status;
    errorOutput.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
async function submitCloud(kind, data) {
  if (kind === 'upload') {
    await cloud.upload(true);
    return;
  }
  if (cloud.working) return;
  if (kind === 'restore' && state?.courses.length &&
      !window.confirm('Replace the register on this device with the latest cloud backup?')) return;
  cloud.working = true;
  cloud.message = '';
  updateCloudPanel();
  try {
    if (!navigator.onLine && kind !== 'signout') throw new Error('Connect to the internet to use cloud backup.');
    const email = data.get('email')?.trim();
    const password = data.get('password');
    if (kind === 'signin') {
      await cloud.connect(email, password);
    } else if (kind === 'signup') {
      const name = owner || data.get('name')?.trim();
      await cloud.create(email, password, name, () => {
        owner = setOwner(localStorage, name);
        render();
      });
    } else if (kind === 'restore') {
      await cloud.restore();
      render();
    } else if (kind === 'signout') {
      await cloud.disconnect();
    }
  } catch (error) {
    cloud.message = error.message;
  } finally {
    cloud.working = false;
    updateCloudPanel();
  }
}
function updateOffline() {
  offline.textContent = readyOffline ? (navigator.onLine ? 'Ready offline' : 'Offline mode') : 'Preparing offline';
}
window.addEventListener('online', updateOffline);
window.addEventListener('offline', updateOffline);
window.addEventListener('popstate', event => {
  if (!event.state?.registerView) return;
  if (dialog.open) dialog.close();
  status.textContent = '';
  restoreView(event.state);
  render();
  const table = content.querySelector('.table-scroll');
  table?.scrollTo({ left: event.state.historyScroll, top: event.state.historyScrollTop });
  if (table && event.state.pageScroll !== undefined) window.scrollTo(0, event.state.pageScroll);
});
window.addEventListener('online', () => cloud.queue(2500, false));
window.addEventListener('focus', () => cloud.queue(2500, false));
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud.queue(2500, false); });
window.addEventListener('storage', () => {
  refreshState();
  render();
  cloud.queue();
});
navigation.querySelectorAll('button').forEach(control => {
  control.innerHTML = buttonLabel(escape(control.textContent), actionIcons[control.dataset.action]);
});
refreshState();
restoreView(window.history.state);
window.history.replaceState({ ...window.history.state, registerView: registerView() }, '');
render();
void cloud.init().then(() => {
  if (!owner && cloud.profile?.offer) {
    screen = 'backup';
    render();
  }
});
updateOffline();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    readyOffline = true;
    updateOffline();
  }).catch(() => { offline.textContent = 'Offline setup unavailable'; });
} else {
  offline.textContent = 'Offline setup unavailable';
}
