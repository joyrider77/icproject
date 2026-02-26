import React, { useState, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useGetPaymentConfig, useUpdatePaymentConfig, useGetAllPaymentTransactions, useIsAdmin } from '../hooks/useQueries';
import { useActor } from '../hooks/useActor';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Settings, DollarSign, AlertCircle, Save, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

interface AdminPanelProps {
  onBack: () => void;
}

export default function AdminPanel({ onBack }: AdminPanelProps) {
  const { t } = useLanguage();
  const { actor } = useActor();
  const { data: isAdmin, isLoading: isAdminLoading } = useIsAdmin();
  const { data: paymentConfig, isLoading: configLoading } = useGetPaymentConfig();
  const { data: transactions = [], isLoading: transactionsLoading } = useGetAllPaymentTransactions();
  const updateConfig = useUpdatePaymentConfig();

  const [recipientWallet, setRecipientWallet] = useState('');
  const [icpPerDay, setIcpPerDay] = useState('');
  const [validationParams, setValidationParams] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Fetch user profiles for payer names
  const [payerNames, setPayerNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (paymentConfig) {
      setRecipientWallet(paymentConfig.recipientWallet);
      setIcpPerDay(paymentConfig.icpPerDay.toString());
      setValidationParams(paymentConfig.validationParams);
    }
  }, [paymentConfig]);

  // Fetch payer names for all transactions
  useEffect(() => {
    const fetchPayerNames = async () => {
      if (!actor || transactions.length === 0) return;
      
      const names: Record<string, string> = {};
      
      // Fetch all unique payer profiles
      const uniquePayers = Array.from(new Set(transactions.map(t => t.payer.toString())));
      
      await Promise.all(
        uniquePayers.map(async (payerKey) => {
          try {
            const profile = await actor.getUserProfile(transactions.find(t => t.payer.toString() === payerKey)!.payer);
            names[payerKey] = profile?.name || payerKey.substring(0, 10) + '...';
          } catch {
            names[payerKey] = payerKey.substring(0, 10) + '...';
          }
        })
      );
      
      setPayerNames(names);
    };

    fetchPayerNames();
  }, [actor, transactions]);

  const handleSaveConfig = async () => {
    try {
      const icpPerDayFloat = parseFloat(icpPerDay);
      if (isNaN(icpPerDayFloat) || icpPerDayFloat <= 0) {
        toast.error(t('admin.invalidIcpPerDay'));
        return;
      }
      
      await updateConfig.mutateAsync({
        icpPerDay: icpPerDayFloat,
        recipientWallet,
        validationParams,
      });
      setIsEditing(false);
      toast.success(t('admin.configSaved'));
    } catch (error) {
      toast.error(t('admin.configSaveError'));
    }
  };

  const formatDate = (timestamp: bigint): string => {
    return new Date(Number(timestamp / BigInt(1000000))).toLocaleString();
  };

  const formatIcpAmount = (amount: number): string => {
    return `${amount.toFixed(3)} ICP`;
  };

  const getPayerName = (payerPrincipal: string): string => {
    return payerNames[payerPrincipal] || payerPrincipal.substring(0, 10) + '...';
  };

  const isWelcomeCredit = (transaction: any): boolean => {
    return transaction.transactionId === 'welcome_credit' || transaction.projectId === 'welcome_credit';
  };

  if (isAdminLoading || configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t('admin.accessDenied')}</AlertTitle>
          <AlertDescription>
            {t('admin.accessDeniedDescription')}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="h-5 w-5 mr-2" />
              {t('common.back')}
            </Button>
            <h1 className="text-2xl font-bold text-foreground">{t('admin.title')}</h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        {/* Payment Configuration */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  {t('admin.paymentConfig')}
                </CardTitle>
                <CardDescription>{t('admin.paymentConfigDescription')}</CardDescription>
              </div>
              {!isEditing && (
                <Button onClick={() => setIsEditing(true)}>
                  {t('common.edit')}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recipientWallet">{t('admin.recipientWallet')}</Label>
              <Input
                id="recipientWallet"
                value={recipientWallet}
                onChange={(e) => setRecipientWallet(e.target.value)}
                disabled={!isEditing}
                placeholder={t('admin.recipientWalletPlaceholder')}
              />
              <p className="text-sm text-muted-foreground">
                {t('admin.recipientWalletDescription')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="icpPerDay">{t('admin.icpPerDay')}</Label>
              <Input
                id="icpPerDay"
                type="number"
                step="0.001"
                min="0"
                value={icpPerDay}
                onChange={(e) => setIcpPerDay(e.target.value)}
                disabled={!isEditing}
                placeholder="0.001"
              />
              <p className="text-sm text-muted-foreground">
                {t('admin.icpPerDayDescription')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="validationParams">{t('admin.validationParams')}</Label>
              <Input
                id="validationParams"
                value={validationParams}
                onChange={(e) => setValidationParams(e.target.value)}
                disabled={!isEditing}
                placeholder={t('admin.validationParamsPlaceholder')}
              />
              <p className="text-sm text-muted-foreground">
                {t('admin.validationParamsDescription')}
              </p>
            </div>

            {isEditing && (
              <div className="flex gap-2 pt-4">
                <Button onClick={handleSaveConfig} disabled={updateConfig.isPending}>
                  <Save className="h-4 w-4 mr-2" />
                  {updateConfig.isPending ? t('common.saving') : t('common.save')}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    if (paymentConfig) {
                      setRecipientWallet(paymentConfig.recipientWallet);
                      setIcpPerDay(paymentConfig.icpPerDay.toString());
                      setValidationParams(paymentConfig.validationParams);
                    }
                  }}
                >
                  {t('common.cancel')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment Transactions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              {t('admin.paymentTransactions')}
            </CardTitle>
            <CardDescription>{t('admin.paymentTransactionsDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {transactionsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t('admin.noTransactions')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.transactionId')}</TableHead>
                      <TableHead>{t('admin.payer')}</TableHead>
                      <TableHead>{t('admin.projectId')}</TableHead>
                      <TableHead>{t('admin.icpAmount')}</TableHead>
                      <TableHead>{t('admin.usdAmount')}</TableHead>
                      <TableHead>{t('admin.durationDays')}</TableHead>
                      <TableHead>{t('admin.paymentDate')}</TableHead>
                      <TableHead>{t('admin.status')}</TableHead>
                      <TableHead>{t('admin.transactionHash')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((transaction) => (
                      <TableRow key={transaction.transactionId}>
                        <TableCell className="font-mono text-xs">
                          {isWelcomeCredit(transaction) ? (
                            <Badge variant="secondary">Startguthaben</Badge>
                          ) : (
                            transaction.transactionId.substring(0, 8) + '...'
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {getPayerName(transaction.payer.toString())}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {isWelcomeCredit(transaction) ? (
                            <Badge variant="secondary">Willkommensbonus</Badge>
                          ) : (
                            transaction.projectId.substring(0, 8) + '...'
                          )}
                        </TableCell>
                        <TableCell>{formatIcpAmount(transaction.icpAmount)}</TableCell>
                        <TableCell className="text-green-600">
                          ${(transaction.icpAmount * 10).toFixed(2)}
                        </TableCell>
                        <TableCell>{Number(transaction.projectDurationDays)} {t('common.days')}</TableCell>
                        <TableCell>{formatDate(transaction.paymentDate)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              transaction.transactionStatus === 'confirmed' || transaction.transactionStatus === 'completed'
                                ? 'default'
                                : transaction.transactionStatus === 'pending'
                                ? 'secondary'
                                : 'destructive'
                            }
                          >
                            {transaction.transactionStatus}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {isWelcomeCredit(transaction) ? (
                            '-'
                          ) : (
                            transaction.ledgerTransactionHash.substring(0, 10) + '...'
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
