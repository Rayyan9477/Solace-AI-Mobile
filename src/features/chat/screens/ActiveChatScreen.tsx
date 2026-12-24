/**
 * ActiveChatScreen — prototype v4.2 #07 AI Chat reskin (Sprint 6).
 *
 * Full local-state chat surface using Sprint 5 organisms:
 * ChatHeader, ChatBubble, ChatBubbleAction, ReactionChip, TypingIndicator,
 * MessageInput. Defaults to 6 seed messages with one action card and two
 * reaction chips to match the visual ground truth.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { VoiceSessionScreen } from "./VoiceSessionScreen";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  ChatBubble,
  ChatBubbleAction,
  ChatHeader,
  MessageInput,
  ReactionChip,
  TypingIndicator,
} from "@/shared/components/organisms/chat";
import { ServiceNotice } from "@/shared/components/molecules/feedback/ServiceNotice";
import { sendMessage } from "@/features/chat/services/mockChatService";
import { keepDraft, onItsWay, takeDraft } from "@/features/chat/drafts";
import { crisisSeenAt, describeSession, noteCrisis, type SessionFacts } from "@/features/chat/session";
import { announce } from "@/shared/platform/announce";
import { joinWords } from "@/shared/speech/types";
import { MAX_MESSAGE_LENGTH } from "@/shared/services/backend";
import { detectCrisisSignals } from "@/features/chat/services/crisisClassifier";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text: string;
  timestamp: number;
  /** The message did not reach Solace. */
  failed?: boolean;
  /** Optional embedded action card */
  action?: {
    iconName?: string;
    title: string;
    subtitle?: string;
    ctaLabel?: string;
    onPress: () => void;
  };
  /** Optional reaction chips after this message */
  reactions?: {
    id: string;
    label: string;
    iconName?: string;
    selected?: boolean;
    onPress: () => void;
  }[];
}

/** A failed send. The message is shown to the user as it is. */
export class SendMessageError extends Error {
  /** The service refused the message but recognised a crisis in it. */
  readonly crisis: boolean;

  constructor(message: string, crisis = false) {
    super(message);
    this.name = "SendMessageError";
    this.crisis = crisis;
  }
}

export type SendMessage = (text: string) => Promise<{
  reply: string;
  action?: ChatMessage["action"];
  /** The service, rather than the on-device classifier, flagged a crisis. */
  crisis?: boolean;
}>;

export interface ActiveChatScreenProps {
  conversationId?: string;
  /** Whose unsent words these are. See `drafts`. */
  account?: string;
  /** Optional pre-populated messages */
  initialMessages?: ChatMessage[];
  onClose?: () => void;
  onPhonePress?: () => void;
  onMorePress?: () => void;
  /** Offers to report a reply. Left out where there is nobody to report to. */
  onReportReply?: (reply: string) => void;
  /** Called with what is known about the talk, once something was said. */
  onFinish?: (facts: SessionFacts) => void;
  /** What `onMorePress` does, in words. */
  moreLabel?: string;
  /** Status line under the title. Say truthfully what is answering. */
  statusLabel?: string;
  /** Shown above the conversation, e.g. when earlier messages are missing. */
  notice?: string;
  /** Opens crisis support. Replaces the phone button's action when given. */
  onCrisisSupport?: () => void;
  /**
   * Override the mock send. Defaults to mockChatService.sendMessage. Reject
   * with a {@link SendMessageError} to say what went wrong.
   */
  onSendMessage?: SendMessage;
  /** Resend a failed message. Defaults to `onSendMessage`. */
  onRetryMessage?: SendMessage;
  /**
   * Invoked synchronously when the rule-based crisis classifier detects a
   * positive match in the user's outgoing message (Sprint 9 8.4 wiring). The
   * host (RootNavigator) typically handles this by navigating to the
   * CrisisModal stack. The chat send still proceeds so the AI surface can
   * follow up with the safety script — the modal is an additional layer.
   */
  onCrisisDetected?: (input: string) => void;
  /**
   * Speaking instead of typing, where the device can understand speech by
   * itself. Left out where it cannot.
   */
  voice?: {
    /** Something is in front of this page, so the microphone has to be off. */
    readonly isCovered: boolean;
    /** Says so where the answers are not real ones. */
    readonly replyNotice?: string;
  };
  testID?: string;
}

// ---------------------------------------------------------------------------
// Default seed messages
// ---------------------------------------------------------------------------

const noop = (): void => {
  // placeholder
};

export const DEFAULT_INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "seed-1",
    role: "ai",
    text: "Hey there. How are you feeling about things today?",
    timestamp: Date.now() - 10 * 60_000,
  },
  {
    id: "seed-2",
    role: "user",
    text: "Honestly, pretty anxious. I keep replaying a meeting in my head.",
    timestamp: Date.now() - 9 * 60_000,
  },
  {
    id: "seed-3",
    role: "ai",
    text: "That's a really common pattern called rumination. Let's try a quick grounding exercise to interrupt it.",
    timestamp: Date.now() - 8 * 60_000,
    reactions: [
      {
        id: "r-helped",
        label: "This helped",
        iconName: "thumbs-up",
        selected: false,
        onPress: noop,
      },
      {
        id: "r-not-quite",
        label: "Not quite",
        iconName: "thumbs-down",
        selected: false,
        onPress: noop,
      },
    ],
    action: {
      iconName: "wind",
      title: "Try: 4-7-8 Breathing",
      subtitle: "2 minutes · in-app",
      ctaLabel: "Try now",
      onPress: noop,
    },
  },
  {
    id: "seed-4",
    role: "user",
    text: "Okay, I'll try it. What do I do first?",
    timestamp: Date.now() - 7 * 60_000,
  },
  {
    id: "seed-5",
    role: "ai",
    text: "Inhale slowly through your nose for 4 counts, hold for 7, then exhale through your mouth for 8. Ready to go?",
    timestamp: Date.now() - 6 * 60_000,
  },
  {
    id: "seed-6",
    role: "user",
    text: "Yes, starting now.",
    timestamp: Date.now() - 5 * 60_000,
  },
];

/** After a pause this long the time is worth saying again. */
const TIME_GAP_MS = 10 * 60_000;

/** How close to the end, in points, still counts as reading the latest. */
const NEAR_BOTTOM = 80;

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

function EmptyState(): React.ReactElement {
  const { palette } = useTheme();
  return (
    <View style={styles.emptyState}>
      <Text style={[styles.emptyText, { color: palette.warm[200] }]}>
        Say something. Solace is listening.
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Message row — renders ChatBubble + optional action + optional reaction chips
// ---------------------------------------------------------------------------

interface MessageRowProps {
  item: ChatMessage;
  /** The one above is from the same side. */
  isSequential: boolean;
  /** Time is shown only now and then: before a pause, and on the last. */
  showTime: boolean;
  onReactionToggle: (msgId: string, reactionId: string) => void;
  /** Left out while an answer is on its way. */
  onRetry?: (message: ChatMessage) => void;
  onReport?: (reply: string) => void;
}

function MessageRow({
  item,
  isSequential,
  showTime,
  onReactionToggle,
  onRetry,
  onReport,
}: MessageRowProps): React.ReactElement {
  const { palette } = useTheme();
  const isUser = item.role === "user";

  return (
    <View testID={`message-row-${item.id}`}>
      <ChatBubble
        testID={isUser ? `user-bubble-${item.id}` : `ai-bubble-${item.id}`}
        message={item.text}
        sender={item.role === "user" ? "user" : "ai"}
        timestamp={new Date(item.timestamp)}
        showTimestamp={showTime}
        showAvatar={!isUser}
        isSequential={isSequential}
        accessibilityLabel={`${isUser ? "You" : "Solace"}: ${item.text}${
          item.failed ? ". Not sent" : ""
        }`}
      />

      {item.failed ? (
        <Text
          testID={`not-sent-${item.id}`}
          style={[styles.notSent, { color: palette.peach[300] }]}
        >
          Not sent
        </Text>
      ) : null}
      {item.failed && onRetry ? (
        <TouchableOpacity
          testID={`resend-${item.id}`}
          onPress={() => onRetry(item)}
          accessibilityRole="button"
          accessibilityLabel={`Send again: ${item.text}`}
          style={styles.resend}
        >
          <Text style={[styles.resendText, { color: palette.aurora[300] }]}>Send again</Text>
        </TouchableOpacity>
      ) : null}

      {!isUser && onReport ? (
        <TouchableOpacity
          testID={`report-${item.id}`}
          onPress={() => onReport(item.text)}
          accessibilityRole="button"
          accessibilityLabel={`Report this reply: ${item.text}`}
          style={styles.report}
        >
          <Text style={[styles.reportText, { color: palette.warm[400] }]}>Report</Text>
        </TouchableOpacity>
      ) : null}

      {/* Embedded action card — only below AI messages */}
      {!isUser && item.action ? (
        <View style={styles.actionWrapper}>
          <ChatBubbleAction
            testID={`action-card-${item.id}`}
            iconName={item.action.iconName ?? "wind"}
            title={item.action.title}
            subtitle={item.action.subtitle}
            ctaLabel={item.action.ctaLabel ?? "Try now"}
            onPress={item.action.onPress}
          />
        </View>
      ) : null}

      {/* Reaction chips row */}
      {!isUser && item.reactions && item.reactions.length > 0 ? (
        <View
          testID={`reactions-row-${item.id}`}
          style={styles.reactionsRow}
          accessibilityLabel="Rate this response"
        >
          {item.reactions.map((chip) => (
            <ReactionChip
              key={chip.id}
              testID={`reaction-chip-${chip.id}`}
              label={chip.label}
              iconName={chip.iconName}
              selected={chip.selected ?? false}
              onPress={() => onReactionToggle(item.id, chip.id)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export function ActiveChatScreen({
  conversationId,
  account = "demo",
  initialMessages = DEFAULT_INITIAL_MESSAGES,
  onClose,
  onPhonePress,
  onMorePress,
  onFinish,
  onReportReply,
  moreLabel,
  statusLabel,
  notice,
  onCrisisSupport,
  onSendMessage,
  onRetryMessage,
  onCrisisDetected,
  voice,
  testID = "active-chat-screen",
}: ActiveChatScreenProps): React.ReactElement {
  const { palette } = useTheme();
  useReducedMotion();

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [inputValue, setValue] = useState(() =>
    takeDraft(account, conversationId, initialMessages.filter(({ role }) => role === "user").pop()?.text),
  );
  const typed = useRef(inputValue);
  /** Kept at once: the session can end before the page is drawn again. */
  const setInputValue = (next: string): void => {
    typed.current = next;
    keepDraft(account, conversationId, next);
    setValue(next);
  };
  // Written before the conversation had its id: it moves along.
  const idBefore = useRef(conversationId);
  useEffect(() => {
    if (idBefore.current === undefined && conversationId !== undefined) {
      keepDraft(account, conversationId, typed.current);
      keepDraft(account, undefined, "");
    }
    idBefore.current = conversationId;
  }, [account, conversationId]);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [failure, setFailure] = useState<{
    readonly messageId: string;
    readonly text: string;
    readonly reason: string;
  } | null>(null);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);
  // The service may keep flagging a conversation once it has seen a crisis.
  // Reopening the modal over every later reply would trap the user behind it,
  // so a run of flagged replies opens it once. An unflagged reply ends the run.
  // The on-device classifier still opens it for every message that matches.
  const crisisShownRef = useRef<boolean>(false);
  // Open on the latest message and keep up with new ones, including a reply
  // that arrives while the crisis modal covers this screen. Stops once the
  // user scrolls up to read, so the list never pulls them back down.
  const followLatestRef = useRef<boolean>(true);
  const lastOffsetRef = useRef<number>(0);
  const contentHeightRef = useRef<number>(0);
  // Not `scrollToEnd`: it estimates from the cells measured so far and stops
  // short in a long history. Platforms clamp an offset past the end.
  const scrollToLatest = (): void => {
    if (!followLatestRef.current) return;
    flatListRef.current?.scrollToOffset({
      offset: contentHeightRef.current,
      animated: false,
    });
  };

  // Toggle a reaction chip's selected state locally
  const handleReactionToggle = useCallback(
    (msgId: string, reactionId: string): void => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== msgId || !msg.reactions) return msg;
          return {
            ...msg,
            reactions: msg.reactions.map((chip) =>
              chip.id === reactionId
                ? { ...chip, selected: !chip.selected }
                : chip,
            ),
          };
        }),
      );
    },
    [],
  );

  const excess = inputValue.trim().length - MAX_MESSAGE_LENGTH;

  /** Not in danger, but carrying a lot. Then a person is offered, and nothing opens. */
  const [soundsHeavy, setSoundsHeavy] = useState(false);
  /** Before anything else, so that help is there even when nothing is sent. */
  const lookForCrisis = (text: string): void => {
    const { isHeavy, matched } = detectCrisisSignals(text);
    if (isHeavy) setSoundsHeavy(true);
    if (!onCrisisDetected || !matched) return;
    crisisShownRef.current = true;
    noteCrisis(conversationId);
    onCrisisDetected(text);
  };
  /** Spoken words help was already offered for, before they were sent. */
  const offeredFor = useRef("");
  const lookAtUnsent = (words: string): void => {
    if (words === offeredFor.current) return;
    offeredFor.current = words;
    lookForCrisis(words);
  };

  /** Typed or spoken. @returns the answer, or null when it did not go through */
  const post = async (text: string): Promise<string | null> => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text,
      timestamp: Date.now(),
    };
    followLatestRef.current = true;
    setMessages((prev) => [...prev, userMsg]);
    return deliver(text, userMsg.id, onSendMessage);
  };

  const handleSend = async (): Promise<void> => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    lookForCrisis(trimmed);
    // It stays in the field, with a word on why.
    if (excess > 0) return;
    setInputValue("");
    await post(trimmed);
  };

  const [isTalking, setIsTalking] = useState(false);
  const isTalkingRef = useRef(false);
  isTalkingRef.current = isTalking;

  const reportServiceCrisis = (text: string, crisis: boolean): void => {
    if (crisis && !crisisShownRef.current) onCrisisDetected?.(text);
    crisisShownRef.current = crisis;
    if (crisis) noteCrisis(conversationId);
  };

  const deliver = async (
    trimmed: string,
    messageId: string,
    send: SendMessage | undefined,
  ): Promise<string | null> => {
    setFailure(null);
    setIsTyping(true);
    const unsent = onItsWay(account, conversationId, trimmed);

    try {
      let reply: string;
      let action: ChatMessage["action"] | undefined;

      if (send) {
        const result = await send(trimmed);
        reply = result.reply;
        action = result.action;
        reportServiceCrisis(trimmed, result.crisis === true);
      } else {
        const result = await sendMessage({ input: trimmed, mode: "cbt" });
        reply = result.text;
      }
      unsent.sent();

      // 600ms typing pause minimum (mockChatService already delays, but
      // onSendMessage override may not — keep the indicator visible briefly)
      await new Promise<void>((resolve) => setTimeout(resolve, 600));

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "ai",
        text: reply,
        timestamp: Date.now(),
        action,
      };

      setIsTyping(false);
      setMessages((prev) => [
        ...prev.map((msg) =>
          msg.id === messageId && msg.failed ? { ...msg, failed: false } : msg,
        ),
        aiMsg,
      ]);
      // While speaking it is read aloud already.
      if (!isTalkingRef.current) announce(`Solace: ${reply}`);
      return reply;
    } catch (error) {
      unsent.failed();
      // Only a positive counts here: an outage says nothing about the user.
      if (error instanceof SendMessageError && error.crisis) {
        reportServiceCrisis(trimmed, true);
      }
      setIsTyping(false);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, failed: true } : msg,
        ),
      );
      setFailure({
        messageId,
        text: trimmed,
        reason:
          error instanceof SendMessageError
            ? error.message
            : "Your message didn't send.",
      });
      return null;
    }
  };

  const resend = useRef<(message: ChatMessage) => void>(noop);
  resend.current = (message) =>
    void deliver(message.text, message.id, onRetryMessage ?? onSendMessage);

  const renderItem = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => (
      <MessageRow
        item={item}
        isSequential={messages[index - 1]?.role === item.role}
        showTime={(messages[index + 1]?.timestamp ?? Infinity) - item.timestamp > TIME_GAP_MS}
        onReactionToggle={handleReactionToggle}
        // The notice below has the button for the latest one.
        onRetry={isTyping || item.id === failure?.messageId ? undefined : (message) => resend.current(message)}
        onReport={onReportReply}
      />
    ),
    [failure?.messageId, handleReactionToggle, isTyping, messages, onReportReply],
  );

  const session = describeSession(messages, crisisSeenAt(conversationId));

  const keyExtractor = useCallback((item: ChatMessage): string => item.id, []);

  if (voice && isTalking) {
    return (
      <VoiceSessionScreen
        isCovered={voice.isCovered}
        replyNotice={voice.replyNotice}
        onSend={async (text) => {
          if (text !== offeredFor.current) lookForCrisis(text);
          offeredFor.current = "";
          if (text.length <= MAX_MESSAGE_LENGTH) return post(text);
          // Nothing is cut off: the field says what is wrong, and it can be shortened there.
          setIsTalking(false);
          setInputValue(text);
          return null;
        }}
        onSendAgain={async () =>
          failure &&
          deliver(failure.text, failure.messageId, onRetryMessage ?? onSendMessage)
        }
        onCrisisSupport={onCrisisSupport}
        onUnsent={lookAtUnsent}
        onType={(unsent) => {
          if (unsent) lookAtUnsent(unsent);
          setIsTalking(false);
          setInputValue(joinWords(typed.current, unsent));
        }}
      />
    );
  }

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.container}
    >
      <ChatHeader
        testID={`${testID}-header`}
        title="Solace"
        status={statusLabel}
        onBack={onClose}
        onHelp={onCrisisSupport ?? onPhonePress}
        onFinish={session && onFinish ? () => onFinish(session) : undefined}
        onDelete={onMorePress}
        deleteLabel={moreLabel}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
      >
        {notice ? (
          <Text
            testID="chat-notice"
            style={[styles.notice, { color: palette.warm[200] }]}
          >
            {notice}
          </Text>
        ) : null}

        <FlatList
          ref={flatListRef}
          testID="message-list"
          data={messages}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          style={styles.messageList}
          contentContainerStyle={[
            styles.messageListContent,
            messages.length === 0 && styles.messageListEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          windowSize={10}
          maxToRenderPerBatch={10}
          initialNumToRender={15}
          removeClippedSubviews
          onContentSizeChange={(_width, height) => {
            contentHeightRef.current = height;
            scrollToLatest();
          }}
          // On web a covered screen loses its scroll position; this fires when
          // it is uncovered.
          onLayout={scrollToLatest}
          onScroll={({ nativeEvent }) => {
            const { contentOffset, contentSize, layoutMeasurement } =
              nativeEvent;
            // Zero height: covered by another screen, not scrolled.
            if (layoutMeasurement.height === 0) return;
            const nearBottom =
              contentOffset.y + layoutMeasurement.height >=
              contentSize.height - NEAR_BOTTOM;
            // Being short of the end is not enough: that also happens when
            // content grows. Only the user moves the list upwards.
            const movedUp = contentOffset.y < lastOffsetRef.current;
            lastOffsetRef.current = contentOffset.y;
            if (nearBottom) followLatestRef.current = true;
            else if (movedUp) followLatestRef.current = false;
          }}
          scrollEventThrottle={100}
          accessibilityLabel="Chat messages"
          ListEmptyComponent={<EmptyState />}
        />

        {isTyping ? (
          <TypingIndicator
            testID="typing-indicator"
            isTyping
            variant="combined"
            size="md"
            showAvatar={false}
          />
        ) : null}

        {failure ? (
          <ServiceNotice
            testID="send-failure"
            message={failure.reason}
            onRetry={() =>
              void deliver(
                failure.text,
                failure.messageId,
                onRetryMessage ?? onSendMessage,
              )
            }
            onCrisisSupport={onCrisisSupport ?? noop}
          />
        ) : null}

        {soundsHeavy && onCrisisSupport ? (
          <TouchableOpacity
            testID="heavy-support-link"
            onPress={onCrisisSupport}
            accessibilityRole="button"
            style={styles.supportLink}
          >
            <Text style={[styles.supportText, { color: palette.peach[300] }]}>
              Would it help to talk to someone? Support is here, day and night
            </Text>
          </TouchableOpacity>
        ) : null}

        {excess > 0 ? (
          <Text
            testID="message-too-long"
            accessibilityRole="alert"
            style={[styles.tooLong, { color: palette.peach[300] }]}
          >
            {`This is ${excess} ${excess === 1 ? "character" : "characters"} too long to send at once. You could send it in parts.`}
          </Text>
        ) : null}
        <MessageInput
          testID="message-input"
          value={inputValue}
          onChangeText={setInputValue}
          onSend={handleSend}
          placeholder="Type how you feel…"
          showAttachment={false}
          showVoice={voice !== undefined}
          onVoicePress={() => setIsTalking(true)}
          voiceLabel="Speak instead of typing"
        />
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles — properties alphabetically sorted per coding rules
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  actionWrapper: {
    marginBottom: 4,
    marginLeft: 40,
    marginRight: 16,
    marginTop: 2,
  },
  container: {
    flex: 1,
  },
  emptyState: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
  },
  keyboardAvoid: {
    flex: 1,
  },
  messageList: {
    flex: 1,
  },
  messageListContent: {
    paddingBottom: 16,
    paddingTop: 16,
  },
  messageListEmpty: {
    flex: 1,
  },
  notSent: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginBottom: 4,
    marginHorizontal: 16,
    textAlign: "right",
  },
  notice: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 19,
    paddingHorizontal: 16,
    paddingTop: 12,
    textAlign: "center",
  },
  reactionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
    marginLeft: 40,
    marginRight: 16,
    marginTop: 4,
  },
  report: { alignSelf: "flex-start", justifyContent: "center", marginLeft: 40, minHeight: 44, minWidth: 44 },
  reportText: { fontFamily: "Inter_400Regular", fontSize: 13 },
  resend: { alignSelf: "flex-end", justifyContent: "center", marginHorizontal: 16, minHeight: 44 },
  resendText: { fontFamily: "Inter_500Medium", fontSize: 14 },
  supportLink: { justifyContent: "center", minHeight: 44, paddingHorizontal: 24, paddingVertical: 8 },
  supportText: { fontFamily: "Inter_500Medium", fontSize: 15, lineHeight: 21, textAlign: "center" },
  tooLong: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 19,
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
});

export default ActiveChatScreen;
