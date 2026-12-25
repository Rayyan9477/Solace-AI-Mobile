/**
 * ChatBubble Component
 * @description Chat message bubble with user/AI variants
 * @task Task 2.7.1: ChatBubble Component
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - User and AI message variants
 * - Avatar display
 * - Timestamp and status indicators
 * - Emotion detection badges
 * - Message reactions
 * - Attachment support
 * - Full accessibility support
 * - Dark mode first design
 */

import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";

import type {
  ChatBubbleProps,
  EmotionDetection,
  MessageAttachment,
  MessageReaction,
  MessageStatus,
} from "./ChatBubble.types";
import { formatTimestamp, getEmotionColor } from "./ChatBubble.types";
import { useTheme } from "../../../theme/useTheme";
import { shape } from "../../../theme/shape";

/** The colors of the theme in use. */
function useColors() {
  const { palette } = useTheme();
  return {
    userBubble: palette.peach[300],
    aiBubble: palette.midnight[700],
    userText: palette.midnight[950],
    aiText: palette.warm[50],
    textSecondary: palette.warm[400],
    textMuted: palette.warm[400],
    avatarBg: palette.sage[300],
    orb: [palette.sage[300], palette.aurora[300], palette.lavender[300]] as const,
    statusSent: palette.sage[500],
    statusError: palette.red[500],
    reactionBg: palette.midnight[600],
    reactionSelected: palette.sage[300],
  };
}

/**
 * Avatar Component
 */
interface AvatarProps {
  uri?: string;
  sender: "user" | "ai";
  testID?: string;
}

function Avatar({ uri, sender, testID }: AvatarProps) {
  const colors = useColors();
  return (
    <View testID={testID} style={styles.avatar}>
      {uri ? (
        <Image source={{ uri }} style={styles.avatarImage} />
      ) : sender === "ai" ? (
        // A small orb, Solace's mark.
        <LinearGradient colors={colors.orb} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatarImage} />
      ) : (
        <Icon name="person-circle-outline" size={24} color={colors.avatarBg} />
      )}
    </View>
  );
}

/**
 * Status Indicator Component
 */
interface StatusIndicatorProps {
  status: MessageStatus;
  testID?: string;
}

function StatusIndicator({ status, testID }: StatusIndicatorProps) {
  const colors = useColors();
  const color =
    status === "read" ? colors.statusSent :
    status === "error" ? colors.statusError :
    colors.textMuted;

  if (status === "sent") {
    return (
      <Icon
        testID={testID}
        name="checkmark-outline"
        size={12}
        color={color}
        style={styles.statusIndicator}
      />
    );
  }
  if (status === "delivered" || status === "read") {
    return (
      <Icon
        testID={testID}
        name="checkmark-done-outline"
        size={12}
        color={color}
        style={styles.statusIndicator}
      />
    );
  }

  const fallbackText =
    status === "sending" ? "○" :
    status === "error" ? "!" :
    "";

  return (
    <Text
      testID={testID}
      style={[
        styles.statusIndicator,
        { color: status === "error" ? colors.statusError : colors.textMuted },
      ]}
    >
      {fallbackText}
    </Text>
  );
}

/**
 * Emotion Badge Component
 */
interface EmotionBadgeProps {
  emotion: EmotionDetection;
  testID?: string;
}

function EmotionBadge({ emotion, testID }: EmotionBadgeProps) {
  const colors = useColors();
  const backgroundColor = emotion.color || getEmotionColor(emotion.sentiment);
  const emotionText = emotion.emotions.join(", ");

  return (
    <View
      testID={testID}
      style={[styles.emotionBadge, { backgroundColor }]}
    >
      <Text style={[styles.emotionText, { color: colors.userText }]}>
        Emotion detected: {emotionText}
      </Text>
    </View>
  );
}

/**
 * Reaction Button Component
 */
interface ReactionButtonProps {
  reaction: MessageReaction;
  onPress: (emoji: string) => void;
  testID?: string;
}

function ReactionButton({ reaction, onPress, testID }: ReactionButtonProps) {
  const colors = useColors();
  return (
    <TouchableOpacity
      testID={testID}
      style={[
        styles.reactionButton,
        { backgroundColor: reaction.isSelected ? colors.reactionSelected : colors.reactionBg },
      ]}
      onPress={() => onPress(reaction.emoji)}
      accessibilityRole="button"
      accessibilityLabel={`React with ${reaction.emoji}, ${reaction.count} reactions`}
    >
      <Text style={styles.reactionEmoji}>{reaction.emoji}</Text>
      {reaction.count > 0 && (
        <Text style={[styles.reactionCount, { color: colors.aiText }]}>{reaction.count}</Text>
      )}
    </TouchableOpacity>
  );
}

/**
 * Attachment Preview Component
 */
interface AttachmentPreviewProps {
  attachment: MessageAttachment;
  onPress: (attachment: MessageAttachment) => void;
  testID?: string;
}

function AttachmentPreview({
  attachment,
  onPress,
  testID,
}: AttachmentPreviewProps) {
  const colors = useColors();
  return (
    <TouchableOpacity
      testID={testID}
      style={styles.attachmentContainer}
      onPress={() => onPress(attachment)}
      accessibilityRole="button"
      accessibilityLabel={`View ${attachment.type}: ${attachment.title || "attachment"}`}
    >
      {(attachment.type === "image" || attachment.type === "video") && (
        <Image
          source={{ uri: attachment.thumbnail || attachment.url }}
          style={styles.attachmentImage}
        />
      )}
      {attachment.title && (
        <Text style={[styles.attachmentTitle, { color: colors.textSecondary }]} numberOfLines={1}>
          {attachment.title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

/**
 * ChatBubble Component
 *
 * @example
 * ```tsx
 * // User message
 * <ChatBubble
 *   message="Hello, how are you?"
 *   sender="user"
 *   timestamp={new Date()}
 *   status="sent"
 * />
 *
 * // AI message with emotion
 * <ChatBubble
 *   message="I'm here to help!"
 *   sender="ai"
 *   senderName="Dr. Freud.AI"
 *   emotion={{ emotions: ["Happy"], sentiment: "positive" }}
 * />
 * ```
 */
export function ChatBubble({
  message,
  sender,
  timestamp,
  status,
  avatar,
  senderName,
  showAvatar = true,
  showTimestamp = true,
  isSequential = false,
  emotion,
  reactions,
  attachments,
  children,
  onLongPress,
  onReactionPress,
  onAttachmentPress,
  testID,
  accessibilityLabel,
  style,
}: ChatBubbleProps): React.ReactElement {
  const isUser = sender === "user";
  const colors = useColors();

  // Build accessibility label
  const defaultAccessibilityLabel = `${isUser ? "You" : senderName || "AI"}: ${message}`;

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel || defaultAccessibilityLabel}
      style={[
        styles.container,
        isUser ? styles.containerUser : styles.containerAI,
        isSequential && styles.containerSequential,
        style,
      ]}
    >
      {/* Avatar (left for AI, hidden for user) */}
      {!isUser && showAvatar && !isSequential && (
        <Avatar
          uri={avatar}
          sender={sender}
          testID={`${testID}-avatar`}
        />
      )}

      {/* Spacer for sequential AI messages */}
      {!isUser && showAvatar && isSequential && (
        <View style={styles.avatarSpacer} />
      )}

      {/* Message Content */}
      <View style={styles.messageWrapper}>
        {/* Sender Name (AI only, non-sequential) */}
        {!isUser && senderName && !isSequential && (
          <Text style={[styles.senderName, { color: colors.textSecondary }]}>{senderName}</Text>
        )}

        {/* Bubble */}
        <TouchableOpacity
          testID={`${testID}-content`}
          style={[
            styles.bubble,
            isUser ? styles.bubbleUser : styles.bubbleAI,
            { backgroundColor: isUser ? colors.userBubble : colors.aiBubble },
          ]}
          onLongPress={onLongPress}
          activeOpacity={onLongPress ? 0.7 : 1}
          accessible
          accessibilityRole="text"
        >
          {/* Attachments */}
          {attachments && attachments.length > 0 && (
            <View style={styles.attachmentsContainer}>
              {attachments.map((attachment) => (
                <AttachmentPreview
                  key={attachment.id}
                  attachment={attachment}
                  onPress={onAttachmentPress || (() => {})}
                  testID={`${testID}-attachment-${attachment.id}`}
                />
              ))}
            </View>
          )}

          {/* Message Text */}
          <Text
            style={[
              styles.messageText,
              { color: isUser ? colors.userText : colors.aiText },
            ]}
          >
            {message}
          </Text>

          {/* Custom Children */}
          {children}
        </TouchableOpacity>

        {/* Timestamp and Status Row */}
        {(showTimestamp || status) && (
          <View
            style={[
              styles.metaRow,
              isUser ? styles.metaRowUser : styles.metaRowAI,
            ]}
          >
            {showTimestamp && timestamp && (
              <Text style={[styles.timestamp, { color: colors.textMuted }]}>
                {formatTimestamp(timestamp)}
              </Text>
            )}
            {status && (
              <StatusIndicator
                status={status}
                testID={`${testID}-status`}
              />
            )}
          </View>
        )}

        {/* Reactions */}
        {reactions && reactions.length > 0 && (
          <View
            testID={`${testID}-reactions`}
            style={[
              styles.reactionsContainer,
              isUser ? styles.reactionsUser : styles.reactionsAI,
            ]}
          >
            {reactions.map((reaction) => (
              <ReactionButton
                key={reaction.emoji}
                reaction={reaction}
                onPress={onReactionPress || (() => {})}
                testID={`${testID}-reaction-${reaction.emoji}`}
              />
            ))}
          </View>
        )}
      </View>

      {/* Avatar (right for user) */}
      {isUser && showAvatar && !isSequential && (
        <Avatar
          uri={avatar}
          sender={sender}
          testID={`${testID}-avatar`}
        />
      )}

      {/* Spacer for sequential user messages */}
      {isUser && showAvatar && isSequential && (
        <View style={styles.avatarSpacer} />
      )}

      {/* Emotion Badge (centered, below bubble) */}
      {emotion && (
        <View style={styles.emotionContainer}>
          <EmotionBadge
            emotion={emotion}
            testID={`${testID}-emotion`}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  attachmentContainer: {
    borderRadius: shape.tile,
    marginBottom: 8,
    overflow: "hidden",
  },
  attachmentImage: {
    borderRadius: shape.tile,
    height: 120,
    width: "100%",
  },
  attachmentTitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    marginTop: 4,
  },
  attachmentsContainer: {
    marginBottom: 8,
  },
  avatar: {
    height: 24,
    marginHorizontal: 4,
    marginTop: 10,
    width: 24,
  },
  avatarImage: {
    borderRadius: shape.pill,
    height: 24,
    width: 24,
  },
  avatarSpacer: {
    marginHorizontal: 4,
    width: 24,
  },
  bubble: {
    // One sharp corner near the speaker: the "tail".
    borderRadius: shape.field,
    // Gives way to long words and links, which then break.
    flexShrink: 1,
    maxWidth: "100%",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleAI: {
    alignSelf: "flex-start",
    borderTopLeftRadius: 4,
  },
  bubbleUser: {
    alignSelf: "flex-end",
    borderTopRightRadius: 4,
  },
  container: {
    flexDirection: "row",
    marginBottom: 8,
    marginTop: 8,
    // Here, where the whole row is the measure: further in, a share of the
    // bubble's own width would keep it off its side.
    maxWidth: "88%",
    paddingHorizontal: 8,
  },
  containerAI: {
    alignSelf: "flex-start",
    flexDirection: "row",
  },
  containerSequential: {
    marginTop: 2,
  },
  containerUser: {
    alignSelf: "flex-end",
    flexDirection: "row",
  },
  emotionBadge: {
    alignSelf: "center",
    borderRadius: shape.tile,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  emotionContainer: {
    left: 0,
    position: "absolute",
    right: 0,
    top: "100%",
  },
  emotionText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  messageText: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 22,
  },
  messageWrapper: {
    flexShrink: 1,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: 4,
  },
  metaRowAI: {
    justifyContent: "flex-start",
  },
  metaRowUser: {
    justifyContent: "flex-end",
  },
  reactionButton: {
    alignItems: "center",
    borderRadius: shape.tile,
    flexDirection: "row",
    marginRight: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reactionCount: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    marginLeft: 4,
  },
  reactionEmoji: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  reactionsAI: {
    justifyContent: "flex-start",
  },
  reactionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 6,
  },
  reactionsUser: {
    justifyContent: "flex-end",
  },
  senderName: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginBottom: 4,
    marginLeft: 4,
  },
  statusIndicator: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    marginLeft: 4,
  },
  timestamp: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
  },
});

export default ChatBubble;
