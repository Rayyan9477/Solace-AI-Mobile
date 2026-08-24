/**
 * ProfileSetupDetailsScreen Component
 * @description Profile details form during profile setup
 * @task Task 3.3.2: Profile Setup Details Screen (Screen 16)
 * @phase Phase 3C: Refactored to use theme tokens
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { palette, applyShadow } from "../../../shared/theme";

/**
 * Inline message shown under Full Name.
 *
 * Phase 1 item 1.5 replaced an `Alert.alert` gate here. `Alert.alert` is a
 * no-op on react-native-web, so Continue read as a silently dead button in
 * the dev preview, and on native it is a modal interrupt where a quiet
 * message beside the field is both kinder and more accessible.
 */
const FULL_NAME_ERROR = "Enter your full name";

/** Read out when Continue is disabled, so the block is never unexplained. */
const DISABLED_CONTINUE_HINT = "Enter your full name to continue";

interface ProfileSetupDetailsScreenProps {
  onBack: () => void;
  onContinue: () => void;
  onEditPhoto: () => void;
  onGenderPress: () => void;
  onLocationPress: () => void;
}

type AccountType = "psychiatrist" | "patient" | "professional";

export function ProfileSetupDetailsScreen({
  onBack,
  onContinue,
  onEditPhoto,
  onGenderPress,
  onLocationPress,
}: ProfileSetupDetailsScreenProps): React.ReactElement {
  const [fullName, setFullName] = useState("");
  // Withhold the error until the field has been typed into once: an untouched
  // empty form is invalid, but the disabled CTA and its hint say so without
  // opening with a complaint.
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>("patient");
  const [weight, setWeight] = useState(65);
  const [gender, setGender] = useState("");
  const [location, setLocation] = useState("");

  const accountTypes: { id: AccountType; label: string }[] = [
    { id: "psychiatrist", label: "Psychiatrist" },
    { id: "patient", label: "Patient" },
    { id: "professional", label: "Professional" },
  ];

  const isFullNameValid = fullName.trim().length > 0;
  const fullNameError = fullNameTouched && !isFullNameValid ? FULL_NAME_ERROR : undefined;

  const handleFullNameChange = (text: string): void => {
    setFullNameTouched(true);
    setFullName(text);
  };

  return (
    <View testID="profile-setup-details-screen" style={styles.container}>
      {/* Curved Header */}
      <View testID="curved-header" style={styles.curvedHeader}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            testID="back-button"
            style={styles.backButton}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backButtonIcon}>{"<"}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile Setup</Text>
        </View>
        {/* Decorative squiggles */}
        <View style={styles.squiggle1} />
        <View style={styles.squiggle2} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Photo Section */}
        <View style={styles.photoSection}>
          <View testID="profile-photo" style={styles.profilePhoto}>
            <Icon name="person-circle-outline" size={40} color={palette.warm[400]} />
          </View>
          <TouchableOpacity
            testID="edit-photo-button"
            style={styles.editPhotoButton}
            onPress={onEditPhoto}
            accessibilityRole="button"
            accessibilityLabel="Edit profile photo"
          >
            <Icon name="camera-outline" size={14} color={palette.midnight[950]} />
          </TouchableOpacity>
        </View>

        {/* Form Section */}
        <View style={styles.formSection}>
          {/* Full Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <View
              style={[
                styles.inputContainer,
                fullNameError ? styles.inputContainerError : null,
              ]}
            >
              <Icon name="person-outline" size={20} color={palette.warm[400]} style={styles.inputIcon} />
              <TextInput
                testID="full-name-input"
                style={styles.textInput}
                value={fullName}
                onChangeText={handleFullNameChange}
                placeholder="Enter your full name"
                placeholderTextColor={palette.warm[400]}
                // Folding the message into the label is what makes the error
                // reachable when a screen reader focuses the field itself —
                // the alert below only fires as it appears.
                accessibilityLabel={
                  fullNameError
                    ? `Full name input, ${fullNameError}`
                    : "Full name input"
                }
              />
            </View>
            {fullNameError ? (
              <Text
                testID="full-name-error"
                style={styles.errorText}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                {fullNameError}
              </Text>
            ) : null}
          </View>

          {/* Email Address */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputIcon}>@</Text>
              <TextInput
                testID="email-input"
                style={styles.textInput}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor={palette.warm[400]}
                keyboardType="email-address"
                autoCapitalize="none"
                accessibilityLabel="Email address input"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputContainer}>
              <Icon name="lock-closed-outline" size={20} color={palette.warm[400]} style={styles.inputIcon} />
              <TextInput
                testID="password-input"
                style={styles.textInput}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={palette.warm[400]}
                secureTextEntry={!showPassword}
                accessibilityLabel="Password input"
              />
              <TouchableOpacity
                testID="password-toggle"
                style={styles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              >
                <Icon name={showPassword ? "eye-outline" : "eye-off-outline"} size={18} color={palette.warm[50]} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Account Type */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Account Type</Text>
            <View testID="account-type-selector" style={styles.pillSelector}>
              {accountTypes.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.pill,
                    accountType === type.id && styles.pillSelected,
                  ]}
                  onPress={() => setAccountType(type.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: accountType === type.id }}
                >
                  <Text
                    style={[
                      styles.pillText,
                      accountType === type.id && styles.pillTextSelected,
                    ]}
                  >
                    {type.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Weight */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Weight</Text>
            <View testID="weight-slider" style={styles.sliderContainer}>
              <Text style={styles.sliderLabel}>50kg</Text>
              <View style={styles.sliderTrack}>
                <View
                  style={[
                    styles.sliderFill,
                    { width: `${((weight - 50) / 50) * 100}%` },
                  ]}
                />
                <View
                  style={[
                    styles.sliderThumb,
                    { left: `${((weight - 50) / 50) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.sliderValue}>{weight}kg</Text>
              <Text style={styles.sliderLabel}>100kg</Text>
            </View>
          </View>

          {/* Gender */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Gender</Text>
            <TouchableOpacity
              testID="gender-dropdown"
              style={styles.dropdown}
              onPress={onGenderPress}
              accessibilityRole="button"
              accessibilityLabel="Select gender"
            >
              <Icon name="people-outline" size={20} color={palette.warm[400]} style={styles.dropdownIcon} />
              <Text style={[styles.dropdownText, !gender && styles.dropdownPlaceholder]}>{gender || "Select gender"}</Text>
              <Text style={styles.dropdownChevron}>▼</Text>
            </TouchableOpacity>
          </View>

          {/* Location */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Location</Text>
            <TouchableOpacity
              testID="location-dropdown"
              style={styles.dropdown}
              onPress={onLocationPress}
              accessibilityRole="button"
              accessibilityLabel="Select location"
            >
              <Icon name="location-outline" size={20} color={palette.warm[400]} style={styles.dropdownIcon} />
              <Text style={[styles.dropdownText, !location && styles.dropdownPlaceholder]}>{location || "Select location"}</Text>
              <Text style={styles.dropdownChevron}>▼</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Continue Button */}
        <TouchableOpacity
          testID="continue-button"
          style={[
            styles.continueButton,
            isFullNameValid ? null : styles.continueButtonDisabled,
          ]}
          disabled={!isFullNameValid}
          onPress={() => {
            // Belt and braces: `disabled` already blocks the press, but the
            // guard keeps the contract true if that ever stops holding.
            if (!isFullNameValid) {
              setFullNameTouched(true);
              return;
            }
            onContinue();
          }}
          accessibilityRole="button"
          accessibilityLabel="Continue to next step"
          accessibilityHint={isFullNameValid ? undefined : DISABLED_CONTINUE_HINT}
          accessibilityState={{ disabled: !isFullNameValid }}
        >
          <Text style={styles.continueButtonText}>Continue</Text>
          <Text style={styles.continueButtonIcon}>→</Text>
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: "center",
    borderColor: palette.warm[50],
    borderRadius: 20,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    width: 40,
  },
  backButtonIcon: {
    color: palette.warm[50],
    fontSize: 18,
    fontWeight: "600",
  },
  container: {
    backgroundColor: palette.midnight[950],
    flex: 1,
  },
  continueButton: {
    alignItems: "center",
    backgroundColor: palette.sage[300],
    borderRadius: 28,
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 32,
    marginTop: 24,
    minHeight: 56,
    paddingHorizontal: 32,
    paddingVertical: 16,
  },
  // Dimmed as a whole so the label keeps its contrast against the fill; the
  // inline error and the accessibilityHint carry the reason, because colour
  // must never be the only signal.
  continueButtonDisabled: {
    opacity: 0.6,
  },
  continueButtonIcon: {
    color: palette.midnight[950],
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 8,
  },
  continueButtonText: {
    color: palette.midnight[950],
    fontSize: 16,
    fontWeight: "600",
  },
  curvedHeader: {
    backgroundColor: palette.sage[300],
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    height: 140,
    overflow: "hidden",
    paddingHorizontal: 24,
    paddingTop: 60,
    position: "relative",
  },
  dropdown: {
    alignItems: "center",
    backgroundColor: palette.midnight[800],
    borderRadius: 12,
    flexDirection: "row",
    height: 56,
    paddingHorizontal: 16,
  },
  dropdownChevron: {
    color: palette.warm[400],
    fontSize: 12,
  },
  dropdownIcon: {
    marginRight: 12,
  },
  dropdownPlaceholder: {
    color: palette.warm[400],
  },
  dropdownText: {
    color: palette.warm[50],
    flex: 1,
    fontSize: 16,
  },
  editPhotoButton: {
    alignItems: "center",
    backgroundColor: palette.sage[300],
    borderRadius: 16,
    bottom: 0,
    height: 32,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    width: 32,
  },
  editPhotoIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
  // Peach, not red: cosmic treats warning as warm rather than alarming, and
  // this matches the inline error GlassInput already renders on Sign In.
  errorText: {
    color: palette.peach[300],
    fontSize: 13,
    marginTop: 6,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  formSection: {
    paddingHorizontal: 24,
  },
  headerContent: {
    alignItems: "center",
    flexDirection: "row",
    zIndex: 1,
  },
  headerTitle: {
    color: palette.warm[50],
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 16,
  },
  inputContainer: {
    alignItems: "center",
    backgroundColor: palette.midnight[800],
    borderRadius: 12,
    flexDirection: "row",
    height: 56,
    paddingHorizontal: 16,
  },
  inputContainerError: {
    borderColor: palette.peach[500],
    borderWidth: 1,
  },
  inputIcon: {
    marginRight: 12,
  },
  label: {
    color: palette.warm[50],
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  passwordToggle: {
    padding: 8,
  },
  photoPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  photoSection: {
    alignItems: "center",
    marginBottom: 24,
    marginTop: -50,
  },
  pill: {
    backgroundColor: palette.midnight[800],
    borderRadius: 20,
    marginRight: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pillSelected: {
    backgroundColor: palette.sage[300],
  },
  pillSelector: {
    flexDirection: "row",
  },
  pillText: {
    color: palette.warm[50],
    fontSize: 14,
    fontWeight: "500",
  },
  pillTextSelected: {
    color: palette.midnight[950],
  },
  profilePhoto: {
    alignItems: "center",
    backgroundColor: palette.midnight[800],
    borderColor: palette.sage[500],
    borderRadius: 50,
    borderWidth: 4,
    height: 100,
    justifyContent: "center",
    width: 100,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  scrollView: {
    flex: 1,
  },
  sliderContainer: {
    alignItems: "center",
    flexDirection: "row",
    height: 40,
  },
  sliderFill: {
    backgroundColor: palette.sage[300],
    borderRadius: 4,
    height: 8,
    left: 0,
    position: "absolute",
  },
  sliderLabel: {
    color: palette.warm[400],
    fontSize: 12,
    width: 40,
  },
  sliderThumb: {
    backgroundColor: palette.warm[50],
    borderRadius: 12,
    height: 24,
    marginLeft: -12,
    position: "absolute",
    ...applyShadow("md"),
    width: 24,
  },
  sliderTrack: {
    backgroundColor: palette.midnight[700],
    borderRadius: 4,
    flex: 1,
    height: 8,
    marginHorizontal: 8,
    position: "relative",
  },
  sliderValue: {
    color: palette.sage[300],
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
    width: 50,
  },
  squiggle1: {
    backgroundColor: palette.sage[500],
    borderRadius: 20,
    height: 40,
    opacity: 0.3,
    position: "absolute",
    right: 40,
    top: 30,
    transform: [{ rotate: "45deg" }],
    width: 60,
  },
  squiggle2: {
    backgroundColor: palette.sage[300],
    borderRadius: 15,
    height: 30,
    opacity: 0.3,
    position: "absolute",
    right: 80,
    top: 60,
    transform: [{ rotate: "-30deg" }],
    width: 45,
  },
  textInput: {
    color: palette.warm[50],
    flex: 1,
    fontSize: 16,
  },
  toggleIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
});

export default ProfileSetupDetailsScreen;
