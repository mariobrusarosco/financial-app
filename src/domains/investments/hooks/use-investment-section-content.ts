import { useSearch } from '@tanstack/react-router';

export type T_InvestmentSection = 'overview' | 'history' | 'data-input' | 'individual';

export const useInvestmentSectionContent = () => {
  const search = useSearch({ from: '/(auth)/investments/' });
  // 'accounts' is a legacy alias: the tab is retired and account management
  // lives in the Accounts domain, so old links land on the overview
  const rawSection = search.section || 'overview';
  const currentSection = (
    rawSection === 'accounts' ? 'overview' : rawSection
  ) as T_InvestmentSection;

  const getSectionContent = () => {
    if (currentSection === 'history') {
      return {
        type: 'history' as const,
        props: {
          title: 'All Investments Balance History',
          description: 'Complete history of all your investment balances and movements',
        },
      };
    }

    if (currentSection === 'data-input') {
      return {
        type: 'data-input' as const,
        props: {},
      };
    }

    // Without an investment in the URL (e.g. a stale deep-link) the detail view
    // has nothing to show, so it falls back to the overview
    if (currentSection === 'individual' && search.investment) {
      return {
        type: 'individual' as const,
        props: {
          investmentId: search.investment,
        },
      };
    }

    return {
      type: 'overview' as const,
      props: {},
    };
  };

  return {
    currentSection,
    sectionContent: getSectionContent(),
  };
};
