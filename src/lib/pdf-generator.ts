import { PDFDocument, rgb, StandardFonts, PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { 
  ParsedPresentation, 
  MarkerMapping, 
  ParsedTable,
  TextBody,
  TextRun
} from './types';
import { replaceMarkers } from './marker-utils';

const EMU_PER_POINT = 12700;

export interface CustomFontSet {
  regular?: Uint8Array;
  bold?: Uint8Array;
  italic?: Uint8Array;
  boldItalic?: Uint8Array;
}

export async function generateCertificatePdf(
  template: ParsedPresentation,
  dataRow: Record<string, any>,
  mapping: MarkerMapping,
  customFonts?: CustomFontSet
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  // Embed fonts
  const fonts = await embedFonts(pdfDoc, customFonts);

  for (const slide of template.slides) {
    const pageWidth = template.width / EMU_PER_POINT;
    const pageHeight = template.height / EMU_PER_POINT;
    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    // 1. Draw Background
    if (slide.background?.type === 'solid' && slide.background.color) {
      const color = hexToRgb(slide.background.color);
      page.drawRectangle({
        x: 0, y: 0, width: pageWidth, height: pageHeight,
        color: rgb(color.r, color.g, color.b),
      });
    }

    // 2. Draw Images
    for (const img of slide.images) {
      try {
        const pdfImg = img.contentType === 'image/png' 
          ? await pdfDoc.embedPng(img.data)
          : await pdfDoc.embedJpg(img.data);
        
        const imgW = img.width / EMU_PER_POINT;
        const imgH = img.height / EMU_PER_POINT;

        page.drawImage(pdfImg, {
          x: img.x / EMU_PER_POINT,
          y: pageHeight - (img.y / EMU_PER_POINT) - imgH,
          width: imgW,
          height: imgH,
        });
      } catch (err) {
        console.warn("Failed to embed image:", img.name, err);
      }
    }

    // 3. Draw Shapes
    for (const shape of slide.shapes) {
      if (shape.fill && shape.fill.type === 'solid' && shape.fill.color) {
        const color = hexToRgb(shape.fill.color);
        page.drawRectangle({
          x: shape.x / EMU_PER_POINT,
          y: pageHeight - (shape.y / EMU_PER_POINT) - (shape.height / EMU_PER_POINT),
          width: shape.width / EMU_PER_POINT,
          height: shape.height / EMU_PER_POINT,
          color: rgb(color.r, color.g, color.b),
        });
      }

      if (shape.textBody) {
        const x = shape.x / EMU_PER_POINT;
        const y = shape.y / EMU_PER_POINT;
        const w = shape.width / EMU_PER_POINT;
        const h = shape.height / EMU_PER_POINT;
        await drawTextBodyWrapped(page, shape.textBody, x, y, w, h, dataRow, mapping, pageHeight, fonts);
      }
    }

    // 4. Draw Tables
    for (const table of slide.tables) {
      await drawTable(page, table, dataRow, mapping, pageHeight, fonts);
    }
  }

  return await pdfDoc.save();
}

async function embedFonts(pdfDoc: PDFDocument, custom?: CustomFontSet) {
  const result: { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont } = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    boldItalic: await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
  };

  if (custom?.regular) result.regular = await pdfDoc.embedFont(custom.regular);
  if (custom?.bold) result.bold = await pdfDoc.embedFont(custom.bold);
  if (custom?.italic) result.italic = await pdfDoc.embedFont(custom.italic);
  if (custom?.boldItalic) result.boldItalic = await pdfDoc.embedFont(custom.boldItalic);

  return result;
}

async function drawTextBodyWrapped(
  page: any,
  textBody: TextBody,
  x: number, y: number, w: number, h: number,
  dataRow: Record<string, any>,
  mapping: MarkerMapping,
  pageHeight: number,
  fonts: { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont }
) {
  const lMargin = (textBody.margins?.l || 0) / EMU_PER_POINT;
  const rMargin = (textBody.margins?.r || 0) / EMU_PER_POINT;
  const tMargin = (textBody.margins?.t || 0) / EMU_PER_POINT;
  const bMargin = (textBody.margins?.b || 0) / EMU_PER_POINT;

  const contentW = w - lMargin - rMargin;
  const contentH = h - tMargin - bMargin;

  // 1. Process and Wrap Text
  const allLines: { text: string; font: PDFFont; size: number; color: string; alignment: string }[] = [];
  
  for (const p of textBody.paragraphs) {
    const alignment = p.alignment || 'left';
    
    // Process text runs for this paragraph
    const runsWithText = p.runs.map(run => {
      const text = replaceMarkers(run.text, dataRow, mapping);
      const sanitizedText = text.replace(/\t/g, '    ').replace(/[\x00-\x08\x0B-\x1F]/g, '');
      return { ...run, text: sanitizedText };
    });

    if (runsWithText.length === 0) {
      allLines.push({ text: '', font: fonts.regular, size: 12, color: '000000', alignment });
      continue;
    }

    // Simplified word wrapper for multi-run paragraphs
    // (For absolute precision, we should wrap across runs, but for now we wrap per run or handle simple logic)
    for (const run of runsWithText) {
      const font = getFontForRun(run, fonts);
      const fontSize = run.fontSize || 12;
      const wrapped = wrapText(run.text, contentW, font, fontSize);
      
      for (const line of wrapped) {
        allLines.push({ text: line, font, size: fontSize, color: run.color || '000000', alignment });
      }
    }
  }

  // 2. Calculate Vertical Positioning
  const lineHeightMult = 1.2;
  const totalTextHeight = allLines.reduce((sum, line) => sum + (line.size * lineHeightMult), 0);
  
  let currentYOffset = tMargin;
  if (textBody.verticalAlign === 'middle') {
    currentYOffset = tMargin + (contentH - totalTextHeight) / 2;
  } else if (textBody.verticalAlign === 'bottom') {
    currentYOffset = tMargin + (contentH - totalTextHeight);
  }

  // 3. Render Lines
  for (const line of allLines) {
    const textW = line.font.widthOfTextAtSize(line.text.trim(), line.size);
    let startX = x + lMargin;
    
    if (line.alignment === 'center') startX = x + lMargin + (contentW - textW) / 2;
    else if (line.alignment === 'right') startX = x + lMargin + (contentW - textW);

    if (line.text.trim()) {
      const color = hexToRgb(line.color);
      page.drawText(line.text.trim(), {
        x: startX,
        y: pageHeight - (y + currentYOffset + line.size),
        size: line.size,
        font: line.font,
        color: rgb(color.r, color.g, color.b),
      });
    }
    
    currentYOffset += line.size * lineHeightMult;
  }
}

async function drawTable(
  page: any,
  table: ParsedTable,
  dataRow: Record<string, any>,
  mapping: MarkerMapping,
  pageHeight: number,
  fonts: { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont }
) {
  const tableX = table.x / EMU_PER_POINT;
  const tableY = table.y / EMU_PER_POINT;

  let currentY = tableY;

  for (let rIdx = 0; rIdx < table.rows.length; rIdx++) {
    const row = table.rows[rIdx];
    const rowH = row.height / EMU_PER_POINT;
    let currentX = tableX;

    for (let cIdx = 0; cIdx < row.cells.length; cIdx++) {
      const cell = row.cells[cIdx];
      const colW = table.gridCols[cIdx] / EMU_PER_POINT;

      if (cell.isSpanned) {
        currentX += colW;
        continue;
      }

      // Calculate Merged Dimensions
      let mergedW = colW;
      if (cell.colSpan && cell.colSpan > 1) {
        for (let s = 1; s < cell.colSpan; s++) {
          mergedW += table.gridCols[cIdx + s] / EMU_PER_POINT;
        }
      }

      let mergedH = rowH;
      if (cell.rowSpan && cell.rowSpan > 1) {
        for (let s = 1; s < cell.rowSpan; s++) {
          mergedH += table.rows[rIdx + s].height / EMU_PER_POINT;
        }
      }

      // Draw Fill
      if (cell.fillColor) {
        const color = hexToRgb(cell.fillColor);
        page.drawRectangle({
          x: currentX,
          y: pageHeight - currentY - mergedH,
          width: mergedW,
          height: mergedH,
          color: rgb(color.r, color.g, color.b),
        });
      }

      // Draw Borders
      if (cell.borders) {
        if (cell.borders.top) drawBorder(page, currentX, pageHeight - currentY, mergedW, 0, cell.borders.top);
        if (cell.borders.bottom) drawBorder(page, currentX, pageHeight - currentY - mergedH, mergedW, 0, cell.borders.bottom);
        if (cell.borders.left) drawBorder(page, currentX, pageHeight - currentY - mergedH, 0, mergedH, cell.borders.left);
        if (cell.borders.right) drawBorder(page + mergedW, currentX, pageHeight - currentY - mergedH, 0, mergedH, cell.borders.right);
      }

      // Draw Text
      if (cell.textBody) {
        await drawTextBodyWrapped(page, cell.textBody, currentX, currentY, mergedW, mergedH, dataRow, mapping, pageHeight, fonts);
      }

      currentX += colW;
    }
    currentY += rowH;
  }
}

function drawBorder(page: any, x: number, y: number, w: number, h: number, border: any) {
  const color = hexToRgb(border.color);
  const thickness = border.width / EMU_PER_POINT;
  page.drawLine({
    start: { x, y },
    end: { x: x + w, y: y + h },
    thickness,
    color: rgb(color.r, color.g, color.b),
  });
}

function wrapText(text: string, maxWidth: number, font: PDFFont, fontSize: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = font.widthOfTextAtSize(testLine, fontSize);
    
    if (testWidth > maxWidth) {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function getFontForRun(run: TextRun, fonts: { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont }) {
  if (run.bold && run.italic) return fonts.boldItalic;
  if (run.bold) return fonts.bold;
  if (run.italic) return fonts.italic;
  return fonts.regular;
}

function hexToRgb(hex: string) {
  if (hex.startsWith('#')) hex = hex.substring(1);
  if (hex.length !== 6) return { r: 0, g: 0, b: 0 };
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;
  return { r, g, b };
}
