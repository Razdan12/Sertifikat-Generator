import { MarkerMapping } from './types';

/**
 * Detects markers in the format {{marker_name}} from a string.
 */
export function detectMarkers(text: string): string[] {
  const regex = /\{\{([^}]+)\}\}/g;
  const markers: string[] = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    markers.push(match[1].trim());
  }
  return [...new Set(markers)];
}

/**
 * Replaces markers in a string with data from a row.
 */
export function replaceMarkers(
  text: string,
  data: Record<string, any>,
  mapping: MarkerMapping
): string {
  let result = text;
  Object.entries(mapping).forEach(([marker, column]) => {
    const value = data[column] !== undefined ? String(data[column]) : '';
    const regex = new RegExp(`\\{\\{\\s*${marker}\\s*\\}\\}`, 'g');
    result = result.replace(regex, value);
  });
  return result;
}

/**
 * Automatically maps markers to columns based on exact name match (case-insensitive).
 */
export function autoMapMarkers(markers: string[], columns: string[]): MarkerMapping {
  const mapping: MarkerMapping = {};
  markers.forEach(marker => {
    const column = columns.find(
      c => c.toLowerCase().trim() === marker.toLowerCase().trim()
    );
    if (column) {
      mapping[marker] = column;
    }
  });
  return mapping;
}
