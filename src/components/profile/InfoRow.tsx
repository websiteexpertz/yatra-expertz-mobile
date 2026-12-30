import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { AppDivider } from '@/components/ui/AppDivider';
import { Spacing } from '@/constants/theme';

export type InfoRowProps = {
  label: string;
  value?: string | null;
  /** Optional right-side annotation, e.g. "Verified". */
  hint?: string;
  showDivider?: boolean;
};

/** Read-only label/value row for account information screens. */
export function InfoRow({ label, value, hint, showDivider = true }: InfoRowProps) {
  return (
    <View>
      <View style={styles.row}>
        <View style={styles.textWrap}>
          <AppText variant="caption" color="textMuted">
            {label}
          </AppText>
          <AppText variant="body" color="textPrimary" numberOfLines={2}>
            {value?.trim() ? value : 'Not provided'}
          </AppText>
        </View>
        {hint ? (
          <AppText variant="caption" color="success">
            {hint}
          </AppText>
        ) : null}
      </View>
      {showDivider ? <AppDivider style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  divider: {
    marginVertical: 0,
    marginLeft: 0,
  },
});
