import { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { router, useNavigation, usePreventRemove } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { fetchTravellerProfile, updateTravellerProfile, ProfileApiError } from '@/services/profileApi';
import type { ProfileUpdateInput, TravellerProfile } from '@/types/profile';
import { validateName, validatePinCode } from '@/utils/profileValidation';
import { Spacing } from '@/constants/theme';

type FormState = {
  name: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
};

function toDateInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function initialForm(profile: TravellerProfile): FormState {
  return {
    name: profile.name || '',
    gender: profile.gender || '',
    dateOfBirth: toDateInput(profile.dateOfBirth),
    nationality: profile.nationality || '',
    city: profile.city || '',
    state: profile.state || '',
    address: profile.address || '',
    pinCode: profile.pinCode || '',
  };
}

export default function EditProfileScreen() {
  const { status, user } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);
  const { profile, loading, error, refresh } = useProfile(authenticated);

  const content = loading && !profile ? (
    <ScreenContainer scroll>
      <PageHeader title="Edit Profile" subtitle="Update your account details" showBack />
      <LoadingState label="Loading profile…" />
    </ScreenContainer>
  ) : error && !profile ? (
    <ScreenContainer scroll>
      <PageHeader title="Edit Profile" subtitle="Update your account details" showBack />
      <AppCard padding="lg">
        <AppText variant="bodySecondary" color="textSecondary" align="center">
          Could not load your profile. Check your connection and try again.
        </AppText>
        <AppButton title="Retry" variant="outline" size="small" onPress={() => void refresh()} style={styles.retry} />
      </AppCard>
    </ScreenContainer>
  ) : profile ? (
    // key remounts the form whenever a different profile arrives so state
    // always initializes from verified server data — never stale cache.
    <EditProfileForm key={profile.id || profile.email} profile={profile} onSaved={refresh} />
  ) : null;

  return (
    <ProfileGate title="Edit Profile" subtitle="Update your account details" authenticated={authenticated}>
      {content}
    </ProfileGate>
  );
}

function EditProfileForm({ profile, onSaved }: { profile: TravellerProfile; onSaved: () => Promise<void> }) {
  const { updateUser } = useAuth();
  const [form, setForm] = useState<FormState>(() => initialForm(profile));
  const initial = useMemo(() => initialForm(profile), [profile]);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const navigation = useNavigation();

  const dirty = useMemo(
    () => (Object.keys(form) as (keyof FormState)[]).some((k) => form[k] !== initial[k]),
    [form, initial],
  );

  usePreventRemove(dirty && !saved, ({ data }) => {
    Alert.alert('Discard changes?', 'You have unsaved changes. Leaving will discard them.', [
      { text: 'Keep Editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  const set = useCallback((key: keyof FormState) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSaved(false);
  }, []);

  const save = useCallback(async () => {
    if (saving) return;
    const nextErrors: Partial<Record<keyof FormState, string>> = {};
    const nameProblem = validateName(form.name);
    if (nameProblem) nextErrors.name = nameProblem;
    const pinProblem = validatePinCode(form.pinCode);
    if (pinProblem) nextErrors.pinCode = pinProblem;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const input: ProfileUpdateInput = {
        name: form.name.trim(),
        gender: form.gender.trim() || undefined,
        dateOfBirth: form.dateOfBirth.trim() || undefined,
        nationality: form.nationality.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state.trim() || undefined,
        address: form.address.trim() || undefined,
        pinCode: form.pinCode.trim() || undefined,
      };
      await updateTravellerProfile(input);
      const fresh = await fetchTravellerProfile();
      await updateUser({ name: fresh.name || undefined, mobile: fresh.mobile || undefined });
      setSaved(true);
      await onSaved();
      Alert.alert('Profile updated', 'Your changes have been saved.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      setSaveError(e instanceof ProfileApiError ? e.message : 'Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [form, saving, onSaved, updateUser]);

  return (
    <ScreenContainer scroll={false}>
      <PageHeader title="Edit Profile" subtitle="Update your account details" showBack />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AppInput
            label="Full name"
            required
            value={form.name}
            onChangeText={set('name')}
            error={errors.name}
            autoCapitalize="words"
            maxLength={80}
          />
          <AppInput
            label="Gender"
            value={form.gender}
            onChangeText={set('gender')}
            placeholder="e.g. Female"
            maxLength={20}
          />
          <AppInput
            label="Date of birth"
            value={form.dateOfBirth}
            onChangeText={set('dateOfBirth')}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
          <AppInput
            label="Nationality"
            value={form.nationality}
            onChangeText={set('nationality')}
            maxLength={60}
          />
          <AppInput label="City" value={form.city} onChangeText={set('city')} maxLength={80} />
          <AppInput label="State" value={form.state} onChangeText={set('state')} maxLength={80} />
          <AppInput
            label="Address"
            value={form.address}
            onChangeText={set('address')}
            multiline
            maxLength={300}
            style={styles.multiline}
          />
          <AppInput
            label="PIN code"
            value={form.pinCode}
            onChangeText={set('pinCode')}
            error={errors.pinCode}
            keyboardType="number-pad"
            maxLength={6}
          />
          {saveError ? (
            <AppText variant="bodySecondary" color="error" align="center">
              {saveError}
            </AppText>
          ) : null}
          <AppButton
            title={saving ? 'Saving…' : 'Save Changes'}
            onPress={() => void save()}
            loading={saving}
            disabled={!dirty}
            fullWidth
            style={styles.save}
          />
          {!dirty ? (
            <AppText variant="caption" color="textMuted" align="center">
              No changes to save.
            </AppText>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: {
    gap: Spacing.md,
    paddingBottom: Spacing.huge,
  },
  multiline: {
    minHeight: 72,
    textAlignVertical: 'top',
    paddingTop: Spacing.sm,
  },
  save: {
    marginTop: Spacing.sm,
  },
  retry: {
    marginTop: Spacing.md,
    alignSelf: 'center',
  },
});
