import { Platform } from "react-native";

import { a11yState, a11yValue } from "./a11y";

const platform = Platform.OS;
afterEach(() => {
  Platform.OS = platform;
});

it("leaves phones as they are", () => {
  expect(a11yState({ selected: true }, "button")).toEqual({
    accessibilityState: { selected: true },
  });
});

it("tells browsers in the words each role allows", () => {
  Platform.OS = "web";
  expect(a11yState({ checked: false }, "checkbox")).toMatchObject({ "aria-checked": false });
  expect(a11yState({ selected: true }, "radio")).toMatchObject({ "aria-checked": true });
  expect(a11yState({ selected: true }, "button")).toMatchObject({ "aria-pressed": true });
  expect(a11yState({ selected: true }, "tab")).toMatchObject({ "aria-selected": true });
  expect(a11yState({ disabled: true, expanded: false })).toMatchObject({
    "aria-disabled": true,
    "aria-expanded": false,
  });
  expect(a11yState(undefined, "button")).not.toHaveProperty("aria-selected");
  expect(a11yValue({ max: 4, min: 0, now: 2 })).toMatchObject({ "aria-valuenow": 2 });
});
