import React, { useEffect, useState } from 'react';
import { useActor } from '../hooks/useActor';
import { useLanguage } from '../contexts/LanguageContext';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Gift, AlertTriangle } from 'lucide-react';

interface TimeCreditNotificationsProps {
  onTopUpClick: () => void;
}

export default function TimeCreditNotifications({ onTopUpClick }: TimeCreditNotificationsProps) {
  const { actor, isFetching } = useActor();
  const { t } = useLanguage();
  const [showWelcome, setShowWelcome] = useState(false);
  const [showLowBalance, setShowLowBalance] = useState(false);

  useEffect(() => {
    const checkNotifications = async () => {
      if (!actor || isFetching) return;

      try {
        // Check for welcome credit notification
        const shouldShowWelcome = await actor.shouldShowWelcomeCreditNotification();
        if (shouldShowWelcome) {
          setShowWelcome(true);
        }

        // Check for low balance notification
        const shouldShowLowBalance = await actor.shouldShowLowBalanceNotification();
        if (shouldShowLowBalance) {
          setShowLowBalance(true);
        }
      } catch (error) {
        console.error('Error checking notifications:', error);
      }
    };

    checkNotifications();
  }, [actor, isFetching]);

  const handleDismissWelcome = async () => {
    if (!actor) return;
    try {
      await actor.markWelcomeCreditNotificationAsShown();
      setShowWelcome(false);
    } catch (error) {
      console.error('Error dismissing welcome notification:', error);
    }
  };

  const handleDismissLowBalance = async () => {
    if (!actor) return;
    try {
      await actor.markLowBalanceNotificationAsShown();
      setShowLowBalance(false);
    } catch (error) {
      console.error('Error dismissing low balance notification:', error);
    }
  };

  return (
    <>
      {/* Welcome Credit Notification */}
      {showWelcome && (
        <Alert className="mb-6 border-primary bg-primary/5">
          <Gift className="h-4 w-4 text-primary" />
          <AlertTitle>{t('notification.welcome.title')}</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>{t('notification.welcome.message')}</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleDismissWelcome}
              className="ml-4"
            >
              {t('common.close')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Low Balance Notification */}
      {showLowBalance && (
        <Alert variant="destructive" className="mb-6">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t('notification.lowBalance.title')}</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>{t('notification.lowBalance.message')}</span>
            <div className="flex gap-2 ml-4">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onTopUpClick}
              >
                {t('timeCredit.topUp')}
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleDismissLowBalance}
              >
                {t('common.close')}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
