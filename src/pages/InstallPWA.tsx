import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Smartphone, CheckCircle } from "lucide-react";
import { toast } from "sonner";

export default function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    // Listen for install prompt
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Listen for app installed event
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      toast.success('აპლიკაცია წარმატებით დაინსტალირდა!');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      toast.success('აპლიკაცია ინსტალირდება...');
    }
    
    setDeferredPrompt(null);
    setIsInstallable(false);
  };

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isAndroid = /Android/.test(navigator.userAgent);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-primary/5 to-background">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Smartphone className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">დააინსტალირეთ TalentOS</CardTitle>
          <CardDescription>
            მიიღეთ სწრაფი წვდომა აპლიკაციაზე თქვენი ტელეფონიდან
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isInstalled ? (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <CheckCircle className="h-16 w-16 text-green-500" />
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">აპლიკაცია უკვე დაინსტალირებულია!</h3>
                <p className="text-muted-foreground">
                  იპოვეთ TalentOS თქვენი ტელეფონის მთავარ ეკრანზე
                </p>
              </div>
            </div>
          ) : (
            <>
              {isInstallable && !isIOS && (
                <Button onClick={handleInstall} className="w-full gap-2" size="lg">
                  <Download className="h-5 w-5" />
                  დააინსტალირეთ აპლიკაცია
                </Button>
              )}

              {isIOS && (
                <div className="space-y-4">
                  <h3 className="font-semibold">iPhone/iPad ინსტრუქცია:</h3>
                  <ol className="space-y-2 text-sm text-muted-foreground">
                    <li>1. დააჭირეთ გაზიარების ღილაკს (Share) <span className="inline-block">⬆️</span></li>
                    <li>2. აირჩიეთ "Add to Home Screen"</li>
                    <li>3. დააჭირეთ "Add"</li>
                    <li>4. აპლიკაცია გამოჩნდება თქვენს მთავარ ეკრანზე</li>
                  </ol>
                </div>
              )}

              {isAndroid && !isInstallable && (
                <div className="space-y-4">
                  <h3 className="font-semibold">Android ინსტრუქცია:</h3>
                  <ol className="space-y-2 text-sm text-muted-foreground">
                    <li>1. გახსენით ბრაუზერის მენიუ (⋮)</li>
                    <li>2. აირჩიეთ "Add to Home screen" ან "Install app"</li>
                    <li>3. დაადასტურეთ ინსტალაცია</li>
                    <li>4. აპლიკაცია გამოჩნდება თქვენს მთავარ ეკრანზე</li>
                  </ol>
                </div>
              )}

              <div className="border-t pt-4 space-y-2">
                <h4 className="font-semibold text-sm">რატომ უნდა დააინსტალიროთ?</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>✓ სწრაფი წვდომა მთავარი ეკრანიდან</li>
                  <li>✓ მუშაობს ოფლაინ რეჟიმშიც</li>
                  <li>✓ უკეთესი წარმადობა</li>
                  <li>✓ მობილურზე ოპტიმიზებული</li>
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
