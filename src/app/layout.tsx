import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProviders } from '@/components/providers/AppProviders';
import { AppShell } from '@/components/app-shell/AppShell';
import { LayoutDirLang } from '@/components/layout/LayoutDirLang';
import {
  buildLanguageDirBootstrapScript,
  getDefaultLanguage,
  languageToDir,
} from '@/gradian-ui/shared/utils/language-utils';

export const metadata: Metadata = {
  title: 'Gradian Form Builder',
  description: 'Standalone form builder extracted from gradian-app',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

/** Mirrors gradian-app's root layout (language/dir + theme bootstrap, Estedad font). */
export default function RootLayout({ children }: LayoutProps<'/'>) {
  const defaultLanguage = getDefaultLanguage();
  const defaultDir = languageToDir(defaultLanguage);

  return (
    <html lang={defaultLanguage} dir={defaultDir} suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/fonts/estedad/estedad.css" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');var d=document.documentElement;d.classList.remove('light','dark');if(t==='dark'){d.classList.add('dark');d.style.colorScheme='dark';}else{d.classList.add('light');d.style.colorScheme='light';if(t==='system'){try{localStorage.setItem('theme','light')}catch(_s){}}} }catch(e){}})();`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: buildLanguageDirBootstrapScript(defaultLanguage),
          }}
        />
      </head>
      <body className="font-estedad antialiased" suppressHydrationWarning>
        <LayoutDirLang />
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
