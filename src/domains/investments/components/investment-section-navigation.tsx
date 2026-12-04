import { useNavigate } from '@tanstack/react-router';
import { Tabs, TabsList, TabsTrigger } from '@/domains/ui-system/components/tabs';
import { useInvestmentSectionContent } from '@/domains/investments/hooks/use-investment-section-content';
import { useInvestments } from '@/domains/investments/hooks/use-investments';
import { Route } from '@/routes/(auth)/investments/index';

export const InvestmentSectionNavigation = () => {
  const navigate = useNavigate();
  const { currentSection } = useInvestmentSectionContent();
  const { investment } = Route.useSearch();
  // The drill-down tab is URL-driven; the name comes from the cached investments list
  const { data } = useInvestments();
  const individualName =
    data?.data.find(portfolio => portfolio.investment.id === investment)?.investment.name ??
    'Investment';

  const handleSectionChange = (value: string) => {
    void navigate({
      to: '/investments',
      // Keep the reporting period and the selected investment; pagination is per-section
      search: ((prev: Record<string, unknown>) => {
        const { page: _page, ...rest } = prev;
        return { ...rest, section: value };
      }) as never,
    });
  };

  return (
    <Tabs value={currentSection} onValueChange={handleSectionChange}>
      <TabsList>
        <TabsTrigger value="overview">Portfolio Overview</TabsTrigger>
        <TabsTrigger value="accounts">Investment Accounts</TabsTrigger>
        <TabsTrigger value="history">Balance History</TabsTrigger>
        <TabsTrigger value="data-input">Data Input</TabsTrigger>
        {investment && <TabsTrigger value="individual">{individualName}</TabsTrigger>}
      </TabsList>
    </Tabs>
  );
};