/**
 * Finken's plans (brief §35 to §37): Free, Plus and Business.
 *
 * Only a few things depend on the plan, and they are the same on the server
 * and in the app. Everything for daily money (transactions, budgets, goals,
 * money owed, reminders, insights, search, working offline, and downloading
 * all of your own data) is in every plan.
 *
 * Prices are not set here: the brief says they come from market testing. A
 * plan is given to a person by Finken (the beta command), until payments are
 * connected. The server only applies plans when PLANS=on; during the closed
 * beta everything is included for everyone.
 */
export type Plan = 'free' | 'plus' | 'business';
export const PLANS: Plan[] = ['free', 'plus', 'business'];

export type PlanFeature = 'more-spaces' | 'sharing' | 'business-space' | 'accountant' | 'report-downloads';

const RANK: Record<Plan, number> = { free: 0, plus: 1, business: 2 };

/** The plan each feature starts in. */
export const FEATURE_PLAN: Record<PlanFeature, Plan> = {
  'more-spaces': 'plus',
  sharing: 'plus',
  'report-downloads': 'plus',
  'business-space': 'business',
  accountant: 'business',
};

export const FEATURE_TEXT: Record<PlanFeature, string> = {
  'more-spaces': 'More than one Space, such as Personal and Family',
  sharing: 'Sharing a Space with family or a partner',
  'report-downloads': 'Reports to download as Excel, CSV or PDF',
  'business-space': 'Business Spaces: profit and loss, cash flow, customers and suppliers',
  accountant: 'Team members, and an accountant who reviews your records',
};

export const PLAN_INFO: Record<Plan, { name: string; purpose: string; adds: PlanFeature[] }> = {
  free: { name: 'Finken Free', purpose: 'Build the habit: everything for your daily money, in one Space.', adds: [] },
  plus: { name: 'Finken Plus', purpose: 'For you and your family: more Spaces, sharing and downloads.', adds: ['more-spaces', 'sharing', 'report-downloads'] },
  business: { name: 'Finken Business', purpose: 'For freelancers and small businesses.', adds: ['business-space', 'accountant'] },
};

/** What every plan includes. */
export const EVERY_PLAN = [
  'Expenses, income and transfers between your accounts',
  'Budgets, goals and regular payments',
  'Money owed, loans and reminders',
  'Insights, Money Health, Safe to Spend and search',
  'Works offline, and syncs when you are back online',
  'Download all of your data, at any time',
];

export function isPlan(value: unknown): value is Plan {
  return value === 'free' || value === 'plus' || value === 'business';
}

/** Whether a plan includes a feature. With plans off (the beta), everything is included. */
export function planAllows(plan: Plan, feature: PlanFeature, plansOn = true): boolean {
  return !plansOn || RANK[plan] >= RANK[FEATURE_PLAN[feature]];
}

/** What to tell someone whose plan does not include a feature. */
export function planMessage(feature: PlanFeature): string {
  const needed = PLAN_INFO[FEATURE_PLAN[feature]].name;
  switch (feature) {
    case 'more-spaces':
      return `Finken Free includes one Space. ${needed} adds more.`;
    case 'sharing':
      return `Sharing a Space comes with ${needed}.`;
    case 'report-downloads':
      return `Downloading reports comes with ${needed}. You can still see every report here.`;
    case 'business-space':
      return `Business Spaces come with ${needed}.`;
    case 'accountant':
      return `Adding an accountant comes with ${needed}.`;
  }
}
