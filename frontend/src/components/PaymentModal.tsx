import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useLanguage } from '../contexts/LanguageContext';
import { useGetPaymentConfig, useRecordPaymentTransaction } from '../hooks/useQueries';
import { Coins, Calendar, CreditCard, Shield, Info } from 'lucide-react';
import { toast } from 'sonner';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectData: {
    name: string;
    startDate: Date;
    endDate: Date;
  };
  onPaymentSuccess: (transactionId: string, icpAmount: number) => void;
}

export default function PaymentModal({ isOpen, onClose, projectData, onPaymentSuccess }: PaymentModalProps) {
  const { t } = useLanguage();
  const { data: paymentConfig } = useGetPaymentConfig();
  const recordPayment = useRecordPaymentTransaction();
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [projectDurationDays, setProjectDurationDays] = useState(0);
  const [totalIcpAmount, setTotalIcpAmount] = useState(0);

  // Calculate project duration in days
  useEffect(() => {
    if (projectData.startDate && projectData.endDate) {
      const durationMs = projectData.endDate.getTime() - projectData.startDate.getTime();
      const days = Math.ceil(durationMs / (1000 * 60 * 60 * 24));
      setProjectDurationDays(days);
      
      // Calculate ICP amount based on duration
      if (paymentConfig) {
        const amount = Number(paymentConfig.icpPerDay) * days;
        setTotalIcpAmount(amount);
      }
    }
  }, [projectData.startDate, projectData.endDate, paymentConfig]);

  const handlePayment = async () => {
    setIsProcessing(true);
    
    try {
      // Simulate payment processing
      // In a real implementation, this would interact with the ICP Ledger
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Generate a mock transaction ID
      const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const ledgerHash = `LEDGER-${Date.now()}-${Math.random().toString(36).substr(2, 16)}`;
      
      // Record the payment transaction
      await recordPayment.mutateAsync({
        transactionId,
        projectId: '', // Will be set after project creation
        icpAmount: totalIcpAmount,
        projectDurationDays: BigInt(projectDurationDays),
        paymentDate: BigInt(Date.now() * 1000000),
        transactionStatus: 'confirmed',
        ledgerTransactionHash: ledgerHash,
      });
      
      toast.success(t('payment.successMessage'));
      onPaymentSuccess(transactionId, totalIcpAmount);
      onClose();
    } catch (error) {
      console.error('Payment error:', error);
      toast.error(t('payment.errorMessage'));
    } finally {
      setIsProcessing(false);
    }
  };

  const icpPerDay = paymentConfig ? Number(paymentConfig.icpPerDay) : 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Coins className="h-5 w-5 text-primary" />
            <span>{t('payment.title')}</span>
          </DialogTitle>
          <DialogDescription>
            {t('payment.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Project Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{projectData.name}</CardTitle>
              <CardDescription>
                {projectData.startDate.toLocaleDateString()} - {projectData.endDate.toLocaleDateString()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Duration */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{t('payment.projectDuration')}</span>
                </div>
                <Badge variant="secondary" className="text-base">
                  {projectDurationDays} {t('payment.durationDays')}
                </Badge>
              </div>

              <Separator />

              {/* ICP Calculation */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{t('payment.icpPerDay')}</span>
                  <span className="font-mono">{icpPerDay.toFixed(3)} ICP</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{t('payment.durationDays')}</span>
                  <span className="font-mono">× {projectDurationDays}</span>
                </div>
                
                <Separator />
                
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{t('payment.totalAmount')}</span>
                  <div className="flex items-center space-x-2">
                    <Coins className="h-5 w-5 text-primary" />
                    <span className="text-2xl font-bold text-primary">
                      {totalIcpAmount.toFixed(3)} ICP
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Alert>
              <Shield className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <div className="font-semibold mb-1">{t('payment.walletInfo')}</div>
                {t('payment.walletDescription')}
              </AlertDescription>
            </Alert>
            
            <Alert>
              <CreditCard className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <div className="font-semibold mb-1">{t('payment.ledgerInfo')}</div>
                {t('payment.ledgerDescription')}
              </AlertDescription>
            </Alert>
          </div>

          {/* Info Alert */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-sm">
              {t('payment.confirmMessage')
                .replace('{amount}', totalIcpAmount.toFixed(3))
                .replace('{days}', projectDurationDays.toString())}
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isProcessing}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handlePayment}
            disabled={isProcessing || totalIcpAmount === 0}
          >
            {isProcessing ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                {t('payment.processing')}
              </>
            ) : (
              <>
                <Coins className="h-4 w-4 mr-2" />
                {t('payment.payNow')}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
