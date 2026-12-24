/** What someone was writing is still there, for them and for nobody else. */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Text, TouchableOpacity } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { AuthProvider, useAuth } from "@/app/AuthContext";
import { getBackend } from "@/shared/services/backend";
import { forgetDrafts, onItsWay, takeDraft } from "./drafts";
import { ActiveChatScreen, SendMessageError, type SendMessage } from "./screens/ActiveChatScreen";

// The real provider, not the one the other tests get.
jest.unmock("@/app/AuthContext");
jest.mock("@/app/AuthContext", () => jest.requireActual("@/app/AuthContext"));
jest.mock("@/shared/services/backend", () => ({
  ...jest.requireActual("@/shared/services/backend"),
  getBackend: jest.fn(),
}));

const USERS = { ann: { id: "ann" }, ben: { id: "ben" } };
let current: { id: string } | null;
let end: (reason: string) => void;

function remote() {
  return {
    mode: "remote",
    auth: {
      currentUser: () => current,
      onEnded: (listener: (reason: string) => void) => {
        end = (reason) => {
          current = null;
          listener(reason);
        };
        return () => undefined;
      },
      refreshProfile: () => Promise.resolve(current),
      restore: () => Promise.resolve(current),
      signIn: (email: keyof typeof USERS) => Promise.resolve((current = USERS[email])),
      signOut: () => Promise.resolve((current = null)),
    },
    account: { hasRequiredConsents: () => Promise.resolve(true) },
  };
}

/** As in the app: the conversation is there only while someone is signed in. */
function App({ conversationId, onSend }: { conversationId?: string; onSend?: SendMessage }) {
  const { isAuthenticated, isLoading, signIn, signOut, user } = useAuth();
  if (isLoading) return null;
  const button = (label: string, onPress: () => void) => (
    <TouchableOpacity onPress={onPress} accessibilityRole="button">
      <Text>{label}</Text>
    </TouchableOpacity>
  );
  if (!isAuthenticated) {
    return (
      <>
        {button("as ann", () => void signIn({ email: "ann", password: "x" }))}
        {button("as ben", () => void signIn({ email: "ben", password: "x" }))}
      </>
    );
  }
  return (
    <>
      {button("sign out", signOut)}
      <ActiveChatScreen
        account={user?.id}
        conversationId={conversationId}
        initialMessages={[]}
        onSendMessage={onSend ?? (() => Promise.resolve({ reply: "I hear you" }))}
      />
    </>
  );
}

const tree = (props: React.ComponentProps<typeof App>) => (
  <AuthProvider>
    <App {...props} />
  </AuthProvider>
);

async function open(props: React.ComponentProps<typeof App> = { conversationId: "c1" }) {
  const view = render(tree(props));
  const signedOut = await view.findByText(/^(as ann|sign out)$/);
  if (signedOut.props.children === "as ann") await signInAs(view, "ann");
  return view;
}

type View = ReturnType<typeof render>;
const signInAs = async (view: View, name: "ann" | "ben") => {
  fireEvent.press(view.getByText(`as ${name}`));
  await view.findByTestId("message-input-field");
};
const field = (view: View) => view.getByTestId("message-input-field");
const type = (view: View, text: string) => fireEvent.changeText(field(view), text);
const send = async (view: View, text: string) => {
  type(view, text);
  await act(async () => void fireEvent.press(view.getByTestId("message-input-send-button")));
};

beforeEach(async () => {
  await AsyncStorage.clear();
  forgetDrafts();
  current = null;
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe.each(["remote", "demo"])("in the %s app", (mode) => {
  beforeEach(() => {
    (getBackend as jest.Mock).mockReturnValue(mode === "remote" ? remote() : { mode: "demo" });
  });

  it("is still there when the page is built again, and in no other conversation", async () => {
    const view = await open();
    type(view, "half a thought");
    view.unmount();
    expect(field(await open({ conversationId: "c2" })).props.value).toBe("");
    expect(field(await open()).props.value).toBe("half a thought");
  });

  it("is never written to the device", async () => {
    const view = await open();
    type(view, "nobody else's business");
    const kept = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    expect(JSON.stringify(kept)).not.toContain("business");
  });

  it("is forgotten once it was sent", async () => {
    const view = await open();
    await send(view, "Hello");
    await waitFor(() => expect(view.getByText("I hear you")).toBeTruthy());
    view.unmount();
    expect(field(await open()).props.value).toBe("");
  });

  it("is forgotten when the person signs out", async () => {
    const view = await open();
    type(view, "mine");
    await act(async () => void fireEvent.press(view.getByText("sign out")));
    await signInAs(view, "ann");
    expect(field(view).props.value).toBe("");
  });

  it("stays with a conversation that only now gets its id", async () => {
    const view = await open({});
    type(view, "before the id");
    view.rerender(tree({ conversationId: "new-1" }));
    expect(field(view).props.value).toBe("before the id");
    view.unmount();
    expect(field(await open({ conversationId: "new-1" })).props.value).toBe("before the id");
    expect(takeDraft(mode === "remote" ? "ann" : "demo")).toBe("");
  });
});

describe("when the server ends the session", () => {
  beforeEach(() => {
    (getBackend as jest.Mock).mockReturnValue(remote());
  });

  it("is there again after signing in", async () => {
    const view = await open();
    type(view, "a long message, half written");
    act(() => end("expired"));
    await signInAs(view, "ann");
    expect(field(view).props.value).toBe("a long message, half written");
  });

  it("is gone when another person signs in", async () => {
    const view = await open();
    type(view, "for ann only");
    act(() => end("expired"));
    await signInAs(view, "ben");
    expect(field(view).props.value).toBe("");
    await act(async () => void fireEvent.press(view.getByText("sign out")));
    await signInAs(view, "ann");
    expect(field(view).props.value).toBe("");
  });

  it("is gone when the person signed out in another tab", async () => {
    const view = await open();
    type(view, "mine");
    act(() => end("signed_out"));
    await signInAs(view, "ann");
    expect(field(view).props.value).toBe("");
  });

  it("brings back a message that was on its way and never arrived", async () => {
    let fail: () => void = () => undefined;
    const onSend: SendMessage = () =>
      new Promise((_, reject) => (fail = () => reject(new SendMessageError("no"))));
    const view = await open({ conversationId: "c1", onSend });
    await send(view, "did you get this");
    act(() => end("expired"));
    await act(async () => fail());
    await signInAs(view, "ann");
    expect(field(view).props.value).toBe("did you get this");
  });
});

it("brings nothing back for an answer that comes after signing out", () => {
  const unsent = onItsWay("ann", "c1", "too late");
  forgetDrafts();
  unsent.failed();
  expect(takeDraft("ann", "c1")).toBe("");
});

it("leaves out what turns out to have arrived", () => {
  onItsWay("ann", "c1", "it arrived").failed();
  expect(takeDraft("ann", "c1", "it arrived")).toBe("");
});
