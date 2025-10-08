export interface DataRow {
  Session_ID: string;
  Summary: string;
  Insights: string;
  URL: string;
}

export const parseCSV = (csvText: string): DataRow[] => {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(header => header.replace(/"/g, '').trim());
  const rows: DataRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length >= 4) {
      rows.push({
        Session_ID: values[0] || '',
        Summary: values[1] || '',
        Insights: values[2] || '',
        URL: values[3] || '',
      });
    }
  }

  // Return most recent rows first (reverse order)
  return rows.reverse();
};

const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  
  result.push(current.trim());
  return result.map(value => value.replace(/^"|"$/g, ''));
};