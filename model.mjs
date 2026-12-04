export const MARKS = [
  ['✓', 'Present'],
  ['A', 'Absent (Called In)'],
  ['–', 'Absent (No Call)'],
  ['P', 'Club Assisted Attendance']
];
export const STANDARDS = [['', 'None recorded'], ['B', 'Bronze'], ['S', 'Silver'], ['G', 'Gold']];
export const COURSE_TYPES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', mixed: 'Mixed', other: 'Other' };
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const REMOVAL_THRESHOLD = 4;
const STORE = 'chews-class-register-v1';

export function dateKey(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function fromKey(key) {
  return new Date(key + 'T12:00:00');
}
export function shift(key, days) {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}
export function sessionOn(course, date) {
  return date >= course.start && fromKey(date).getDay() === course.day;
}
export function courseIsClosed(course) {
  return course.closures?.at(-1)?.until === '';
}
export function courseClosedOn(course, date) {
  return Boolean(course.closures?.some(period => period.from <= date && (!period.until || date < period.until)));
}
export function setCourseClosed(course, closed, today = dateKey()) {
  const periods = course.closures ||= [];
  const last = periods.at(-1);
  if (closed && !courseIsClosed(course)) {
    if (last?.until > today) throw new Error('Check the device date before closing this course.');
    periods.push({ from: today, until: '' });
  } else if (!closed && courseIsClosed(course)) {
    if (today <= last.from) periods.pop();
    else last.until = today;
  }
}
function omittedFromStreak(course, date) {
  return course.closed.includes(date) ||
    (courseClosedOn(course, date) && !Object.keys(course.marks[date] || {}).length);
}
export function nearestSession(course, date) {
  const start = date > course.start ? date : course.start;
  return shift(start, (course.day - fromKey(start).getDay() + 7) % 7);
}
export function enrolledOn(dog, date) {
  return dog.joined <= date && !absencePeriod(dog, date);
}
export function absencePeriod(dog, date) {
  if (dog.left && dog.left <= date) return { left: dog.left, rejoined: '' };
  return dog.breaks?.find(period => period.left <= date && date < period.rejoined);
}
export function enrollmentStart(dog, date) {
  return dog.breaks?.findLast(period => period.rejoined <= date)?.rejoined || dog.joined;
}
export function reinstate(dog, date = dateKey()) {
  if (!dog.left) return;
  if (dog.left < date) (dog.breaks ||= []).push({ left: dog.left, rejoined: date });
  dog.left = '';
}
export function standardOn(dog, date) {
  return dog.sessionStandards?.[date] ??
    dog.standardChanges?.findLast(change => change.date <= date)?.standard;
}
export function saveStandard(course, dog, standard, today = dateKey()) {
  if (dog.standardChanges && dog.standard === standard) return;
  const effective = today < dog.joined ? dog.joined : today;
  const changes = dog.standardChanges || [];
  for (const [date, marks] of Object.entries(course.marks)) {
    if (date < effective || !marks[dog.id]) continue;
    const recorded = standardOn(dog, date);
    if (recorded !== undefined) (dog.sessionStandards ||= {})[date] = recorded;
  }
  dog.standardChanges = [...changes.filter(change => change.date !== effective), { date: effective, standard }]
    .sort((first, second) => first.date.localeCompare(second.date));
  dog.standard = dog.standardChanges.at(-1).standard;
}
export function streak(course, dog, date) {
  let count = 0;
  const start = enrollmentStart(dog, date);
  for (let current = date; current >= course.start && current >= start && enrolledOn(dog, current); current = shift(current, -7)) {
    if (omittedFromStreak(course, current)) continue;
    if (course.marks[current]?.[dog.id] !== '–') break;
    count++;
  }
  return count;
}
export function pendingRemoval(course, dog, date) {
  if (dog.left || !enrolledOn(dog, date)) return false;
  const start = enrollmentStart(dog, date);
  for (const day of Object.keys(course.marks).sort().reverse()) {
    if (day < start) break;
    if (day > date || omittedFromStreak(course, day)) continue;
    const mark = course.marks[day][dog.id];
    if (!mark) continue;
    if (mark !== '–') return false;
    if (streak(course, dog, day) >= REMOVAL_THRESHOLD) return true;
  }
  return false;
}
export function load(storage) {
  const saved = storage.getItem(STORE);
  if (!saved) return { version: 1, courses: [] };
  const state = validate(JSON.parse(saved));
  const today = dateKey();
  let changed = false;
  for (const course of state.courses) {
    for (const dog of course.dogs) {
      if (dog.standardChanges) continue;
      dog.standardChanges = [{ date: today < dog.joined ? dog.joined : today, standard: dog.standard }];
      changed = true;
    }
  }
  if (changed) save(storage, state);
  return state;
}
export function save(storage, state) {
  storage.setItem(STORE, JSON.stringify(state));
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(fromKey(value)) === value;
}
function validId(value) {
  return typeof value === 'string' && /^[a-f\d-]{36}$/.test(value);
}
function validText(value, max, required = false) {
  return typeof value === 'string' && value.length <= max && (!required || Boolean(value.trim()));
}
function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validClosures(closures) {
  if (closures === undefined) return true;
  if (!Array.isArray(closures)) return false;
  let lastEnd = '';
  for (const period of closures) {
    if (lastEnd === null || !record(period) || !validDate(period.from) ||
        period.from < lastEnd || (period.until !== '' && (!validDate(period.until) || period.until <= period.from))) return false;
    lastEnd = period.until || null;
  }
  return true;
}
function validEnrollment(dog) {
  if (!validDate(dog.joined) || (dog.breaks !== undefined && !Array.isArray(dog.breaks))) return false;
  let start = dog.joined;
  for (const period of dog.breaks || []) {
    if (!record(period) || !validDate(period.left) || !validDate(period.rejoined) ||
        period.left <= start || period.rejoined <= period.left) return false;
    start = period.rejoined;
  }
  return dog.left === '' || (validDate(dog.left) && dog.left > start);
}
function validStandard(code) {
  return STANDARDS.some(([key]) => key === code);
}
function validStandardHistory(course, dog) {
  if (!validStandard(dog.standard)) return false;
  if (dog.standardChanges !== undefined) {
    if (!Array.isArray(dog.standardChanges) || !dog.standardChanges.length) return false;
    let previous = '';
    for (const change of dog.standardChanges) {
      if (!record(change) || !validDate(change.date) || change.date <= previous || !validStandard(change.standard)) return false;
      previous = change.date;
    }
    if (dog.standardChanges.at(-1).standard !== dog.standard) return false;
  }
  return dog.sessionStandards === undefined || (record(dog.sessionStandards) &&
    Object.entries(dog.sessionStandards).every(([day, code]) => validDate(day) && sessionOn(course, day) && validStandard(code)));
}
export function validate(state) {
  const invalid = () => { throw new Error('This file does not contain a valid CHeWs register.'); };
  if (!record(state) || state.version !== 1 || !Array.isArray(state.courses)) invalid();
  const courses = new Set();
  for (const course of state.courses) {
    if (!record(course) || !validId(course.id) || courses.has(course.id) ||
        !validText(course.name, 80, true) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(course.time) ||
        (course.type !== undefined && (typeof course.type !== 'string' || !Object.hasOwn(COURSE_TYPES, course.type))) ||
        !Number.isInteger(course.day) || course.day < 0 || course.day > 6 || !validDate(course.start) ||
        !Array.isArray(course.dogs) || !Array.isArray(course.closed) || !validClosures(course.closures) || !record(course.marks)) invalid();
    courses.add(course.id);
    const dogs = new Set();
    for (const dog of course.dogs) {
      if (!record(dog) || !validId(dog.id) || dogs.has(dog.id) ||
          !validText(dog.name, 80, true) || !validText(dog.handler, 80, true) || !validText(dog.notes, 2000) ||
          !validEnrollment(dog) ||
          !validStandardHistory(course, dog)) invalid();
      dogs.add(dog.id);
    }
    if (course.closed.some(date => !validDate(date) || !sessionOn(course, date))) invalid();
    for (const [date, marks] of Object.entries(course.marks)) {
      if (!validDate(date) || !sessionOn(course, date) || !record(marks) ||
          Object.entries(marks).some(([id, value]) => !dogs.has(id) || !MARKS.some(([key]) => key === value))) invalid();
    }
  }
  return state;
}
