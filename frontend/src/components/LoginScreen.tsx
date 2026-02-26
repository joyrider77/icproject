import React from 'react';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, BarChart3, Heart, Target, TrendingUp, Table, Shield, Globe, Zap, Lock, UserCheck, Languages, Blocks, CheckCircle2, Coins } from 'lucide-react';
import LanguageSelector from './LanguageSelector';

export default function LoginScreen() {
  const { login, loginStatus } = useInternetIdentity();
  const { t } = useLanguage();

  const isLoggingIn = loginStatus === 'logging-in';

  // Always get the current year dynamically
  const getCurrentYear = () => new Date().getFullYear();

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5 relative">
      {/* Background Image - Only on Homepage */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-[0.03] pointer-events-none"
        style={{ 
          backgroundImage: 'url(/assets/generated/homepage-background-light.dim_1920x1080.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />
      
      {/* Content with relative positioning to appear above background */}
      <div className="relative z-10">
        {/* Header with Login Button */}
        <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
            <div className="flex items-center gap-4">
              <img 
                src="/assets/Projektplanungstool.png.jpg" 
                alt="icProject Logo" 
                className="h-8 w-8 object-contain"
              />
              <h1 className="text-2xl font-bold text-foreground">{t('app.title')}</h1>
            </div>
            <div className="flex items-center gap-4">
              <LanguageSelector />
              <Button 
                onClick={login}
                disabled={isLoggingIn}
                className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
              >
                {isLoggingIn ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {t('login.loading')}
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 mr-2" />
                    {t('login.button')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-8">
          {/* Hero Section */}
          <div className="text-center mb-16">
            <div className="flex items-center justify-center mb-8">
              <div className="relative">
                <img 
                  src="/assets/Projektplanungstool.png.jpg" 
                  alt="icProject Logo" 
                  className="h-20 w-20 object-contain"
                />
                <div className="absolute -top-2 -right-2">
                  <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-200">
                    <Blocks className="h-3 w-3 mr-1" />
                    ICP
                  </Badge>
                </div>
              </div>
            </div>
            <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-primary to-accent bg-clip-text">
              {t('app.title')}
            </h1>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-8">
              {t('app.description')}
            </p>
            
            {/* Key Benefits */}
            <div className="flex flex-wrap justify-center gap-3 mb-8">
              <Badge variant="outline" className="px-4 py-2 text-sm">
                <Shield className="h-4 w-4 mr-2 text-blue-600" />
                {t('homepage.benefits.blockchainSecurity')}
              </Badge>
              <Badge variant="outline" className="px-4 py-2 text-sm">
                <Users className="h-4 w-4 mr-2 text-green-600" />
                {t('homepage.benefits.teamCollaboration')}
              </Badge>
              <Badge variant="outline" className="px-4 py-2 text-sm">
                <Globe className="h-4 w-4 mr-2 text-purple-600" />
                {t('homepage.benefits.multilingual')}
              </Badge>
              <Badge variant="outline" className="px-4 py-2 text-sm">
                <UserCheck className="h-4 w-4 mr-2 text-orange-600" />
                {t('homepage.benefits.internetIdentity')}
              </Badge>
            </div>
          </div>

          {/* New Features Highlight */}
          <div className="mb-16">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-foreground mb-4">
                {t('homepage.newFeatures.title')}
              </h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                {t('homepage.newFeatures.subtitle')}
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
              {/* Collaboration Feature */}
              <Card className="border-0 shadow-lg bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                <CardHeader className="text-center pb-4">
                  <div className="bg-green-100 dark:bg-green-900/30 p-4 rounded-xl w-fit mx-auto mb-4">
                    <img 
                      src="/assets/generated/collaboration-feature-icon.png" 
                      alt="Collaboration Icon" 
                      className="h-12 w-12 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement)!.style.display = 'block';
                      }}
                    />
                    <Users className="h-12 w-12 text-green-600 hidden" />
                  </div>
                  <CardTitle className="text-lg text-green-800 dark:text-green-200">
                    {t('homepage.features.collaboration.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center text-green-700 dark:text-green-300">
                    {t('homepage.features.collaboration.description')}
                  </CardDescription>
                  <div className="mt-4 flex justify-center">
                    <Badge variant="secondary" className="bg-green-200 text-green-800 border-green-300">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      {t('homepage.features.collaboration.badge')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Multilingual Feature */}
              <Card className="border-0 shadow-lg bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-950/20 dark:to-violet-950/20 hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                <CardHeader className="text-center pb-4">
                  <div className="bg-purple-100 dark:bg-purple-900/30 p-4 rounded-xl w-fit mx-auto mb-4">
                    <img 
                      src="/assets/generated/multilingual-feature-icon.png" 
                      alt="Multilingual Icon" 
                      className="h-12 w-12 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement)!.style.display = 'block';
                      }}
                    />
                    <Languages className="h-12 w-12 text-purple-600 hidden" />
                  </div>
                  <CardTitle className="text-lg text-purple-800 dark:text-purple-200">
                    {t('homepage.features.multilingual.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center text-purple-700 dark:text-purple-300">
                    {t('homepage.features.multilingual.description')}
                  </CardDescription>
                  <div className="mt-4 flex justify-center">
                    <Badge variant="secondary" className="bg-purple-200 text-purple-800 border-purple-300">
                      <Globe className="h-3 w-3 mr-1" />
                      {t('homepage.features.multilingual.badge')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Blockchain Security Feature */}
              <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                <CardHeader className="text-center pb-4">
                  <div className="bg-blue-100 dark:bg-blue-900/30 p-4 rounded-xl w-fit mx-auto mb-4">
                    <img 
                      src="/assets/generated/blockchain-security-icon.png" 
                      alt="Blockchain Security Icon" 
                      className="h-12 w-12 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement)!.style.display = 'block';
                      }}
                    />
                    <Shield className="h-12 w-12 text-blue-600 hidden" />
                  </div>
                  <CardTitle className="text-lg text-blue-800 dark:text-blue-200">
                    {t('homepage.features.blockchain.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center text-blue-700 dark:text-blue-300">
                    {t('homepage.features.blockchain.description')}
                  </CardDescription>
                  <div className="mt-4 flex justify-center">
                    <Badge variant="secondary" className="bg-blue-200 text-blue-800 border-blue-300">
                      <Blocks className="h-3 w-3 mr-1" />
                      {t('homepage.features.blockchain.badge')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Internet Identity Feature */}
              <Card className="border-0 shadow-lg bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20 hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                <CardHeader className="text-center pb-4">
                  <div className="bg-orange-100 dark:bg-orange-900/30 p-4 rounded-xl w-fit mx-auto mb-4">
                    <img 
                      src="/assets/generated/internet-identity-icon.png" 
                      alt="Internet Identity Icon" 
                      className="h-12 w-12 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement)!.style.display = 'block';
                      }}
                    />
                    <UserCheck className="h-12 w-12 text-orange-600 hidden" />
                  </div>
                  <CardTitle className="text-lg text-orange-800 dark:text-orange-200">
                    {t('homepage.features.internetIdentity.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center text-orange-700 dark:text-orange-300">
                    {t('homepage.features.internetIdentity.description')}
                  </CardDescription>
                  <div className="mt-4 flex justify-center">
                    <Badge variant="secondary" className="bg-orange-200 text-orange-800 border-orange-300">
                      <Lock className="h-3 w-3 mr-1" />
                      {t('homepage.features.internetIdentity.badge')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Time Credit Feature Card */}
            <div className="max-w-2xl mx-auto mb-12">
              <Card className="border-0 shadow-lg bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center pb-4">
                  <div className="bg-amber-100 dark:bg-amber-900/30 p-4 rounded-xl w-fit mx-auto mb-4">
                    <img 
                      src="/assets/generated/time-credit-icon-transparent.dim_64x64.png" 
                      alt="Time Credit Icon" 
                      className="h-16 w-16 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement)!.style.display = 'block';
                      }}
                    />
                    <Coins className="h-16 w-16 text-amber-600 hidden" />
                  </div>
                  <CardTitle className="text-2xl text-amber-800 dark:text-amber-200">
                    {t('homepage.features.icpPayment.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center text-lg text-amber-700 dark:text-amber-300 mb-4">
                    {t('homepage.features.icpPayment.description')}
                  </CardDescription>
                  <div className="flex justify-center">
                    <Badge variant="secondary" className="bg-amber-200 text-amber-800 border-amber-300 text-sm px-4 py-2">
                      <Coins className="h-4 w-4 mr-1" />
                      {t('homepage.features.icpPayment.badge')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Core Features */}
          <div className="mb-16">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-foreground mb-4">
                {t('homepage.coreFeatures.title')}
              </h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                {t('homepage.coreFeatures.subtitle')}
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-chart-1/10 p-3 rounded-xl w-fit mx-auto mb-4">
                    <BarChart3 className="h-8 w-8 text-chart-1" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.gantt.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.gantt.description')}
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-chart-2/10 p-3 rounded-xl w-fit mx-auto mb-4">
                    <Users className="h-8 w-8 text-chart-2" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.taskGroups.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.taskGroups.description')}
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-chart-3/10 p-3 rounded-xl w-fit mx-auto mb-4">
                    <Target className="h-8 w-8 text-chart-3" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.milestones.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.milestones.description')}
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-chart-4/10 p-3 rounded-xl w-fit mx-auto mb-4">
                    <TrendingUp className="h-8 w-8 text-chart-4" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.criticalPath.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.criticalPath.description')}
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-chart-5/10 p-3 rounded-xl w-fit mx-auto mb-4">
                    <Table className="h-8 w-8 text-chart-5" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.editableTable.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.editableTable.description')}
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg bg-card/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
                <CardHeader className="text-center">
                  <div className="bg-indigo-100 dark:bg-indigo-900/30 p-3 rounded-xl w-fit mx-auto mb-4">
                    <Zap className="h-8 w-8 text-indigo-600" />
                  </div>
                  <CardTitle className="text-lg">{t('homepage.coreFeatures.performance.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-center">
                    {t('homepage.coreFeatures.performance.description')}
                  </CardDescription>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Login Section */}
          <div className="max-w-md mx-auto">
            <Card className="border-0 shadow-2xl bg-card/90 backdrop-blur-sm">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{t('login.title')}</CardTitle>
                <CardDescription>
                  {t('login.description')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Button
                  onClick={login}
                  disabled={isLoggingIn}
                  className="w-full h-12 text-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 transition-all duration-300"
                  size="lg"
                >
                  {isLoggingIn ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      {t('login.loading')}
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-5 w-5 mr-2" />
                      {t('login.button')}
                    </>
                  )}
                </Button>
                
                <div className="text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    {t('login.security')}
                  </p>
                  <div className="flex justify-center items-center space-x-2 text-xs text-muted-foreground">
                    <Shield className="h-3 w-3" />
                    <span>{t('footer.decentralized')}</span>
                    <span>•</span>
                    <Lock className="h-3 w-3" />
                    <span>{t('footer.secure')}</span>
                    <span>•</span>
                    <Blocks className="h-3 w-3" />
                    <span>Blockchain</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <footer className="text-center mt-16 text-sm text-muted-foreground space-y-2">
            <div className="flex items-center justify-center space-x-2">
              <span>© {getCurrentYear()}.</span>
              <span>{t('footer.builtWith')}</span>
              <Heart className="inline h-4 w-4 text-red-500" />
              <span>{t('footer.using')}</span>
              <a href="https://caffeine.ai" className="text-primary hover:underline font-medium">
                caffeine.ai
              </a>
              <span>{t('footer.by')} j_marques</span>
            </div>
            <div className="flex items-center justify-center space-x-4 text-xs">
              <span className="flex items-center space-x-1">
                <Blocks className="h-3 w-3" />
                <span>Powered by Internet Computer</span>
              </span>
              <span>•</span>
              <span className="flex items-center space-x-1">
                <Shield className="h-3 w-3" />
                <span>{t('footer.blockchainSecured')}</span>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
