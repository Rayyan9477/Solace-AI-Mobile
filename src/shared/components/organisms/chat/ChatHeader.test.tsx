jest.unmock("@/shared/theme/useTheme");
jest.mock("@/shared/theme/useTheme", () => jest.requireActual("@/shared/theme/useTheme"));

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";

import { ChatHeader } from "./ChatHeader";
import { ThemeProvider } from "@/shared/theme/useTheme";

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const noop = jest.fn();

describe("ChatHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders without crashing", () => {
    expect(() =>
      renderWithTheme(<ChatHeader onBack={noop} testID="header" />),
    ).not.toThrow();
  });

  it("renders a stable snapshot with defaults", () => {
    const { toJSON } = renderWithTheme(
      <ChatHeader onBack={noop} testID="header" />,
    );
    expect(toJSON()).toMatchSnapshot();
  });

  it("renders a stable snapshot with everything", () => {
    const { toJSON } = renderWithTheme(
      <ChatHeader
        onBack={noop}
        status="Demo, scripted replies"
        onHelp={noop}
        onFinish={noop}
        onDelete={noop}
        testID="header"
      />,
    );
    expect(toJSON()).toMatchSnapshot();
  });

  describe("words", () => {
    it("shows default title 'Solace' and what is answering", () => {
      const { getByText } = renderWithTheme(<ChatHeader onBack={noop} />);
      expect(getByText("Solace")).toBeTruthy();
      expect(getByText("AI companion")).toBeTruthy();
    });

    it("shows custom title and status", () => {
      const { getByText } = renderWithTheme(
        <ChatHeader onBack={noop} title="Another" status="Offline" />,
      );
      expect(getByText("Another")).toBeTruthy();
      expect(getByText("Offline")).toBeTruthy();
    });
  });

  describe("accessibility", () => {
    it("makes the title the heading, not the bar with its buttons", () => {
      const { getByRole, getByTestId } = renderWithTheme(
        <ChatHeader onBack={noop} testID="header" />,
      );
      expect(getByTestId("header").props.accessibilityRole).toBeUndefined();
      expect(getByRole("header").props.children).toBe("Solace");
    });

    it.each(["Back", "Get help", "More"])("has a button called %s", (name) => {
      const { getByLabelText } = renderWithTheme(
        <ChatHeader onBack={noop} onHelp={noop} onDelete={noop} />,
      );
      expect(getByLabelText(name).props.accessibilityRole).toBe("button");
    });
  });

  it("has Help last in the bar, at the far right", () => {
    const { getAllByRole } = renderWithTheme(
      <ChatHeader onBack={noop} onHelp={noop} onDelete={noop} />,
    );
    const names = getAllByRole("button").map(({ props }) => props.accessibilityLabel);
    expect(names).toEqual(["Back", "More", "Get help"]);
  });

  describe("interactions", () => {
    it("goes back and opens help", () => {
      const onBack = jest.fn();
      const onHelp = jest.fn();
      const { getByLabelText } = renderWithTheme(<ChatHeader onBack={onBack} onHelp={onHelp} />);
      fireEvent.press(getByLabelText("Back"));
      fireEvent.press(getByLabelText("Get help"));
      expect(onBack).toHaveBeenCalledTimes(1);
      expect(onHelp).toHaveBeenCalledTimes(1);
    });

    it("keeps finishing and deleting behind More, and closes it after", () => {
      const onFinish = jest.fn();
      const onDelete = jest.fn();
      const { getByLabelText, queryByLabelText } = renderWithTheme(
        <ChatHeader onFinish={onFinish} onDelete={onDelete} />,
      );
      expect(queryByLabelText("Delete this conversation")).toBeNull();
      fireEvent.press(getByLabelText("More"));
      fireEvent.press(getByLabelText("Finish this conversation"));
      expect(queryByLabelText("Delete this conversation")).toBeNull();
      fireEvent.press(getByLabelText("More"));
      fireEvent.press(getByLabelText("Delete this conversation"));
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it("leaves out what there is nothing to do with", () => {
      const { queryByLabelText } = renderWithTheme(<ChatHeader />);
      expect(queryByLabelText("Back")).toBeNull();
      expect(queryByLabelText("Get help")).toBeNull();
      expect(queryByLabelText("More")).toBeNull();
    });
  });
});
