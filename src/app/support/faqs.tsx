import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchBar } from '@/components/ui/SearchBar';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { isSupportApiEnabled } from '@/config/environment';
import { fetchFaqs } from '@/services/supportApi';
import type { FaqItem } from '@/types/support';
import { createRequestGuard } from '@/utils/requestGuard';
import { Colors, Spacing } from '@/constants/theme';

const enabled = isSupportApiEnabled();

/** Client-side FAQ search + category filter over the public /api/faqs list. */
export default function FaqsScreen() {
  const params = useLocalSearchParams<{ q?: string; category?: string }>();
  const [faqs, setFaqs] = useState<FaqItem[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState(params.q ?? '');
  const [category, setCategory] = useState(params.category ?? 'all');
  const [openId, setOpenId] = useState<string | null>(null);
  const guardRef = useRef(createRequestGuard());

  const load = useCallback(async () => {
    const session = guardRef.current.begin();
    try {
      const data = await fetchFaqs(session.signal);
      if (session.stale()) return;
      setFaqs(data);
      setError(false);
    } catch {
      if (!session.stale()) setError(true);
    }
  }, []);

  useEffect(() => {
    const guard = guardRef.current;
    const kickoff = Promise.resolve().then(() => load());
    void kickoff;
    return () => guard.invalidate();
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set((faqs ?? []).map((f) => f.category));
    return ['all', ...Array.from(set).sort()];
  }, [faqs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (faqs ?? []).filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (!q) return true;
      return `${f.question} ${f.answer}`.toLowerCase().includes(q);
    });
  }, [faqs, query, category]);

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="FAQs" />
        <TravelGate enabled={false} moduleLabel="Help content">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <PageHeader title="Frequently asked questions" subtitle="Quick answers about bookings, payments and your account" />

      <View style={styles.searchWrap}>
        <SearchBar
          placeholder="Search questions…"
          value={query}
          onChangeText={setQuery}
          accessibilityLabel="Search FAQs"
        />
      </View>

      <View style={styles.chipRow}>
        {categories.map((c) => (
          <FilterChip
            key={c}
            label={c === 'all' ? 'All topics' : c}
            selected={category === c}
            onPress={() => setCategory(c)}
          />
        ))}
      </View>

      {faqs === null && !error ? (
        <LoadingState label="Loading FAQs…" />
      ) : error ? (
        <ErrorState title="Couldn't load FAQs" message="Check your connection and try again." onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="searchOff"
          title="No matching questions"
          message="Try different keywords, or raise a support request and our team will help."
          actionLabel="Raise a request"
          onAction={() => router.push('/support/create-request')}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((f) => {
            const open = openId === f.id;
            return (
              <AppCard key={f.id} padding="md" style={styles.faqCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityLabel={f.question}
                  onPress={() => setOpenId(open ? null : f.id)}
                  style={styles.faqHeader}
                >
                  <AppText variant="body" style={styles.faqQuestion}>
                    {f.question}
                  </AppText>
                  <AppIcon name={open ? 'chevronDown' : 'chevronRight'} size={18} color={Colors.textMuted} />
                </Pressable>
                {open ? (
                  <AppText variant="bodySecondary" color="textSecondary" style={styles.faqAnswer}>
                    {f.answer}
                  </AppText>
                ) : null}
                <AppText variant="caption" color="textMuted" style={styles.faqCategory}>
                  {f.category}
                </AppText>
              </AppCard>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchWrap: { marginTop: Spacing.lg },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  list: { marginTop: Spacing.lg, gap: Spacing.sm },
  faqCard: { paddingVertical: Spacing.md },
  faqHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  faqQuestion: { flex: 1, color: Colors.textPrimary, fontWeight: '600' },
  faqAnswer: { marginTop: Spacing.sm },
  faqCategory: { marginTop: Spacing.sm, textTransform: 'capitalize' },
});
