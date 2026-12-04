// Checks that can be done in the browser before anything is sent.
const MAX_BYTES = 10 * 1024 * 1024;
export const FORMAT_BY_EXTENSION: Record<string, 'json' | 'csv' | 'xml' | 'xlsx'> = {
  json: 'json',
  csv: 'csv',
  xml: 'xml',
  xlsx: 'xlsx',
};

export function localProblem(file: File): string | null {
  if (file.size === 0) return 'The file is empty.';
  if (file.size > MAX_BYTES) return 'The file is larger than 10 MB.';
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!FORMAT_BY_EXTENSION[extension]) return 'Choose a .json, .csv, .xml or .xlsx file.';
  return null;
}
