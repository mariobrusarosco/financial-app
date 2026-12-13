import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { SpendingMainScreen } from '@/domains/spending/screens/main';

const spendingSearchSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional()
    .catch(undefined),
  view: z.enum(['group', 'person']).optional().catch(undefined),
});

export const Route = createFileRoute('/(auth)/spending/')({
  component: SpendingMainScreen,
  validateSearch: spendingSearchSchema,
});
