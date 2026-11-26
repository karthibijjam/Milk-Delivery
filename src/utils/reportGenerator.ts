import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Customer,
  DairyProfile,
  DeliveryOrder,
  PaymentRecord,
  Product,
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
    download: () => doc.save(filename),
  };
}

export async function generateSalesBillPDF(params: {
  profile: DairyProfile;
  customer: Customer;
  product?: Product;
  startDate: string;
  endDate: string;
  periodLabel: string;
  orders: DeliveryOrder[];
}): Promise<GeneratedPdfResult> {
  const { profile, customer, product, startDate, endDate, periodLabel, orders } = params;
  const doc = new jsPDF();
  let y = await addFarmHeader(
    doc,
    profile,
    'SALES BILL / TAX INVOICE',
    `Billing Period: ${periodLabel} (${startDate} to ${endDate})`
  );

  // Customer Info Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 24, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Bill To: ${customer.name}`, 18, y + 7);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${customer.phone}`, 18, y + 13);
  doc.text(`Address: ${customer.address}`, 18, y + 19);
  doc.text(`Schedule: ${customer.schedule}`, 140, y + 7);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 140, y + 13);

  y += 30;

  // Build line items from actual orders in range, or project daily subscription if range has no stored orders
  let rows: (string | number)[][] = [];
  let currentPeriodTotal = 0;

  if (orders.length > 0) {
    rows = orders.map((o, i) => {
      const lineTotal = o.unitPrice * o.quantity;
      currentPeriodTotal += lineTotal;
      return [
        i + 1,
        o.date,
        `${o.productName} (${o.productUnit})`,
        o.schedule,
        o.quantity,
        rs(o.unitPrice),
        o.status,
        rs(lineTotal),
      ];
    });
  } else if (product) {
    // Calculate days between startDate and endDate for subscription preview
    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
    );
    const lineTotal = product.price * customer.quantity * days;
    currentPeriodTotal = lineTotal;
    rows = [
      [
        1,
        `${startDate} to ${endDate}`,
        `${product.name} (${product.unit})`,
        customer.schedule,
        `${customer.quantity} x ${days} days`,
        rs(product.price),
        'Subscription',
        rs(lineTotal),
      ],
    ];
  }

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Product', 'Slot', 'Qty', 'Rate', 'Status', 'Amount']],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 252, 249] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;

  // Totals Summary
  const netPayable = Math.max(
    0,
    currentPeriodTotal + customer.dueAmount - customer.advanceAmount
  );

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Current Period Total: ${rs(currentPeriodTotal)}`, 130, finalY + 10);
  doc.text(`Previous Due: ${rs(customer.dueAmount)}`, 130, finalY + 16);
  doc.text(`Advance Adjusted: - ${rs(customer.advanceAmount)}`, 130, finalY + 22);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text(`Net Payable: ${rs(netPayable)}`, 130, finalY + 30);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(148, 163, 184);
  doc.text('Thank you for choosing Bijjam Farms — Natural • Pure • Organic', 14, finalY + 40);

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
  XLSX.writeFile(wb, `Bijjam_Farms_Customers_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
    rs(p.price),
    p.active ? 'Active' : 'Hidden',
  ]);

  autoTable(doc, {
    startY: y,
    head: [['#', 'Product Name', 'Unit / Pack', 'Rate', 'Status']],
    body: rows,
    styles: { fontSize: 9.5, cellPadding: 3 },
    headStyles: { fillColor: [22, 101, 52], textColor: 255 },
  });

  return finalizePdf(doc, `Bijjam_Farms_Products_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportProductsExcel(products: Product[]) {
  const data = products.map((p, idx) => ({
    'S.No': idx + 1,
    'Product Name': p.name,
    Unit: p.unit,
    'Price (INR)': p.price,
    Status: p.active ? 'Active' : 'Hidden',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  XLSX.writeFile(wb, `Bijjam_Farms_Products_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
  XLSX.writeFile(wb, `Bijjam_Farms_Payments_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
  XLSX.writeFile(wb, `Bijjam_Farms_Deliveries_${new Date().toISOString().slice(0, 10)}.xlsx`);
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

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52);
  doc.text(`Grand Total: ${rs(grandTotal)}`, 135, finalY + 12);

  const safeVendor = vendorName.replace(/[^a-z0-9]/gi, '_');
  return finalizePdf(doc, `Purchase_Bill_${safeVendor}_${billDate}.pdf`);
}
