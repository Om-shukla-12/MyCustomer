import { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Button, IconButton, StatusBadge, useOptionalToast } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import {
  ANDROID_APK_URL,
  ANDROID_APK_VERSION,
  DOWNLOAD_PAGE_URL,
  PRIVACY_POLICY_URL,
} from '@/constants/appLinks';
import Colors from '@/constants/Colors';
import { elevation, radius, spacing, tabularNums } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';
import { useThemeMode } from '@/contexts/ThemeContext';

type DemoTabKey = 'areas' | 'today' | 'business' | 'sales' | 'lic';

type CopyBundle = {
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  downloadApk: string;
  openWebApp: string;
  copyShareLink: string;
  copyUrl: string;
  copiedToast: string;
  directLinkTitle: string;
  metaVersion: string;
  metaPlatform: string;
  metaAccount: string;
  tryRealApp: string;
  demoCaption: string;
  stats: { value: string; label: string }[];
  featuresEyebrow: string;
  featuresTitle: string;
  featuresSubtitle: string;
  features: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[];
  shotsEyebrow: string;
  shotsTitle: string;
  shotsSubtitle: string;
  shots: { uri: string; label: string }[];
  howEyebrow: string;
  howTitle: string;
  howSubtitle: string;
  steps: { title: string; body: string }[];
  updateBanner: string;
  iosBanner: string;
  faqEyebrow: string;
  faqTitle: string;
  faqs: { q: string; a: string }[];
  ctaTitle: string;
  ctaSubtitle: string;
  footerCopy: string;
  navOpenApp: string;
  navGetApk: string;
  footerWebApp: string;
  footerPrivacy: string;
  footerSettings: string;
  footerSupport: string;
  demoHeaderBadge: string;
  demoNotice: string;
  demoTabLabels: Record<DemoTabKey, string>;
};

const COPY: Record<'en' | 'gu', CopyBundle> = {
  en: {
    eyebrow: 'Free • Offline-first • English & ગુજરાતી',
    heroTitle: 'Every customer, follow-up, sale, and LIC ledger in one calm app.',
    heroSubtitle:
      'Built for daily shopkeepers and field agents. Keep records private on your own device, get phone notification bar alerts on follow-up dates, send 1-tap WhatsApp or SMS reminders, and back up automatically to your own Google Drive.',
    downloadApk: 'Download Android APK',
    openWebApp: 'Open Web App',
    copyShareLink: 'Copy Share Link',
    copyUrl: 'Copy URL',
    copiedToast: 'Link copied to clipboard.',
    directLinkTitle: 'Permanent link for users & updates',
    metaVersion: `Version ${ANDROID_APK_VERSION}`,
    metaPlatform: 'Android APK & Web',
    metaAccount: 'No account required',
    tryRealApp: 'Try app →',
    demoCaption: 'Interactive preview — tap any bottom tab to explore.',
    stats: [
      { value: '5', label: 'Core Modules' },
      { value: '100%', label: 'Offline Ready' },
      { value: '₹0', label: 'Forever Free' },
      { value: 'EN / ગુ', label: 'Bilingual UI' },
    ],
    featuresEyebrow: 'All-in-One Field CRM',
    featuresTitle: 'Designed for fast, one-handed daily work.',
    featuresSubtitle:
      'No clutter, no cloud lock-in, no monthly fees. Warm sunlit-readable Light mode and calm Dark mode with crisp tabular ₹ figures.',
    features: [
      {
        icon: 'location-outline',
        title: 'Customers by Area & Today',
        body: 'Group village or city customers by location, search instantaneously, and run your daily visit route with 1-tap Call and WhatsApp.',
      },
      {
        icon: 'cube-outline',
        title: 'Product Sales, EMIs & Stock',
        body: 'Track serial numbers, guarantor details, payments, remaining dues in tabular ₹ format, and auto-sync stock between In Stock and Sold.',
      },
      {
        icon: 'notifications-outline',
        title: 'Phone Notification Bar Alerts',
        body: 'Schedule OS-level reminders at 8–11 AM on follow-up dates. Tap the notification to jump right into 1-tap WhatsApp or SMS.',
      },
      {
        icon: 'shield-checkmark-outline',
        title: 'LIC Policy & Ledger Tracker',
        body: 'Store policy numbers, installment counts, premiums, and payment history with accurate running balance tracking and CSV export.',
      },
      {
        icon: 'cloud-done-outline',
        title: 'Private Google Drive Backup',
        body: 'Every user connects their own Google Drive. Backups go into a hidden app folder with an optional daily evening auto-backup toggle.',
      },
      {
        icon: 'swap-horizontal-outline',
        title: 'CSV Import & Duplicate Finder',
        body: 'Bulk import customers, business contacts, or LIC policies safely with formula-safe exports, pre-import snapshots, and phone deduping.',
      },
    ],
    shotsEyebrow: 'Real App Screenshots',
    shotsTitle: 'Warm Light mode. Calm Dark mode.',
    shotsSubtitle: 'Tap any screenshot to inspect it full-size.',
    shots: [
      { uri: '/screenshots/areas-light.png', label: 'Areas (Light mode)' },
      { uri: '/screenshots/sales-dark.png', label: 'Sales & Stock (Dark mode)' },
      { uri: '/screenshots/settings-dark.png', label: 'Settings & Bilingual' },
      { uri: '/screenshots/auto-backup.png', label: 'Daily Evening Auto-Backup' },
    ],
    howEyebrow: 'How It Works',
    howTitle: 'Install in 60 seconds. Your data stays yours.',
    howSubtitle: 'Get running on Android in three steps, or launch the web app directly with zero install.',
    steps: [
      {
        title: 'Download the APK',
        body: 'Tap Download Android APK on your Android phone. It saves directly to your browser Downloads folder.',
      },
      {
        title: 'Install (do not unzip)',
        body: 'Tap the .apk file to install. Allow "Install unknown apps" for your browser when prompted. Never extract the APK.',
      },
      {
        title: 'Enable Backup & Reminders',
        body: 'Open Settings to pick English or Gujarati, connect your own Google Drive, enable daily evening auto-backup, and test notifications.',
      },
    ],
    updateBanner:
      'Updating an existing installation? Install the newer APK directly over your existing MyCustomers app — no uninstall needed, and your local database stays intact.',
    iosBanner:
      'Using an iPhone? Open mycustomers.expo.app in Safari, tap Share, and choose "Add to Home Screen" for a free app-like experience.',
    faqEyebrow: 'FAQ',
    faqTitle: 'Common questions',
    faqs: [
      {
        q: 'Is my customer data private and safe?',
        a: 'Yes. Every user’s records live locally inside their own device or browser SQLite database. There is no central server, and optional Google Drive backups go strictly into each user’s own hidden Drive folder.',
      },
      {
        q: 'Can anyone else install and connect their own Google Drive?',
        a: 'Yes. Our Google OAuth app is published in production with only the non-sensitive drive.appdata permission, so any Gmail user can back up privately to their own account.',
      },
      {
        q: 'Do follow-up alerts appear in the phone notification bar?',
        a: 'Yes on the latest Android APK build with notifications enabled. On each follow-up date at your chosen morning hour (8–11 AM), an OS alert appears — tap it to jump straight to 1-tap WhatsApp or SMS.',
      },
      {
        q: 'Does it work offline without internet?',
        a: 'Yes. Viewing, searching, adding customers, recording sales/payments, and planning visits work 100% offline. Internet is only needed for Google Drive backup or sending WhatsApp messages.',
      },
      {
        q: 'Should I unzip the APK file after downloading?',
        a: 'No — tap the .apk file to install it directly. Extracting an APK fills your phone Gallery with hidden Android UI icon files.',
      },
    ],
    ctaTitle: 'Ready to organize your customers?',
    ctaSubtitle:
      'Download the free Android APK for encrypted Google Drive backup and notification bar reminders, or open the web app directly.',
    footerCopy: '© 2026 MyCustomers • Offline-first CRM for small businesses',
    navOpenApp: 'Open App',
    navGetApk: 'Get APK',
    footerWebApp: 'Web App',
    footerPrivacy: 'Privacy Policy',
    footerSettings: 'Settings',
    footerSupport: 'Support',
    demoHeaderBadge: 'Offline Ready',
    demoNotice: 'Demo Data',
    demoTabLabels: {
      areas: 'Areas',
      today: 'Today',
      business: 'Business',
      sales: 'Sales',
      lic: 'LIC',
    },
  },
  gu: {
    eyebrow: 'મફત • ઓફલાઇન-ફર્સ્ટ • English & ગુજરાતી',
    heroTitle: 'દરેક ગ્રાહક, ફોલો-અપ, વેચાણ અને LIC હિસાબ એક જ શાંત એપમાં.',
    heroSubtitle:
      'દુકાનદારો અને ફિલ્ડ એજન્ટો માટે બનાવેલ. બધો ડેટા તમારા ફોનમાં સુરક્ષિત રાખો, ફોલો-અપ તારીખે ફોનના નોટિફિકેશન બારમાં એલર્ટ મેળવો, 1-ટેપ WhatsApp/SMS મોકલો અને તમારા Google Drive માં ઓટો-બેકઅપ લો.',
    downloadApk: 'Android APK ડાઉનલોડ કરો',
    openWebApp: 'વેબ એપ ખોલો',
    copyShareLink: 'શેર લિંક કોપી કરો',
    copyUrl: 'લિંક કોપી',
    copiedToast: 'લિંક કોપી થઈ ગઈ.',
    directLinkTitle: 'નવા અને અપડેટ યુઝર્સ માટે કાયમી લિંક',
    metaVersion: `વર્ઝન ${ANDROID_APK_VERSION}`,
    metaPlatform: 'Android APK અને Web',
    metaAccount: 'એકાઉન્ટની જરૂર નથી',
    tryRealApp: 'એપ ખોલો →',
    demoCaption: 'ઇન્ટરેક્ટિવ ડેમો — નીચેની કોઈપણ ટેબ ટેપ કરો.',
    stats: [
      { value: '5', label: 'મુખ્ય મોડ્યુલ' },
      { value: '100%', label: 'ઓફલાઇન કામ' },
      { value: '₹0', label: 'કાયમ મફત' },
      { value: 'EN / ગુ', label: 'દ્વિભાષી એપ' },
    ],
    featuresEyebrow: 'ઓલ-ઇન-વન ફિલ્ડ CRM',
    featuresTitle: 'ઝડપી, એક હાથના રોજિંદા કામ માટે બનાવેલ.',
    featuresSubtitle:
      'કોઈ ગડબડ નહીં, કોઈ માસિક ચાર્જ નહીં. તડકામાં પણ સ્પષ્ટ દેખાતો લાઇટ મોડ અને આંખને ગમતો ડાર્ક મોડ.',
    features: [
      {
        icon: 'location-outline',
        title: 'વિસ્તાર મુજબ ગ્રાહકો અને આજની મુલાકાત',
        body: 'ગામ અથવા વિસ્તાર પ્રમાણે ગ્રાહકો ગોઠવો, તરત શોધો અને 1-ટેપ કોલ/WhatsApp સાથે આજનું રૂટ પ્લાન કરો.',
      },
      {
        icon: 'cube-outline',
        title: 'વેચાણ, EMI અને સ્ટોક',
        body: 'સીરિયલ નંબર, જામીનદાર વિગત, બાકી ₹ રકમ અને સ્ટોક સ્ટેટસ (In Stock / Sold) આપમેળે ટ્રેક કરો.',
      },
      {
        icon: 'notifications-outline',
        title: 'ફોન નોટિફિકેશન બાર એલર્ટ',
        body: 'ફોલો-અપ તારીખે સવારે 8–11 વાગ્યે ફોનમાં સીધું નોટિફિકેશન મેળવો. ટેપ કરીને તરત WhatsApp/SMS મોકલો.',
      },
      {
        icon: 'shield-checkmark-outline',
        title: 'LIC પોલિસી અને લેજર',
        body: 'પોલિસી નંબર, બાકી હપ્તા, પ્રીમિયમ અને ચુકવણી ઇતિહાસ સરળતાથી સાચવો અને CSV એક્સપોર્ટ કરો.',
      },
      {
        icon: 'cloud-done-outline',
        title: 'ખાનગી Google Drive ઓટો-બેકઅપ',
        body: 'દરેક યુઝર પોતાનું Google Drive જોડી શકે છે અને રોજ સાંજે 6–9 વાગ્યે ઓટો-બેકઅપ ચાલુ કરી શકે છે.',
      },
      {
        icon: 'swap-horizontal-outline',
        title: 'CSV ઇમ્પોર્ટ અને ડુપ્લિકેટ શોધો',
        body: 'સુરક્ષિત CSV ઇમ્પોર્ટ/એક્સપોર્ટ, પ્રી-ઇમ્પોર્ટ બેકઅપ અને ડુપ્લિકેટ નંબર શોધવાની સુવિધા.',
      },
    ],
    shotsEyebrow: 'અસલી એપ સ્ક્રીનશોટ',
    shotsTitle: 'લાઇટ મોડ અને ડાર્ક મોડ.',
    shotsSubtitle: 'મોટું જોવા માટે કોઈપણ સ્ક્રીનશોટ પર ટેપ કરો.',
    shots: [
      { uri: '/screenshots/areas-light.png', label: 'વિસ્તાર (લાઇટ મોડ)' },
      { uri: '/screenshots/sales-dark.png', label: 'વેચાણ અને સ્ટોક (ડાર્ક)' },
      { uri: '/screenshots/settings-dark.png', label: 'સેટિંગ્સ અને ભાષા' },
      { uri: '/screenshots/auto-backup.png', label: 'રોજ સાંજે ઓટો-બેકઅપ' },
    ],
    howEyebrow: 'કેવી રીતે વાપરવું',
    howTitle: '60 સેકન્ડમાં ઇન્સ્ટોલ કરો. ડેટા તમારા પાસે જ રહેશે.',
    howSubtitle: 'Android પર 3 સરળ પગલાં, અથવા સીધી વેબ એપ વાપરો.',
    steps: [
      {
        title: 'APK ડાઉનલોડ કરો',
        body: 'તમારા Android ફોનમાં Download Android APK પર ટેપ કરો. ફાઇલ Downloads ફોલ્ડરમાં સેવ થશે.',
      },
      {
        title: 'સીધું ઇન્સ્ટોલ કરો (અનઝિપ ન કરો)',
        body: '.apk ફાઇલ પર ટેપ કરીને ઇન્સ્ટોલ કરો. પૂછે ત્યારે Install unknown apps મંજૂર કરો.',
      },
      {
        title: 'બેકઅપ અને રિમાઇન્ડર ચાલુ કરો',
        body: 'Settings માં ગુજરાતી/English પસંદ કરો, Google Drive જોડો અને Send test notification ચેક કરો.',
      },
    ],
    updateBanner:
      'જૂની એપ અપડેટ કરી રહ્યા છો? નવું APK સીધું જૂની MyCustomers એપ ઉપર ઇન્સ્ટોલ કરો — અનઇન્સ્ટોલ કરવાની જરૂર નથી, ડેટા સુરક્ષિત રહેશે.',
    iosBanner:
      'iPhone વાપરો છો? Safari માં mycustomers.expo.app ખોલો → Share → Add to Home Screen કરો.',
    faqEyebrow: 'સામાન્ય પ્રશ્નો',
    faqTitle: 'વારંવાર પૂછાતા પ્રશ્નો',
    faqs: [
      {
        q: 'શું મારો ગ્રાહક ડેટા ખાનગી અને સુરક્ષિત છે?',
        a: 'હા. દરેક યુઝરનો ડેટા તેમના પોતાના ફોન અથવા બ્રાઉઝરના SQLite ડેટાબેઝમાં રહે છે. કોઈ કેન્દ્રીય સર્વર નથી.',
      },
      {
        q: 'શું બીજું કોઈ પોતાનું Google Drive જોડી શકે છે?',
        a: 'હા. અમારું Google OAuth પ્રોડક્શનમાં પ્રકાશિત છે અને ફક્ત drive.appdata પરમિશન વાપરે છે.',
      },
      {
        q: 'શું ફોલો-અપ એલર્ટ ફોનના નોટિફિકેશન બારમાં દેખાશે?',
        a: 'હા, નવા Android APK બિલ્ડમાં દરેક ફોલો-અપ તારીખે સવારે 8–11 વાગ્યે નોટિફિકેશન આવશે.',
      },
      {
        q: 'શું ઇન્ટરનેટ વગર ઓફલાઇન ચાલે છે?',
        a: 'હા. ગ્રાહક ઉમેરવા, શોધવા, વેચાણ/ચુકવણી નોંધવા બધું 100% ઓફલાઇન ચાલે છે.',
      },
      {
        q: 'શું APK ડાઉનલોડ કર્યા પછી અનઝિપ કરવું જોઈએ?',
        a: 'ના — સીધી .apk ફાઇલ ટેપ કરીને ઇન્સ્ટોલ કરો. અનઝિપ કરવાથી ગેલેરીમાં છુપાયેલા આઇકન આવી જાય છે.',
      },
    ],
    ctaTitle: 'તમારા ગ્રાહકો ગોઠવવા તૈયાર છો?',
    ctaSubtitle: 'મફત Android APK ડાઉનલોડ કરો અથવા તરત વેબ એપ ખોલો.',
    footerCopy: '© 2026 MyCustomers • નાના વ્યવસાય માટે ઓફલાઇન CRM',
    navOpenApp: 'એપ ખોલો',
    navGetApk: 'APK લો',
    footerWebApp: 'વેબ એપ',
    footerPrivacy: 'ગોપનીયતા નીતિ',
    footerSettings: 'સેટિંગ્સ',
    footerSupport: 'સપોર્ટ',
    demoHeaderBadge: 'ઓફલાઇન રેડી',
    demoNotice: 'ડેમો ડેટા',
    demoTabLabels: {
      areas: 'વિસ્તાર',
      today: 'આજે',
      business: 'બિઝનેસ',
      sales: 'વેચાણ',
      lic: 'LIC',
    },
  },
};

const DEMO_TABS: { key: DemoTabKey; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'areas', icon: 'home' },
  { key: 'today', icon: 'calendar' },
  { key: 'business', icon: 'briefcase' },
  { key: 'sales', icon: 'cube' },
  { key: 'lic', icon: 'shield-checkmark' },
];

export function HomeDashboard() {
  const scheme = useColorScheme();
  const c = Colors[scheme];
  const { setScheme } = useThemeMode();
  const { lang, setLang } = useLanguage();
  const router = useRouter();
  const toast = useOptionalToast();
  const { width } = useWindowDimensions();

  const isWide = width >= 920;
  const isTablet = width >= 640;
  const copy = COPY[lang];

  const [demoTab, setDemoTab] = useState<DemoTabKey>('areas');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);

  const shadowStyle = useMemo(() => elevation(scheme, 'floating'), [scheme]);

  const handleOpenApk = async () => {
    try {
      const ok = await Linking.canOpenURL(ANDROID_APK_URL);
      if (ok) await Linking.openURL(ANDROID_APK_URL);
    } catch {
      toast?.showToast({ message: 'Could not open download link.', tone: 'danger' });
    }
  };

  const handleCopyShareLink = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(DOWNLOAD_PAGE_URL);
        toast?.showToast({ message: copy.copiedToast, tone: 'success' });
        return;
      }
      await Share.share({ message: DOWNLOAD_PAGE_URL, url: DOWNLOAD_PAGE_URL });
    } catch {
      toast?.showToast({ message: DOWNLOAD_PAGE_URL, tone: 'default' });
    }
  };

  const renderDemoBody = () => {
    switch (demoTab) {
      case 'areas':
        return (
          <View style={styles.demoStack}>
            <View style={[styles.demoSearch, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="search-outline" size={14} color={c.textMuted} />
              <Text style={[styles.demoSearchText, { color: c.textMuted }]}>Search areas...</Text>
            </View>
            {[
              { name: 'Anand', gu: 'આણંદ', count: '48' },
              { name: 'Vidyanagar', gu: 'વિદ્યાનગર', count: '31' },
              { name: 'Borsad', gu: 'બોરસદ', count: '24' },
              { name: 'Petlad', gu: 'પેટલાદ', count: '19' },
            ].map((area) => (
              <View
                key={area.name}
                style={[styles.demoRow, { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <View style={styles.demoRowLeft}>
                  <Text style={[styles.demoRowTitle, { color: c.text }]}>{area.name}</Text>
                  <Text style={[styles.demoRowSub, { color: c.textMuted }]}>
                    {area.gu} • Tap to view
                  </Text>
                </View>
                <StatusBadge label={area.count} tone="accent" numeric />
              </View>
            ))}
          </View>
        );
      case 'today':
        return (
          <View style={styles.demoStack}>
            <View
              style={[
                styles.demoNotifCard,
                { backgroundColor: c.surface, borderColor: c.accent },
              ]}
            >
              <View style={styles.demoNotifTop}>
                <Ionicons name="notifications" size={13} color={c.accent} />
                <Text style={[styles.demoNotifLabel, { color: c.accent }]}>
                  PHONE NOTIFICATION • 10:00 AM
                </Text>
              </View>
              <Text style={[styles.demoRowTitle, { color: c.text }]}>
                Follow-up due: Ramesh Patel
              </Text>
              <Text style={[styles.demoRowSub, { color: c.textSecondary }]}>
                AC Split 1.5T • ₹12,500 due — tap to send
              </Text>
            </View>

            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderLeftColor: c.warning,
                },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Ramesh Patel</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>
                  Anand • 98765 43210
                </Text>
                <View style={styles.demoMiniActions}>
                  <StatusBadge label="WhatsApp" tone="success" />
                  <StatusBadge label="Call" tone="accent" />
                </View>
              </View>
              <StatusBadge label="Pending" tone="warning" />
            </View>

            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderLeftColor: c.whatsapp,
                },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Kiran Shah</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>
                  Vidyanagar • 98250 11223
                </Text>
              </View>
              <StatusBadge label="Visited" tone="success" />
            </View>
          </View>
        );
      case 'business':
        return (
          <View style={styles.demoStack}>
            <View style={[styles.demoSearch, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="search-outline" size={14} color={c.textMuted} />
              <Text style={[styles.demoSearchText, { color: c.textMuted }]}>
                Search dealer or category...
              </Text>
            </View>
            {[
              { name: 'Shreeji Electronics', sub: 'Wholesale • 99090 44556', badge: 'WhatsApp', tone: 'success' as const },
              { name: 'Patel Transport', sub: 'Delivery • 98791 33445', badge: 'Call', tone: 'accent' as const },
              { name: 'Mehta Service Center', sub: 'AC Repair • 98240 66778', badge: 'Call', tone: 'accent' as const },
            ].map((b) => (
              <View
                key={b.name}
                style={[styles.demoRow, { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <View style={styles.demoRowLeft}>
                  <Text style={[styles.demoRowTitle, { color: c.text }]}>{b.name}</Text>
                  <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>{b.sub}</Text>
                </View>
                <StatusBadge label={b.badge} tone={b.tone} />
              </View>
            ))}
          </View>
        );
      case 'sales':
        return (
          <View style={styles.demoStack}>
            <View style={[styles.demoSearch, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="search-outline" size={14} color={c.textMuted} />
              <Text style={[styles.demoSearchText, { color: c.textMuted }]}>
                Search product, serial, or customer...
              </Text>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.danger },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>AC Split 1.5T</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }]}>Ramesh Patel • SN-8821</Text>
              </View>
              <View style={styles.demoRight}>
                <Text style={[styles.demoAmount, { color: c.text }, tabularNums]}>₹12,500</Text>
                <Text style={[styles.demoDueLabel, { color: c.danger }]}>Overdue</Text>
              </View>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.warning },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Washing Machine 7kg</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }]}>Neha Desai • SN-4109</Text>
              </View>
              <View style={styles.demoRight}>
                <Text style={[styles.demoAmount, { color: c.text }, tabularNums]}>₹4,000</Text>
                <Text style={[styles.demoDueLabel, { color: c.warning }]}>Due today</Text>
              </View>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.whatsapp },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>LED TV 43&quot; (Stock)</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }]}>Dealer bill • SN-9042</Text>
              </View>
              <StatusBadge label="In Stock" tone="success" />
            </View>
          </View>
        );
      case 'lic':
        return (
          <View style={styles.demoStack}>
            <View style={[styles.demoSearch, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="search-outline" size={14} color={c.textMuted} />
              <Text style={[styles.demoSearchText, { color: c.textMuted }]}>
                Search name or policy no...
              </Text>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.danger },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Mahesh Solanki</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>
                  #891245102 • 2 due
                </Text>
              </View>
              <View style={styles.demoRight}>
                <Text style={[styles.demoAmount, { color: c.text }, tabularNums]}>₹18,400</Text>
                <Text style={[styles.demoDueLabel, { color: c.danger }]}>Due</Text>
              </View>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.warning },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Anita Parmar</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>
                  #891245887 • 1 due
                </Text>
              </View>
              <View style={styles.demoRight}>
                <Text style={[styles.demoAmount, { color: c.text }, tabularNums]}>₹6,200</Text>
                <Text style={[styles.demoDueLabel, { color: c.warning }]}>15 days</Text>
              </View>
            </View>
            <View
              style={[
                styles.demoRow,
                styles.demoRail,
                { backgroundColor: c.surface, borderColor: c.border, borderLeftColor: c.whatsapp },
              ]}
            >
              <View style={styles.demoRowLeft}>
                <Text style={[styles.demoRowTitle, { color: c.text }]}>Suresh Joshi</Text>
                <Text style={[styles.demoRowSub, { color: c.textMuted }, tabularNums]}>#891244019</Text>
              </View>
              <StatusBadge label="Clear" tone="success" />
            </View>
          </View>
        );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      {/* Sticky Top Navbar */}
      <View style={[styles.nav, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <View style={styles.navInner}>
          <Pressable
            onPress={() => router.push('/')}
            style={styles.brand}
            accessibilityRole="link"
            accessibilityLabel="MyCustomers Home"
          >
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.brandIcon}
              accessibilityIgnoresInvertColors
            />
            <Text style={[styles.brandName, { color: c.text }]}>MyCustomers</Text>
          </Pressable>

          <View style={styles.navActions}>
            <Pressable
              onPress={() => setLang(lang === 'en' ? 'gu' : 'en')}
              accessibilityRole="button"
              accessibilityLabel="Switch language"
              style={({ pressed }) => [
                styles.pillToggle,
                {
                  borderColor: c.border,
                  backgroundColor: pressed ? c.surfaceAlt : c.surface,
                },
              ]}
            >
              <Text style={[styles.pillToggleText, { color: c.text }]}>
                {lang === 'en' ? 'ગુજ' : 'EN'}
              </Text>
            </Pressable>
            <IconButton
              icon={scheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
              size={20}
              visualSize={38}
              accessibilityLabel="Toggle color theme"
              onPress={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}
            />
            {isTablet ? (
              <Button
                label={copy.navOpenApp}
                variant="outline"
                size="sm"
                onPress={() => router.push('/areas')}
              />
            ) : null}
            <Button
              label={copy.navGetApk}
              variant="primary"
              size="sm"
              onPress={() => void handleOpenApk()}
            />
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        <View style={styles.container}>
          {/* Hero */}
          <View style={[styles.hero, isWide ? styles.heroWide : styles.heroStacked]}>
            <View style={[styles.heroCopy, isWide && styles.heroCopyWide]}>
              <View style={[styles.eyebrow, { backgroundColor: c.accentBg }]}>
                <Text style={[styles.eyebrowText, { color: c.accent }]}>{copy.eyebrow}</Text>
              </View>
              <Text style={[styles.h1, { color: c.text, fontSize: isWide ? 44 : 32, lineHeight: isWide ? 50 : 38 }]}>
                {copy.heroTitle}
              </Text>
              <Text style={[styles.lead, { color: c.textSecondary }]}>{copy.heroSubtitle}</Text>

              <View style={styles.ctaRow}>
                <Button
                  label={copy.downloadApk}
                  icon="download-outline"
                  variant="primary"
                  size="lg"
                  onPress={() => void handleOpenApk()}
                />
                <Button
                  label={copy.openWebApp}
                  trailingIcon="arrow-forward"
                  variant="secondary"
                  size="lg"
                  onPress={() => router.push('/areas')}
                />
                <Button
                  label={copy.copyShareLink}
                  icon="link-outline"
                  variant="outline"
                  size="lg"
                  onPress={() => void handleCopyShareLink()}
                />
              </View>

              <View style={styles.metaStrip}>
                <View style={styles.metaItem}>
                  <View style={[styles.statusDot, { backgroundColor: c.whatsapp }]} />
                  <Text style={[styles.metaText, { color: c.textMuted }, tabularNums]}>
                    {copy.metaVersion}
                  </Text>
                </View>
                <Text style={[styles.metaText, { color: c.textMuted }]}>{copy.metaPlatform}</Text>
                <Text style={[styles.metaText, { color: c.textMuted }]}>{copy.metaAccount}</Text>
              </View>

              <View
                style={[styles.linkStrip, { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <View style={styles.linkStripInfo}>
                  <Text style={[styles.linkStripTitle, { color: c.text }]}>
                    {copy.directLinkTitle}
                  </Text>
                  <Text
                    style={[styles.linkStripUrl, { color: c.textMuted }]}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {DOWNLOAD_PAGE_URL}
                  </Text>
                </View>
                <Button
                  label={copy.copyUrl}
                  variant="outline"
                  size="sm"
                  onPress={() => void handleCopyShareLink()}
                />
              </View>
            </View>

            {/* Interactive Phone Demo */}
            <View style={[styles.demoWrap, isWide && styles.demoWrapWide]}>
              <View
                style={[
                  styles.phoneFrame,
                  { backgroundColor: c.surface, borderColor: c.border },
                  shadowStyle,
                ]}
              >
                <View style={[styles.phoneStatus, { backgroundColor: c.surface }]}>
                  <Text style={[styles.phoneStatusText, { color: c.textMuted }, tabularNums]}>
                    10:00 AM
                  </Text>
                  <Text style={[styles.phoneStatusText, { color: c.textMuted }]}>
                    ● {copy.demoNotice}
                  </Text>
                </View>
                <View
                  style={[
                    styles.phoneHeader,
                    { backgroundColor: c.surface, borderBottomColor: c.border },
                  ]}
                >
                  <Text style={[styles.phoneHeaderTitle, { color: c.text }]}>
                    {copy.demoTabLabels[demoTab]}
                  </Text>
                  <Pressable onPress={() => router.push('/areas')}>
                    <Text style={[styles.phoneTryLink, { color: c.accent }]}>
                      {copy.tryRealApp}
                    </Text>
                  </Pressable>
                </View>
                <View style={[styles.phoneBody, { backgroundColor: c.bg }]}>
                  {renderDemoBody()}
                </View>
                <View
                  style={[
                    styles.phoneTabs,
                    { backgroundColor: c.surface, borderTopColor: c.border },
                  ]}
                >
                  {DEMO_TABS.map((item) => {
                    const active = demoTab === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => setDemoTab(item.key)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.phoneTab,
                          active && { backgroundColor: c.accentBg },
                        ]}
                      >
                        <Ionicons
                          name={active ? item.icon : (`${item.icon}-outline` as keyof typeof Ionicons.glyphMap)}
                          size={16}
                          color={active ? c.accent : c.textMuted}
                        />
                        <Text
                          style={[
                            styles.phoneTabLabel,
                            { color: active ? c.accent : c.textMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {copy.demoTabLabels[item.key]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Text style={[styles.demoCaption, { color: c.textMuted }]}>{copy.demoCaption}</Text>
            </View>
          </View>

          {/* Stats Strip */}
          <View
            style={[
              styles.statsBar,
              { backgroundColor: c.surface, borderColor: c.border },
              isTablet ? styles.statsRow : styles.statsGrid,
            ]}
          >
            {copy.stats.map((s, idx) => (
              <View
                key={s.label}
                style={[
                  styles.statCell,
                  isTablet && idx < copy.stats.length - 1 && {
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: c.border,
                  },
                ]}
              >
                <Text style={[styles.statValue, { color: c.accent }, tabularNums]}>{s.value}</Text>
                <Text style={[styles.statLabel, { color: c.textMuted }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          {/* Features */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={[styles.eyebrow, { backgroundColor: c.accentBg }]}>
                <Text style={[styles.eyebrowText, { color: c.accent }]}>{copy.featuresEyebrow}</Text>
              </View>
              <Text style={[styles.h2, { color: c.text }]}>{copy.featuresTitle}</Text>
              <Text style={[styles.sub, { color: c.textSecondary }]}>{copy.featuresSubtitle}</Text>
            </View>
            <View style={[styles.cardGrid, isWide ? styles.cols3 : isTablet ? styles.cols2 : styles.cols1]}>
              {copy.features.map((f) => (
                <View
                  key={f.title}
                  style={[
                    styles.card,
                    { backgroundColor: c.surface, borderColor: c.border },
                    isWide ? styles.col3Item : isTablet ? styles.col2Item : styles.col1Item,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: c.accentBg }]}>
                    <Ionicons name={f.icon} size={20} color={c.accent} />
                  </View>
                  <Text style={[styles.cardTitle, { color: c.text }]}>{f.title}</Text>
                  <Text style={[styles.cardBody, { color: c.textSecondary }]}>{f.body}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Real Screenshots Gallery */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={[styles.eyebrow, { backgroundColor: c.accentBg }]}>
                <Text style={[styles.eyebrowText, { color: c.accent }]}>{copy.shotsEyebrow}</Text>
              </View>
              <Text style={[styles.h2, { color: c.text }]}>{copy.shotsTitle}</Text>
              <Text style={[styles.sub, { color: c.textSecondary }]}>{copy.shotsSubtitle}</Text>
            </View>
            <View style={[styles.cardGrid, isWide ? styles.cols4 : isTablet ? styles.cols2 : styles.cols1]}>
              {copy.shots.map((shot) => (
                <Pressable
                  key={shot.uri}
                  onPress={() => setLightboxUri(shot.uri)}
                  accessibilityRole="button"
                  accessibilityLabel={shot.label}
                  style={({ pressed }) => [
                    styles.shotCard,
                    {
                      backgroundColor: c.surface,
                      borderColor: pressed ? c.accent : c.border,
                    },
                    isWide ? styles.col4Item : isTablet ? styles.col2Item : styles.col1Item,
                  ]}
                >
                  <Image
                    source={{ uri: shot.uri }}
                    style={styles.shotImage}
                    resizeMode="cover"
                  />
                  <Text style={[styles.shotLabel, { color: c.textSecondary }]}>{shot.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* How It Works */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={[styles.eyebrow, { backgroundColor: c.accentBg }]}>
                <Text style={[styles.eyebrowText, { color: c.accent }]}>{copy.howEyebrow}</Text>
              </View>
              <Text style={[styles.h2, { color: c.text }]}>{copy.howTitle}</Text>
              <Text style={[styles.sub, { color: c.textSecondary }]}>{copy.howSubtitle}</Text>
            </View>
            <View style={[styles.cardGrid, isWide ? styles.cols3 : styles.cols1]}>
              {copy.steps.map((step, idx) => (
                <View
                  key={step.title}
                  style={[
                    styles.card,
                    { backgroundColor: c.surface, borderColor: c.border },
                    isWide ? styles.col3Item : styles.col1Item,
                  ]}
                >
                  <View style={[styles.stepBadge, { backgroundColor: c.accent }]}>
                    <Text style={[styles.stepBadgeText, { color: c.accentSolidText }, tabularNums]}>
                      {idx + 1}
                    </Text>
                  </View>
                  <Text style={[styles.cardTitle, { color: c.text }]}>{step.title}</Text>
                  <Text style={[styles.cardBody, { color: c.textSecondary }]}>{step.body}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.bannerNote, { backgroundColor: c.whatsappBg }]}>
              <Ionicons name="checkmark-circle-outline" size={20} color={c.whatsapp} />
              <Text style={[styles.bannerNoteText, { color: c.whatsapp }]}>{copy.updateBanner}</Text>
            </View>
            <View style={[styles.bannerNote, { backgroundColor: c.accentBg, marginTop: spacing.sm }]}>
              <Ionicons name="phone-portrait-outline" size={20} color={c.accent} />
              <Text style={[styles.bannerNoteText, { color: c.accent }]}>{copy.iosBanner}</Text>
            </View>
          </View>

          {/* FAQ */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={[styles.eyebrow, { backgroundColor: c.accentBg }]}>
                <Text style={[styles.eyebrowText, { color: c.accent }]}>{copy.faqEyebrow}</Text>
              </View>
              <Text style={[styles.h2, { color: c.text }]}>{copy.faqTitle}</Text>
            </View>
            <View style={styles.faqList}>
              {copy.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <Pressable
                    key={faq.q}
                    onPress={() => setOpenFaq(isOpen ? -1 : idx)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    style={[styles.faqCard, { backgroundColor: c.surface, borderColor: c.border }]}
                  >
                    <View style={styles.faqHeader}>
                      <Text style={[styles.faqQ, { color: c.text }]}>{faq.q}</Text>
                      <Ionicons
                        name={isOpen ? 'remove-outline' : 'add-outline'}
                        size={20}
                        color={c.textMuted}
                      />
                    </View>
                    {isOpen ? (
                      <Text style={[styles.faqA, { color: c.textSecondary }]}>{faq.a}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Final CTA */}
          <View style={[styles.finalCta, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.h2, { color: c.text, textAlign: 'center' }]}>{copy.ctaTitle}</Text>
            <Text style={[styles.sub, { color: c.textSecondary, textAlign: 'center', maxWidth: 560 }]}>
              {copy.ctaSubtitle}
            </Text>
            <View style={[styles.ctaRow, { justifyContent: 'center' }]}>
              <Button
                label={copy.downloadApk}
                icon="download-outline"
                variant="primary"
                size="lg"
                onPress={() => void handleOpenApk()}
              />
              <Button
                label={copy.openWebApp}
                trailingIcon="arrow-forward"
                variant="outline"
                size="lg"
                onPress={() => router.push('/areas')}
              />
            </View>
          </View>

          {/* Footer */}
          <View style={[styles.footer, { borderTopColor: c.border }]}>
            <Text style={[styles.footerText, { color: c.textMuted }]}>{copy.footerCopy}</Text>
            <View style={styles.footerLinks}>
              <Pressable onPress={() => router.push('/areas')}>
                <Text style={[styles.footerLink, { color: c.textSecondary }]}>{copy.footerWebApp}</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/settings')}>
                <Text style={[styles.footerLink, { color: c.textSecondary }]}>{copy.footerSettings}</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}>
                <Text style={[styles.footerLink, { color: c.textSecondary }]}>{copy.footerPrivacy}</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL('mailto:omshukal04@gmail.com')}>
                <Text style={[styles.footerLink, { color: c.textSecondary }]}>{copy.footerSupport}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Lightbox */}
      <Modal
        visible={Boolean(lightboxUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxUri(null)}
      >
        <Pressable
          style={[styles.lightbox, { backgroundColor: c.scrim }]}
          onPress={() => setLightboxUri(null)}
          accessibilityLabel="Close screenshot preview"
        >
          {lightboxUri ? (
            <Image
              source={{ uri: lightboxUri }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navInner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  pillToggle: {
    minWidth: 40,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scroll: { flex: 1 },
  scrollContent: {
    alignItems: 'center',
    paddingBottom: spacing['3xl'],
  },
  container: {
    width: '100%',
    maxWidth: 1120,
    paddingHorizontal: spacing.lg,
  },
  hero: {
    paddingTop: spacing['2xl'],
    paddingBottom: spacing['2xl'],
    gap: spacing['2xl'],
  },
  heroWide: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroStacked: {
    flexDirection: 'column',
  },
  heroCopy: {
    gap: spacing.md,
  },
  heroCopyWide: {
    flex: 1.15,
  },
  eyebrow: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  eyebrowText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  h1: {
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  h2: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  lead: {
    fontSize: 16,
    lineHeight: 24,
  },
  sub: {
    fontSize: 15,
    lineHeight: 22,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '500',
  },
  linkStrip: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  linkStripInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  linkStripTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  linkStripUrl: {
    fontSize: 12,
  },
  demoWrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  demoWrapWide: {
    flex: 0.85,
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  phoneStatus: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  phoneStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  phoneHeader: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  phoneHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  phoneTryLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  phoneBody: {
    padding: spacing.md,
    minHeight: 330,
  },
  demoStack: {
    gap: spacing.sm,
  },
  demoSearch: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  demoSearchText: {
    fontSize: 12,
  },
  demoRow: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  demoRail: {
    borderLeftWidth: 3,
  },
  demoRowLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  demoRowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  demoRowSub: {
    fontSize: 12,
  },
  demoMiniActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  demoRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  demoAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  demoDueLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  demoNotifCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 3,
  },
  demoNotifTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  demoNotifLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  phoneTabs: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: spacing.xs,
    paddingVertical: 6,
    gap: 2,
  },
  phoneTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: radius.sm,
    gap: 2,
  },
  phoneTabLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  demoCaption: {
    fontSize: 12,
    textAlign: 'center',
  },
  statsBar: {
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing['2xl'],
  },
  statsRow: {
    flexDirection: 'row',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statCell: {
    flex: 1,
    minWidth: 140,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    paddingVertical: spacing['2xl'],
    gap: spacing.lg,
  },
  sectionHead: {
    maxWidth: 680,
    gap: spacing.xs + 2,
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  cols1: {},
  cols2: {},
  cols3: {},
  cols4: {},
  col1Item: { width: '100%' },
  col2Item: { width: '48.5%' },
  col3Item: { width: '31.9%' },
  col4Item: { width: '23.5%' },
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  shotCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  shotImage: {
    width: '100%',
    aspectRatio: 384 / 722,
    borderRadius: radius.sm,
  },
  shotLabel: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  bannerNote: {
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bannerNoteText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  faqList: {
    gap: spacing.sm,
    maxWidth: 820,
  },
  faqCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  faqQ: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  faqA: {
    fontSize: 14,
    lineHeight: 21,
  },
  finalCta: {
    marginTop: spacing.xl,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  footer: {
    marginTop: spacing['2xl'],
    paddingTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  footerText: {
    fontSize: 13,
  },
  footerLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  lightbox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  lightboxImage: {
    width: '100%',
    height: '90%',
    maxWidth: 460,
  },
});
