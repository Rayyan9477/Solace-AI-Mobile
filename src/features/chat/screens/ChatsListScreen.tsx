/**
 * The conversations so far (prototype 24), the way to start a new one, and to
 * the thought records.
 */

import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { MAIN_ACTION_SPACE, MainAction } from "@/shared/components/atoms/buttons/MainAction";
import { GlassCard, IconTile } from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Conversation {
  id: string;
  title: string;
  preview: string;
  /** Total message count */
  msgs: number;
  /** e.g. "now" or "2h ago" */
  time: string;
  /** Whether the conversation has unread messages */
  unread?: boolean;
  /** Everything said, to be searched. Left out where it is not on the device. */
  searchText?: string;
}

export interface ChatsListScreenProps {
  conversations: Conversation[];
  /** The conversation open beside the list, if any. */
  selectedId?: string;
  onNewConversation: () => void;
  onConversationPress: (id: string) => void;
  onThoughtRecords?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Conversation row
// ---------------------------------------------------------------------------

interface ConversationRowProps {
  item: Conversation;
  selected: boolean;
  onPress: (id: string) => void;
}

function ConversationRow({ item, selected, onPress }: ConversationRowProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const messages = item.msgs === 1 ? "1 message" : `${item.msgs} messages`;
  const meta = { color: palette.warm[400], fontFamily: typography.fontFamily.sans };

  return (
    <TouchableOpacity
      testID={`conversation-row-${item.id}`}
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${messages}, ${item.time}${item.unread ? ", unread" : ""}.`}
      {...a11yState({ selected }, "button")}
    >
      <GlassCard style={[styles.card, selected && { borderColor: palette.aurora[300], borderWidth: 2 }]}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.rowTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }]}
          >
            {item.title}
          </Text>
          {item.unread ? (
            <View
              testID={`unread-dot-${item.id}`}
              style={[styles.unreadDot, { backgroundColor: palette.peach[300] }]}
            />
          ) : null}
        </View>
        {item.preview ? (
          <Text
            style={[styles.preview, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
            numberOfLines={2}
          >
            {item.preview}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          <Text style={[styles.meta, meta]}>{messages}</Text>
          <Text style={[styles.meta, meta]}>{item.time}</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export function ChatsListScreen({
  conversations,
  selectedId,
  onNewConversation,
  onConversationPress,
  onThoughtRecords,
  testID = "chats-list-screen",
  style,
}: ChatsListScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  /** Null while the search field is closed. */
  const [search, setSearch] = useState<string | null>(null);

  const canSearch = conversations.some(({ searchText }) => searchText !== undefined);
  const words = search?.trim().toLowerCase() ?? "";
  const filtered = conversations.filter(({ searchText = "", title }) =>
    `${title} ${searchText}`.toLowerCase().includes(words),
  );

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <PageHeader
        testID="header"
        title="Chats"
        // Beside a conversation, that one has the way to help.
        hideHelp={selectedId !== undefined}
        icons={
          canSearch
            ? [
                {
                  icon: search === null ? "search" : "x",
                  label: search === null ? "Search conversations" : "Close search",
                  onPress: () => setSearch(search === null ? "" : null),
                  testID: "search-button",
                },
              ]
            : []
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {search !== null ? (
          <TextInput
            testID="search-input"
            autoFocus
            value={search}
            onChangeText={setSearch}
            placeholder="Search your conversations"
            placeholderTextColor={palette.warm[500]}
            accessibilityLabel="Search your conversations"
            style={[
              styles.searchInput,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
                color: palette.warm[50],
                fontFamily: typography.fontFamily.sans,
              },
            ]}
          />
        ) : null}

        {onThoughtRecords ? (
          <TouchableOpacity
            testID="thought-records-link"
            onPress={onThoughtRecords}
            accessibilityRole="button"
            accessibilityLabel="Thought records"
            accessibilityHint="Look at one hard thought, step by step"
          >
            <GlassCard style={styles.card}>
              <View style={styles.records}>
                <IconTile iconName="brain" hue="aurora" size={44} iconSize={22} />
                <View style={styles.fill}>
                  <Text
                    style={[styles.rowTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }]}
                  >
                    Thought records
                  </Text>
                  <Text
                    style={[styles.preview, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
                  >
                    Look at one hard thought, step by step
                  </Text>
                </View>
                <AppIcon name="chevron-right" size={20} color={palette.warm[400]} />
              </View>
            </GlassCard>
          </TouchableOpacity>
        ) : null}

        <View testID="conversation-list" accessibilityLabel="Conversation list" style={styles.list}>
          {filtered.length === 0 ? (
            <Text
              testID="empty-state-text"
              style={[styles.emptyText, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
            >
              {conversations.length === 0
                ? "Whatever is on your mind, you can say it here."
                : "Nothing matches."}
            </Text>
          ) : (
            filtered.map((item) => (
              <ConversationRow
                key={item.id}
                item={item}
                selected={item.id === selectedId}
                onPress={onConversationPress}
              />
            ))
          )}
        </View>
      </ScrollView>

      <MainAction testID="new-conversation-fab" icon="plus" label="New chat" onPress={onNewConversation} />
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Aliases
// ---------------------------------------------------------------------------

export const ConversationsListScreen = ChatsListScreen;

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  card: { padding: 16 },
  emptyText: { fontSize: 16, lineHeight: 23, paddingVertical: 32, textAlign: "center" },
  fill: { flex: 1, gap: 2 },
  list: { gap: 12 },
  meta: { fontSize: 13, lineHeight: 18 },
  metaRow: { columnGap: 12, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 8 },
  preview: { fontSize: 14, lineHeight: 20 },
  records: { alignItems: "center", flexDirection: "row", gap: 12 },
  rowTitle: { flexShrink: 1, fontSize: 18, lineHeight: 24 },
  scroll: { gap: 24, paddingBottom: MAIN_ACTION_SPACE, paddingHorizontal: 20 },
  searchInput: {
    borderRadius: shape.field,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  titleRow: { alignItems: "center", flexDirection: "row", gap: 8, marginBottom: 4 },
  unreadDot: { borderRadius: 4, height: 8, width: 8 },
});

export default ChatsListScreen;
