export enum View {
  LANDING = 'LANDING',
  ADMIN_LOGIN = 'ADMIN_LOGIN',
  ADMIN_DASHBOARD = 'ADMIN_DASHBOARD',
  ANIMAL_RECORD = 'ANIMAL_RECORD',
  APPOINTMENTS = 'APPOINTMENTS',
  REPORTS = 'REPORTS',
  OWNERS = 'OWNERS',
  SETTINGS = 'SETTINGS',
  APPROVALS = 'APPROVALS',
  ADMIN_NOTIFICATIONS = 'ADMIN_NOTIFICATIONS',
  FIELD_SUGGESTIONS = 'FIELD_SUGGESTIONS'
}

export interface BiomedRecord {
  id: string;
  dateTime: string;
  procedure: string;
  followUpDate: string;
}

export interface Animal {
  id: string;
  name: string;
  type: string;
  breed: string;
  age: string;
  address: string;
  owner: string;
  ownerAccess: string;
  image: string;
  location: string;
  lastVisit: string;
  status: 'Active' | 'Inactive';
  history: BiomedRecord[];
}
