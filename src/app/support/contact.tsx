import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { isSupportApiEnabled } from '@/config/environment';
import { fetchSupportContact } from '@/services/supportApi';
import type { SupportContactInfo } from '@/types/support';
import { createRequestGuard } from '@/utils/requestGuard';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

const enabled = isSupportApiEnabled();

const SAFE_HREF = /^(tel:|mailto:|https:\/\/wa\.me\/)/;
const SAFE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only ever open hrefs that match the verified channel schemes. */
async function openChannel(href: string | null, fallback?: () => void) {
  if (!href || !SAFE_HREF.test(href)) {
    fallback?.();
    return;
  }
  try {
    const ok = await Linking.canOpenURL(href);
    if (ok) {
      await Linking.openURL(href);
    } else {
      fallback?.();
    }
  } catch {
    fallback?.();
  }
}

export default function ContactScreen() {
  const [contact, setContact] = useState<SupportContactInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const guardRef = useRef(createRequestGuard());

  const load = useCallback(async () => {
    const session = guardRef.current.begin();
    setLoading(true);
    setError(false);
    try {
      const c = await fetchSupportContact(session.signal);
      if (session.stale()) return;
      setContact(c);
    } catch {
      if (!session.stale()) setError(true);
    } finally {
      if (!session.stale()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const guard = guardRef.current;
    const kickoff = Promise.resolve().then(() => load());
    void kickoff;
    return () => guard.invalidate();
  }, [load]);

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Contact support" />
        <TravelGate enabled={false} moduleLabel="Contact options">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }

  const unavailable = (label: string) => setLinkError(`No app available to open ${label}. Try the website or another channel.`);

  const channels: { key: string; icon: IconName; title: string; subtitle: string; href: string | null; kind: string }[] = [
    {
      key: 'phone',
      icon: 'phone',
      title: 'Call us',
      subtitle: contact?.phoneDisplay ?? '',
      href: contact?.phoneHref ?? null,
      kind: 'phone',
    },
    {
      key: 'whatsapp',
      icon: 'globe',
      title: 'WhatsApp',
      subtitle: contact?.whatsappDisplay ?? '',
      href: contact?.whatsappHref ?? null,
      kind: 'WhatsApp',
    },
    {
      key: 'email',
      icon: 'mail',
      title: 'Email us',
      subtitle: contact?.email ?? '',
      href: contact?.email && SAFE_EMAIL.test(contact.email) ? `mailto:${contact.email}` : null,
      kind: 'email',
    },
  ];

  return (
    <ScreenContainer scroll>
      <PageHeader title="Contact customer assistance" subtitle="Reach the Yatra Expertz support team" />

      {loading ? (
        <LoadingState label="Loading contact options…" />
      ) : error || !contact ? (
        <ErrorState title="Couldn't load contact options" message="Check your connection and try again." onRetry={() => void load()} />
      ) : (
        <>
          {contact.businessHours ? (
            <AppCard padding="md" style={styles.hoursCard}>
              <AppIcon name="clock" size={18} color={Colors.primary} />
              <AppText variant="bodySecondary" color="textSecondary" style={styles.hoursText}>
                {contact.businessHours}
              </AppText>
            </AppCard>
          ) : null}
          {contact.note ? (
            <AppText variant="caption" color="textMuted" style={styles.note}>
              {contact.note}
            </AppText>
          ) : null}

          <View style={styles.list}>
            {channels.map((ch) => (
              <Pressable
                key={ch.key}
                accessibilityRole="button"
                accessibilityLabel={`${ch.title} ${ch.subtitle}`}
                disabled={!ch.href}
                onPress={() => void openChannel(ch.href, () => unavailable(ch.kind))}
                style={({ pressed }) => [styles.channel, pressed && styles.channelPressed, !ch.href && styles.channelDisabled]}
              >
                <View style={styles.iconBubble}>
                  <AppIcon name={ch.icon} size={20} color={Colors.primary} />
                </View>
                <View style={styles.channelText}>
                  <AppText variant="cardTitle">{ch.title}</AppText>
                  <AppText variant="bodySecondary" color="textSecondary">
                    {ch.subtitle || 'Not available'}
                  </AppText>
                </View>
                <AppIcon name="chevronRight" size={18} color={Colors.textMuted} />
              </Pressable>
            ))}
          </View>

          {linkError ? (
            <AppText variant="caption" color="error" style={styles.linkError}>
              {linkError}
            </AppText>
          ) : null}

          <AppCard padding="md" style={styles.altCard}>
            <AppText variant="bodySecondary" color="textSecondary">
              Prefer written tracking? Raise a support request from the Support tab — you will get a reference number and can follow replies in My Support Requests.
            </AppText>
          </AppCard>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hoursCard: { marginTop: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  hoursText: { flex: 1 },
  note: { marginTop: Spacing.sm },
  list: { marginTop: Spacing.lg, gap: Spacing.sm },
  channel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  channelPressed: { opacity: 0.75 },
  channelDisabled: { opacity: 0.5 },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelText: { flex: 1 },
  linkError: { marginTop: Spacing.sm },
  altCard: { marginTop: Spacing.lg },
});
