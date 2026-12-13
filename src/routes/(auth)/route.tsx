import { createFileRoute, Outlet } from '@tanstack/react-router';
import { z } from 'zod';
import { AppLayout } from '@/domains/global/components/app-layout';
import { GlobalDrawer } from '@/domains/global/components/global-drawer';
import { PlannerCTA } from '@/domains/global/components/planner-cta';
import { AuthGuard } from '@/domains/auth/components/auth-guard';

const authSearchSchema = z.object({
  drawer: z
    .enum([
      'account-create',
      'broker-create',
      'transaction-create',
      'transaction-edit',
      'credit-card-create',
      'credit-card-edit',
      'vendor-create',
      'vendor-edit',
      'subscription-create',
      'subscription-edit',
      'installment-plan-create',
      'installment-plan-edit',
      'installment-link-payment',
    ])
    .optional(),
  // Presets the type in the account-create drawer (e.g. investment from the Investments screen)
  accountType: z.enum(['cash', 'savings', 'credit', 'investment']).optional(),
  transactionId: z.string().optional(),
  vendorId: z.string().optional(),
  creditCardId: z.string().optional(),
  subscriptionId: z.string().optional(),
  planId: z.string().optional(),
  installmentId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export type AuthSearchParams = z.infer<typeof authSearchSchema>;

export const Route = createFileRoute('/(auth)')({
  component: AuthLayoutComponent,
  validateSearch: authSearchSchema,
});

function AuthLayoutComponent() {
  const { drawer } = Route.useSearch();

  return (
    <AuthGuard>
      <AppLayout>
        <Outlet />
        {drawer && <GlobalDrawer drawerType={drawer} />}
        <PlannerCTA />
      </AppLayout>
    </AuthGuard>
  );
}
