import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useGetTimeBalance, useUpdateTimeBalance, useRecordPaymentTransaction, useGetIcpToUsdRate, useGetTimeCreditHistory, useGetPaymentConfig, useGetDailyCost, useGetCallerUserProfile } from '../hooks/useQueries';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Coins, Clock, Wallet, Shield, DollarSign, History, Gift } from 'lucide-react';
import { toast } from 'sonner';

interface TimeCreditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function TimeCreditModal({ isOpen, onClose }: TimeCreditModalProps) {
  const { t } = useLanguage();
  const { data: currentBalance = BigInt(0) } = useGetTimeBalance();
  const { data: dailyCost = 0 } = useGetDailyCost();
  const { data: icpToUsdRate, isLoading: isLoadingRate } = useGetIcpToUsdRate();
  const { data: timeCreditHistory = [], isLoading: isLoadingHistory } = useGetTimeCreditHistory();
  const { data: paymentConfig } = useGetPaymentConfig();
  const { data: userProfile } = useGetCallerUserProfile();
  const updateTimeBalance = useUpdateTimeBalance();
  const recordTransaction = useRecordPaymentTransaction();
  
  const [days, setDays] = useState<string>('30');
  const [isProcessing, setIsProcessing] = useState(false);

  // Get ICP per day from payment config, fallback to 0.001
  const ICP_PER_DAY = paymentConfig?.icpPerDay || 0.001;

  const calculateIcpAmount = (numDays: number): number => {
    return numDays * ICP_PER_DAY;
  };

  const calculateUsdAmount = (icpAmount: number): number | null => {
    if (!icpToUsdRate || icpToUsdRate <= 0) return null;
    return icpAmount * icpToUsdRate;
  };

  const daysNumber = parseInt(days) || 0;
  const icpAmount = calculateIcpAmount(daysNumber);
  const usdAmount = calculateUsdAmount(icpAmount);
  const newBalance = Number(currentBalance) + daysNumber;

  // Calculate preview end date for the purchase
  const calculatePreviewEndDate = (): string => {
    if (!userProfile) return '';
    
    const lastBalanceUpdateMs = Number(userProfile.lastBalanceUpdate) / 1000000;
    const totalDays = Number(userProfile.timeBalance) + daysNumber;
    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    
    const endDateMs = lastBalanceUpdateMs + (totalDays * millisecondsPerDay);
    const endDate = new Date(endDateMs);
    
    return endDate.toLocaleString(t('common.locale'), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const handlePurchase = async () => {
    if (daysNumber < 1) {
      toast.error(t('timeCredit.minimumDays'));
      return;
    }

    if (isNaN(daysNumber)) {
      toast.error(t('timeCredit.invalidDays'));
      return;
    }

    setIsProcessing(true);

    try {
      // Simulate ICP Ledger payment
      const transactionId = `tc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const ledgerHash = `ledger-${Date.now()}-${Math.random().toString(36).substr(2, 16)}`;
      
      // Record the transaction
      await recordTransaction.mutateAsync({
        transactionId,
        projectId: 'time-credit',
        icpAmount: icpAmount,
        projectDurationDays: BigInt(daysNumber),
        paymentDate: BigInt(Date.now() * 1000000),
        transactionStatus: 'confirmed',
        ledgerTransactionHash: ledgerHash,
      });

      // Update the time balance
      await updateTimeBalance.mutateAsync(BigInt(newBalance));

      toast.success(t('timeCredit.successMessage'));
      onClose();
      setDays('30');
    } catch (error) {
      console.error('Time credit purchase error:', error);
      toast.error(t('timeCredit.errorMessage'));
    } finally {
      setIsProcessing(false);
    }
  };

  const formatDate = (timestamp: bigint): string => {
    return new Date(Number(timestamp / BigInt(1000000))).toLocaleString(t('common.locale'), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Coins className="h-5 w-5 text-primary" />
            <span>{t('timeCredit.title')}</span>
          </DialogTitle>
          <DialogDescription>
            {t('timeCredit.description')}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="purchase" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="purchase">
              <Coins className="h-4 w-4 mr-2" />
              {t('timeCredit.topUp')}
            </TabsTrigger>
            <TabsTrigger value="history">
              <History className="h-4 w-4 mr-2" />
              {t('timeCredit.purchaseHistory')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="purchase" className="space-y-6 py-4">
            {/* Current Balance */}
            <Card className="bg-gradient-to-br from-primary/5 to-accent/5">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <span className="text-sm font-medium">{t('timeCredit.currentBalance')}</span>
                  </div>
                  <div className="text-2xl font-bold text-primary">
                    {Number(currentBalance)} {t('timeCredit.days')}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Fixed Daily Rate Info */}
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900">
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Coins className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      <span className="text-sm font-medium">{t('timeCredit.fixedDailyRate')}</span>
                    </div>
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {dailyCost.toFixed(3)} ICP/{t('common.day')}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Days Input */}
            <div className="space-y-2">
              <Label htmlFor="days">{t('timeCredit.daysInput')}</Label>
              <Input
                id="days"
                type="number"
                min="1"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                placeholder={t('timeCredit.daysPlaceholder')}
                disabled={isProcessing}
              />
            </div>

            {/* Cost Breakdown */}
            <div className="space-y-3 rounded-lg border p-4 bg-muted/30">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('timeCredit.costPerDay')}</span>
                <span className="font-medium">{ICP_PER_DAY.toFixed(3)} ICP</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('timeCredit.daysInput')}</span>
                <span className="font-medium">{daysNumber} {t('timeCredit.days')}</span>
              </div>
              <div className="border-t pt-3 flex justify-between">
                <span className="font-semibold">{t('timeCredit.totalCost')}</span>
                <span className="text-lg font-bold text-primary">
                  {icpAmount.toFixed(3)} ICP
                </span>
              </div>
              
              {/* USD Equivalent */}
              {isLoadingRate ? (
                <div className="border-t pt-3 flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center space-x-1">
                    <DollarSign className="h-3 w-3" />
                    <span>{t('timeCredit.usdEquivalent')}</span>
                  </span>
                  <span className="text-muted-foreground">{t('timeCredit.calculating')}</span>
                </div>
              ) : usdAmount !== null ? (
                <div className="border-t pt-3 flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center space-x-1">
                    <DollarSign className="h-3 w-3" />
                    <span>{t('timeCredit.usdEquivalent')}</span>
                  </span>
                  <span className="font-medium text-green-600">
                    ≈ ${usdAmount.toFixed(3)} USD
                  </span>
                </div>
              ) : (
                <div className="border-t pt-3 flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center space-x-1">
                    <DollarSign className="h-3 w-3" />
                    <span>{t('timeCredit.usdEquivalent')}</span>
                  </span>
                  <span className="text-muted-foreground text-xs">{t('timeCredit.rateUnavailable')}</span>
                </div>
              )}
              
              <div className="border-t pt-3 flex justify-between text-sm">
                <span className="text-muted-foreground">{t('timeCredit.newBalance')}</span>
                <span className="font-medium text-green-600">
                  {newBalance} {t('timeCredit.days')}
                </span>
              </div>

              {/* Preview End Date */}
              {userProfile && daysNumber > 0 && (
                <div className="border-t pt-3 flex flex-col space-y-1 text-sm">
                  <span className="text-muted-foreground font-medium">Enddatum nach Aufladung:</span>
                  <span className="font-semibold text-primary">
                    {calculatePreviewEndDate()}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    (Exakt 24 Stunden pro Tag ab Zahlungszeitpunkt)
                  </span>
                </div>
              )}
            </div>

            {/* Payment Info */}
            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center space-x-2">
                <Wallet className="h-3 w-3" />
                <span>{t('timeCredit.walletInfo')}: {t('timeCredit.walletDescription')}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Shield className="h-3 w-3" />
                <span>{t('timeCredit.ledgerInfo')}: {t('timeCredit.ledgerDescription')}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={onClose}
                disabled={isProcessing}
                className="flex-1"
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={handlePurchase}
                disabled={isProcessing || daysNumber < 1}
                className="flex-1"
              >
                {isProcessing ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {t('timeCredit.processing')}
                  </>
                ) : (
                  <>
                    <Coins className="h-4 w-4 mr-2" />
                    {t('timeCredit.purchaseNow')}
                  </>
                )}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="history" className="space-y-4 py-4">
            {isLoadingHistory ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : timeCreditHistory.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t('timeCredit.noPurchases')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.paymentDate')}</TableHead>
                      <TableHead>{t('timeCredit.description')}</TableHead>
                      <TableHead>{t('admin.payer')}</TableHead>
                      <TableHead>{t('admin.durationDays')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {timeCreditHistory.map((entry, index) => (
                      <TableRow key={`${entry.date}-${index}`}>
                        <TableCell className="text-sm">
                          {formatDate(entry.date)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {entry.isWelcomeCredit && (
                              <Gift className="h-4 w-4 text-green-600" />
                            )}
                            <span className="font-medium">{entry.description}</span>
                            {entry.isWelcomeCredit && (
                              <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
                                Startguthaben
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {entry.userName || '-'}
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-green-600">
                            +{Number(entry.amount)} {t('common.days')}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
