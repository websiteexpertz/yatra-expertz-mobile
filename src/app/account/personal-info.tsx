import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { InfoRow } from '@/components/profile/InfoRow';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import {
  fetchTravellerProfile,
  removeProfileImage,
  uploadProfileImage,
  ProfileApiError,
} from '@/services/profileApi';
import { Spacing } from '@/constants/theme';

const MAX_PHOTO_BYTES = 4.5 * 1024 * 1024;

function formatDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateOnly(value?: string): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PersonalInfoScreen() {
  const { status, user, updateUser } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);
  const { profile, loading, error, refresh } = useProfile(authenticated);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const pickPhoto = useCallback(async () => {
    if (photoBusy) return;
    setPhotoError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPhotoError('Photo library permission is needed to change your profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
      setPhotoError('Image is too large — please choose a photo under 4.5 MB.');
      return;
    }
    const mime = asset.mimeType || 'image/jpeg';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
      setPhotoError('Only JPEG, PNG or WebP images are supported.');
      return;
    }
    setPhotoBusy(true);
    try {
      await uploadProfileImage(asset.uri, mime, asset.fileName || `avatar.${mime.split('/')[1] || 'jpg'}`);
      const fresh = await fetchTravellerProfile();
      await updateUser({ name: fresh.name || undefined, mobile: fresh.mobile || undefined });
      await refresh();
    } catch (e) {
      setPhotoError(e instanceof ProfileApiError ? e.message : 'Could not update profile photo.');
    } finally {
      setPhotoBusy(false);
    }
  }, [photoBusy, refresh, updateUser]);

  const removePhoto = useCallback(() => {
    Alert.alert('Remove photo', 'Remove your profile picture? You can add a new one later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setPhotoBusy(true);
          setPhotoError(null);
          try {
            await removeProfileImage();
            await refresh();
          } catch (e) {
            setPhotoError(e instanceof ProfileApiError ? e.message : 'Could not remove profile photo.');
          } finally {
            setPhotoBusy(false);
          }
        },
      },
    ]);
  }, [refresh]);

  const content = (
    <ScreenContainer scroll>
      <PageHeader title="Personal Information" subtitle="Your verified account details" showBack />
      {loading && !profile ? (
        <LoadingState label="Loading profile…" />
      ) : error && !profile ? (
        <AppCard padding="lg">
          <AppText variant="bodySecondary" color="textSecondary" align="center">
            Could not load your profile. Check your connection and try again.
          </AppText>
          <AppButton title="Retry" variant="outline" size="small" onPress={() => void refresh()} style={styles.retry} />
        </AppCard>
      ) : profile ? (
        <>
          <View style={styles.photoCard}>
            <ProfileAvatar name={profile.name} email={profile.email} imageUrl={profile.profileImage} size={88} />
            <View style={styles.photoActions}>
              <AppButton
                title={photoBusy ? 'Uploading…' : profile.profileImage ? 'Change Photo' : 'Add Photo'}
                variant="outline"
                size="small"
                loading={photoBusy}
                onPress={() => void pickPhoto()}
              />
              {profile.profileImage ? (
                <AppButton title="Remove" variant="text" size="small" disabled={photoBusy} onPress={removePhoto} />
              ) : null}
            </View>
          </View>
          {photoError ? (
            <AppText variant="caption" color="error" align="center" style={styles.photoError}>
              {photoError}
            </AppText>
          ) : null}

          <AppCard padding="none" style={styles.cardPad}>
            <InfoRow label="Full name" value={profile.name} />
            <InfoRow
              label="Email address"
              value={profile.email}
              hint={profile.emailVerified ? 'Verified' : undefined}
            />
            <InfoRow
              label="Mobile number"
              value={profile.mobile}
              hint={profile.mobile ? (profile.mobileVerified ? 'Verified' : 'Unverified') : undefined}
              showDivider={false}
            />
          </AppCard>

          {profile.createdAt ? (
            <AppText variant="caption" color="textMuted" style={styles.joined}>
              Member since {formatDate(profile.createdAt)}
            </AppText>
          ) : null}

          <AppCard padding="none" style={[styles.cardPad, styles.detailsCard]}>
            <AppText variant="cardTitle" style={styles.detailsTitle}>
              Additional details
            </AppText>
            <InfoRow label="Gender" value={profile.gender} />
            <InfoRow label="Date of birth" value={formatDateOnly(profile.dateOfBirth)} />
            <InfoRow label="Nationality" value={profile.nationality} />
            <InfoRow label="City" value={profile.city} />
            <InfoRow label="State" value={profile.state} />
            <InfoRow label="Address" value={profile.address} />
            <InfoRow label="PIN code" value={profile.pinCode} showDivider={false} />
          </AppCard>
          <AppText variant="caption" color="textMuted" style={styles.note}>
            To update your details, use Edit Profile. Email and mobile changes are managed under
            Email and Mobile Number.
          </AppText>
        </>
      ) : null}
    </ScreenContainer>
  );

  return (
    <ProfileGate title="Personal Information" subtitle="Your verified account details" authenticated={authenticated}>
      {content}
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    marginTop: Spacing.lg,
  },
  photoActions: {
    flex: 1,
    gap: Spacing.xs,
    alignItems: 'flex-start',
  },
  photoError: {
    marginTop: Spacing.sm,
  },
  cardPad: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  detailsCard: {
    marginTop: Spacing.lg,
  },
  detailsTitle: {
    paddingVertical: Spacing.md,
  },
  joined: {
    marginTop: Spacing.md,
    marginLeft: Spacing.xs,
  },
  note: {
    marginTop: Spacing.lg,
    marginHorizontal: Spacing.xs,
  },
  retry: {
    marginTop: Spacing.md,
    alignSelf: 'center',
  },
});
