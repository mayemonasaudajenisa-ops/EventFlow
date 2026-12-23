import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INVOICE_DIR = path.join(__dirname, '..', 'invoices');

if (!fs.existsSync(INVOICE_DIR)) {
  fs.mkdirSync(INVOICE_DIR, { recursive: true });
}

const formatMoney = (amount) =>
  `BDT ${Number(amount || 0).toLocaleString('en-IN')}`;

const formatDate = (value) => {
  if (!value) return 'N/A';
  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

/**
 * Generate a payment invoice PDF for a confirmed booking.
 * Returns the public URL and the local file path.
 */
export const generateInvoicePdf = ({ invoiceNumber, booking, transactionId }) =>
  new Promise((resolve, reject) => {
    try {
      const fileName = `${invoiceNumber}.pdf`;
      const filePath = path.join(INVOICE_DIR, fileName);
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const stream = fs.createWriteStream(filePath);

      stream.on('finish', () => {
        resolve({
          fileName,
          filePath,
          invoiceUrl: `/invoices/${fileName}`,
        });
      });
      stream.on('error', reject);
      doc.on('error', reject);
      doc.pipe(stream);

      const event = booking.eventRequest || {};
      const venue = event.venue || {};
      const line = () => doc.moveDown(0.6);
      const field = (label, value) => {
        doc.font('Helvetica-Bold').text(`${label}: `, { continued: true });
        doc.font('Helvetica').text(String(value ?? 'N/A'));
      };

      doc.font('Helvetica-Bold').fontSize(22).fillColor('#4f46e5').text('EventFlow');
      doc.font('Helvetica').fontSize(10).fillColor('#6b7280').text('Event Booking & Payment Invoice');
      line();

      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#e5e7eb').stroke();
      line();

      doc.font('Helvetica-Bold').fontSize(14).fillColor('#111827').text('Payment Invoice');
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      field('Invoice Number', invoiceNumber);
      field('Invoice Date', formatDate(booking.payment?.paidAt || new Date()));
      field('Booking ID', booking._id?.toString());
      field('Transaction ID', transactionId);
      line();

      doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827').text('Event Details');
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      field('Event Title', event.title);
      field('Event Type', event.eventType);
      field('Event Date', formatDate(event.dateTime));
      field('Venue', venue.address);
      field('Guest Count', event.guestCount);
      line();

      doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827').text('Client & Organizer');
      doc.font('Helvetica').fontSize(10).fillColor('#374151');
      field('Client', booking.user?.name);
      field('Client Email', booking.user?.email);
      field('Organizer', booking.organizer?.name);
      field('Organizer Email', booking.organizer?.email);
      line();

      doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827').text('Payment Summary');
      line();

      const rows = [
        ['Total Amount', formatMoney(booking.totalAmount)],
        ['Advance Paid (30%)', formatMoney(booking.advanceAmount)],
        ['Remaining Balance', formatMoney(booking.remainingAmount)],
        ['Payment Status', booking.payment?.paymentStatus || 'Advance Paid'],
        ['Payment Gateway', booking.payment?.gateway || 'SSLCommerz'],
      ];

      const tableTop = doc.y;
      const rowHeight = 22;
      rows.forEach(([label, value], index) => {
        const y = tableTop + index * rowHeight;
        if (index % 2 === 0) {
          doc.rect(50, y - 4, 495, rowHeight).fill('#f3f4f6');
        }
        doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10).text(label, 60, y);
        doc.font('Helvetica').text(value, 300, y, { width: 230, align: 'right' });
      });

      doc.y = tableTop + rows.length * rowHeight + 10;
      doc.font('Helvetica-Oblique').fontSize(9).fillColor('#6b7280').text(
        'Thank you for choosing EventFlow. This is a system-generated invoice for SSLCommerz sandbox payment.',
        50,
        doc.y,
        { width: 495, align: 'center' }
      );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });

export default { generateInvoicePdf };
