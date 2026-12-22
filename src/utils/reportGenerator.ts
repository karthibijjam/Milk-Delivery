import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { saveOrShareFile } from './nativeDownload';
import {
  Customer,
  DairyProfile,
  DeliveryOrder,
  FarmerPaymentRecord,
  MilkPurchase,
  PaymentRecord,
  Product,
  PurchasingCustomer,
} from '../types';

export interface GeneratedPdfResult {
  blobUrl: string;
  filename: string;
  download: () => void;
}

function rs(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;
}

function loadCircularLogoPng(logoUrl?: string): Promise<string | null> {
  const src = logoUrl || '/bijjam-farms-logo.jpg';
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = '#FCF9EE';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function addFarmHeader(
  doc: jsPDF,
  profile: DairyProfile,
  title: string,
  subtitle: string
): Promise<number> {
  doc.setFillColor(22, 101, 52); // #166534
  doc.rect(0, 0, 210, 32, 'F');

  const logoPng = await loadCircularLogoPng(profile.logoUrl);
  const textX = logoPng ? 40 : 14;
  if (logoPng) {
    doc.addImage(logoPng, 'PNG', 14, 5, 22, 22);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(profile.farmName, textX, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  const entityLine = [
    profile.registeredEntityName,
    profile.gstNumber ? `GST: ${profile.gstNumber}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(entityLine, textX, 19.5);
  doc.text(`${profile.address}  |  ${profile.phone}`, textX, 25);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 42);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 14, 48);

  return 54;
}

function finalizePdf(doc: jsPDF, filename: string): GeneratedPdfResult {
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return {
    blobUrl,
    filename,
    download: () => {
      void saveOrShareFile({ filename, mimeType: 'application/pdf', blob });
    },
  };
}

function exportWorkbook(wb: XLSX.WorkBook, filename: string) {
  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  void saveOrShareFile({ filename, mimeType: blob.type, blob });
}

export async function generateSalesBillPDF(params: {
  profile: DairyProfile;
  customer: Customer;
  product?: Product;
  products?: Product[];
  startDate: string;
  endDate: string;
  periodLabel: string;
  orders: DeliveryOrder[];
  previousBilled?: number;
  previousPaid?: number;
  previousRemaining?: number;
}): Promise<GeneratedPdfResult> {
  const {
    profile,
    customer,
    product,
    products = [],
    startDate,
    endDate,
    periodLabel,
    orders,
    previousBilled = 0,
    previousPaid = 0,
    previousRemaining = customer.dueAmount,
  } = params;
  const doc = new jsPDF();
  const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
  let y = await addFarmHeader(
    doc,
    profile,
    'TAX INVOICE / MERGED SALES BILL',
    `Invoice: ${invoiceNo}  |  Period: ${periodLabel} (${startDate} to ${endDate})`
  );

  // Customer & Audit Info Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 26, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Bill To: ${customer.name}`, 18, y + 7);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${customer.phone || '-'}`, 18, y + 13);
  doc.text(`Address: ${customer.address || '-'}`, 18, y + 19);
  doc.text(`Entity: ${profile.registeredEntityName || profile.farmName}`, 115, y + 7);
  doc.text(`Supplier GSTIN: ${profile.gstNumber || 'N/A'}`, 115, y + 13);
  doc.text(`Invoice Date: ${new Date().toLocaleDateString('en-IN')}`, 115, y + 19);

  y += 32;

  let rows: (string | number)[][] = [];
  let taxableTotal = 0;
  let gstTotal = 0;

  if (orders.length > 0) {
    rows = orders.map((o, i) => {
      const matchedProd = products.find((p) => p.id === o.productId) || product;
      const hsn = matchedProd?.hsnCode || '0401';
      const gstPct = matchedProd?.gstRate ?? 0;
      const taxable = o.unitPrice * o.quantity;
      const gstAmt = (taxable * gstPct) / 100;
      taxableTotal += taxable;
      gstTotal += gstAmt;
      return [
        i + 1,
        o.date,
        `${o.productName} (${o.productUnit})`,
        hsn,
        o.quantity,
        rs(o.unitPrice),
        `${gstPct}%`,
        rs(gstAmt),
        rs(taxable + gstAmt),
      ];
    });
  } else if (product) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
    );
    const hsn = product.hsnCode || '0401';
    const gstPct = product.gstRate ?? 0;
    const taxable = product.price * customer.quantity * days;
    const gstAmt = (taxable * gstPct) / 100;
    taxableTotal = taxable;
    gstTotal = gstAmt;
    rows = [
      [
        1,
        `${startDate} to ${endDate}`,
        `${product.name} (${product.unit})`,
        hsn,
        `${customer.quantity} x ${days}d`,
        rs(product.price),
        `${gstPct}%`,
        rs(gstAmt),
        rs(taxable + gstAmt),
      ],
    ];
  }

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Product', 'HSN', 'Qty', 'Rate', 'GST%', 'GST Amt', 'Total']],
    body: rows.length ? rows : [['-', '-', 'No deliveries in period', '-', '-', '-', '-', '-', rs(0)]],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 252, 249] },
  });

  const rawFinalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  let summaryY = rawFinalY + 6;
  if (summaryY > 230) {
    doc.addPage();
    summaryY = 20;
  }

  const currentPeriodTotal = Math.round(taxableTotal + gstTotal);
  const netPayable = Math.max(
    0,
    previousRemaining + currentPeriodTotal - customer.advanceAmount
  );

  // Two-Column Merged Bill Box (Left: Previous Balance | Right: This Month/Period Bill)
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, summaryY, 88, 34, 2, 2, 'FD');
  doc.roundedRect(108, summaryY, 88, 34, 2, 2, 'FD');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. Previous Balance (Carry Forward)', 18, summaryY + 7);
  doc.text('2. This Period / Month Bill', 112, summaryY + 7);

  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Previous Billed: ${rs(previousBilled)}`, 18, summaryY + 14);
  doc.text(`Amount Paid: - ${rs(previousPaid)}`, 18, summaryY + 20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(185, 28, 28);
  doc.text(`Remaining Previous Due: ${rs(previousRemaining)}`, 18, summaryY + 28);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Taxable Value: ${rs(taxableTotal)}`, 112, summaryY + 14);
  doc.text(`Total GST: ${rs(gstTotal)}`, 112, summaryY + 20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text(`Period Bill Total: ${rs(currentPeriodTotal)}`, 112, summaryY + 28);

  // Grand Total Sum Box
  const totalBoxY = summaryY + 38;
  doc.setFillColor(22, 101, 52);
  doc.roundedRect(14, totalBoxY, 182, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `TOTAL SUM PAYABLE (${rs(previousRemaining)} + ${rs(currentPeriodTotal)}${
      customer.advanceAmount > 0 ? ` - ${rs(customer.advanceAmount)} Adv` : ''
    }):`,
    18,
    totalBoxY + 9
  );
  doc.setFontSize(12);
  doc.text(rs(netPayable), 192, totalBoxY + 9, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Audit Ref: ${invoiceNo}  |  ${profile.registeredEntityName || profile.farmName}  |  GSTIN: ${profile.gstNumber || 'N/A'}`,
    14,
    totalBoxY + 22
  );

  const safeName = customer.name.replace(/[^a-z0-9]/gi, '_');
  return finalizePdf(doc, `Sales_Bill_${safeName}_${startDate}_${endDate}.pdf`);
}

export async function generateCustomersPDF(
  profile: DairyProfile,
  customers: Customer[],
  products: Product[],
  filterLabel: string
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF();
  const y = await addFarmHeader(
    doc,
    profile,
    'CUSTOMERS DIRECTORY REPORT',
    `Filter: ${filterLabel}  |  Total Customers: ${customers.length}`
  );

  const rows = customers.map((c, idx) => {
    const prod = products.find((p) => p.id === c.productId);
    return [
      idx + 1,
      c.name,
      c.phone,
      c.schedule,
      prod ? `${prod.name} (${prod.unit}) x ${c.quantity}` : '-',
      rs(c.dueAmount),
      rs(c.advanceAmount),
      c.isOnVacation ? 'Vacation' : 'Active',
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [['#', 'Name', 'Phone', 'Slot', 'Subscription', 'Due', 'Advance', 'Status']],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 252, 249] },
  });

  return finalizePdf(doc, `Bijjam_Farms_Customers_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportCustomersExcel(customers: Customer[], products: Product[]) {
  const data = customers.map((c, idx) => {
    const prod = products.find((p) => p.id === c.productId);
    return {
      'S.No': idx + 1,
      'Customer Name': c.name,
      Phone: c.phone,
      Address: c.address,
      Schedule: c.schedule,
      Product: prod ? `${prod.name} (${prod.unit})` : '',
      Quantity: c.quantity,
      'Due Amount (INR)': c.dueAmount,
      'Advance Amount (INR)': c.advanceAmount,
      Status: c.isOnVacation ? 'On Vacation' : 'Active',
    };
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Customers');
  exportWorkbook(wb, `Bijjam_Farms_Customers_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function generateProductsPDF(
  profile: DairyProfile,
  products: Product[]
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF();
  const y = await addFarmHeader(
    doc,
    profile,
    'PRODUCTS & RATES CATALOG',
    `Total Products: ${products.length}  |  Generated: ${new Date().toLocaleDateString('en-IN')}`
  );

  const rows = products.map((p, idx) => [
    idx + 1,
    p.name,
    p.unit,
    p.hsnCode || '0401',
    `${p.gstRate ?? 0}%`,
    rs(p.price),
    p.active ? 'Active' : 'Hidden',
  ]);

  autoTable(doc, {
    startY: y,
    head: [['#', 'Product Name', 'Unit / Pack', 'HSN', 'GST %', 'Rate', 'Status']],
    body: rows,
    styles: { fontSize: 9, cellPadding: 2.8 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  return finalizePdf(doc, `Bijjam_Farms_Products_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportProductsExcel(products: Product[]) {
  const data = products.map((p, idx) => ({
    'S.No': idx + 1,
    'Product Name': p.name,
    Unit: p.unit,
    'HSN Code': p.hsnCode || '0401',
    'GST %': p.gstRate ?? 0,
    'Price (INR)': p.price,
    Status: p.active ? 'Active' : 'Hidden',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  exportWorkbook(wb, `Bijjam_Farms_Products_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface PaymentLedgerPartyRow {
  id: string;
  name: string;
  code?: string;
  phone: string;
  monthAmount: number;
  monthSettled: number;
  monthPending: number;
  overallDue: number;
  status: 'Paid' | 'Partial' | 'Pending';
}

async function generatePartyPaymentsReportPDF(params: {
  profile: DairyProfile;
  title: string;
  partyLabel: string;
  amountLabel: string;
  settledLabel: string;
  periodLabel: string;
  partyRows: PaymentLedgerPartyRow[];
  paymentRecords: { date: string; partyName: string; mode: string; note?: string; amount: number }[];
  filename: string;
}): Promise<GeneratedPdfResult> {
  const {
    profile,
    title,
    partyLabel,
    amountLabel,
    settledLabel,
    periodLabel,
    partyRows,
    paymentRecords,
    filename,
  } = params;
  const doc = new jsPDF();

  const totalMonthAmount = partyRows.reduce((s, r) => s + r.monthAmount, 0);
  const totalMonthSettled = partyRows.reduce((s, r) => s + r.monthSettled, 0);
  const totalMonthPending = partyRows.reduce((s, r) => s + r.monthPending, 0);
  const totalOverallDue = partyRows.reduce((s, r) => s + r.overallDue, 0);
  const pendingBillsCount = partyRows.filter((r) => r.monthPending > 0.01 || r.overallDue > 0.01).length;

  let y = await addFarmHeader(
    doc,
    profile,
    title,
    `Period: ${periodLabel}  |  Pending Accounts: ${pendingBillsCount}  |  Month Pending: ${rs(totalMonthPending)}`
  );

  // Summary Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 24, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Month ${amountLabel}: ${rs(totalMonthAmount)}`, 18, y + 8);
  doc.setTextColor(22, 101, 52);
  doc.text(`Month ${settledLabel}: ${rs(totalMonthSettled)}`, 82, y + 8);
  doc.setTextColor(185, 28, 28);
  doc.text(`Month Pending: ${rs(totalMonthPending)}`, 144, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Pending Bills/Accounts: ${pendingBillsCount} of ${partyRows.length}`, 18, y + 17);
  doc.text(`Total Overall Pending Due: ${rs(totalOverallDue)}`, 110, y + 17);

  y += 30;

  // Table 1: Party-wise Pending & Monthly Status
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${partyLabel}-wise Pending & Monthly Status`, 14, y);
  y += 4;

  const sortedPartyRows = [...partyRows].sort((a, b) => b.monthPending - a.monthPending || b.overallDue - a.overallDue);
  autoTable(doc, {
    startY: y,
    head: [['#', partyLabel, 'Phone', amountLabel, settledLabel, 'Month Due', 'Total Due', 'Status']],
    body:
      sortedPartyRows.length > 0
        ? sortedPartyRows.map((r, idx) => [
            idx + 1,
            r.code ? `${r.name} (${r.code})` : r.name,
            r.phone || '-',
            rs(r.monthAmount),
            rs(r.monthSettled),
            rs(r.monthPending),
            rs(r.overallDue),
            r.status,
          ])
        : [['-', `No ${partyLabel.toLowerCase()} bills or dues in selected period`, '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  const afterTable1Y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  let t2Y = afterTable1Y + 10;
  if (t2Y > 255) {
    doc.addPage();
    t2Y = 20;
  }

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Payments ${settledLabel} Log (${periodLabel})`, 14, t2Y);
  t2Y += 4;

  autoTable(doc, {
    startY: t2Y,
    head: [['#', 'Date', partyLabel, 'Mode', 'Note', 'Amount']],
    body:
      paymentRecords.length > 0
        ? paymentRecords.map((p, idx) => [
            idx + 1,
            p.date,
            p.partyName,
            p.mode,
            p.note || '-',
            rs(p.amount),
          ])
        : [['-', '-', `No payments ${settledLabel.toLowerCase()} in selected period`, '-', '-', rs(0)]],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  return finalizePdf(doc, filename);
}

export async function generateSalesPaymentsPDF(params: {
  profile: DairyProfile;
  periodLabel: string;
  customerRows: PaymentLedgerPartyRow[];
  payments: PaymentRecord[];
}): Promise<GeneratedPdfResult> {
  return generatePartyPaymentsReportPDF({
    profile: params.profile,
    title: 'SALES PAYMENTS & COLLECTIONS REPORT',
    partyLabel: 'Customer',
    amountLabel: 'Sales',
    settledLabel: 'Received',
    periodLabel: params.periodLabel,
    partyRows: params.customerRows,
    paymentRecords: params.payments.map((p) => ({
      date: p.date,
      partyName: p.customerName,
      mode: p.mode,
      note: p.note,
      amount: p.amount,
    })),
    filename: `Bijjam_Farms_Sales_Payments_${params.periodLabel.replace(/[^a-z0-9]/gi, '_')}.pdf`,
  });
}

export async function generatePurchasePaymentsPDF(params: {
  profile: DairyProfile;
  periodLabel: string;
  farmerRows: PaymentLedgerPartyRow[];
  payments: { date: string; farmerName: string; mode: string; note?: string; amount: number }[];
}): Promise<GeneratedPdfResult> {
  return generatePartyPaymentsReportPDF({
    profile: params.profile,
    title: 'PURCHASE PAYMENTS & PAYABLES REPORT',
    partyLabel: 'Supplier',
    amountLabel: 'Purchase',
    settledLabel: 'Paid',
    periodLabel: params.periodLabel,
    partyRows: params.farmerRows,
    paymentRecords: params.payments.map((p) => ({
      date: p.date,
      partyName: p.farmerName,
      mode: p.mode,
      note: p.note,
      amount: p.amount,
    })),
    filename: `Bijjam_Farms_Purchase_Payments_${params.periodLabel.replace(/[^a-z0-9]/gi, '_')}.pdf`,
  });
}

export function exportSalesPaymentsExcel(params: {
  periodLabel: string;
  customerRows: PaymentLedgerPartyRow[];
  payments: PaymentRecord[];
}) {
  const summaryData = params.customerRows.map((r, idx) => ({
    'S.No': idx + 1,
    Customer: r.name,
    Phone: r.phone,
    'Month Sales (INR)': r.monthAmount,
    'Received in Month (INR)': r.monthSettled,
    'Month Pending (INR)': r.monthPending,
    'Overall Pending Due (INR)': r.overallDue,
    Status: r.status,
  }));
  const logData = params.payments.map((p, idx) => ({
    'S.No': idx + 1,
    Date: p.date,
    Customer: p.customerName,
    Mode: p.mode,
    Note: p.note || '',
    'Amount (INR)': p.amount,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryData.length ? summaryData : [{ Message: 'No customer bills in selected period' }]),
    'Pending & Summary'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(logData.length ? logData : [{ Message: 'No payments received in selected period' }]),
    'Payments Received'
  );
  exportWorkbook(wb, `Bijjam_Farms_Sales_Payments_${params.periodLabel.replace(/[^a-z0-9]/gi, '_')}.xlsx`);
}

export function exportPurchasePaymentsExcel(params: {
  periodLabel: string;
  farmerRows: PaymentLedgerPartyRow[];
  payments: (FarmerPaymentRecord | { date: string; farmerName: string; mode: string; note?: string; amount: number })[];
}) {
  const summaryData = params.farmerRows.map((r, idx) => ({
    'S.No': idx + 1,
    Supplier: r.code ? `${r.name} (${r.code})` : r.name,
    Phone: r.phone,
    'Month Purchases (INR)': r.monthAmount,
    'Paid in Month (INR)': r.monthSettled,
    'Month Pending (INR)': r.monthPending,
    'Overall Pending Due (INR)': r.overallDue,
    Status: r.status,
  }));
  const logData = params.payments.map((p, idx) => ({
    'S.No': idx + 1,
    Date: p.date,
    Supplier: p.farmerName,
    Mode: p.mode,
    Note: p.note || '',
    'Amount (INR)': p.amount,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryData.length ? summaryData : [{ Message: 'No purchase bills in selected period' }]),
    'Pending & Payables'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(logData.length ? logData : [{ Message: 'No purchase payments in selected period' }]),
    'Payments Paid'
  );
  exportWorkbook(wb, `Bijjam_Farms_Purchase_Payments_${params.periodLabel.replace(/[^a-z0-9]/gi, '_')}.xlsx`);
}

export async function generatePaymentsPDF(
  profile: DairyProfile,
  payments: PaymentRecord[],
  customers: Customer[],
  periodLabel: string
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF();
  const totalReceived = payments.reduce((s, p) => s + p.amount, 0);
  const totalDue = customers.reduce((s, c) => s + c.dueAmount, 0);

  const y = await addFarmHeader(
    doc,
    profile,
    'PAYMENTS COLLECTION REPORT',
    `Period: ${periodLabel}  |  Received: ${rs(totalReceived)}  |  Total Due: ${rs(totalDue)}`
  );

  const rows =
    payments.length > 0
      ? payments.map((p, idx) => [
          idx + 1,
          p.date,
          p.customerName,
          p.mode,
          p.note || '-',
          rs(p.amount),
        ])
      : [['-', '-', 'No payments recorded in selected period', '-', '-', rs(0)]];

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Customer', 'Mode', 'Note', 'Amount']],
    body: rows,
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  return finalizePdf(doc, `Bijjam_Farms_Payments_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportPaymentsExcel(payments: PaymentRecord[]) {
  const data = payments.map((p, idx) => ({
    'S.No': idx + 1,
    Date: p.date,
    Customer: p.customerName,
    Mode: p.mode,
    Note: p.note || '',
    'Amount (INR)': p.amount,
  }));
  const ws = XLSX.utils.json_to_sheet(
    data.length ? data : [{ Message: 'No payments recorded in selected period' }]
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Payments');
  exportWorkbook(wb, `Bijjam_Farms_Payments_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function generateDeliveriesPDF(
  profile: DairyProfile,
  orders: DeliveryOrder[],
  subtitle: string
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF();
  const y = await addFarmHeader(
    doc,
    profile,
    'DELIVERIES REPORT',
    `${subtitle}  |  Total Orders: ${orders.length}`
  );

  const rows = orders.map((o, idx) => [
    idx + 1,
    o.date,
    o.customerName,
    `${o.productName} (${o.productUnit})`,
    o.quantity,
    o.schedule,
    o.agentName,
    o.status,
  ]);

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Customer', 'Product', 'Qty', 'Slot', 'Agent', 'Status']],
    body: rows.length ? rows : [['-', '-', 'No deliveries found', '-', '-', '-', '-', '-']],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  return finalizePdf(doc, `Bijjam_Farms_Deliveries_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportDeliveriesExcel(orders: DeliveryOrder[]) {
  const data = orders.map((o, idx) => ({
    'S.No': idx + 1,
    Date: o.date,
    Customer: o.customerName,
    Product: `${o.productName} (${o.productUnit})`,
    Quantity: o.quantity,
    'Unit Price (INR)': o.unitPrice,
    'Total (INR)': o.unitPrice * o.quantity,
    Schedule: o.schedule,
    Route: o.routeName,
    Agent: o.agentName,
    Status: o.status,
  }));
  const ws = XLSX.utils.json_to_sheet(
    data.length ? data : [{ Message: 'No deliveries found for selected filters' }]
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Deliveries');
  exportWorkbook(wb, `Bijjam_Farms_Deliveries_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface PurchaseLineItem {
  id: string;
  description: string;
  qty: number;
  unit: string;
  rate: number;
}

export async function generatePurchaseBillPDF(params: {
  profile: DairyProfile;
  vendorName: string;
  vendorPhone: string;
  vendorGst: string;
  billNumber: string;
  billDate: string;
  items: PurchaseLineItem[];
}): Promise<GeneratedPdfResult> {
  const { profile, vendorName, vendorPhone, vendorGst, billNumber, billDate, items } = params;
  const doc = new jsPDF();
  let y = await addFarmHeader(
    doc,
    profile,
    'PURCHASE BILL / VOUCHER',
    `Bill No: ${billNumber}  |  Date: ${billDate}`
  );

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 20, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Supplier / Vendor: ${vendorName}`, 18, y + 7);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${vendorPhone || '-'}`, 18, y + 14);
  doc.text(`Vendor GST: ${vendorGst || 'N/A'}`, 125, y + 14);

  y += 26;

  let grandTotal = 0;
  const rows = items.map((item, idx) => {
    const amt = item.qty * item.rate;
    grandTotal += amt;
    return [idx + 1, item.description, item.qty, item.unit, rs(item.rate), rs(amt)];
  });

  autoTable(doc, {
    startY: y,
    head: [['#', 'Item Description', 'Qty', 'Unit', 'Rate', 'Amount']],
    body: rows,
    styles: { fontSize: 9, cellPadding: 2.8 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  const rawFinalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  let summaryY = rawFinalY;
  if (summaryY > 260) {
    doc.addPage();
    summaryY = 20;
  }
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text(`Grand Total: ${rs(grandTotal)}`, 135, summaryY + 12);

  const safeVendor = vendorName.replace(/[^a-z0-9]/gi, '_');
  return finalizePdf(doc, `Purchase_Bill_${safeVendor}_${billDate}.pdf`);
}

export interface PnLMonthRow {
  monthISO: string;
  monthLabel: string;
  salesBilled: number;
  salesReceived: number;
  salesPending: number;
  purchaseTotal: number;
  purchasePaid: number;
  purchasePending: number;
  netProfit: number;
  netCashflow: number;
}

export async function generatePnLReportPDF(params: {
  profile: DairyProfile;
  rows: PnLMonthRow[];
  periodLabel: string;
}): Promise<GeneratedPdfResult> {
  const { profile, rows, periodLabel } = params;
  const doc = new jsPDF();
  let y = await addFarmHeader(
    doc,
    profile,
    'PROFIT & LOSS (P&L) REPORT',
    `Period: ${periodLabel}  |  Generated: ${new Date().toISOString().slice(0, 10)}`
  );

  const totals = rows.reduce(
    (acc, r) => ({
      salesBilled: acc.salesBilled + r.salesBilled,
      salesReceived: acc.salesReceived + r.salesReceived,
      salesPending: acc.salesPending + r.salesPending,
      purchaseTotal: acc.purchaseTotal + r.purchaseTotal,
      purchasePaid: acc.purchasePaid + r.purchasePaid,
      purchasePending: acc.purchasePending + r.purchasePending,
      netProfit: acc.netProfit + r.netProfit,
      netCashflow: acc.netCashflow + r.netCashflow,
    }),
    {
      salesBilled: 0,
      salesReceived: 0,
      salesPending: 0,
      purchaseTotal: 0,
      purchasePaid: 0,
      purchasePending: 0,
      netProfit: 0,
      netCashflow: 0,
    }
  );

  // Summary Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 30, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text('SALES CASH FLOW', 18, y + 7);
  doc.setTextColor(180, 83, 9);
  doc.text('PURCHASE CASH FLOW', 78, y + 7);
  doc.setTextColor(15, 23, 42);
  doc.text('NET P&L & CASH FLOW', 140, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Sales Done: ${rs(totals.salesBilled)}`, 18, y + 14);
  doc.text(`Amt Received: ${rs(totals.salesReceived)}`, 18, y + 20);
  doc.text(`Pending to Get: ${rs(totals.salesPending)}`, 18, y + 26);

  doc.text(`Purchases Done: ${rs(totals.purchaseTotal)}`, 78, y + 14);
  doc.text(`Amt Paid: ${rs(totals.purchasePaid)}`, 78, y + 20);
  doc.text(`Pending to Pay: ${rs(totals.purchasePending)}`, 78, y + 26);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(totals.netProfit >= 0 ? 22 : 185, totals.netProfit >= 0 ? 101 : 28, totals.netProfit >= 0 ? 52 : 28);
  doc.text(`Net P&L: ${rs(totals.netProfit)}`, 140, y + 15);
  doc.setTextColor(totals.netCashflow >= 0 ? 3 : 185, totals.netCashflow >= 0 ? 105 : 28, totals.netCashflow >= 0 ? 161 : 28);
  doc.text(`Cash Flow: ${rs(totals.netCashflow)}`, 140, y + 22);

  y += 36;

  autoTable(doc, {
    startY: y,
    head: [['Month', 'Sales Done', 'Amt Recd', 'Pending In', 'Pur. Done', 'Amt Paid', 'Pending Out', 'Net P&L', 'Cash Flow']],
    body: [
      ...rows.map((r) => [
        r.monthLabel,
        rs(r.salesBilled),
        rs(r.salesReceived),
        rs(r.salesPending),
        rs(r.purchaseTotal),
        rs(r.purchasePaid),
        rs(r.purchasePending),
        rs(r.netProfit),
        rs(r.netCashflow),
      ]),
      [
        'TOTAL',
        rs(totals.salesBilled),
        rs(totals.salesReceived),
        rs(totals.salesPending),
        rs(totals.purchaseTotal),
        rs(totals.purchasePaid),
        rs(totals.purchasePending),
        rs(totals.netProfit),
        rs(totals.netCashflow),
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === rows.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  return finalizePdf(doc, `Bijjam_Farms_PnL_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function generateFarmer10DayBillPDF(params: {
  profile: DairyProfile;
  farmer: PurchasingCustomer;
  startDate: string;
  endDate: string;
  periodLabel: string;
  purchases: MilkPurchase[];
  paidInPeriod: number;
}): Promise<GeneratedPdfResult> {
  const { profile, farmer, startDate, endDate, periodLabel, purchases, paidInPeriod } = params;
  const doc = new jsPDF();

  let y = await addFarmHeader(
    doc,
    profile,
    'FARMER 10-DAY PURCHASE BILL',
    `Period: ${periodLabel}  (${startDate} to ${endDate})`
  );

  // Farmer info box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 22, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Supplier: ${farmer.farmerCode ? `#${farmer.farmerCode} ` : ''}${farmer.name}`,
    18,
    y + 7.5
  );
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${farmer.phone || '-'}`, 18, y + 14.5);
  doc.text(
    `Place: ${farmer.place || farmer.address || '-'}`,
    115,
    y + 14.5
  );

  y += 28;

  const sorted = [...purchases].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const totalLitres = sorted.reduce((s, p) => s + p.quantityLitres, 0);
  const totalAmount = sorted.reduce((s, p) => s + p.totalAmount, 0);
  const netPayable = Math.max(0, +(totalAmount - paidInPeriod).toFixed(2));

  const rows =
    sorted.length > 0
      ? sorted.map((p, idx) => [
          idx + 1,
          p.date,
          p.schedule,
          p.milkType,
          `${Number(p.quantityLitres.toFixed(2))} L`,
          p.fatPercent !== undefined ? `${p.fatPercent}%` : '-',
          rs(p.ratePerLitre),
          rs(p.totalAmount),
        ])
      : [['-', '-', '-', 'No milk purchases in this 10-day cycle', '0 L', '-', rs(0), rs(0)]];

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Slot', 'Milk Type', 'Qty', 'Fat %', 'Rate', 'Amount']],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 2.4 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  const rawFinalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  let sumY = rawFinalY + 6;
  if (sumY > 245) {
    doc.addPage();
    sumY = 20;
  }

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, sumY, 182, 26, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Total Milk Supplied: ${totalLitres.toFixed(2)} L  (${sorted.length} entries)`, 18, sumY + 8);
  doc.text(`Total Purchase Amount: ${rs(totalAmount)}`, 18, sumY + 15);
  doc.text(`Paid in Period: ${rs(paidInPeriod)}`, 18, sumY + 21.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(22, 101, 52);
  doc.text(`Net Payable: ${rs(netPayable)}`, 132, sumY + 15.5);

  const safeName = farmer.name.replace(/[^a-z0-9]/gi, '_');
  const safePeriod = periodLabel.replace(/[^a-z0-9]/gi, '_');
  return finalizePdf(doc, `Purchase_Bill_${safeName}_${safePeriod}.pdf`);
}
