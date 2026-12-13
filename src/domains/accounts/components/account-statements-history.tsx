import { Currency } from '@/domains/ui-system/components/currency';
import { CardDescription, CardTitle } from '@/domains/ui-system/components/card';
import { Surface } from '@/domains/global/components/surface';
import { Button } from '@/domains/ui-system/components/button';
import { FileText, DollarSign, Download, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { GET_UPLOADED_STATEMENT_QUERY_KEY } from '@/domains/accounts/api/keys';
import { useAccountStatements } from '@/domains/accounts/hooks/use-account-statements';
import { I_AccountStatement } from '@/domains/accounts/api';

interface AccountStatementsHistoryProps {
  accountId: string;
}

export const AccountStatementsHistory = ({ accountId }: AccountStatementsHistoryProps) => {
  const { data: statements, isLoading: isLoadingStatements } = useAccountStatements(accountId);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // The upload tab reviews whatever statement is in this cache entry
  const openReview = (statement: I_AccountStatement) => {
    queryClient.setQueryData(GET_UPLOADED_STATEMENT_QUERY_KEY(accountId), statement);
    void navigate({ to: '/accounts/$slug/statements/upload', params: { slug: accountId } });
  };

  return (
    <Surface className="flex-1" data-ui="account-statements-history">
      <div>
        <CardTitle>Statement History</CardTitle>
        <CardDescription>Previously uploaded statements for this account</CardDescription>
      </div>
      <div className="space-y-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoadingStatements ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Loading statements...</p>
          </div>
        ) : statements && statements.length > 0 ? (
          <>
            {statements.map((statement: I_AccountStatement) => (
              <div
                key={statement.id}
                className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{statement.raw_statement.period}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(statement.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                      Upload
                    </span>
                    <Button variant="outline" size="sm">
                      <Download className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-3 w-3 text-muted-foreground" />
                    <span className="text-muted-foreground">Balance:</span>
                    <Currency
                      value={parseFloat(statement.raw_statement.balance)}
                      autoColor
                      variant="compact"
                    />
                  </div>
                </div>

                {statement.raw_statement.transactions &&
                  statement.raw_statement.transactions.length > 0 && (
                    <div className="mt-3 flex items-center gap-1 pt-3 border-t">
                      <span className="text-xs text-muted-foreground">
                        {statement.raw_statement.transactions.length} transactions
                      </span>
                      <RowsLeft statement={statement} onReview={() => openReview(statement)} />
                    </div>
                  )}
              </div>
            ))}

            {statements.length >= 5 && (
              <div className="text-center py-2">
                <p className="text-sm text-muted-foreground">
                  Showing recent {statements.length} statements
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No statements uploaded yet</h3>
            <p className="text-muted-foreground mb-4">
              Upload your first statement to start tracking your account history
            </p>
            <Button variant="outline">
              <Upload className="h-4 w-4 mr-2" />
              Upload Statement
            </Button>
          </div>
        )}
      </div>
    </Surface>
  );
};

const RowsLeft = ({
  statement,
  onReview,
}: {
  statement: I_AccountStatement;
  onReview: () => void;
}) => {
  const total = statement.raw_statement.transactions.length;
  const left = total - (statement.saved_row_count ?? total);
  if (left <= 0) return null;
  return (
    <>
      <span className="text-xs text-muted-foreground">
        · {left} {left === 1 ? 'row' : 'rows'} left to review
      </span>
      <Button variant="link" size="sm" className="ml-auto h-auto p-0 text-xs" onClick={onReview}>
        Review
      </Button>
    </>
  );
};
