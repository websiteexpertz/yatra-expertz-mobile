import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatINR } from '@/utils/transportForm';
import { eventStatus } from '@/services/eventsApi';
import type { TravelEvent } from '@/types/events';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type EventCardProps = {
  event: TravelEvent;
  compact?: boolean;
};

const STATUS_LABEL: Record<ReturnType<typeof eventStatus>, string> = {
  upcoming: 'Upcoming',
  ongoing: 'Happening now',
  past: 'Past event',
};

function dateLabel(ev: TravelEvent): string | undefined {
  if (!ev.startDate) return undefined;
  const d = new Date(ev.startDate);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Read-only event card — no registration/ticket controls (none exist). */
export function EventCard({ event, compact }: EventCardProps) {
  const status = eventStatus(event);
  const location = event.city ?? event.location ?? event.locations?.[0]?.city;
  return (
    <Pressable
      onPress={() => router.push(`/events/${event.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Event: ${event.name}${location ? `, ${location}` : ''}`}
      style={({ pressed }) => [styles.card, compact && styles.cardCompact, pressed && styles.pressed]}>
      <View style={[styles.imageWrap, compact && styles.imageWrapCompact]}>
        {event.profileImage ? (
          <Image source={{ uri: event.profileImage }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.imageFallback]} />
        )}
        <View style={styles.statusBadge}>
          <StatusBadge status={status === 'past' ? 'cancelled' : status === 'ongoing' ? 'completed' : 'info'} label={STATUS_LABEL[status]} />
        </View>
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {event.name}
        </AppText>
        <View style={styles.metaRow}>
          {dateLabel(event) ? (
            <View style={styles.metaItem}>
              <AppIcon name="calendar" size={12} color={Colors.textMuted} />
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {dateLabel(event)}
              </AppText>
            </View>
          ) : null}
          {location ? (
            <View style={styles.metaItem}>
              <AppIcon name="location" size={12} color={Colors.textMuted} />
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {location}
              </AppText>
            </View>
          ) : null}
        </View>
        {event.organizer && !compact ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {event.organizer}
          </AppText>
        ) : null}
        {event.ticketPrice != null ? (
          <AppText variant="buttonSmall" color="primary">
            {formatINR(event.ticketPrice)}
          </AppText>
        ) : (
          <AppText variant="caption" color="textMuted">
            Details on request
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardCompact: { width: 240 },
  pressed: { opacity: 0.88 },
  imageWrap: { height: 130, backgroundColor: Colors.primaryLight },
  imageWrapCompact: { height: 100 },
  imageFallback: { backgroundColor: Colors.skyBlue },
  statusBadge: { position: 'absolute', top: Spacing.sm, left: Spacing.sm },
  body: { padding: Spacing.md, gap: Spacing.xxs },
  metaRow: { flexDirection: 'row', gap: Spacing.md, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
});
