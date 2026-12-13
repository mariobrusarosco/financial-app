import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { InvestmentsMainScreen } from '@/domains/investments/screens/investments-main';

const investmentsSearchSchema = z.object({
  // 'accounts' is a legacy alias kept so old links keep working; it renders the overview
  section: z.enum(['accounts', 'overview', 'history', 'data-input', 'individual']).optional(),
  // The investment (an account id) shown by the individual drill-down, or preselected in Data Input
  investment: z.string().optional(),
  // Balance History pagination, kept in the URL so it survives tab switches
  page: z.coerce.number().int().min(1).optional(),
});

export const Route = createFileRoute('/(auth)/investments/')({
  component: InvestmentsRouteComponent,
  validateSearch: investmentsSearchSchema,
});

function InvestmentsRouteComponent() {
  return <InvestmentsMainScreen />;
}
