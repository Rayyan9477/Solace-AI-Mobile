/**
 * MessageInput Component
 * @description Chat message input with text, voice, and attachment support
 * @task Task 2.7.3: MessageInput Component
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - Text input with multiline support
 * - Attachment button
 * - Voice recording button
 * - Send button
 * - Attachment preview
 * - Voice recording UI
 * - Full accessibility support
 * - Dark mode first design
 */

import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

import type {
  MessageInputProps,
  InputAttachment,
} from "./MessageInput.types";
import { formatDuration, canSendMessage } from "./MessageInput.types";
import { palette } from "../../../theme";
import { useMeasuredWidth } from "../../primitives/useChart";
import { useIsWideWindow } from "../../../layout/layout";

const PADDING_X = 12;
/** On average, in the font of the field. */
const CHARACTER_WIDTH = 8;

export const linesOf = (text: string, perLine: number): number =>
  text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / Math.max(1, perLine))), 0);

/** A browser with a mouse or trackpad, so with keys to press too: not a phone's. */
const hasRealKeyboard = (): boolean =>
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  window.matchMedia?.("(hover: hover) and (pointer: fine)").matches === true;

type KeyDown = NativeSyntheticEvent<
  TextInputKeyPressEventData & { shiftKey?: boolean; isComposing?: boolean; keyCode?: number }
>;

/**
 * Color tokens from theme
 */
const colors = {
  // Background colors
  background: palette.midnight[950],
  inputBg: palette.midnight[700],
  buttonBg: palette.sage[300],

  // Text colors
  text: palette.warm[100],
  textSecondary: palette.warm[400],
  placeholder: palette.warm[500],

  // Icon colors
  iconDefault: palette.warm[400],
  iconActive: palette.sage[300],

  // Attachment
  attachmentBg: palette.midnight[600],

  // Recording
  recordingIndicator: palette.red[500],

  // Border
  border: palette.midnight[600],
};

/**
 * Attachment Preview Component
 */
interface AttachmentPreviewProps {
  attachment: InputAttachment;
  onRemove: (id: string) => void;
  testID?: string;
}

function AttachmentPreview({
  attachment,
  onRemove,
  testID,
}: AttachmentPreviewProps) {
  const getIconName = (): string => {
    switch (attachment.type) {
      case "image":
        return "image-outline";
      case "video":
        return "videocam-outline";
      case "audio":
        return "musical-notes-outline";
      case "file":
        return "document-outline";
      default:
        return "attach-outline";
    }
  };

  return (
    <View testID={testID} style={styles.attachmentPreview}>
      {attachment.type === "image" ? (
        <Image
          source={{ uri: attachment.uri }}
          style={styles.attachmentImage}
        />
      ) : (
        <View style={styles.attachmentIcon}>
          <Icon name={getIconName()} size={24} color={colors.iconDefault} />
        </View>
      )}
      {attachment.name && (
        <Text style={styles.attachmentName} numberOfLines={1}>
          {attachment.name}
        </Text>
      )}
      <TouchableOpacity
        testID={`${testID}-remove`}
        style={styles.attachmentRemove}
        onPress={() => onRemove(attachment.id)}
        accessibilityLabel={`Remove ${attachment.name || "attachment"}`}
        accessibilityRole="button"
      >
        <Text style={styles.attachmentRemoveText}>×</Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Voice Recording UI Component
 */
interface VoiceRecordingUIProps {
  duration: number;
  testID?: string;
}

function VoiceRecordingUI({ duration, testID }: VoiceRecordingUIProps) {
  return (
    <View testID={testID} style={styles.voiceRecordingContainer}>
      <View style={styles.recordingIndicator} />
      <Text style={styles.recordingText}>Recording</Text>
      <Text style={styles.recordingDuration}>{formatDuration(duration)}</Text>
    </View>
  );
}

/**
 * MessageInput Component
 *
 * @example
 * ```tsx
 * // Basic usage
 * <MessageInput
 *   value={message}
 *   onChangeText={setMessage}
 *   onSend={handleSend}
 *   placeholder="Type to start chatting..."
 * />
 *
 * // With attachments
 * <MessageInput
 *   value={message}
 *   onChangeText={setMessage}
 *   onSend={handleSend}
 *   attachments={attachments}
 *   onAttachmentPress={handleAttachment}
 *   onRemoveAttachment={handleRemove}
 * />
 * ```
 */
export function MessageInput({
  value = "",
  onChangeText,
  onSend,
  onAttachmentPress,
  onVoicePress,
  voiceLabel = "Record voice message",
  placeholder = "Type to start chatting...",
  disabled = false,
  showAttachment = true,
  showVoice = true,
  attachments,
  onRemoveAttachment,
  maxLength,
  multiline = true,
  maxLines = 5,
  voiceRecordingState = "idle",
  voiceRecordingDuration = 0,
  leftAddon,
  rightAddon,
  testID,
  accessibilityLabel,
  style,
  inputStyle,
}: MessageInputProps): React.ReactElement {
  const { width, onLayout } = useMeasuredWidth(240);
  const isRecording = voiceRecordingState === "recording";
  const canSend = canSendMessage(value, attachments);

  const handleSend = () => {
    if (disabled || !canSend) return;
    onSend?.(value, attachments);
  };

  const entersSends = useIsWideWindow() && hasRealKeyboard();
  const handleKeyPress = (event: KeyDown): void => {
    const { key, shiftKey, isComposing, keyCode } = event.nativeEvent;
    // While a character is being composed, Enter belongs to the keyboard (229 in Safari).
    if (key !== "Enter" || shiftKey || isComposing || keyCode === 229) return;
    event.preventDefault();
    handleSend();
  };

  return (
    <View
      testID={testID}
      style={[styles.container, disabled && styles.containerDisabled, style]}
    >
      {/* Attachments Row */}
      {attachments && attachments.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.attachmentsRow}
          contentContainerStyle={styles.attachmentsContent}
        >
          {attachments.map((attachment) => (
            <AttachmentPreview
              key={attachment.id}
              attachment={attachment}
              onRemove={onRemoveAttachment || (() => {})}
              testID={`${testID}-attachment-${attachment.id}`}
            />
          ))}
        </ScrollView>
      )}

      {/* Voice Recording UI */}
      {isRecording && (
        <VoiceRecordingUI
          duration={voiceRecordingDuration}
          testID={`${testID}-voice-recording`}
        />
      )}

      {/* Input Row */}
      <View style={styles.inputRow}>
        {/* Left Addon or Attachment Button */}
        {leftAddon ? (
          leftAddon
        ) : showAttachment ? (
          <TouchableOpacity
            testID={`${testID}-attachment-button`}
            style={styles.actionButton}
            onPress={onAttachmentPress}
            disabled={disabled}
            accessibilityLabel="Add attachment"
            accessibilityRole="button"
          >
            <Icon name="attach-outline" size={20} color={colors.iconDefault} />
          </TouchableOpacity>
        ) : null}

        {/* Text Input */}
        <View style={styles.inputContainer} onLayout={onLayout}>
          <TextInput
            testID={`${testID}-field`}
            style={[styles.input, inputStyle]}
            value={value}
            onChangeText={onChangeText}
            onKeyPress={entersSends ? handleKeyPress : undefined}
            placeholder={placeholder}
            placeholderTextColor={colors.placeholder}
            editable={!disabled}
            maxLength={maxLength}
            multiline={multiline}
            // Phones let it grow by themselves; a browser keeps the lines it is given.
            numberOfLines={
              Platform.OS === "web"
                ? Math.min(maxLines, linesOf(value, (width - PADDING_X * 2) / CHARACTER_WIDTH))
                : undefined
            }
            accessibilityLabel={accessibilityLabel || "Message input field"}
            returnKeyType="default"
          />
        </View>

        {/* Right Addon or Voice Button */}
        {rightAddon ? (
          rightAddon
        ) : showVoice ? (
          <TouchableOpacity
            testID={`${testID}-voice-button`}
            style={[
              styles.actionButton,
              isRecording && styles.actionButtonActive,
            ]}
            onPress={onVoicePress}
            disabled={disabled}
            accessibilityLabel={voiceLabel}
            accessibilityRole="button"
          >
            <Icon name="mic-outline" size={20} color={isRecording ? colors.text : colors.iconDefault} />
          </TouchableOpacity>
        ) : null}

        {/* Send Button */}
        <TouchableOpacity
          testID={`${testID}-send-button`}
          style={[
            styles.sendButton,
            (!canSend || disabled) && styles.sendButtonDisabled,
          ]}
          onPress={handleSend}
          disabled={disabled || !canSend}
          accessibilityLabel="Send message"
          accessibilityRole="button"
        >
          <Icon name="send-outline" size={18} color={colors.background} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  actionButtonActive: {
    backgroundColor: colors.recordingIndicator,
    borderRadius: 22,
  },
  attachmentIcon: {
    alignItems: "center",
    backgroundColor: colors.attachmentBg,
    borderRadius: 12,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  attachmentImage: {
    borderRadius: 12,
    height: 48,
    width: 48,
  },
  attachmentName: {
    color: colors.textSecondary,
    flex: 1,
    fontSize: 13,
    marginHorizontal: 8,
  },
  attachmentPreview: {
    alignItems: "center",
    backgroundColor: colors.attachmentBg,
    borderRadius: 12,
    flexDirection: "row",
    marginRight: 8,
    padding: 4,
  },
  attachmentRemove: {
    alignItems: "center",
    backgroundColor: colors.border,
    borderRadius: 999,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  attachmentRemoveText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "bold",
  },
  attachmentsContent: {
    paddingHorizontal: 12,
  },
  attachmentsRow: {
    marginBottom: 8,
  },
  container: {
    backgroundColor: colors.background,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingBottom: 8,
    paddingTop: 8,
  },
  containerDisabled: {
    opacity: 0.5,
  },
  input: {
    color: colors.text,
    flex: 1,
    // Below 16, iPhones zoom in on the field.
    fontSize: 16,
    lineHeight: 22,
    maxHeight: 124,
    minHeight: 44,
    paddingHorizontal: PADDING_X,
    paddingVertical: 12,
  },
  inputContainer: {
    backgroundColor: colors.inputBg,
    borderRadius: 24,
    flex: 1,
    marginHorizontal: 8,
  },
  inputRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    paddingHorizontal: 8,
  },
  recordingDuration: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
  },
  recordingIndicator: {
    backgroundColor: colors.recordingIndicator,
    borderRadius: 999,
    height: 8,
    marginRight: 8,
    width: 8,
  },
  recordingText: {
    color: colors.textSecondary,
    fontSize: 15,
    marginRight: 8,
  },
  sendButton: {
    alignItems: "center",
    backgroundColor: colors.buttonBg,
    borderRadius: 999,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  sendButtonDisabled: {
    backgroundColor: colors.border,
    opacity: 0.5,
  },
  voiceRecordingContainer: {
    alignItems: "center",
    backgroundColor: colors.inputBg,
    borderRadius: 12,
    flexDirection: "row",
    marginBottom: 8,
    marginHorizontal: 12,
    padding: 12,
  },
});

export default MessageInput;
