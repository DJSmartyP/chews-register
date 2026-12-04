import { dateKey, fromKey, shift } from './model.mjs';

const WEDNESDAY = 3;
const classes = [
  {
    id: 'e048fee3-15cf-43d2-a13b-91bc6fbd4c27',
    name: 'Demo · Mixed Ability',
    time: '17:30',
    roster: [
      ['Maple', 'Elliot Fenwick', 'B', 'Settles when given a mat by the wall.', '✓✓A✓✓✓'],
      ['Cricket', 'Tessa Gable', '', 'Practising calm greetings.', '✓A––––'],
      ['Juno', 'Rory Penfield', 'S', 'Moved away after the third session.', '✓✓A'],
      ['Pebble', 'Sasha Quill', '', 'Rewards with a favourite toy.', '✓P✓AP✓'],
      ['Otis', 'Robin Hartwell', 'B', 'Doing short recall exercises.', '✓––A––']
    ]
  },
  {
    id: '692d331d-56e2-4ccb-972b-5bd64d1ef0a0',
    name: 'Demo · Silver and Gold',
    time: '19:30',
    roster: [
      ['Bramble', 'Avery Finchley', 'G', 'Working on staying settled around other dogs.', '✓✓✓✓A✓'],
      ['Miso', 'Casey Alder', 'S', 'Practising a longer wait at the door.', '✓✓––––'],
      ['Doodle', 'Jamie Vale', 'B', 'Handler confirmed they were leaving after week four.', '✓A✓P'],
      ['Wren', 'Morgan Lark', 'S', 'Doing well with distance cues.', 'A✓P✓✓✓'],
      ['Twig', 'Parker Reedham', '', 'Takes breaks when the room gets busy.', '–A✓✓✓P']
    ]
  }
];

export function isPracticeCourse(course) {
  return classes.some(item => item.id === course.id);
}

export function practiceAvailable(state) {
  return classes.some(item => !state.courses.some(course => course.id === item.id));
}

export function addPracticeCourses(state, today = dateKey()) {
  const latest = shift(today, -((fromKey(today).getDay() - WEDNESDAY + 7) % 7));
  const dates = Array.from({ length: 6 }, (_, index) => shift(latest, (index - 5) * 7));
  for (const { id, name, time, roster } of classes) {
    if (state.courses.some(course => course.id === id)) continue;
    const marks = Object.fromEntries(dates.map(day => [day, {}]));
    const dogs = roster.map(([name, handler, standard, notes, attendance]) => {
      const id = crypto.randomUUID();
      Array.from(attendance).forEach((mark, index) => { marks[dates[index]][id] = mark; });
      return {
        id, name, handler, standard, notes, joined: dates[0], left: dates[attendance.length] || '',
        standardChanges: [{ date: dates[0], standard }]
      };
    });
    state.courses.push({ id, name, time, type: 'mixed', day: WEDNESDAY, start: dates[0], dogs, closed: [], marks });
  }
}
