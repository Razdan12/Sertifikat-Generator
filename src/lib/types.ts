export interface ParsedPresentation {
  width: number;
  height: number;
  slides: ParsedSlide[];
}

export interface ParsedSlide {
  background?: FillStyle;
  shapes: ParsedShape[];
  images: ParsedImage[];
  tables: ParsedTable[];
}

export interface ParsedShape {
  id: string;
  type: 'textbox' | 'rectangle';
  x: number;
  y: number;
  width: number;
  height: number;
  textBody?: TextBody;
  fill?: FillStyle;
}

export interface TextBody {
  paragraphs: Paragraph[];
  verticalAlign?: 'top' | 'middle' | 'bottom';
  margins?: {
    l: number;
    r: number;
    t: number;
    b: number;
  };
}

export interface Paragraph {
  alignment?: 'left' | 'center' | 'right' | 'justify';
  runs: TextRun[];
}

export interface TextRun {
  text: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  markers: string[];
}

export interface FillStyle {
  type: 'solid';
  color?: string;
}

export interface ParsedImage {
  x: number;
  y: number;
  width: number;
  height: number;
  data: Uint8Array;
  contentType: string;
  name: string;
}

// Table specific types
export interface ParsedTable {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  gridCols: number[]; // Widths in EMU
  rows: TableRow[];
}

export interface TableRow {
  height: number; // Height in EMU
  cells: TableCell[];
}

export interface TableCell {
  textBody?: TextBody;
  fillColor?: string;
  borders?: {
    top?: TableBorder;
    bottom?: TableBorder;
    left?: TableBorder;
    right?: TableBorder;
  };
  rowSpan?: number;
  colSpan?: number;
  isSpanned?: boolean; // If covered by another cell's span
}

export interface TableBorder {
  width: number; // EMU
  color: string;
}

export interface MarkerMapping {
  [marker: string]: string; // marker -> excel column name
}

export interface ParsedExcelData {
  headers: string[];
  rows: Record<string, any>[];
}
