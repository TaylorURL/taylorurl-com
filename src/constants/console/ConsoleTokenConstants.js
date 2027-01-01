// The chart reserves its height before recharts measures, so the panel does not grow when data arrives.
export const CHART_HEIGHT = {
  traffic: 220,
  live: 160,
}

// Measured from the real rows; only the first visit uses them. Re-measure when a row gains a cell, or the page jumps on load.
export const ROW_HEIGHT = {
  plain: '40.5px',
  // Measured at 1280px as the mean row height; the shortest row left the placeholder too short. The site row is two lines.
  statusSite: '73px',
  statusIssue: '100px',
  // Measured in the 1280px console work area (the rail takes 14rem); rows are two lines, three when a routine reports a fault.
  serverRoutine: '67px',
}
