import app from "../../../app.json";
import pkg from "../../../package.json";

it("has one version number", () => {
  expect(pkg.version).toBe(app.expo.version);
});
