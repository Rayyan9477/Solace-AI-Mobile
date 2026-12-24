import React from "react";
import { render } from "@testing-library/react-native";

import { BracketLabel } from "./BracketLabel";

it("shows the words as they are written, as a heading where asked", () => {
  const view = render(<BracketLabel>Thursday, December 24</BracketLabel>);
  expect(view.getByText("Thursday, December 24")).toBeTruthy();
  expect(view.queryByRole("header")).toBeNull();
  expect(render(<BracketLabel isHeading>Sounds</BracketLabel>).getByRole("header")).toBeTruthy();
});
