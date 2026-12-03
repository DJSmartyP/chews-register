// All icons use the same 24px outline grid and inherit the button's text colour.
const paths = {
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-2v4m8-4v4M3 10h18m-13 5h3',
  courses: 'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
  archive: 'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
  checklist: 'M8 5h4m-4 0a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2m-8 0v2h8V5m-8 0H5v16h14V5h-3m-8 8 2 2 5-5',
  folder: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z',
  previous: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  practice: 'M9 3h6m-5 0v7l-6 8a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-8V3m-6 12h8',
  edit: 'm4 16-1 5 5-1L20 8a2 2 0 0 0-4-4Zm10-10 4 4',
  personAdd: 'M14 21H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 3 1m5-6v8m-4-4h8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  personRemove: 'M14 21H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 3 1m1-2h8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18m-12-5v9m6-9v9',
  skip: 'm5 5 10 7-10 7Zm14 0v14',
  reopen: 'M3 12a9 9 0 1 1 2.5 6.2M3 6v6h6',
  save: 'M5 3h12l4 4v14H3V3Zm2 0v6h10V3M7 21v-7h10v7',
  download: 'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
  upload: 'M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5',
  close: 'm6 6 12 12M18 6 6 18',
  trash: 'M3 6h18m-2 0-1 14H6L5 6m4 0V3h6v3m-5 4v6m4-6v6',
  check: 'm4 12 5 5L20 6',
  notes: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h8',
  medal: 'm7 3 2.5 5m7.5-5-2.5 5M17.5 14a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM12 11.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2Z',
  disclosure: 'm6 9 6 6 6-6',
  warning: 'M10.4 4a1.8 1.8 0 0 1 3.2 0l7.7 13.4A1.8 1.8 0 0 1 19.8 20H4.2a1.8 1.8 0 0 1-1.5-2.6ZM12 9v4m0 3h.01'
};

export const actionIcons = {
  today: 'calendar', courses: 'courses', backup: 'archive', session: 'checklist', course: 'folder',
  'day-back': 'previous', 'day-next': 'next', 'add-course': 'plus', 'load-practice': 'practice',
  'edit-dog': 'edit', 'edit-course': 'edit', 'remove-dog': 'personRemove', 'remove-after': 'personRemove',
  history: 'table', 'next-session': 'calendar', 'add-dog': 'personAdd', 'session-back': 'previous',
  'session-next': 'next', 'close-session': 'skip', 'history-back': 'previous', 'history-next': 'next',
  'history-date': 'calendar', cancel: 'close', notes: 'notes',
  'toggle-course': 'skip', 'delete-course': 'trash'
};

export function icon(name) {
  return `<svg class="button-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"></path></svg>`;
}
