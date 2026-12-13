import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { CategoriesMainScreen } from '@/domains/categories/screens/main';

const categoriesSearchSchema = z.object({
  section: z.enum(['manage', 'types', 'mapping']).optional(),
});

export const Route = createFileRoute('/(auth)/categories/')({
  component: CategoriesMainScreen,
  validateSearch: categoriesSearchSchema,
});
