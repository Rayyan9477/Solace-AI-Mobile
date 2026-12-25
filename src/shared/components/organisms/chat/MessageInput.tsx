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
import { useTheme } from "../../../theme/useTheme";
import { shape } from "../../../theme/shape";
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

/** The colors of the theme in use. */
function useColors() {
  const { palette } = useTheme();
  return {
    background: palette.midnight[950],
    inputBg: palette.midnight[700],
    buttonBg: palette.sage[300],
    text: palette.warm[100],
    textSecondary: palette.warm[400],
    placeholder: palette.warm[500],
    iconDefault: palette.warm[200],
    attachmentBg: palette.midnight[600],
    recordingIndicator: palette.red[500],
    border: palette.midnight[600],
  };
}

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
  const colors = useColors();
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
    <View testID={testID} style={[styles.attachmentPreview, { backgroundColor: colors.attachmentBg }]}>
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
        <Text style={[styles.attachmentName, { color: colors.textSecondary }]} numberOfLines={1}>
          {attachment.name}
        </Text>
      )}
      <TouchableOpacity
        testID={`${testID}-remove`}
        style={[styles.attachmentRemove, { backgroundColor: colors.border }]}
        onPress={() => onRemove(attachment.id)}
        accessibilityLabel={`Remove ${attachment.name || "attachment"}`}
        accessibilityRole="button"
      >
        <Text style={[styles.attachmentRemoveText, { color: colors.text }]}>×</Text>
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
  const colors = useColors();
  return (
    <View testID={testID} style={[styles.voiceRecordingContainer, { backgroundColor: colors.inputBg }]}>
      <View style={[styles.recordingIndicator, { backgroundColor: colors.recordingIndicator }]} />
      <Text style={[styles.recordingText, { color: colors.textSecondary }]}>Recording</Text>
      <Text style={[styles.recordingDuration, { color: colors.text }]}>{formatDuration(duration)}</Text>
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
  const colors = useColors();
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
      style={[
        styles.container,
        { backgroundColor: colors.background, borderTopColor: colors.border },
        disabled && styles.containerDisabled,
        style,
      ]}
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
        <View style={[styles.inputContainer, { backgroundColor: colors.inputBg }]} onLayout={onLayout}>
          <TextInput
            testID={`${testID}-field`}
            style={[styles.input, { color: colors.text }, inputStyle]}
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
              isRecording && [styles.actionButtonActive, { backgroundColor: colors.recordingIndicator }],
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
            { backgroundColor: canSend && !disabled ? colors.buttonBg : colors.border },
          ]}
          onPress={handleSend}
          disabled={disabled || !canSend}
          accessibilityLabel="Send message"
          accessibilityRole="button"
        >
          <Icon
            name="send-outline"
            size={20}
            color={canSend && !disabled ? colors.background : colors.iconDefault}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: "center",
    height: 48,
    justifyContent: "center",
    width: 44,
  },
  actionButtonActive: {
    borderRadius: 22,
  },
  attachmentIcon: {
    alignItems: "center",
    borderRadius: shape.tile,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  attachmentImage: {
    borderRadius: shape.tile,
    height: 48,
    width: 48,
  },
  attachmentName: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    marginHorizontal: 8,
  },
  attachmentPreview: {
    alignItems: "center",
    borderRadius: shape.tile,
    flexDirection: "row",
    marginRight: 8,
    padding: 4,
  },
  attachmentRemove: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  attachmentRemoveText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
  },
  attachmentsContent: {
    paddingHorizontal: 12,
  },
  attachmentsRow: {
    marginBottom: 8,
  },
  container: {
    borderTopWidth: 1,
    paddingBottom: 8,
    paddingTop: 8,
  },
  containerDisabled: {
    opacity: 0.5,
  },
  input: {
    flex: 1,
    // Below 16, iPhones zoom in on the field.
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 22,
    maxHeight: 124,
    minHeight: 48,
    paddingHorizontal: PADDING_X,
    paddingVertical: 13,
  },
  inputContainer: {
    borderRadius: shape.field,
    flex: 1,
    marginHorizontal: 4,
  },
  inputRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    paddingHorizontal: 8,
  },
  recordingDuration: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
  },
  recordingIndicator: {
    borderRadius: shape.pill,
    height: 8,
    marginRight: 8,
    width: 8,
  },
  recordingText: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    marginRight: 8,
  },
  sendButton: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  voiceRecordingContainer: {
    alignItems: "center",
    borderRadius: shape.tile,
    flexDirection: "row",
    marginBottom: 8,
    marginHorizontal: 12,
    padding: 12,
  },
});

export default MessageInput;
