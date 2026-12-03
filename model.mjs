export const MARKS = [
  ['✓', 'Present'],
  ['A', 'Absent · Called in'],
  ['–', 'Absent · No message'],
  ['P', 'Present · Fee covered']
];
export const STANDARDS = [['', 'None recorded'], ['B', 'Bronze'], ['S', 'Silver'], ['G', 'Gold']];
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
export function nearestSession(course, date) {
  const start = date > course.start ? date : course.start;
  return shift(start, (course.day - fromKey(start).getDay() + 7) % 7);
}
export function enrolledOn(dog, date) {
  return dog.joined <= date && (!dog.left || dog.left > date);
}
export function streak(course, dog, date) {
  let count = 0;
  for (let current = date; current >= course.start && enrolledOn(dog, current); current = shift(current, -7)) {
    if (course.closed.includes(current)) continue;
    if (course.marks[current]?.[dog.id] !== '–') break;
    count++;
  }
  return count;
}
export function pendingRemoval(course, dog, date) {
  if (dog.left || !enrolledOn(dog, date)) return false;
  for (const day of Object.keys(course.marks).sort().reverse()) {
    if (day > date || !enrolledOn(dog, day) || course.closed.includes(day)) continue;
    const mark = course.marks[day][dog.id];
    if (!mark) continue;
    if (mark !== '–') return false;
    if (streak(course, dog, day) >= REMOVAL_THRESHOLD) return true;
  }
  return false;
}
export function load(storage) {
  const saved = storage.getItem(STORE);
  return saved ? validate(JSON.parse(saved)) : { version: 1, courses: [] };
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
export function validate(state) {
  const invalid = () => { throw new Error('This file does not contain a valid CHeWs register.'); };
  if (!record(state) || state.version !== 1 || !Array.isArray(state.courses)) invalid();
  const courses = new Set();
  for (const course of state.courses) {
    if (!record(course) || !validId(course.id) || courses.has(course.id) ||
        !validText(course.name, 80, true) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(course.time) ||
        !Number.isInteger(course.day) || course.day < 0 || course.day > 6 || !validDate(course.start) ||
        !Array.isArray(course.dogs) || !Array.isArray(course.closed) || !record(course.marks)) invalid();
    courses.add(course.id);
    const dogs = new Set();
    for (const dog of course.dogs) {
      if (!record(dog) || !validId(dog.id) || dogs.has(dog.id) ||
          !validText(dog.name, 80, true) || !validText(dog.handler, 80, true) || !validText(dog.notes, 2000) ||
          !validDate(dog.joined) || (dog.left !== '' && (!validDate(dog.left) || dog.left <= dog.joined)) ||
          !STANDARDS.some(([key]) => key === dog.standard)) invalid();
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
