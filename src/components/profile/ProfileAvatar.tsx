import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { AppText } from '@/components/ui/AppText';
import { resolveMediaUrl } from '@/services/travelHttp';
import { Colors } from '@/constants/theme';

export function profileInitials(name?: string, email?: string): string {
  const source = name?.trim() || email?.split('@')[0] || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? '?').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

export type ProfileAvatarProps = {
  name?: string;
  email?: string;
  /** Backend-relative (/api/files/…) or absolute image URL. */
  imageUrl?: string;
  size?: number;
};

/**
 * Profile photo when a verified upload exists, initials fallback otherwise.
 * Remote images resolve against the validated API origin only.
 */
export function ProfileAvatar({ name, email, imageUrl, size = 64 }: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);
  const resolved = imageUrl ? resolveMediaUrl(imageUrl) : undefined;
  const showImage = Boolean(resolved) && !failed;

  return (
    <View
      style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityLabel={name ? `Profile photo of ${name}` : 'Profile avatar'}>
      {showImage ? (
        <Image
          source={{ uri: resolved }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          contentFit="cover"
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
          <AppText
            variant={size >= 72 ? 'sectionHeading' : 'cardTitle'}
            color="primary">
            {profileInitials(name, email)}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: Colors.primaryLight,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
});
