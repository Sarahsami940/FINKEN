import { CalendarClock, ChartNoAxesColumn, Ellipsis, FileUp, Gem, House, Layers, List, type LucideIcon, Settings, Tags, Users, Wallet } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** The phone's bottom bar: the four places used every day. Add is the round button beside them. */
export const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/transactions', label: 'Activity', icon: List },
  { to: '/plan', label: 'Plan', icon: CalendarClock },
  { to: '/more', label: 'More', icon: Ellipsis },
];

/** The wider screen's sidebar has room for People and Insights too. */
export const SIDEBAR_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/transactions', label: 'Activity', icon: List },
  { to: '/plan', label: 'Plan', icon: CalendarClock },
  { to: '/people', label: 'People', icon: Users },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
  { to: '/more', label: 'More', icon: Ellipsis },
];

export const MORE_SECTIONS: (NavItem & { summary: string })[] = [
  { to: '/people', label: 'People', icon: Users, summary: 'Who owes you, who you owe, and loans.' },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn, summary: 'Where your money goes, Money Health, and today at a glance.' },
  { to: '/money', label: 'Accounts', icon: Wallet, summary: 'Your bank, cash and wallet balances.' },
  { to: '/more/spaces', label: 'Spaces', icon: Layers, summary: 'Keep personal, family and business money apart.' },
  { to: '/more/categories', label: 'Categories', icon: Tags, summary: 'How your income and spending are grouped.' },
  { to: '/more/import', label: 'Import from a file', icon: FileUp, summary: 'Bring in a bank or wallet statement, or a spreadsheet, as a CSV file.' },
  { to: '/more/plans', label: 'Plans', icon: Gem, summary: 'Finken Free, Plus and Business: what each includes.' },
  { to: '/more/settings', label: 'Settings and profile', icon: Settings, summary: 'Your name, sign-in, reminders and your data.' },
];
