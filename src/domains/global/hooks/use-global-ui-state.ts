import { useNavigate } from '@tanstack/react-router';
import type { T_AccountType } from '@/domains/accounts/types/types-and-interfaces';

export const useGlobalUIState = () => {
  const navigate = useNavigate();

  const closeUI = () => {
    void navigate({ search: {} as never });
  };

  // Simple convenience methods - no complex state objects
  // Keeps the current search (e.g. the reporting period); accountType presets the form's type
  const openAccountCreate = (accountType?: T_AccountType) => {
    void navigate({
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        drawer: 'account-create',
        ...(accountType ? { accountType } : {}),
      })) as never,
    });
  };
  const openBrokerCreate = () => {
    void navigate({ search: { drawer: 'broker-create' } as never });
  };
  const openTransactionCreate = () => {
    void navigate({ search: { drawer: 'transaction-create' } as never });
  };
  const openCreditCardCreate = () => {
    void navigate({ search: { drawer: 'credit-card-create' } as never });
  };
  // Keeps the current search (e.g. the reporting period) so closing returns to the same view
  const openCreditCardEdit = (creditCardId: string) => {
    void navigate({
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        drawer: 'credit-card-edit',
        creditCardId,
      })) as never,
    });
  };
  return {
    closeUI,
    openAccountCreate,
    openBrokerCreate,
    openTransactionCreate,
    openCreditCardCreate,
    openCreditCardEdit,
  };
};
