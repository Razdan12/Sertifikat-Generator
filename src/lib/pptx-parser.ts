import JSZip from 'jszip';
import { 
  ParsedPresentation, 
  ParsedSlide, 
  ParsedShape, 
  ParsedImage, 
  TextBody, 
  Paragraph, 
  TextRun, 
  FillStyle,
  ParsedTable,
  TableRow,
  TableCell,
  TableBorder
} from './types';
import { detectMarkers } from './marker-utils';

export async function parsePptx(file: File): Promise<ParsedPresentation> {
  const zip = await JSZip.loadAsync(file);
  const parser = new DOMParser();

  // 1. Get Presentation Props (Slide size)
  const presXml = await zip.file("ppt/presentation.xml")?.async("text");
  if (!presXml) throw new Error("Invalid PPTX: Missing presentation.xml");
  
  const presDoc = parser.parseFromString(presXml, "application/xml");
  const sldSz = presDoc.getElementsByTagName("p:sldSz")[0];
  const width = parseInt(sldSz?.getAttribute("cx") || "9144000"); 
  const height = parseInt(sldSz?.getAttribute("cy") || "6858000"); 

  // 2. Get Slide Order
  const sldIdLst = presDoc.getElementsByTagName("p:sldId");
  const slideRefs: { rId: string }[] = [];
  for (let i = 0; i < sldIdLst.length; i++) {
    const rId = sldIdLst[i].getAttribute("r:id");
    if (rId) slideRefs.push({ rId });
  }

  // 3. Get Presentation Relationships
  const presRelsXml = await zip.file("ppt/_rels/presentation.xml.rels")?.async("text");
  const presRelsMap: Record<string, string> = {};
  if (presRelsXml) {
    const presRelsDoc = parser.parseFromString(presRelsXml, "application/xml");
    const rels = presRelsDoc.getElementsByTagName("Relationship");
    for (let i = 0; i < rels.length; i++) {
      const id = rels[i].getAttribute("Id");
      const target = rels[i].getAttribute("Target");
      if (id && target) presRelsMap[id] = target.startsWith('/') ? target.substring(1) : `ppt/${target}`;
    }
  }

  const slides: ParsedSlide[] = [];

  // 4. Parse each slide in order
  for (const ref of slideRefs) {
    const slidePath = presRelsMap[ref.rId];
    if (!slidePath) continue;

    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;

    const slideXml = await slideFile.async("text");
    const slideDoc = parser.parseFromString(slideXml, "application/xml");
    
    // Parse relationships for this slide
    const slideDir = slidePath.substring(0, slidePath.lastIndexOf('/'));
    const slideRelsPath = `${slideDir}/_rels/${slidePath.substring(slidePath.lastIndexOf('/') + 1)}.rels`;
    const relsFile = zip.file(slideRelsPath);
    const relsMap: Record<string, string> = {};
    
    if (relsFile) {
      const relsXml = await relsFile.async("text");
      const relsDoc = parser.parseFromString(relsXml, "application/xml");
      const rels = relsDoc.getElementsByTagName("Relationship");
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute("Id");
        const target = rels[i].getAttribute("Target");
        if (id && target) {
          const fullPath = target.startsWith('..') 
            ? `ppt/${target.substring(3)}` 
            : `${slideDir}/${target}`;
          relsMap[id] = fullPath;
        }
      }
    }

    const shapes: ParsedShape[] = [];
    const images: ParsedImage[] = [];
    const tables: ParsedTable[] = [];

    // Parse Shapes
    const spNodes = slideDoc.getElementsByTagName("p:sp");
    for (let i = 0; i < spNodes.length; i++) {
      const shape = parseShape(spNodes[i]);
      if (shape) shapes.push(shape);
    }

    // Parse Pictures
    const picNodes = slideDoc.getElementsByTagName("p:pic");
    for (let i = 0; i < picNodes.length; i++) {
      const pic = await parsePicture(picNodes[i], zip, relsMap);
      if (pic) images.push(pic);
    }

    // Parse Graphic Frames (Tables)
    const gfNodes = slideDoc.getElementsByTagName("p:graphicFrame");
    for (let i = 0; i < gfNodes.length; i++) {
      const table = parseTable(gfNodes[i]);
      if (table) tables.push(table);
    }

    // Parse Background
    const bg = await parseBackground(slideDoc);

    slides.push({
      background: bg,
      shapes,
      images,
      tables
    });
  }

  return { width, height, slides };
}

function parseShape(node: Element): ParsedShape | null {
  const xfrm = node.getElementsByTagName("p:xfrm")[0] || node.getElementsByTagName("a:xfrm")[0];
  if (!xfrm) return null;

  const off = xfrm.getElementsByTagName("a:off")[0];
  const ext = xfrm.getElementsByTagName("a:ext")[0];
  
  const x = parseInt(off?.getAttribute("x") || "0");
  const y = parseInt(off?.getAttribute("y") || "0");
  const width = parseInt(ext?.getAttribute("cx") || "0");
  const height = parseInt(ext?.getAttribute("cy") || "0");

  const txBody = node.getElementsByTagName("p:txBody")[0];
  const parsedTextBody = txBody ? parseTextBody(txBody) : undefined;

  const fill = extractFill(node);

  return {
    id: node.getAttribute("id") || Math.random().toString(36).substr(2, 9),
    type: txBody ? 'textbox' : 'rectangle',
    x, y, width, height,
    textBody: parsedTextBody,
    fill
  };
}

function parseTextBody(node: Element): TextBody {
  const paragraphs: Paragraph[] = [];
  const pNodes = node.getElementsByTagName("a:p");

  // Extract body properties
  const bodyPr = node.getElementsByTagName("a:bodyPr")[0];
  const anchor = bodyPr?.getAttribute("anchor");
  let verticalAlign: 'top' | 'middle' | 'bottom' = 'top';
  if (anchor === 'ctr') verticalAlign = 'middle';
  else if (anchor === 'b') verticalAlign = 'bottom';

  const lIns = parseInt(bodyPr?.getAttribute("lIns") || "91440"); // Standard EMU margin
  const tIns = parseInt(bodyPr?.getAttribute("tIns") || "45720");
  const rIns = parseInt(bodyPr?.getAttribute("rIns") || "91440");
  const bIns = parseInt(bodyPr?.getAttribute("bIns") || "45720");
  
  for (let j = 0; j < pNodes.length; j++) {
    const pNode = pNodes[j];
    const runs: TextRun[] = [];
    
    // Extraction of alignment
    const pPr = pNode.getElementsByTagName("a:pPr")[0];
    const algnAttr = pPr?.getAttribute("algn");
    let alignment: 'left' | 'center' | 'right' | 'justify' = 'left';
    if (algnAttr === 'ctr') alignment = 'center';
    else if (algnAttr === 'r') alignment = 'right';
    else if (algnAttr === 'just') alignment = 'justify';

    const rNodes = pNode.getElementsByTagName("a:r");
    for (let k = 0; k < rNodes.length; k++) {
      const rNode = rNodes[k];
      const t = rNode.getElementsByTagName("a:t")[0]?.textContent || "";
      const rPr = rNode.getElementsByTagName("a:rPr")[0];
      
      runs.push({
        text: t,
        fontSize: rPr ? parseInt(rPr.getAttribute("sz") || "1800") / 100 : 18,
        color: extractColor(rPr),
        bold: rPr?.getAttribute("b") === "1",
        italic: rPr?.getAttribute("i") === "1",
        underline: rPr?.getAttribute("u") !== "none" && rPr?.hasAttribute("u"),
        markers: detectMarkers(t)
      });
    }
    
    paragraphs.push({ runs, alignment });
  }

  return { 
    paragraphs, 
    verticalAlign, 
    margins: { l: lIns, r: rIns, t: tIns, b: bIns } 
  };
}

function parseTable(node: Element): ParsedTable | null {
  const xfrm = node.getElementsByTagName("p:xfrm")[0] || node.getElementsByTagName("a:xfrm")[0];
  if (!xfrm) return null;

  const off = xfrm.getElementsByTagName("a:off")[0];
  const ext = xfrm.getElementsByTagName("a:ext")[0];
  
  const x = parseInt(off?.getAttribute("x") || "0");
  const y = parseInt(off?.getAttribute("y") || "0");
  const width = parseInt(ext?.getAttribute("cx") || "0");
  const height = parseInt(ext?.getAttribute("cy") || "0");

  const aTbl = node.getElementsByTagName("a:tbl")[0];
  if (!aTbl) return null;

  // Grid columns
  const gridCols: number[] = [];
  const gridNodes = aTbl.getElementsByTagName("a:gridCol");
  for (let i = 0; i < gridNodes.length; i++) {
    gridCols.push(parseInt(gridNodes[i].getAttribute("w") || "0"));
  }

  // Rows and Cells
  const rows: TableRow[] = [];
  const trNodes = aTbl.getElementsByTagName("a:tr");
  for (let i = 0; i < trNodes.length; i++) {
    const trNode = trNodes[i];
    const rowHeight = parseInt(trNode.getAttribute("h") || "0");
    const cells: TableCell[] = [];
    
    const tcNodes = trNode.getElementsByTagName("a:tc");
    for (let j = 0; j < tcNodes.length; j++) {
      const tcNode = tcNodes[j];
      const txBody = tcNode.getElementsByTagName("a:txBody")[0];
      const tcPr = tcNode.getElementsByTagName("a:tcPr")[0];

      // Merge info
      const hMerge = tcNode.getAttribute("hMerge") === "1" || tcNode.getAttribute("hMerge") === "true";
      const vMerge = tcNode.getAttribute("vMerge") === "1" || tcNode.getAttribute("vMerge") === "true";
      const gridSpan = parseInt(tcNode.getAttribute("gridSpan") || "1");
      const rowSpan = parseInt(tcNode.getAttribute("rowSpan") || "1");

      const fillColor = tcPr?.getElementsByTagName("a:solidFill")[0]?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val") || undefined;

      const borders: TableCell['borders'] = {};
      const borderNodes = {
        top: tcPr?.getElementsByTagName("a:lnT")[0],
        bottom: tcPr?.getElementsByTagName("a:lnB")[0],
        left: tcPr?.getElementsByTagName("a:lnL")[0],
        right: tcPr?.getElementsByTagName("a:lnR")[0]
      };

      for (const [key, node] of Object.entries(borderNodes)) {
        if (node) {
          const color = node.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val") || "000000";
          const w = parseInt(node.getAttribute("w") || "12700");
          (borders as any)[key] = { color, width: w } as TableBorder;
        }
      }

      cells.push({
        textBody: txBody ? parseTextBody(txBody) : undefined,
        fillColor,
        borders,
        rowSpan: rowSpan > 1 ? rowSpan : undefined,
        colSpan: gridSpan > 1 ? gridSpan : undefined,
        isSpanned: hMerge || vMerge
      });
    }
    rows.push({ height: rowHeight, cells });
  }

  return {
    id: node.getAttribute("id") || Math.random().toString(36).substr(2, 9),
    x, y, width, height,
    gridCols,
    rows
  };
}

function extractColor(node: Element | null): string {
  if (!node) return "000000";
  const srgbClr = node.getElementsByTagName("a:srgbClr")[0];
  if (srgbClr) return srgbClr.getAttribute("val") || "000000";
  return "000000";
}

function extractFill(node: Element): FillStyle | undefined {
  const spPr = node.getElementsByTagName("p:spPr")[0];
  const solidFill = spPr?.getElementsByTagName("a:solidFill")[0];
  if (solidFill) {
    return {
      type: 'solid',
      color: solidFill.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val") || undefined
    };
  }
  return undefined;
}

async function parsePicture(node: Element, zip: JSZip, relsMap: Record<string, string>): Promise<ParsedImage | null> {
  const blip = node.getElementsByTagName("a:blip")[0];
  const embedId = blip?.getAttribute("r:embed");
  if (!embedId) return null;

  const imagePath = relsMap[embedId];
  if (!imagePath) return null;

  const imageFile = zip.file(imagePath);
  if (!imageFile) return null;

  const data = await imageFile.async("uint8array");
  const ext = imagePath.split('.').pop()?.toLowerCase();
  const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

  const xfrm = node.getElementsByTagName("p:xfrm")[0] || node.getElementsByTagName("a:xfrm")[0];
  const off = xfrm?.getElementsByTagName("a:off")[0];
  const ext_node = xfrm?.getElementsByTagName("a:ext")[0];

  return {
    x: parseInt(off?.getAttribute("x") || "0"),
    y: parseInt(off?.getAttribute("y") || "0"),
    width: parseInt(ext_node?.getAttribute("cx") || "0"),
    height: parseInt(ext_node?.getAttribute("cy") || "0"),
    data,
    contentType,
    name: imagePath.split('/').pop() || 'image'
  };
}

async function parseBackground(slideDoc: Document): Promise<FillStyle | undefined> {
  const bg = slideDoc.getElementsByTagName("p:bg")[0];
  if (!bg) return undefined;

  const bgPr = bg.getElementsByTagName("p:bgPr")[0];
  if (!bgPr) return undefined;

  const solidFill = bgPr.getElementsByTagName("a:solidFill")[0];
  if (solidFill) {
    return {
      type: 'solid',
      color: solidFill.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val") || undefined
    };
  }
  return undefined;
}
