function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename, headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseGuestsCsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { guests: [], error: 'CSV must include a header row and at least one guest row.' };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const nameIdx = headers.findIndex((h) => h === 'name' || h === 'full_name' || h === 'guest_name');
  if (nameIdx === -1) {
    return { guests: [], error: 'CSV header must contain a "name" column.' };
  }

  const getCol = (cols, candidates) => {
    const idx = headers.findIndex((h) => candidates.includes(h));
    return idx >= 0 ? (cols[idx] || '').trim() : '';
  };

  const toBool = (val) => ['true', 'yes', '1', 'y'].includes(String(val).toLowerCase());

  const parsed = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const rsvpRaw = getCol(cols, ['rsvp', 'rsvp_status', 'status']).toLowerCase();
    const rsvpStatus = ['confirmed', 'pending', 'declined'].includes(rsvpRaw) ? rsvpRaw : 'pending';
    const sideRaw = getCol(cols, ['side', 'party']).toLowerCase();
    const side = ['bride', 'groom', 'mutual'].includes(sideRaw) ? sideRaw : 'bride';

    return {
      name: cols[nameIdx] || 'Unnamed Guest',
      email: getCol(cols, ['email', 'email_address']),
      phone: getCol(cols, ['phone', 'mobile', 'contact']),
      familyName: getCol(cols, ['family', 'family_name', 'group']),
      side,
      rsvpStatus,
      ageGroup: getCol(cols, ['age_group', 'age']) || 'adult',
      isElderly: toBool(getCol(cols, ['elderly', 'is_elderly', 'senior'])),
      wheelchairRequired: toBool(getCol(cols, ['wheelchair', 'wheelchair_required', 'accessible'])),
      preferWarmArea: toBool(getCol(cols, ['warm_area', 'prefer_warm_area', 'warm'])),
      dietary: getCol(cols, ['dietary', 'diet', 'food_preference']) || 'Vegetarian',
      notes: getCol(cols, ['notes', 'preferences']),
    };
  });

  return { guests: parsed.filter((g) => g.name && g.name !== 'Unnamed Guest'), error: null };
}
