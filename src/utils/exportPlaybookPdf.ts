import { jsPDF } from 'jspdf';
import { DISC_PROFILES } from '../data/discSpinData';
import { BrandSettings, DEFAULT_BRAND_SETTINGS, SavedPlaybook } from '../types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function buildSafeSlug(clientName: string): string {
  const normalized = (clientName || 'roteiro-reuniao')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'roteiro-reuniao';
}

function formatDatePtBr(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('pt-BR');
  }
  return date.toLocaleDateString('pt-BR');
}

/**
 * Generates and downloads a formatted A4 PDF of the active consultative sales playbook.
 */
export function exportPlaybookToPdf(
  playbook: SavedPlaybook,
  brand: BrandSettings = DEFAULT_BRAND_SETTINGS,
): string {
  const brandTitle = brand.brandName.trim() || DEFAULT_BRAND_SETTINGS.brandName;
  const profile = DISC_PROFILES[playbook.profile];
  const accentRgb = hexToRgb(profile.colors.hexLight);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  let y = 18;

  const addNewPage = () => {
    doc.addPage();
    // Subtle top accent bar on continuation pages
    doc.setFillColor(...accentRgb);
    doc.rect(0, 0, pageWidth, 1.5, 'F');
    y = 18;
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      addNewPage();
    }
  };

  // Top Accent Bar
  doc.setFillColor(...accentRgb);
  doc.rect(0, 0, pageWidth, 3, 'F');

  // Header Kicker & Metadata (with optional uploaded logo)
  let kickerOffsetX = marginX;
  if (brand.logoDataUrl && brand.logoDataUrl.startsWith('data:image/')) {
    try {
      const format = brand.logoDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(brand.logoDataUrl, format, marginX, y - 5.2, 7, 7);
      kickerOffsetX = marginX + 9.5;
    } catch {
      // Fall back to text-only header if image format cannot be embedded
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${brandTitle.toUpperCase()}  ·  ROTEIRO DE REUNIÃO CONSULTIVA`, kickerOffsetX, y);

  const completedStages = profile.etapas.filter(
    (et) => playbook.stages[et.codigo]?.checked,
  ).length;
  const metaRight = `${formatDatePtBr(playbook.updatedAt)}  ·  ${completedStages}/4 etapas concluídas`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(metaRight, pageWidth - marginX, y, { align: 'right' });

  y += 8;

  // Main Title (Client Name)
  const titleText = playbook.clientName.trim() || 'Reunião de Descoberta';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(17, 19, 24);
  const titleLines = doc.splitTextToSize(titleText, contentWidth);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 7;

  if (playbook.company.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(82, 88, 102);
    const companyLines = doc.splitTextToSize(playbook.company.trim(), contentWidth);
    doc.text(companyLines, marginX, y);
    y += companyLines.length * 5.2;
  }

  y += 3;

  // Behavioral Briefing Box
  const briefingInnerWidth = contentWidth - 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const comoLidarLines = doc.splitTextToSize(
    `Como conduzir: ${profile.comoLidar}`,
    briefingInnerWidth,
  );
  const commLines = doc.splitTextToSize(
    `Comunicação: ${profile.estiloComunicacao}`,
    briefingInnerWidth,
  );
  const motivadoresLines = doc.splitTextToSize(
    `Motivadores: ${profile.motivadores.join(' · ')}`,
    briefingInnerWidth,
  );

  const briefingHeight =
    14 +
    comoLidarLines.length * 4.4 +
    commLines.length * 4.4 +
    motivadoresLines.length * 4.4 +
    6;

  doc.setFillColor(247, 248, 250);
  doc.setDrawColor(228, 230, 236);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, briefingHeight, 3, 3, 'FD');

  // Accent bar inside briefing header
  doc.setFillColor(...accentRgb);
  doc.roundedRect(marginX, y, 2.2, briefingHeight, 1, 1, 'F');

  let by = y + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...accentRgb);
  doc.text(profile.nomeCompleto, marginX + 6, by);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${profile.eixo}  ·  Ritmo: ${profile.ritmo_geral}`,
    marginX + contentWidth - 4,
    by,
    { align: 'right' },
  );

  by += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  doc.text(comoLidarLines, marginX + 6, by);
  by += comoLidarLines.length * 4.4 + 1.5;

  doc.setTextColor(71, 85, 105);
  doc.text(commLines, marginX + 6, by);
  by += commLines.length * 4.4 + 1.5;

  doc.text(motivadoresLines, marginX + 6, by);

  y += briefingHeight + 8;

  // Section Divider Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('ESTRUTURA DE PERGUNTAS CALIBRADA', marginX, y);
  y += 2.5;
  doc.setDrawColor(228, 230, 236);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  // Render Each SPIN Stage
  profile.etapas.forEach((etapa, stageIdx) => {
    const stageState = playbook.stages[etapa.codigo];
    const customEntries = stageState?.customEntries ?? [];
    const combinedQuestions = [
      ...(stageState?.selectedQuestions ?? []),
      ...(stageState?.customQuestion?.trim() ? [stageState.customQuestion.trim()] : []),
    ];
    const notesText = stageState?.notes?.trim() ?? '';

    // Pre-calculate minimum block height for header + objective + first question
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    const objLines = doc.splitTextToSize(`Objetivo: ${etapa.objetivo}`, contentWidth - 8);
    const evitarLines = doc.splitTextToSize(`Evitar: ${etapa.evitar}`, contentWidth - 10);

    ensureSpace(26 + objLines.length * 4.5);

    // Stage Header Row
    const checkboxSize = 3.8;
    const checkboxY = y - 3.1;
    if (stageState?.checked) {
      doc.setFillColor(17, 19, 24);
      doc.setDrawColor(17, 19, 24);
      doc.roundedRect(marginX, checkboxY, checkboxSize, checkboxSize, 0.7, 0.7, 'FD');
      // Crisp vector checkmark
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.5);
      doc.line(marginX + 0.9, checkboxY + 2.0, marginX + 1.6, checkboxY + 2.8);
      doc.line(marginX + 1.6, checkboxY + 2.8, marginX + 3.0, checkboxY + 1.0);
    } else {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, checkboxY, checkboxSize, checkboxSize, 0.7, 0.7, 'FD');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 19, 24);
    doc.text(etapa.etapa, marginX + 6, y);

    // Right-aligned Intensity Label + 3 vector bars
    const barW = 4.5;
    const barGap = 1.2;
    const totalBarsWidth = barW * 3 + barGap * 2;
    const barsStartX = pageWidth - marginX - totalBarsWidth;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(
      etapa.nivelNumerico === 3 ? accentRgb[0] : 100,
      etapa.nivelNumerico === 3 ? accentRgb[1] : 116,
      etapa.nivelNumerico === 3 ? accentRgb[2] : 139,
    );
    doc.text(`Intensidade: ${etapa.intensidade}`, barsStartX - 3, y - 0.3, {
      align: 'right',
    });

    for (let lvl = 1; lvl <= 3; lvl += 1) {
      const bx = barsStartX + (lvl - 1) * (barW + barGap);
      if (lvl <= etapa.nivelNumerico) {
        doc.setFillColor(...accentRgb);
      } else {
        doc.setFillColor(226, 229, 236);
      }
      doc.roundedRect(bx, y - 2.4, barW, 2.2, 0.6, 0.6, 'F');
    }

    y += 5;

    // Objective
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(71, 85, 105);
    doc.text(objLines, marginX + 6, y);
    y += objLines.length * 4.4 + 2.5;

    // Selected Questions
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('PERGUNTAS PARA A REUNIÃO', marginX + 6, y);
    y += 4.5;

    if (combinedQuestions.length === 0 && customEntries.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.2);
      doc.setTextColor(148, 163, 184);
      doc.text('(Nenhuma pergunta selecionada para esta etapa)', marginX + 6, y);
      y += 5.5;
    } else {
      combinedQuestions.forEach((question) => {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9.6);
        const qLines = doc.splitTextToSize(`"${question}"`, contentWidth - 12);
        ensureSpace(qLines.length * 4.6 + 2.5);

        doc.setFillColor(...accentRgb);
        doc.circle(marginX + 7.5, y - 1.1, 0.8, 'F');

        doc.setTextColor(17, 19, 24);
        doc.text(qLines, marginX + 10.5, y);
        y += qLines.length * 4.6 + 1.8;
      });
    }

    // Custom Q&A Entries registered during preparation/meeting
    if (customEntries.length > 0) {
      y += 1.5;
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(100, 116, 139);
      doc.text('PERGUNTAS E RESPOSTAS REGISTRADAS', marginX + 6, y);
      y += 4;

      customEntries.forEach((entry) => {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9.3);
        const qLines = entry.question.trim()
          ? doc.splitTextToSize(`P: "${entry.question.trim()}"`, contentWidth - 14)
          : [];
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        const aLines = entry.answer.trim()
          ? doc.splitTextToSize(`R: ${entry.answer.trim()}`, contentWidth - 14)
          : [];

        const entryH =
          4.5 +
          qLines.length * 4.4 +
          (qLines.length > 0 && aLines.length > 0 ? 1.5 : 0) +
          aLines.length * 4.3 +
          2.5;
        ensureSpace(entryH + 2.5);

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX + 6, y, contentWidth - 6, entryH, 2, 2, 'FD');

        let ey = y + 5;
        if (qLines.length > 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(9.3);
          doc.setTextColor(17, 19, 24);
          doc.text(qLines, marginX + 9.5, ey);
          ey += qLines.length * 4.4 + 1.5;
        }
        if (aLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(51, 65, 85);
          doc.text(aLines, marginX + 9.5, ey);
        }

        y += entryH + 2.5;
      });
    }

    y += 1.5;

    // Meeting Notes (render saved notes, or clean blank writing lines for print)
    if (notesText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const noteLines = doc.splitTextToSize(notesText, contentWidth - 14);
      const notesBoxHeight = 8 + noteLines.length * 4.3;
      ensureSpace(notesBoxHeight + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX + 6, y, contentWidth - 6, notesBoxHeight, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('ANOTAÇÕES DA REUNIÃO', marginX + 9.5, y + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(noteLines, marginX + 9.5, y + 9.4);

      y += notesBoxHeight + 3;
    } else {
      ensureSpace(15);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('ANOTAÇÕES DA REUNIÃO', marginX + 6, y + 2);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(marginX + 6, y + 7.5, pageWidth - marginX, y + 7.5);
      doc.line(marginX + 6, y + 13.5, pageWidth - marginX, y + 13.5);
      y += 16.5;
    }

    // Pitfall Alert Strip
    const pitfallHeight = 4.6 + evitarLines.length * 4.2;
    ensureSpace(pitfallHeight + 6);

    doc.setFillColor(253, 242, 242);
    doc.setDrawColor(254, 202, 202);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX + 6, y, contentWidth - 6, pitfallHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(153, 27, 27);
    doc.text(evitarLines, marginX + 9.5, y + 5);

    y += pitfallHeight + 6;

    // Subtle divider between stages
    if (stageIdx < profile.etapas.length - 1) {
      if (y < bottomLimit - 8) {
        doc.setDrawColor(235, 237, 242);
        doc.setLineWidth(0.25);
        doc.line(marginX, y, pageWidth - marginX, y);
        y += 6;
      }
    }
  });

  // Footer with Page Numbers on All Pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(228, 230, 236);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`${brandTitle} — Guia Tático de Vendas Consultivas`, marginX, pageHeight - 9.5);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 9.5, {
      align: 'right',
    });
  }

  const filename = `${buildSafeSlug(playbook.clientName)}-${playbook.profile}.pdf`;
  doc.save(filename);
  return filename;
}
