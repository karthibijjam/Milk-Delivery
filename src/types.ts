export type TabId = 'home' | 'deliveries' | 'bills' | 'purchase' | 'admin';

export type ScheduleType = 'Morning' | 'Evening';

export type SubscriptionFrequency = 'Daily' | 'Alternate' | 'Odd' | 'Even' | 'Custom';

export interface CustomerSubscription {
  id: string;
  productId: string;
  quantity: number;
  schedule: ScheduleType;
  routeId: string;
  frequency: SubscriptionFrequency;
  customDays?: number[]; // 0=Sun..6=Sat
  startDate: string; // YYYY-MM-DD (effective from date)
  paused: boolean;
}

export type MeasurementUnit = 'ml' | 'lit' | 'kg' | 'gm';

export type DeliveryStatus =
  | 'Pending'
  | 'Delivered'
  | 'Rider Cancelled'
  | 'Customer Cancelled';

export interface Product {
  id: string;
  name: string;
  unit: string;
  price: number;
  hsnCode: string;
  gstRate: number;
  active: boolean;
}

export interface DeliveryAgent {
  id: string;
  name: string;
  phone: string;
  active: boolean;
}

export interface Route {
  id: string;
  name: string;
  schedule: ScheduleType;
  agentId: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  place?: string;
  address: string;
  routeId: string;
  schedule: ScheduleType;
  productId: string;
  quantity: number;
  subscriptionFrequency?: SubscriptionFrequency;
  subscriptionDays?: number[];
  subscriptionStartDate?: string;
  subscriptions?: CustomerSubscription[];
  dueAmount: number;
  advanceAmount: number;
  isOnVacation: boolean;
  active: boolean;
}

export interface DeliveryOrder {
  id: string;
  date: string; // YYYY-MM-DD
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  productUnit: string;
  quantity: number;
  unitPrice: number;
  schedule: ScheduleType;
  routeId: string;
  routeName: string;
  agentId: string;
  agentName: string;
  status: DeliveryStatus;
  isVacationCancel?: boolean;
}

export interface PaymentRecord {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  date: string;
  mode: 'Cash' | 'UPI' | 'Bank';
  note?: string;
}

export interface DairyProfile {
  farmName: string;
  brandName: string;
  registeredEntityName: string;
  gstNumber: string;
  ownerName: string;
  phone: string;
  address: string;
  logoUrl: string;
}

export type UserRole = 'Owner' | 'Admin' | 'Manager' | 'Delivery Agent';

export interface AppUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatarUrl?: string;
  role: UserRole;
  active: boolean;
}

export interface MilkPurchase {
  id: string;
  date: string; // YYYY-MM-DD
  farmerId?: string;
  farmerName: string;
  farmerPhone: string;
  milkType: 'Buffalo Milk' | 'Cow Milk' | 'Mixed Milk';
  schedule: ScheduleType;
  quantityLitres: number;
  fatPercent?: number;
  ratePerLitre: number;
  totalAmount: number;
  paymentStatus: 'Pending' | 'Paid';
}

export interface PurchasingCustomer {
  id: string;
  farmerCode?: string;
  name: string;
  phone: string;
  place?: string;
  address: string;
  milkType: 'Buffalo Milk' | 'Cow Milk' | 'Mixed Milk';
  defaultRate: number;
  schedule: ScheduleType;
  active: boolean;
}

export interface FarmerPaymentRecord {
  id: string;
  farmerId: string;
  farmerName: string;
  amount: number;
  date: string;
  mode: 'Cash' | 'UPI' | 'Bank';
  note?: string;
}

export interface GeneratedBill {
  id: string;
  billType: 'selling_monthly' | 'purchase_10day';
  entityId: string;
  entityName: string;
  entityCode?: string;
  entityPhone?: string;
  periodKey: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  itemCount: number;
  totalQty: number;
  totalAmount: number;
  generatedAt: string;
}
