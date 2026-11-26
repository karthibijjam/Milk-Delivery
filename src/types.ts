export type TabId = 'home' | 'deliveries' | 'bills' | 'customers' | 'admin';

export type ScheduleType = 'Morning' | 'Evening';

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
  address: string;
  routeId: string;
  schedule: ScheduleType;
  productId: string;
  quantity: number;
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
  role: UserRole;
  active: boolean;
}
