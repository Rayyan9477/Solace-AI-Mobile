/**
 * The top of a conversation (prototype 07): the way back, who is answering, help,
 * and behind "More" what is done seldom.
 */

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { RoundButton } from "@/shared/layout/PageHeader";
import { HelpButton, HelpContext } from "@/shared/layout/Help";
import { useLayoutWidth } from "@/shared/layout/layout";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChatHeaderProps {
  /** Screen title. Defaults to "Solace". */
  title?: string;
  /** One line under it. Say truthfully what is answering. */
  status?: string;
  /** Left out when there is nothing to go back to. */
  onBack?: () => void;
  /** Opens help. */
  onHelp?: () => void;
  /** Ends the talk. Left out while there is nothing to end. */
  onFinish?: () => void;
  /** Deletes the conversation, or takes it off the list. */
  onDelete?: () => void;
  /** What `onDelete` does, in words. */
  deleteLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ChatHeader({
  title = "Solace",
  status = "AI companion",
  onBack,
  onHelp,
  onFinish,
  onDelete,
  deleteLabel = "Delete this conversation",
  testID = "chat-header",
  style,
}: ChatHeaderProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  // On a small phone there is no room for the line between the buttons.
  const isNarrow = useLayoutWidth() < 360;
  const line = (
    <Text style={[styles.status, { color: palette.sage[300], fontFamily: typography.fontFamily.sans }]}>
      {status}
    </Text>
  );

  const choice = (label: string, id: string, onPress: () => void, color: string) => (
    <TouchableOpacity
      testID={`${testID}-${id}`}
      onPress={() => {
        setIsOpen(false);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.pill, { backgroundColor: palette.midnight[700] }]}
    >
      <Text style={[styles.pillText, { color, fontFamily: typography.fontFamily.sansMedium }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.bar}>
        {onBack ? (
          <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID={`${testID}-back`} />
        ) : null}
        <View style={styles.identity}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
          >
            {title}
          </Text>
          {isNarrow ? null : line}
        </View>
        {onFinish || onDelete ? (
          <TouchableOpacity
            testID={`${testID}-more`}
            onPress={() => setIsOpen(!isOpen)}
            accessibilityRole="button"
            accessibilityLabel="More"
            {...a11yState({ expanded: isOpen }, "button")}
            style={[styles.pill, { backgroundColor: palette.midnight[700] }]}
          >
            <Text style={[styles.pillText, { color: palette.warm[100], fontFamily: typography.fontFamily.sansMedium }]}>
              More
            </Text>
          </TouchableOpacity>
        ) : null}
        {/* Help last, at the far right, as on every page. */}
        <HelpContext.Provider value={onHelp ?? null}>
          <HelpButton />
        </HelpContext.Provider>
      </View>
      {isNarrow ? line : null}
      {isOpen ? (
        <View testID={`${testID}-menu`} style={styles.menu}>
          {onFinish ? choice("Finish this conversation", "finish", onFinish, palette.sage[300]) : null}
          {onDelete ? choice(deleteLabel, "delete", onDelete, palette.peach[300]) : null}
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  bar: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 44 },
  container: { gap: 8, paddingBottom: 8, paddingHorizontal: 20, paddingTop: 16 },
  identity: { flex: 1, paddingLeft: 4 },
  menu: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" },
  pill: {
    alignItems: "center",
    borderRadius: shape.pill,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  pillText: { fontSize: 14, lineHeight: 20 },
  status: { fontSize: 13, lineHeight: 18 },
  title: { fontSize: 20, lineHeight: 26 },
});

export default ChatHeader;
