/**
 * Utilidad para exportar tablas completas a documentos PDF oficiales
 * Genera archivos PDF-1.4 nativos, livianos y 100% compatibles con Acrobat Reader y navegadores.
 */

export interface PDFTableColumn {
  header: string;
  key: string;
  width?: number; // Peso relativo del ancho de columna (default: 1)
  align?: 'left' | 'center' | 'right';
}

export interface PDFExportOptions {
  filename: string;
  title: string;
  subtitle?: string;
  metadata?: { label: string; value: string }[];
  columns: PDFTableColumn[];
  data: Record<string, any>[];
}

/**
 * Sanitiza y codifica cadenas de texto para streams PDF en WinAnsiEncoding
 */
function sanitizePdfText(str: any): string {
  if (str === null || str === undefined) return '';
  const s = String(str);
  
  // Mapear caracteres especiales comunes en español a sus códigos WinAnsi
  let res = '';
  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    const code = s.charCodeAt(i);

    if (char === '(') res += '\\(';
    else if (char === ')') res += '\\)';
    else if (char === '\\') res += '\\\\';
    else if (code >= 32 && code <= 126) {
      res += char;
    } else if (code === 225) res += '\xe1'; // á
    else if (code === 233) res += '\xe9'; // é
    else if (code === 237) res += '\xed'; // í
    else if (code === 243) res += '\xf3'; // ó
    else if (code === 250) res += '\xfa'; // ú
    else if (code === 241) res += '\xf1'; // ñ
    else if (code === 193) res += '\xc1'; // Á
    else if (code === 201) res += '\xc9'; // É
    else if (code === 205) res += '\xcd'; // Í
    else if (code === 211) res += '\xd3'; // Ó
    else if (code === 218) res += '\xda'; // Ú
    else if (code === 209) res += '\xd1'; // Ñ
    else if (code === 176) res += '\xb0'; // °
    else if (code === 183) res += '\xb7'; // ·
    else if (code > 255) {
      // Reemplazos de caracteres Unicode especiales
      if (char === '•') res += '\xb7';
      else if (char === '—' || char === '–') res += '-';
      else if (char === '“' || char === '”') res += '"';
      else if (char === '‘' || char === '’') res += "'";
      else res += ' ';
    } else {
      res += String.fromCharCode(code);
    }
  }
  return res;
}

/**
 * Trunca un texto para que quepa en el ancho disponible de celda aproximado
 */
function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, Math.max(1, maxChars - 2)) + '..';
}

/**
 * Genera y descarga directamente un documento PDF con los datos de una tabla completa
 */
export function exportTableToPDF(options: PDFExportOptions): boolean {
  try {
    const {
      filename,
      title,
      subtitle = 'Starken - Facturación Especial | Dashboard y KPIs',
      metadata = [],
      columns,
      data,
    } = options;

    // Dimensiones en puntos (A4 Horizontal: 842 pt x 595 pt)
    const pageWidth = 842;
    const pageHeight = 595;
    const marginLeft = 36;
    const marginRight = 36;
    const contentWidth = pageWidth - marginLeft - marginRight; // 770 pt

    // Calcular anchos relativos de cada columna
    const totalWeights = columns.reduce((acc, col) => acc + (col.width || 1), 0);
    const colWidths = columns.map((col) => ((col.width || 1) / totalWeights) * contentWidth);

    // Parámetros de tabla y paginación
    const headerHeight = 22;
    const rowHeight = 18;
    const startYFirstPage = 480;
    const startYOtherPages = 530;
    const bottomMargin = 40;

    const rowsFirstPage = Math.floor((startYFirstPage - bottomMargin) / rowHeight);
    const rowsOtherPages = Math.floor((startYOtherPages - bottomMargin) / rowHeight);

    // Dividir filas por páginas
    const pagesData: Record<string, any>[][] = [];
    if (data.length === 0) {
      pagesData.push([]);
    } else {
      let currentIdx = 0;
      let pageNum = 0;
      while (currentIdx < data.length) {
        const capacity = pageNum === 0 ? rowsFirstPage : rowsOtherPages;
        pagesData.push(data.slice(currentIdx, currentIdx + capacity));
        currentIdx += capacity;
        pageNum++;
      }
    }

    const totalPages = pagesData.length;

    // Construir streams para cada página
    const pageStreams: string[] = [];

    pagesData.forEach((pageRows, pageIdx) => {
      const isFirst = pageIdx === 0;
      const streamLines: string[] = [];

      // --- 1. ENCABEZADO CORPORATIVO (SOLO PRIMERA PÁGINA) ---
      if (isFirst) {
        // Barra de acento morado Starken superior
        streamLines.push(
          '0.43 0.16 0.72 rg', // Morado corporativo
          `${marginLeft} ${pageHeight - 34} ${contentWidth} 4 re f`
        );

        // Textos del reporte
        streamLines.push(
          'BT',
          '/F2 13 Tf', // Helvetica-Bold
          '0.15 0.10 0.35 rg',
          `${marginLeft} ${pageHeight - 52} Td`,
          `(${sanitizePdfText('STARKEN - SISTEMA DE FACTURACIÓN ESPECIAL')}) Tj`,
          '/F2 11 Tf',
          '0.25 0.15 0.50 rg',
          `0 -16 Td`,
          `(${sanitizePdfText(title)}) Tj`,
          '/F1 8 Tf', // Helvetica normal
          '0.45 0.45 0.50 rg',
          `0 -13 Td`,
          `(${sanitizePdfText(subtitle)}) Tj`,
          'ET'
        );

        // Bloque de metadatos (Fecha, Registros, Filtros)
        if (metadata.length > 0) {
          const metaText = metadata.map((m) => `${m.label}: ${m.value}`).join('  |  ');
          streamLines.push(
            'BT',
            '/F1 8 Tf',
            '0.30 0.30 0.35 rg',
            `${marginLeft} ${pageHeight - 93} Td`,
            `(${sanitizePdfText(metaText)}) Tj`,
            'ET'
          );
        }

        // Línea divisoria
        streamLines.push(
          '0.85 0.85 0.90 RG',
          '0.5 w',
          `${marginLeft} ${pageHeight - 100} m ${pageWidth - marginRight} ${pageHeight - 100} l S`
        );
      }

      // --- 2. CABECERA DE LA TABLA ---
      const tableStartY = isFirst ? startYFirstPage : startYOtherPages;

      // Fondo de la cabecera (lavanda suave)
      streamLines.push(
        '0.94 0.92 0.98 rg',
        `${marginLeft} ${tableStartY - headerHeight} ${contentWidth} ${headerHeight} re f`,
        '0.80 0.75 0.90 RG',
        '0.75 w',
        `${marginLeft} ${tableStartY - headerHeight} ${contentWidth} ${headerHeight} re S`
      );

      // Texto de las columnas de la cabecera
      let currentX = marginLeft;
      columns.forEach((col, cIdx) => {
        const colW = colWidths[cIdx];
        const maxChars = Math.floor(colW / 5.2);
        const headerText = truncateText(col.header, maxChars);
        const textX = currentX + 4;
        const textY = tableStartY - 15;

        streamLines.push(
          'BT',
          '/F2 8 Tf',
          '0.25 0.12 0.45 rg',
          `${textX} ${textY} Td`,
          `(${sanitizePdfText(headerText)}) Tj`,
          'ET'
        );
        currentX += colW;
      });

      // --- 3. FILAS DE LA TABLA ---
      let rowY = tableStartY - headerHeight;

      if (pageRows.length === 0) {
        // Estado vacío
        streamLines.push(
          'BT',
          '/F1 9 Tf',
          '0.5 0.5 0.5 rg',
          `${marginLeft + 20} ${rowY - 14} Td`,
          `(${sanitizePdfText('No se encontraron registros bajo los filtros actuales.')}) Tj`,
          'ET',
          '0.90 0.90 0.92 RG',
          '0.5 w',
          `${marginLeft} ${rowY - 20} m ${pageWidth - marginRight} ${rowY - 20} l S`
        );
      } else {
        pageRows.forEach((row, rIdx) => {
          const isEven = rIdx % 2 === 0;

          // Fondo alternado para filas pares
          if (isEven) {
            streamLines.push(
              '0.98 0.98 1.0 rg',
              `${marginLeft} ${rowY - rowHeight} ${contentWidth} ${rowHeight} re f`
            );
          }

          // Línea divisoria inferior de fila
          streamLines.push(
            '0.90 0.90 0.93 RG',
            '0.5 w',
            `${marginLeft} ${rowY - rowHeight} m ${pageWidth - marginRight} ${rowY - rowHeight} l S`
          );

          // Celdas de la fila
          let cellX = marginLeft;
          columns.forEach((col, cIdx) => {
            const colW = colWidths[cIdx];
            const rawValue = row[col.key];
            const maxChars = Math.floor(colW / 4.6);
            const cellText = truncateText(sanitizePdfText(rawValue), maxChars);
            const textX = cellX + 4;
            const textY = rowY - 13;

            streamLines.push(
              'BT',
              '/F1 7.5 Tf',
              '0.15 0.15 0.20 rg',
              `${textX} ${textY} Td`,
              `(${cellText}) Tj`,
              'ET'
            );

            cellX += colW;
          });

          rowY -= rowHeight;
        });
      }

      // --- 4. PIE DE PÁGINA ---
      streamLines.push(
        '0.88 0.88 0.92 RG',
        '0.5 w',
        `${marginLeft} 28 m ${pageWidth - marginRight} 28 l S`,
        'BT',
        '/F1 7 Tf',
        '0.55 0.55 0.60 rg',
        `${marginLeft} 18 Td`,
        `(${sanitizePdfText('Documento oficial generado por Starken Facturación Especial • Confidencial')}) Tj`,
        'ET',
        'BT',
        '/F2 7 Tf',
        '0.45 0.25 0.65 rg',
        `${pageWidth - marginRight - 65} 18 Td`,
        `(${sanitizePdfText(`Página ${pageIdx + 1} de ${totalPages}`)}) Tj`,
        'ET'
      );

      pageStreams.push(streamLines.join('\n'));
    });

    // --- 5. ENSAMBLAJE DE OBJETOS PDF ---
    const objs: string[] = [];

    // Objeto 1: Catálogo
    objs.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');

    // Objeto 3 y 4: Fuentes Helvetica y Helvetica-Bold con WinAnsiEncoding
    objs.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj');
    objs.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj');

    // Reservar IDs para Pages y Páginas
    // Objeto 2: Pages
    // Página i: 4 + i * 2 + 1
    // Contenido i: 4 + i * 2 + 2
    const pageObjIds: number[] = [];
    for (let i = 0; i < totalPages; i++) {
      const pageId = 5 + i * 2;
      const contentId = 6 + i * 2;
      pageObjIds.push(pageId);

      const streamContent = pageStreams[i];
      const streamLen = streamContent.length;

      // Objeto de la página
      objs.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`
      );

      // Objeto del contenido
      objs.push(
        `${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream\nendobj`
      );
    }

    // Insertar Objeto 2: Pages en su posición correcta
    const pagesKids = pageObjIds.map((id) => `${id} 0 R`).join(' ');
    objs.splice(1, 0, `2 0 obj\n<< /Type /Pages /Kids [${pagesKids}] /Count ${totalPages} >>\nendobj`);

    // --- 6. CONSTRUCCIÓN DE LA TABLA XREF Y CUERPO DEL PDF ---
    let body = '%PDF-1.4\n';
    const offsets: number[] = [0];

    for (let i = 0; i < objs.length; i++) {
      offsets.push(body.length);
      body += objs[i] + '\n';
    }

    const xrefOffset = body.length;
    let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objs.length; i++) {
      xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }

    const trailer = `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    const fullPdfText = body + xref + trailer;

    // Convertir a UInt8Array compatible con Binary Blob en navegadores
    const charList = new Uint8Array(fullPdfText.length);
    for (let i = 0; i < fullPdfText.length; i++) {
      charList[i] = fullPdfText.charCodeAt(i) & 0xff;
    }

    const blob = new Blob([charList], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return true;
  } catch (error) {
    console.error('Error al generar PDF de tabla:', error);
    return false;
  }
}
