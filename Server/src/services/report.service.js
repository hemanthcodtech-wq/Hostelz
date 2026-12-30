import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import Booking from '../models/Booking.js';
import Stay from '../models/Stay.js';
import Bed from '../models/Bed.js';
import RentInvoice from '../models/RentInvoice.js';
import Payment from '../models/Payment.js';
import Expense from '../models/Expense.js';
import Commission from '../models/Commission.js';
import Deposit from '../models/Deposit.js';
import Receipt from '../models/Receipt.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import { BED_BUCKET_LABELS, classifyBedStatus } from '../utils/bedCounts.js';
import { paiseToRupees } from '../utils/format.js';
import { badRequest, forbidden, notFound } from '../utils/ApiError.js';

export async function getOwnerReportRows(tenant, reportType, options = {}) {
  const filter = { organization: tenant.organizationId };
  if (tenant.propertyId) filter.property = tenant.propertyId;
  else if (Array.isArray(tenant.allowedPropertyIds)) filter.property = { $in: tenant.allowedPropertyIds };
  const includePhones = options.includePhones !== false;

  switch (reportType) {
    case 'occupancy': {
      const beds = await Bed.find(filter).populate('property', 'name').populate('room', 'roomNumber sharingType').lean();
      return beds.map((b) => ({
        Property: b.property?.name || '',
        Room: b.room?.roomNumber || '',
        Sharing: b.room?.sharingType || '',
        BedNumber: b.bedNumber,
        MonthlyRentINR: paiseToRupees(b.monthlyRentPaise),
        Status: b.status,
        UnifiedStatus: BED_BUCKET_LABELS[classifyBedStatus(b.status)],
      }));
    }
    case 'bookings': {
      const bookings = await Booking.find(filter).populate('property', 'name').populate('bed', 'bedNumber').lean();
      return bookings.map((b) => ({
        BookingNumber: b.bookingNumber,
        Property: b.property?.name || '',
        Bed: b.bed?.bedNumber || '',
        Resident: b.residentDetails?.fullName || '',
        Phone: b.residentDetails?.phone || '',
        MoveInDate: new Date(b.moveInDate).toISOString().slice(0, 10),
        MonthlyRentINR: paiseToRupees(b.pricing?.monthlyRentPaise),
        Status: b.status,
        PaymentStatus: b.paymentStatus,
      }));
    }
    case 'rent-collection':
    case 'outstanding-rent': {
      const invFilter = reportType === 'outstanding-rent' ? { ...filter, balanceAmountPaise: { $gt: 0 } } : filter;
      const invoices = await RentInvoice.find(invFilter).populate('property', 'name').populate('resident', 'fullName phone').lean();
      return invoices.map((i) => ({
        InvoiceNumber: i.invoiceNumber,
        Property: i.property?.name || '',
        Resident: i.resident?.fullName || '',
        Month: i.billingMonth,
        TotalINR: paiseToRupees(i.totalAmountPaise),
        PaidINR: paiseToRupees(i.paidAmountPaise),
        BalanceINR: paiseToRupees(i.balanceAmountPaise),
        Status: i.status,
      }));
    }
    case 'expenses': {
      const expenses = await Expense.find(filter).populate('property', 'name').lean();
      return expenses.map((e) => ({
        Date: new Date(e.expenseDate).toISOString().slice(0, 10),
        Property: e.property?.name || '',
        Category: e.category,
        Title: e.title,
        Method: e.paymentMethod,
        AmountINR: paiseToRupees(e.amountPaise),
      }));
    }
    case 'residents': {
      const stays = await Stay.find(filter).populate('property', 'name').populate('resident', 'fullName phone residentCode').populate('bed', 'bedNumber').lean();
      return stays.map((s) => ({
        StayNumber: s.stayNumber,
        Property: s.property?.name || '',
        ResidentCode: s.resident?.residentCode || '',
        ResidentName: s.resident?.fullName || '',
        ...(includePhones ? { Phone: s.resident?.phone || '' } : {}),
        Bed: s.bed?.bedNumber || '',
        MonthlyRentINR: paiseToRupees(s.monthlyRentPaise),
        Status: s.status,
      }));
    }
    case 'deposits': {
      const deposits = await Deposit.find(filter)
        .populate('resident', 'fullName residentCode')
        .populate('property', 'name')
        .populate('stay', 'stayNumber')
        .lean();
      return deposits.map((d) => ({
        Resident: d.resident?.fullName || '',
        Property: d.property?.name || '',
        StayNumber: d.stay?.stayNumber || '',
        AmountHeldINR: paiseToRupees(d.amountHeldPaise),
        DeductionsINR: paiseToRupees(d.deductionsPaise),
        RefundedINR: paiseToRupees(d.refundedPaise),
        Status: d.status,
      }));
    }
    case 'payments': {
      const payments = await Payment.find(filter)
        .populate('property', 'name')
        .populate('resident', 'fullName')
        .populate('user', 'fullName')
        .sort({ paidAt: -1 })
        .lean();
      return payments.map((p) => ({
        Reference: p.paymentReference || '',
        Date: p.paidAt ? new Date(p.paidAt).toISOString().slice(0, 10) : '',
        Property: p.property?.name || '',
        Resident: p.resident?.fullName || p.user?.fullName || '',
        Purpose: p.purpose || '',
        Method: p.method || '',
        Channel: p.channel || '',
        AmountINR: paiseToRupees(p.amountPaise),
        Status: p.status || '',
      }));
    }
    case 'commissions': {
      const comms = await Commission.find({ organization: tenant.organizationId }).populate('property', 'name').populate('booking', 'bookingNumber').lean();
      return comms.map((c) => ({
        CommissionNumber: c.commissionNumber,
        Property: c.property?.name || '',
        Booking: c.booking?.bookingNumber || '',
        FirstMonthRentINR: paiseToRupees(c.baseAmountPaise),
        RatePercent: c.commissionRatePercent,
        CommissionINR: paiseToRupees(c.netCommissionPaise),
        Status: c.status,
      }));
    }
    default:
      throw badRequest(`Unsupported report type: ${reportType}`);
  }
}

export async function exportRowsToCsvBuffer(rows) {
  if (!rows.length) return Buffer.from('No records found\n', 'utf8');
  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))];
  return Buffer.from(lines.join('\n'), 'utf8');
}

export async function exportRowsToExcelBuffer(rows, sheetName = 'Report') {
  const workbook = new ExcelJS.Workbook();
  const safeSheetName = String(sheetName || 'Report').replace(/[\\/*?:[\]]/g, '').trim().slice(0, 31) || 'Report';
  const sheet = workbook.addWorksheet(safeSheetName);
  if (rows.length > 0) {
    const headers = Object.keys(rows[0]);
    sheet.columns = headers.map((h) => ({ header: h, key: h, width: 20 }));
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
  } else {
    sheet.addRow(['No records found']);
  }
  return workbook.xlsx.writeBuffer();
}

export async function generateReceiptPdfBuffer(receiptId, requester) {
  const receipt = await Receipt.findById(receiptId)
    .populate('payment')
    .populate('property', 'name addressLine city')
    .populate('user', 'fullName email phone')
    .lean();
  if (!receipt) throw notFound('Receipt not found');

  const isPlatformFinance = requester.roles.some((r) =>
    ['SUPER_ADMIN', 'PLATFORM_FINANCE'].includes(r)
  );
  const isReceiptOwner = receipt.user?._id?.toString() === requester._id.toString();
  let isAuthorizedOrgStaff = false;
  if (!isPlatformFinance && !isReceiptOwner && receipt.organization) {
    isAuthorizedOrgStaff = Boolean(
      await OrganizationMembership.exists({
        organization: receipt.organization,
        user: requester._id,
        status: 'ACTIVE',
        role: { $in: ['OWNER', 'PROPERTY_MANAGER', 'ACCOUNTANT'] },
      })
    );
  }
  if (!isPlatformFinance && !isReceiptOwner && !isAuthorizedOrgStaff) {
    throw forbidden('Not authorized to download this receipt');
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fillColor('#063B49').fontSize(22).text('Hostelzzz', { align: 'left' });
    doc.fillColor('#007F80').fontSize(10).text('Book • Stay • Manage');
    doc.moveDown();

    doc.fillColor('#101820').fontSize(16).text(`Payment Receipt: ${receipt.receiptNumber}`);
    doc.fontSize(10).fillColor('#64748B').text(`Issued At: ${new Date(receipt.issuedAt).toLocaleString('en-IN')}`);
    doc.moveDown();

    doc.fillColor('#101820').fontSize(12).text(`Resident / Customer: ${receipt.user?.fullName || 'N/A'}`);
    doc.text(`Property: ${receipt.property?.name || 'Hostelzzz Platform'} (${receipt.property?.city || ''})`);
    doc.text(`Payment Reference: ${receipt.payment?.paymentReference || 'N/A'}`);
    doc.text(`Payment Method: ${receipt.payment?.method || 'N/A'} (${receipt.payment?.channel || ''})`);
    doc.text(`Purpose: ${receipt.payment?.purpose || 'N/A'}`);
    doc.moveDown();

    doc.fillColor('#19B84B').fontSize(16).text(`Amount Paid: INR ${paiseToRupees(receipt.amountPaise).toLocaleString('en-IN')}`);
    doc.moveDown(2);
    doc.fillColor('#64748B').fontSize(9).text('This is an electronically generated receipt from Hostelzzz.');
    doc.end();
  });
}
