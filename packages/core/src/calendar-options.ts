// APEX 26.2 supplies eventContent without a time label. Request FullCalendar 6.1's built-in
// rendering only for timed month cells, preserving APEX list markup and all-day events.
// The preview models this exact constant without evaluating any project JavaScript.
export const calendarTimeLabel = [
  'options.displayEventTime = true;',
  'options.eventTimeFormat = { hour: "2-digit", minute: "2-digit", hour12: false };',
  'const original = options.eventContent;',
  'options.eventContent = function(info) {',
  'if (info.view.type === "dayGridMonth" && info.timeText && !info.event.allDay) return true;',
  'return original ? original.call(this, info) : true;',
  '};',
].join(' ');
export const withCalendarTime = `function(options) { ${calendarTimeLabel} return options; }`;
