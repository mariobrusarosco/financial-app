import { useSearch } from '@tanstack/react-router';

export type T_InvestmentSection = 'accounts' | 'overview' | 'history' | 'data-input' | 'individual';

export const useInvestmentSectionContent = () => {
  const search = useSearch({ from: '/(auth)/investments/' });
  const currentSection = (search.section || 'overview') as T_InvestmentSection;

  const getSectionContent = () => {
    switch (currentSection) {
      case 'accounts':
        return {
          type: 'accounts' as const,
          props: {},
        };
      case 'overview':
        return {
          type: 'overview' as const,
          props: {},
        };
      case 'history':
        return {
          type: 'history' as const,
          props: {
            title: 'All Investments Balance History',
            description: 'Complete history of all your investment balances and movements',
          },
        };
      case 'data-input':
        return {
          type: 'data-input' as const,
          props: {},
        };
      case 'individual':
        if (!search.investment) {
          // No investment in the URL (e.g. a stale deep-link): fall back to the overview
          return {
            type: 'overview' as const,
            props: {},
          };
        }
        return {
          type: 'individual' as const,
          props: {
            investmentId: search.investment,
          },
        };
      default:
        return {
          type: 'overview' as const,
          props: {},
        };
    }
  };

  return {
    currentSection,
    sectionContent: getSectionContent(),
  };
};