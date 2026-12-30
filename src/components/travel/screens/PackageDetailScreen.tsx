import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { ItineraryAccordion } from '@/components/travel/ItineraryAccordion';
import { ListSection } from '@/components/travel/ListSection';
import { PackageGallery } from '@/components/travel/PackageGallery';
import { TravelGate } from '@/components/travel/TravelGate';
import { usePackageDraft } from '@/context/PackageDraftContext';
import { PACKAGES_API_ENABLED, fetchPackage } from '@/services/packagesApi';
import type { PackageCustomField, TravelPackage } from '@/types/packages';
import { formatINR } from '@/utils/transportForm';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { router } from 'expo-router';

function carryItems(pkg: TravelPackage): string[] {
  const out: string[] = [];
  for (const item of pkg.thingsToCarry ?? []) {
    if (typeof item === 'string') out.push(item);
    else item.items?.forEach((i) => out.push(item.category ? `${item.category}: ${i}` : i));
  }
  return out;
}

function refundRows(pkg: TravelPackage): string[] {
  return (pkg.refundTiers ?? [])
    .map((t) => [t.timeframe, t.refundInfo].filter(Boolean).join(' — '))
    .filter(Boolean);
}

/** Render admin-authored customFields grouped by section, in stored order. */
function CustomFields({ fields }: { fields: PackageCustomField[] }) {
  const bySection = new Map<string, PackageCustomField[]>();
  for (const f of fields) {
    const key = f.section?.trim() || 'Details';
    bySection.set(key, [...(bySection.get(key) ?? []), f]);
  }
  return (
    <>
      {Array.from(bySection.entries()).map(([section, list]) => (
        <ListSection key={section} title={section}>
          <View style={styles.customList}>
            {list.map((f, i) => (
              <View key={f.id ?? i} style={styles.customRow}>
                <AppText variant="bodySecondary" color="textSecondary" style={styles.customLabel}>
                  {f.fieldName ?? 'Field'}
                </AppText>
                <AppText variant="bodySecondary" color="textPrimary" style={styles.customValue}>
                  {Array.isArray(f.value) ? f.value.join(', ') : f.value ?? '—'}
                </AppText>
              </View>
            ))}
          </View>
        </ListSection>
      ))}
    </>
  );
}

export function PackageDetailScreen({ id }: { id: string }) {
  const [pkg, setPkg] = useState<TravelPackage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const { setEnquiryPackage } = usePackageDraft();

  useEffect(() => {
    if (!PACKAGES_API_ENABLED) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setError(null);
    });
    fetchPackage(id, controller.signal)
      .then((p) => {
        if (!p) setError('This package is no longer available.');
        else setPkg(p);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load this package.');
      });
    return () => controller.abort();
  }, [id, reloadKey]);

  const startEnquiry = () => {
    if (!pkg) return;
    setEnquiryPackage(pkg);
    router.push('/packages/enquiry' as never);
  };

  const images = pkg?.gallery?.length ? pkg.gallery : pkg?.image ? [pkg.image] : [];

  return (
    <TravelGate enabled={PACKAGES_API_ENABLED} moduleLabel="Holiday packages">
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <PageHeader title={pkg?.title ?? 'Package'} showBack />
        {error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : !pkg ? (
          <LoadingState label="Loading package…" />
        ) : (
          <>
            <PackageGallery images={images} title={pkg.title} />
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <View style={styles.head}>
                <AppText variant="pageTitle">{pkg.title}</AppText>
                <View style={styles.metaRow}>
                  {pkg.duration ? <AppText variant="caption" color="textSecondary">{pkg.duration}</AppText> : null}
                  {pkg.startingPoint ? <AppText variant="caption" color="textSecondary">From {pkg.startingPoint}</AppText> : null}
                  {pkg.category ? <AppText variant="caption" color="textSecondary">{pkg.category}</AppText> : null}
                </View>
                <View style={styles.priceBox}>
                  {pkg.price ? (
                    <>
                      <AppText variant="pageTitle" color="primary">{formatINR(pkg.price)}</AppText>
                      <AppText variant="caption" color="textMuted">per person onwards · indicative</AppText>
                    </>
                  ) : (
                    <>
                      <AppText variant="pageTitle" color="textPrimary">Price on request</AppText>
                      <AppText variant="caption" color="textMuted">Our team will share a verified quote</AppText>
                    </>
                  )}
                </View>
              </View>

              {pkg.description || pkg.fullDescription ? (
                <AppCard style={styles.card}>
                  <AppText variant="bodySecondary" color="textSecondary">
                    {pkg.fullDescription ?? pkg.description}
                  </AppText>
                </AppCard>
              ) : null}

              {pkg.itinerary?.length ? (
                <View style={styles.section}>
                  <AppText variant="sectionHeading">Itinerary</AppText>
                  <ItineraryAccordion itinerary={pkg.itinerary} />
                </View>
              ) : null}

              <ListSection title="What's included" items={pkg.inclusions} emptyText="Inclusions will be shared with your quote." />
              <ListSection title="What's not included" items={pkg.exclusions} />
              <ListSection title="Things to carry" items={carryItems(pkg)} />

              {refundRows(pkg).length || pkg.refundPolicyNotes ? (
                <ListSection title="Refund policy">
                  <View style={styles.customList}>
                    {refundRows(pkg).map((r, i) => (
                      <AppText key={i} variant="bodySecondary" color="textSecondary">• {r}</AppText>
                    ))}
                    {pkg.refundPolicyNotes ? (
                      <AppText variant="bodySecondary" color="textSecondary">{pkg.refundPolicyNotes}</AppText>
                    ) : null}
                  </View>
                </ListSection>
              ) : null}

              <ListSection title="Important notes" items={pkg.importantNotes} />
              <ListSection title="Terms & conditions" items={pkg.termsConditions} />
              {pkg.customFields?.length ? <CustomFields fields={pkg.customFields} /> : null}

              <AppButton title="Enquire about this package" onPress={startEnquiry} fullWidth style={styles.cta} />
              <AppText variant="caption" color="textMuted" align="center">
                Submitting an enquiry does not book or pay for anything — our travel team confirms availability and pricing first.
              </AppText>
            </ScrollView>
          </>
        )}
      </ScreenContainer>
    </TravelGate>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.huge },
  head: { gap: Spacing.xs },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  priceBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 2,
  },
  card: { gap: Spacing.xs },
  section: { gap: Spacing.sm },
  customList: { gap: Spacing.xs },
  customRow: { gap: 2 },
  customLabel: { fontWeight: '600' },
  customValue: { flexShrink: 1 },
  cta: { marginTop: Spacing.sm },
});
