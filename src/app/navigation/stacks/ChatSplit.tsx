/** Conversations and the open one side by side, where there is room for both. */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  LayoutWidth,
  useHasTwoColumns,
  useLayoutWidth,
} from "../../../shared/layout/layout";
import { useTheme } from "../../../shared/theme/useTheme";
import type { ChatStackParamList } from "../../../shared/types/navigation";

const LIST_WIDTH = 340;

type ListRoute = NativeStackScreenProps<ChatStackParamList, "ChatsList">;
type ConversationRoute = NativeStackScreenProps<ChatStackParamList, "ActiveChat">;

export interface ChatsListProps extends Pick<ListRoute, "navigation"> {
  /** The conversation open next to the list. */
  openConversationId?: string;
  /** Goes up when a conversation changed, so the list has to load again. */
  revision?: number;
}

export interface ActiveChatProps extends ConversationRoute {
  /** The list is on screen too, so there is nothing to go back to. */
  besideList?: boolean;
  /** A message was sent or received. */
  onActivity?: () => void;
}

/** Builds the two chat routes from a list and a conversation. */
export function createChatRoutes(
  List: React.ComponentType<ChatsListProps>,
  Conversation: React.ComponentType<ActiveChatProps>,
): {
  ChatsListRoute: React.ComponentType<ListRoute>;
  ActiveChatRoute: React.ComponentType<ConversationRoute>;
} {
  function ChatsListRoute({ navigation }: ListRoute): React.ReactElement {
    if (!useHasTwoColumns()) return <List navigation={navigation} />;
    return (
      <Split list={<List navigation={navigation} />}>
        <NothingOpen />
      </Split>
    );
  }

  function ActiveChatRoute(props: ConversationRoute): React.ReactElement {
    const besideList = useHasTwoColumns();
    const [revision, setRevision] = React.useState(0);
    const { conversationId } = props.route.params ?? {};
    // Picking another conversation keeps this route and changes its params.
    return (
      <Split
        list={
          besideList ? (
            <List
              navigation={props.navigation as unknown as ListRoute["navigation"]}
              openConversationId={conversationId}
              revision={revision}
            />
          ) : null
        }
      >
        <Conversation
          key={conversationId}
          {...props}
          besideList={besideList}
          onActivity={() => setRevision((count) => count + 1)}
        />
      </Split>
    );
  }

  return { ActiveChatRoute, ChatsListRoute };
}

/**
 * Without a list, the conversation has the whole width. It stays in the same
 * place in the tree either way: moving it would rebuild it, and lose a message
 * being typed when the window is resized or a tablet is turned.
 */
function Split({
  list,
  children,
}: {
  list: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  const { palette } = useTheme();
  const width = useLayoutWidth();
  return (
    <View style={styles.row} testID={list ? "chat-split" : undefined}>
      {list ? (
        <View
          key="list"
          style={[styles.list, { borderColor: palette.midnight[700] }]}
        >
          <LayoutWidth width={LIST_WIDTH}>{list}</LayoutWidth>
        </View>
      ) : null}
      <View key="conversation" style={styles.conversation}>
        <LayoutWidth width={list ? width - LIST_WIDTH : width}>
          {children}
        </LayoutWidth>
      </View>
    </View>
  );
}

function NothingOpen(): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View style={[styles.empty, { backgroundColor: palette.midnight[950] }]}>
      <Text
        style={[
          styles.emptyTitle,
          { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
        ]}
      >
        What’s on your mind?
      </Text>
      <Text style={{ color: palette.warm[400], fontFamily: typography.fontFamily.sans }}>
        Pick a conversation, or start a new one.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conversation: { flex: 1 },
  empty: { alignItems: "center", flex: 1, gap: 8, justifyContent: "center" },
  emptyTitle: { fontSize: 28, lineHeight: 34 },
  list: { borderRightWidth: 1, width: LIST_WIDTH },
  row: { flex: 1, flexDirection: "row" },
});
