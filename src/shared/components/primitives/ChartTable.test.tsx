import { fireEvent, render } from "@testing-library/react-native";
import React from "react";

import { ChartTable } from "./ChartTable";

it("opens the numbers behind a chart, and closes them again", () => {
  const { getByTestId, getByText, queryByText } = render(
    <ChartTable label="Sleep" rows={[{ label: "Mon, Dec 1", value: "7.0h" }]} />,
  );
  expect(queryByText("7.0h")).toBeNull();
  fireEvent.press(getByTestId("chart-table-toggle"));
  expect(getByText("7.0h")).toBeTruthy();
  fireEvent.press(getByTestId("chart-table-toggle"));
  expect(queryByText("7.0h")).toBeNull();
});
