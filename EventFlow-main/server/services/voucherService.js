import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { uploadDir } from '../middleware/upload.js';

const formatBdt = (amount) => `BDT ${Number(amount || 0).toLocaleString('en-IN')}`;

const resolveSafeUploadPath = (receiptUrl) => {
  if (!receiptUrl || typeof receiptUrl !== 'string' || !receiptUrl.startsWith('/uploads/')) {
    return null;
  }
  const filename = path.basename(receiptUrl);
  const resolved = path.resolve(uploadDir, filename);
  const base = path.resolve(uploadDir);
  if (!resolved.startsWith(base + path.sep) && resolved !== base) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
};

/**
 * Build an Expense Voucher PDF in memory and resolve with a Buffer.
 */
export const buildExpenseVoucherPdf = ({ plan, expense, voucherNumber }) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const isPaid = Boolean(expense?.paid);
      const statusColor = isPaid ? '#16a34a' : '#d97706';
      const statusLabel = isPaid ? 'PAID' : 'PENDING';
      const expenseDate = expense?.date ? new Date(expense.date) : new Date();

      // Header
      doc.fillColor('#4f46e5').fontSize(22).font('Helvetica-Bold').text('EventFlow', 50, 45);
      doc.fillColor('#111827').fontSize(15).text('Expense Voucher', 50, 72);

      // Voucher metadata + status badge
      doc.fontSize(10).font('Helvetica').fillColor('#4b5563');
      doc.text(`Voucher No: ${voucherNumber}`, 360, 48, { align: 'right' });
      doc.text(`Date: ${expenseDate.toLocaleDateString('en-GB')}`, 360, 64, { align: 'right' });
      doc.fillColor(statusColor).font('Helvetica-Bold').fontSize(12).text(statusLabel, 360, 82, { align: 'right' });

      doc.moveTo(50, 108).lineTo(545, 108).strokeColor('#e5e7eb').stroke();

      // Event Details
      let y = 124;
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(12).text('Event Details', 50, y);
      y += 20;
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      doc.text(`Title: ${plan?.title || 'Untitled Event'}`, 50, y);
      doc.text(`Type: ${plan?.eventType || 'Other'}`, 310, y);
      y += 16;
      doc.text(
        `Event Date: ${plan?.eventDate ? new Date(plan.eventDate).toLocaleDateString('en-GB') : 'TBD'}`,
        50,
        y
      );
      doc.text(`Guests: ${Number(plan?.guestCount || 0)}`, 310, y);

      // Expense Details
      y += 28;
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(12).text('Expense Details', 50, y);
      y += 20;
      doc.roundedRect(50, y, 495, 76, 6).fillAndStroke('#f9fafb', '#e5e7eb');
      doc.fillColor('#374151').font('Helvetica-Bold').fontSize(10).text(`Category: ${expense?.category || 'Other'}`, 64, y + 14);
      doc.font('Helvetica').fontSize(10).text(`Description: ${expense?.description || '—'}`, 64, y + 32, { width: 270 });
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(18).text(formatBdt(expense?.amount), 340, y + 24, {
        width: 190,
        align: 'right',
      });

      // Budget Summary
      y += 96;
      const totalBudget = Number(plan?.totalBudget || 0);
      const totalSpent = (plan?.expenses || []).filter(Boolean).reduce((s, e) => s + Number(e?.amount || 0), 0);
      const remaining = totalBudget - totalSpent;
      const pctOfBudget = totalBudget > 0 ? ((Number(expense?.amount || 0) / totalBudget) * 100).toFixed(1) : '0.0';

      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(12).text('Budget Summary', 50, y);
      y += 20;
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      doc.text(`Total Budget: ${formatBdt(totalBudget)}`, 50, y);
      doc.text(`Total Spent So Far: ${formatBdt(totalSpent)}`, 310, y);
      y += 16;
      doc.text(`Remaining Budget: ${formatBdt(remaining)}`, 50, y);
      doc.text(`This Expense (% of Budget): ${pctOfBudget}%`, 310, y);

      // Optional Receipt Photo
      const receiptPath = resolveSafeUploadPath(expense?.receiptUrl);
      if (receiptPath) {
        y += 28;
        doc.fillColor('#111827').font('Helvetica-Bold').fontSize(12).text('Attached Receipt', 50, y);
        y += 18;
        const ext = path.extname(receiptPath).toLowerCase();
        if (ext === '.webp') {
          doc.font('Helvetica-Oblique').fontSize(10).fillColor('#6b7280').text(
            'Receipt image is in WebP format and cannot be embedded directly in this PDF.',
            50,
            y
          );
        } else {
          doc.image(receiptPath, 50, y, { fit: [240, 180] });
        }
      }

      // Footer
      doc.font('Helvetica').fontSize(8.5).fillColor('#6b7280').text(
        'System-generated Expense Voucher by EventFlow — this is a system-generated record, not a receipt issued by the vendor.',
        50,
        765,
        { align: 'center', width: 495 }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
