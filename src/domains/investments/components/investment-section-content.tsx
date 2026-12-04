import { InvestmentsList } from '@/domains/investments/components/investments-list';
import { InvestmentBalanceTable } from '@/domains/investments/components/investment-balance-table';
import { InvestmentAccountsList } from '@/domains/investments/components/investment-accounts-list';
import { InvestmentDetail } from '@/domains/investments/components/investment-detail';
import { InvestmentDataInputScreen } from '@/domains/investments/screens/investment-data-input';
import { useInvestmentSectionContent } from '@/domains/investments/hooks/use-investment-section-content';

export const InvestmentSectionContent = () => {
  const { sectionContent } = useInvestmentSectionContent();

  const renderContent = () => {
    switch (sectionContent.type) {
      case 'accounts':
        return <InvestmentAccountsList />;

      case 'overview':
        return <InvestmentsList />;

      case 'history':
        return (
          <InvestmentBalanceTable
            title={sectionContent.props.title}
            description={sectionContent.props.description}
          />
        );

      case 'data-input':
        return <InvestmentDataInputScreen />;

      case 'individual':
        return <InvestmentDetail investmentId={sectionContent.props.investmentId} />;

      default:
        return <InvestmentsList />;
    }
  };

  return <div className="space-y-6">{renderContent()}</div>;
};