import { type Plan, type PlanFeature, planAllows } from '@finken/domain/plans';
import { account, useProfile } from './account';

/**
 * The person's plan, as the app needs it. Plans apply only with a Finken
 * account and once the server turns them on (not during the beta); the demo
 * and Finken in this browser include everything.
 */
export function usePlan(): { plan: Plan; plansOn: boolean; hasAccount: boolean; allows: (feature: PlanFeature) => boolean } {
  const profile = useProfile();
  const plan = profile?.plan ?? 'free';
  const plansOn = Boolean(account && profile?.plansOn);
  return { plan, plansOn, hasAccount: Boolean(account), allows: (feature) => planAllows(plan, feature, plansOn) };
}
